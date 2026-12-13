import "server-only";
import crypto from "node:crypto";
import { extractUserIdFromTokenResponse } from "./archive-merge";
import {
  COROS_REGIONS,
  type CorosRegion,
  type CorosTokenSession,
  type PendingCorosAuth,
} from "./types";

const DEFAULT_SCOPES = "openid offline_access mcp.tools";
const DEFAULT_CLIENT_NAME = "COROS Extended PWA";
const CLI_REDIRECT_URI = "http://127.0.0.1:43123/callback";

export class CorosOAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CorosOAuthError";
  }
}

export function normalizeRegion(input?: string | null): CorosRegion {
  if (input === "eu" || input === "us" || input === "cn" || input === "auto") {
    return input;
  }
  return "eu";
}

export function inferRegionFromIssuer(issuer: string): CorosRegion {
  const normalized = issuer.toLowerCase();
  if (normalized.includes("mcpeu.coros.com")) return "eu";
  if (normalized.includes("mcpus.coros.com")) return "us";
  if (normalized.includes("mcpcn.coros.com")) return "cn";
  return "auto";
}

export async function resolveIssuer(region: CorosRegion): Promise<{
  issuer: string;
  mcpUrl: string;
  resolvedRegion: CorosRegion;
}> {
  const entry = COROS_REGIONS[region] ?? COROS_REGIONS.eu;
  if (region !== "auto") {
    return {
      issuer: entry.issuer,
      mcpUrl: entry.mcpUrl,
      resolvedRegion: region,
    };
  }

  try {
    const res = await fetch(`${entry.issuer}/.well-known/openid-configuration`, {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (res.ok) {
      const json = (await res.json()) as { issuer?: string };
      if (
        typeof json.issuer === "string" &&
        json.issuer.startsWith("https://")
      ) {
        const cleanIssuer = json.issuer.replace(/\/+$/, "");
        return {
          issuer: cleanIssuer,
          mcpUrl: `${cleanIssuer}/mcp`,
          resolvedRegion: inferRegionFromIssuer(cleanIssuer),
        };
      }
    }
  } catch {
    // Fallback to EU gateway if auto-discovery fails
  }

  return {
    issuer: COROS_REGIONS.eu.issuer,
    mcpUrl: COROS_REGIONS.eu.mcpUrl,
    resolvedRegion: "eu",
  };
}

export function generatePkcePair(): { verifier: string; challenge: string } {
  const verifier = crypto.randomBytes(32).toString("base64url");
  const challenge = crypto
    .createHash("sha256")
    .update(verifier, "utf8")
    .digest("base64url");
  return { verifier, challenge };
}

export function generateOAuthState(): string {
  return crypto.randomBytes(24).toString("base64url");
}

export async function registerDynamicClient(
  issuer: string,
  redirectUri: string,
): Promise<string> {
  const res = await fetch(`${issuer}/connect/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      client_name: DEFAULT_CLIENT_NAME,
      redirect_uris: [redirectUri],
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      scope: DEFAULT_SCOPES,
      token_endpoint_auth_method: "none",
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });

  const payload = (await res.json().catch(() => ({}))) as {
    client_id?: string;
    error_description?: string;
    error?: string;
  };
  if (!res.ok || !payload.client_id) {
    throw new CorosOAuthError(
      `Échec de l'enregistrement client COROS (${res.status})`,
    );
  }
  return payload.client_id;
}

export function buildAuthorizeUrl(params: {
  issuer: string;
  mcpUrl: string;
  clientId: string;
  redirectUri: string;
  challenge: string;
  state: string;
}): string {
  const query = new URLSearchParams({
    response_type: "code",
    client_id: params.clientId,
    redirect_uri: params.redirectUri,
    scope: DEFAULT_SCOPES,
    code_challenge: params.challenge,
    code_challenge_method: "S256",
    resource: params.mcpUrl,
    state: params.state,
  });
  return `${params.issuer}/oauth2/authorize?${query.toString()}`;
}

function tokenResponseToSession(
  payload: Record<string, unknown>,
  meta: {
    clientId?: string;
    issuer: string;
    mcpUrl: string;
    region: CorosRegion;
    fallbackRefreshToken?: string;
    fallbackUserId?: string;
  },
): CorosTokenSession {
  const accessToken = payload.access_token;
  const refreshToken = payload.refresh_token ?? meta.fallbackRefreshToken;
  const expiresIn = Number(payload.expires_in ?? 3600);

  if (typeof accessToken !== "string" || !accessToken) {
    throw new CorosOAuthError("Réponse OAuth COROS sans access_token.");
  }
  if (typeof refreshToken !== "string" || !refreshToken) {
    throw new CorosOAuthError("Réponse OAuth COROS sans refresh_token.");
  }

  return {
    accessToken,
    refreshToken,
    expiresAtEpoch: Math.floor(Date.now() / 1000) + expiresIn,
    tokenType:
      typeof payload.token_type === "string" ? payload.token_type : "Bearer",
    scope:
      typeof payload.scope === "string" ? payload.scope : DEFAULT_SCOPES,
    clientId: meta.clientId,
    userId: extractUserIdFromTokenResponse(payload) ?? meta.fallbackUserId,
    issuer: meta.issuer,
    mcpUrl: meta.mcpUrl,
    region: meta.region,
  };
}

export async function exchangeAuthorizationCode(params: {
  issuer: string;
  mcpUrl: string;
  region: CorosRegion;
  clientId: string;
  code: string;
  redirectUri: string;
  verifier: string;
}): Promise<CorosTokenSession> {
  const form = new URLSearchParams({
    grant_type: "authorization_code",
    client_id: params.clientId,
    code: params.code,
    redirect_uri: params.redirectUri,
    code_verifier: params.verifier,
  });

  const res = await fetch(`${params.issuer}/oauth2/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: form.toString(),
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });

  const payload = (await res.json().catch(() => ({}))) as Record<
    string,
    unknown
  >;
  if (!res.ok) {
    throw new CorosOAuthError(
      `Échec d'échange de jeton COROS (${res.status})`,
    );
  }
  return tokenResponseToSession(payload, {
    clientId: params.clientId,
    issuer: params.issuer,
    mcpUrl: params.mcpUrl,
    region: params.region,
  });
}

export async function refreshCorosToken(
  session: CorosTokenSession,
): Promise<CorosTokenSession> {
  const clientId =
    session.clientId ||
    (await registerDynamicClient(session.issuer, CLI_REDIRECT_URI));

  const form = new URLSearchParams({
    grant_type: "refresh_token",
    client_id: clientId,
    refresh_token: session.refreshToken,
  });

  const res = await fetch(`${session.issuer}/oauth2/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: form.toString(),
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });

  const payload = (await res.json().catch(() => ({}))) as Record<
    string,
    unknown
  >;
  if (!res.ok) {
    throw new CorosOAuthError(
      `Renouvellement de session COROS refusé (${res.status})`,
    );
  }
  return tokenResponseToSession(payload, {
    clientId,
    issuer: session.issuer,
    mcpUrl: session.mcpUrl,
    region: session.region,
    fallbackRefreshToken: session.refreshToken,
    fallbackUserId: session.userId,
  });
}

export async function startWebOAuthFlow(
  region: CorosRegion,
  redirectUri: string,
): Promise<{ authorizeUrl: string; pending: PendingCorosAuth }> {
  const { issuer, mcpUrl, resolvedRegion } = await resolveIssuer(region);
  const clientId = await registerDynamicClient(issuer, redirectUri);
  const { verifier, challenge } = generatePkcePair();
  const state = generateOAuthState();
  const authorizeUrl = buildAuthorizeUrl({
    issuer,
    mcpUrl,
    clientId,
    redirectUri,
    challenge,
    state,
  });

  return {
    authorizeUrl,
    pending: {
      clientId,
      verifier,
      state,
      issuer,
      mcpUrl,
      region: resolvedRegion,
      redirectUri,
      mode: "web",
      createdAtEpoch: Math.floor(Date.now() / 1000),
    },
  };
}

export async function startDeviceCliLoginSession(region: CorosRegion): Promise<{
  loginUrl: string;
  expiresAt: string;
  intervalSeconds: number;
  pending: PendingCorosAuth;
}> {
  const { issuer, mcpUrl, resolvedRegion } = await resolveIssuer(region);
  const clientId = await registerDynamicClient(issuer, CLI_REDIRECT_URI);
  const { verifier, challenge } = generatePkcePair();
  const state = generateOAuthState();
  const authorizeUrl = buildAuthorizeUrl({
    issuer,
    mcpUrl,
    clientId,
    redirectUri: CLI_REDIRECT_URI,
    challenge,
    state,
  });

  const res = await fetch(`${issuer}/api/v1/cli/login-sessions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ clientId }),
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });

  const payload = (await res.json().catch(() => ({}))) as {
    sessionId?: string;
    pollToken?: string;
    loginUrl?: string;
    expiresAt?: string;
    intervalSeconds?: number;
  };

  if (
    !res.ok ||
    !payload.sessionId ||
    !payload.pollToken ||
    !payload.loginUrl
  ) {
    throw new CorosOAuthError(
      `Impossible de créer la session d'authentification PWA COROS (${res.status})`,
    );
  }

  return {
    loginUrl: payload.loginUrl,
    expiresAt: payload.expiresAt || "",
    intervalSeconds: Math.max(2, Number(payload.intervalSeconds || 3)),
    pending: {
      clientId,
      verifier,
      state,
      issuer,
      mcpUrl,
      region: resolvedRegion,
      redirectUri: CLI_REDIRECT_URI,
      mode: "device",
      sessionId: payload.sessionId,
      pollToken: payload.pollToken,
      authorizeUrl,
      createdAtEpoch: Math.floor(Date.now() / 1000),
    },
  };
}

export async function pollDeviceCliLoginSession(
  pending: PendingCorosAuth,
): Promise<
  | { status: "pending" }
  | { status: "expired" | "failed"; error: string }
  | { status: "authorized"; session: CorosTokenSession }
> {
  if (!pending.sessionId || !pending.pollToken || !pending.authorizeUrl) {
    return { status: "failed", error: "Session d'authentification invalide." };
  }

  const claimRes = await fetch(
    `${pending.issuer}/api/v1/cli/login-sessions/${encodeURIComponent(
      pending.sessionId,
    )}/claim`,
    {
      method: "POST",
      headers: {
        "X-Poll-Token": pending.pollToken,
      },
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    },
  );

  const claimPayload = (await claimRes.json().catch(() => ({}))) as {
    status?: string;
    loginTicket?: string;
    errorCode?: string;
  };

  if (!claimRes.ok) {
    return {
      status: "failed",
      error: `Erreur lors de la vérification COROS (${claimRes.status})`,
    };
  }

  const status = String(claimPayload.status || "").toLowerCase();
  if (status === "pending") {
    return { status: "pending" };
  }
  if (status === "expired") {
    return {
      status: "expired",
      error: "La session a expiré. Veuillez générer un nouveau lien COROS.",
    };
  }
  if (status !== "authorized" || !claimPayload.loginTicket) {
    return {
      status: "failed",
      error: `Statut COROS inattendu (${claimPayload.errorCode || status})`,
    };
  }

  const authUrl = new URL(pending.authorizeUrl);
  authUrl.searchParams.set("login_ticket", claimPayload.loginTicket);

  const authRes = await fetch(authUrl.toString(), {
    method: "GET",
    redirect: "manual",
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });

  const location = authRes.headers.get("location");
  if (!location) {
    return {
      status: "failed",
      error: "COROS n'a pas renvoyé de code d'autorisation.",
    };
  }

  const callbackUrl = new URL(location);
  const code = callbackUrl.searchParams.get("code");
  const returnedState = callbackUrl.searchParams.get("state");

  if (!code || returnedState !== pending.state) {
    return {
      status: "failed",
      error: "Vérification de sécurité (state) invalide.",
    };
  }

  const session = await exchangeAuthorizationCode({
    issuer: pending.issuer,
    mcpUrl: pending.mcpUrl,
    region: pending.region,
    clientId: pending.clientId,
    code,
    redirectUri: pending.redirectUri,
    verifier: pending.verifier,
  });

  return { status: "authorized", session };
}
