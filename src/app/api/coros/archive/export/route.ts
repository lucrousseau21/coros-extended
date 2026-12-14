import { NextRequest, NextResponse } from "next/server";
import { resolveOwnerContext } from "@/lib/coros/owner";
import {
  readCorosSession,
  writeCorosSessionCookies,
} from "@/lib/coros/session";
import { exportAllOwnerArchive } from "@/lib/db/owner-archive";
import { getMessages } from "@/lib/i18n/messages";
import { resolveLocaleFromNextRequest } from "@/lib/i18n/server";

export async function GET(request: NextRequest) {
  const locale = resolveLocaleFromNextRequest(request);
  const apiT = getMessages(locale).api;

  const session = await readCorosSession();
  if (!session) {
    return NextResponse.json(
      { error: apiT.authRequired },
      { status: 401 },
    );
  }

  const ownerCtx = await resolveOwnerContext(session);
  if (!ownerCtx.isOwner || !ownerCtx.userId) {
    return NextResponse.json(
      { error: apiT.ownerOnly },
      { status: 403 },
    );
  }

  if (!ownerCtx.archiveReady) {
    return NextResponse.json(
      {
        error: apiT.archiveNotConfigured,
        missingConfig: ownerCtx.missingArchiveConfig,
      },
      { status: 503 },
    );
  }

  try {
    const exported = await exportAllOwnerArchive(ownerCtx.userId);
    const today = new Date().toISOString().slice(0, 10);
    const response = new NextResponse(JSON.stringify(exported, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="coros-extended-archive-${today}.json"`,
        "Cache-Control": "no-store",
      },
    });
    if (ownerCtx.sessionMutated) {
      writeCorosSessionCookies(response, ownerCtx.updatedSession);
    }
    return response;
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : apiT.archiveExportFailed,
      },
      { status: 500 },
    );
  }
}
