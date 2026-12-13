import { NextResponse } from "next/server";
import { resolveOwnerContext } from "@/lib/coros/owner";
import {
  detectLocalCorosCliToken,
  readCorosSession,
  writeCorosSessionCookies,
} from "@/lib/coros/session";

export async function GET() {
  const session = await readCorosSession();
  const localCli = session ? null : detectLocalCorosCliToken();

  if (!session) {
    return NextResponse.json({
      connected: false,
      hasLocalCliToken: Boolean(localCli),
      localCliRegion: localCli?.region ?? null,
      isOwner: false,
      archiveEnabled: false,
    });
  }

  const ownerCtx = await resolveOwnerContext(session);

  const body: Record<string, unknown> = {
    connected: true,
    region: session.region,
    issuer: session.issuer,
    mcpUrl: session.mcpUrl,
    expiresAtEpoch: session.expiresAtEpoch,
    scope: session.scope,
    hasLocalCliToken: false,
    isOwner: ownerCtx.isOwner,
    archiveEnabled: ownerCtx.isOwner && ownerCtx.archiveReady,
  };

  if (ownerCtx.isOwner && !ownerCtx.archiveReady) {
    body.archiveMissingConfig = ownerCtx.missingArchiveConfig;
  }

  // Only reveal currentAccountId while COROS_OWNER_ID is not yet configured
  // so the site owner can copy it once into Vercel environment variables.
  if (!ownerCtx.ownerConfigured && ownerCtx.userId) {
    body.ownerSetupPending = true;
    body.currentAccountId = ownerCtx.userId;
  }

  const response = NextResponse.json(body);
  if (ownerCtx.sessionMutated) {
    writeCorosSessionCookies(response, ownerCtx.updatedSession);
  }
  return response;
}
