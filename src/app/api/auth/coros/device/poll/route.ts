import { NextRequest, NextResponse } from "next/server";
import { pollDeviceCliLoginSession } from "@/lib/coros/oauth";
import {
  clearPendingAuthCookie,
  readPendingAuthCookie,
  writeCorosSessionCookies,
} from "@/lib/coros/session";
import { getMessages } from "@/lib/i18n/messages";
import { resolveLocaleFromNextRequest } from "@/lib/i18n/server";

export async function POST(request: NextRequest) {
  const locale = resolveLocaleFromNextRequest(request);
  const apiT = getMessages(locale).api;

  try {
    const pending = await readPendingAuthCookie();
    if (!pending || pending.mode !== "device") {
      return NextResponse.json(
        {
          status: "expired",
          error: apiT.noActivePwaSession,
        },
        { status: 400 },
      );
    }

    const outcome = await pollDeviceCliLoginSession(pending);
    if (outcome.status === "pending") {
      return NextResponse.json({ status: "pending" });
    }

    if (outcome.status === "authorized") {
      const response = NextResponse.json({
        status: "authorized",
        region: outcome.session.region,
        issuer: outcome.session.issuer,
      });
      clearPendingAuthCookie(response);
      writeCorosSessionCookies(response, outcome.session);
      return response;
    }

    const failResponse = NextResponse.json({
      status: outcome.status,
      error: outcome.error,
    });
    clearPendingAuthCookie(failResponse);
    return failResponse;
  } catch (error) {
    return NextResponse.json(
      {
        status: "failed",
        error:
          error instanceof Error ? error.message : apiT.statusCheckError,
      },
      { status: 500 },
    );
  }
}
