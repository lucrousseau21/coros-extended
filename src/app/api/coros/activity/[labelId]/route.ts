import { NextRequest, NextResponse } from "next/server";
import { buildDemoActivityDetail } from "@/lib/coros/demo-data";
import { CorosMcpClient } from "@/lib/coros/mcp-client";
import { resolveOwnerContext } from "@/lib/coros/owner";
import { parseActivityDetail } from "@/lib/coros/parsers";
import {
  readCorosSession,
  writeCorosSessionCookies,
} from "@/lib/coros/session";
import {
  getArchivedActivityDetail,
  upsertActivityDetail,
} from "@/lib/db/owner-archive";
import { resolveLocaleFromNextRequest } from "@/lib/i18n/server";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ labelId: string }> },
) {
  const locale = resolveLocaleFromNextRequest(request);
  const { labelId } = await context.params;
  const sportType = Number.parseInt(
    request.nextUrl.searchParams.get("sportType") || "100",
    10,
  );
  const forceDemo = request.nextUrl.searchParams.get("demo") === "1";
  const forceRefresh = request.nextUrl.searchParams.get("refresh") === "1";
  const session = forceDemo ? null : await readCorosSession();

  if (!session || labelId.startsWith("demo-")) {
    return NextResponse.json(
      buildDemoActivityDetail(labelId, sportType, locale),
    );
  }

  const client = new CorosMcpClient(session);
  const ownerCtx = await resolveOwnerContext(session, client);
  const archiveActive =
    ownerCtx.isOwner && ownerCtx.archiveReady && Boolean(ownerCtx.userId);

  if (archiveActive && !forceRefresh && ownerCtx.userId) {
    try {
      const archived = await getArchivedActivityDetail(ownerCtx.userId, labelId);
      if (archived) {
        const cachedResponse = NextResponse.json(archived);
        if (ownerCtx.sessionMutated) {
          writeCorosSessionCookies(cachedResponse, ownerCtx.updatedSession);
        }
        return cachedResponse;
      }
    } catch {
      // Fallback to live MCP fetch if Neon read fails
    }
  }

  const [detailRes, lapRes] = await Promise.allSettled([
    client.callTool("getActivityDetail", { labelId, sportType }),
    client.callTool("queryActivityLapData", { labelId, sportType }),
  ]);

  const rawDetailText =
    detailRes.status === "fulfilled" ? detailRes.value.rawText : "";
  const structuredDetail =
    detailRes.status === "fulfilled"
      ? detailRes.value.structuredContent
      : undefined;
  const rawLapText = lapRes.status === "fulfilled" ? lapRes.value.rawText : "";
  const structuredLap =
    lapRes.status === "fulfilled" ? lapRes.value.structuredContent : undefined;

  const parsed = parseActivityDetail(
    labelId,
    sportType,
    rawDetailText,
    rawLapText,
    structuredDetail,
    structuredLap,
  );

  const hasDetailData =
    Boolean(rawDetailText.trim()) ||
    Boolean(rawLapText.trim()) ||
    parsed.laps.length > 0 ||
    Object.keys(parsed.metrics).length > 0;

  if (archiveActive && ownerCtx.userId && hasDetailData) {
    try {
      await upsertActivityDetail(ownerCtx.userId, null, parsed);
    } catch {
      // Do not fail activity response if archive write fails
    }
  }

  const response = NextResponse.json(parsed);
  if (client.wasRefreshed() || ownerCtx.sessionMutated) {
    writeCorosSessionCookies(response, {
      ...client.getSession(),
      userId: ownerCtx.userId,
    });
  }
  return response;
}
