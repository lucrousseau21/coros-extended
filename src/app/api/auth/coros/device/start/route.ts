import { NextRequest, NextResponse } from "next/server";
import {
  normalizeRegion,
  startDeviceCliLoginSession,
} from "@/lib/coros/oauth";
import { writePendingAuthCookie } from "@/lib/coros/session";

export async function POST(request: NextRequest) {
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
          error instanceof Error
            ? error.message
            : "Impossible de démarrer l'authentification PWA COROS.",
      },
      { status: 500 },
    );
  }
}
