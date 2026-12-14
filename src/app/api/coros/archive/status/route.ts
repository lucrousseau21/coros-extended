import { NextRequest, NextResponse } from "next/server";
import { resolveOwnerContext } from "@/lib/coros/owner";
import {
  readCorosSession,
  writeCorosSessionCookies,
} from "@/lib/coros/session";
import { getArchiveStats } from "@/lib/db/owner-archive";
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
    const res = NextResponse.json({
      isOwner: true,
      configured: false,
      missingConfig: ownerCtx.missingArchiveConfig,
    });
    if (ownerCtx.sessionMutated) {
      writeCorosSessionCookies(res, ownerCtx.updatedSession);
    }
    return res;
  }

  try {
    const stats = await getArchiveStats(ownerCtx.userId);
    const res = NextResponse.json({
      isOwner: true,
      configured: true,
      stats,
    });
    if (ownerCtx.sessionMutated) {
      writeCorosSessionCookies(res, ownerCtx.updatedSession);
    }
    return res;
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : apiT.archiveStatsFailed,
      },
      { status: 500 },
    );
  }
}
