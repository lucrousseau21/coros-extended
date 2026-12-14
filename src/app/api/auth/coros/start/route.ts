import { NextRequest, NextResponse } from "next/server";
import { normalizeRegion, startWebOAuthFlow } from "@/lib/coros/oauth";
import { writePendingAuthCookie } from "@/lib/coros/session";
import { getMessages } from "@/lib/i18n/messages";
import { resolveLocaleFromNextRequest } from "@/lib/i18n/server";

export async function GET(request: NextRequest) {
  const locale = resolveLocaleFromNextRequest(request);
  const apiT = getMessages(locale).api;

  try {
    const region = normalizeRegion(request.nextUrl.searchParams.get("region"));
    const origin =
      process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, "") ||
      request.nextUrl.origin;
    const redirectUri = `${origin}/api/auth/coros/callback`;

    const { authorizeUrl, pending } = await startWebOAuthFlow(
      region,
      redirectUri,
    );

    const response = NextResponse.redirect(authorizeUrl);
    writePendingAuthCookie(response, pending);
    return response;
  } catch (error) {
    const msg =
      error instanceof Error ? error.message : apiT.oauthStartFailed;
    const failUrl = new URL("/?tab=connect", request.nextUrl.origin);
    failUrl.searchParams.set("auth_error", msg);
    return NextResponse.redirect(failUrl);
  }
}
