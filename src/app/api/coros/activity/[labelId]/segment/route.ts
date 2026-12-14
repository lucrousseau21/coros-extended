import { NextRequest, NextResponse } from "next/server";
import { CorosMcpClient } from "@/lib/coros/mcp-client";
import {
  readCorosSession,
  writeCorosSessionCookies,
} from "@/lib/coros/session";
import { formatMessage, getMessages } from "@/lib/i18n/messages";
import { resolveLocaleFromNextRequest } from "@/lib/i18n/server";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ labelId: string }> },
) {
  const locale = resolveLocaleFromNextRequest(request);
  const apiT = getMessages(locale).api;

  const { labelId } = await context.params;
  const body = (await request.json().catch(() => ({}))) as {
    sportType?: number;
    startTimestamp?: number;
    endTimestamp?: number;
  };
  const sportType = Number(body.sportType ?? 100);
  const startTimestamp = Number(body.startTimestamp ?? 0);
  const endTimestamp = Number(body.endTimestamp ?? 0);

  const session = await readCorosSession();
  if (!session || labelId.startsWith("demo-")) {
    const minutes = Math.max(
      1,
      Math.round((endTimestamp - startTimestamp) / 60) || 10,
    );
    return NextResponse.json({
      demo: true,
      summary: formatMessage(apiT.demoSegmentSummary, { minutes }),
    });
  }

  const client = new CorosMcpClient(session);
  const outcome = await client.callTool("queryCustomActivityLapData", {
    labelId,
    sportType,
    startTimestamp,
    endTimestamp,
  });

  const response = NextResponse.json({
    rawText: outcome.rawText,
    structuredContent: outcome.structuredContent,
    isError: outcome.isError,
  });
  if (client.wasRefreshed()) {
    writeCorosSessionCookies(response, client.getSession());
  }
  return response;
}
