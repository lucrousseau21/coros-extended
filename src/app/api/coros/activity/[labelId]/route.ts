import { NextRequest, NextResponse } from "next/server";
import { buildDemoActivityDetail } from "@/lib/coros/demo-data";
import { CorosMcpClient } from "@/lib/coros/mcp-client";
import { parseActivityDetail } from "@/lib/coros/parsers";
import {
  readCorosSession,
  writeCorosSessionCookies,
} from "@/lib/coros/session";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ labelId: string }> },
) {
  const { labelId } = await context.params;
  const sportType = Number.parseInt(
    request.nextUrl.searchParams.get("sportType") || "100",
    10,
  );
  const forceDemo = request.nextUrl.searchParams.get("demo") === "1";
  const session = forceDemo ? null : await readCorosSession();

  if (!session || labelId.startsWith("demo-")) {
    return NextResponse.json(buildDemoActivityDetail(labelId, sportType));
  }

  const client = new CorosMcpClient(session);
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

  const response = NextResponse.json(parsed);
  if (client.wasRefreshed()) {
    writeCorosSessionCookies(response, client.getSession());
  }
  return response;
}
