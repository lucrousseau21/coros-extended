import { NextRequest, NextResponse } from "next/server";
import { getOfficialCatalogFallback } from "@/lib/coros/catalog";
import { CorosMcpClient } from "@/lib/coros/mcp-client";
import {
  readCorosSession,
  writeCorosSessionCookies,
} from "@/lib/coros/session";
import { getMessages } from "@/lib/i18n/messages";
import { resolveLocaleFromNextRequest } from "@/lib/i18n/server";

export async function GET(request: NextRequest) {
  const locale = resolveLocaleFromNextRequest(request);
  const apiT = getMessages(locale).api;
  const fallbackCatalog = getOfficialCatalogFallback(locale);

  const refresh = request.nextUrl.searchParams.get("refresh") === "1";
  const session = await readCorosSession();

  if (!session) {
    return NextResponse.json({
      source: "catalog-spec",
      tools: fallbackCatalog,
    });
  }

  try {
    const client = new CorosMcpClient(session);
    const tools = await client.listTools({ forceRefresh: refresh });
    const response = NextResponse.json({
      source: "live-mcp",
      tools,
    });
    if (client.wasRefreshed()) {
      writeCorosSessionCookies(response, client.getSession());
    }
    return response;
  } catch (error) {
    return NextResponse.json({
      source: "catalog-spec",
      tools: fallbackCatalog,
      error:
        error instanceof Error ? error.message : apiT.mcpListFailed,
    });
  }
}
