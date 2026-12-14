import { NextRequest, NextResponse } from "next/server";
import {
  normalizeRegion,
  startDeviceCliLoginSession,
} from "@/lib/coros/oauth";
import { writePendingAuthCookie } from "@/lib/coros/session";
import { getMessages } from "@/lib/i18n/messages";
import { resolveLocaleFromNextRequest } from "@/lib/i18n/server";

export async function POST(request: NextRequest) {
  const locale = resolveLocaleFromNextRequest(request);
  const apiT = getMessages(locale).api;

  try {
    const body = (await request.json().catch(() => ({}))) as {
      region?: string;
    };
    const region = normalizeRegion(body.region);
    const result = await startDeviceCliLoginSession(region);

    const response = NextResponse.json({
      loginUrl: result.loginUrl,
      expiresAt: result.expiresAt,
      intervalSeconds: result.intervalSeconds,
      region: result.pending.region,
    });
    writePendingAuthCookie(response, result.pending);
    return response;
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : apiT.pwaStartFailed,
      },
      { status: 500 },
    );
  }
}
