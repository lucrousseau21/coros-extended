import { NextRequest, NextResponse } from "next/server";
import { CorosMcpClient } from "@/lib/coros/mcp-client";
import { parseFitDownloadUrls } from "@/lib/coros/parsers";
import {
  readCorosSession,
  writeCorosSessionCookies,
} from "@/lib/coros/session";
import { getMessages } from "@/lib/i18n/messages";
import { resolveLocaleFromNextRequest } from "@/lib/i18n/server";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ labelId: string }> },
) {
  const locale = resolveLocaleFromNextRequest(request);
  const apiT = getMessages(locale).api;

  const { labelId } = await context.params;
  const sportType = Number.parseInt(
    request.nextUrl.searchParams.get("sportType") || "100",
    10,
  );
  const session = await readCorosSession();

  if (!session || labelId.startsWith("demo-")) {
    return NextResponse.json({
      demo: true,
      files: [],
      note: apiT.demoFitNote,
    });
  }

  const client = new CorosMcpClient(session);
  const outcome = await client.callTool("queryActivityFitFileDownloadUrls", {
    labelId,
    sportType,
    limit: 1,
  });

  const files = parseFitDownloadUrls(
    outcome.rawText,
    outcome.structuredContent,
  );

  const response = NextResponse.json({
    files,
    rawText: outcome.rawText,
    isError: outcome.isError,
  });
  if (client.wasRefreshed()) {
    writeCorosSessionCookies(response, client.getSession());
  }
  return response;
}
