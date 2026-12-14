import { NextRequest, NextResponse } from "next/server";
import { normalizeRegion } from "@/lib/coros/oauth";
import {
  detectLocalCorosCliToken,
  writeCorosSessionCookies,
} from "@/lib/coros/session";
import { getMessages } from "@/lib/i18n/messages";
import { resolveLocaleFromNextRequest } from "@/lib/i18n/server";

export async function POST(request: NextRequest) {
  const locale = resolveLocaleFromNextRequest(request);
  const apiT = getMessages(locale).api;

  if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      { error: apiT.localImportProdDisabled },
      { status: 403 },
    );
  }

  const body = (await request.json().catch(() => ({}))) as {
    region?: string;
  };
  const preferred = body.region ? normalizeRegion(body.region) : undefined;
  const match = detectLocalCorosCliToken(preferred);

  if (!match) {
    return NextResponse.json(
      { error: apiT.noLocalTokenFound },
      { status: 404 },
    );
  }

  const response = NextResponse.json({
    connected: true,
    region: match.region,
    issuer: match.session.issuer,
  });
  writeCorosSessionCookies(response, match.session);
  return response;
}
