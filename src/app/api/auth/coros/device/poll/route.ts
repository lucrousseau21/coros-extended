import { NextResponse } from "next/server";
import { pollDeviceCliLoginSession } from "@/lib/coros/oauth";
import {
  clearPendingAuthCookie,
  readPendingAuthCookie,
  writeCorosSessionCookies,
} from "@/lib/coros/session";

export async function POST() {
  try {
    const pending = await readPendingAuthCookie();
    if (!pending || pending.mode !== "device") {
      return NextResponse.json(
        {
          status: "expired",
          error: "Aucune session d'authentification PWA active.",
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
          error instanceof Error
            ? error.message
            : "Erreur lors de la vérification du statut COROS.",
      },
      { status: 500 },
    );
  }
}
