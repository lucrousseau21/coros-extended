import { NextRequest, NextResponse } from "next/server";
import { exchangeAuthorizationCode } from "@/lib/coros/oauth";
import {
  clearPendingAuthCookie,
  readPendingAuthCookie,
  writeCorosSessionCookies,
} from "@/lib/coros/session";
import { getMessages } from "@/lib/i18n/messages";
import { resolveLocaleFromNextRequest } from "@/lib/i18n/server";

export async function GET(request: NextRequest) {
  const locale = resolveLocaleFromNextRequest(request);
  const apiT = getMessages(locale).api;

  const origin =
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, "") ||
    request.nextUrl.origin;

  const redirectWithError = (message: string) => {
    const url = new URL("/?tab=connect", origin);
    url.searchParams.set("auth_error", message);
    const res = NextResponse.redirect(url);
    clearPendingAuthCookie(res);
    return res;
  };

  try {
    const errorParam = request.nextUrl.searchParams.get("error");
    if (errorParam) {
      return redirectWithError(
        request.nextUrl.searchParams.get("error_description") || errorParam,
      );
    }

    const code = request.nextUrl.searchParams.get("code");
    const state = request.nextUrl.searchParams.get("state");
    const pending = await readPendingAuthCookie();

    if (!code || !state || !pending) {
      return redirectWithError(apiT.oauthExpiredParams);
    }
    if (state !== pending.state) {
      return redirectWithError(apiT.oauthInvalidState);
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

    const successUrl = new URL("/?tab=today&connected=1", origin);
    const response = NextResponse.redirect(successUrl);
    clearPendingAuthCookie(response);
    writeCorosSessionCookies(response, session);
    return response;
  } catch (error) {
    return redirectWithError(
      error instanceof Error ? error.message : apiT.oauthFinalizeError,
    );
  }
}
