import { NextRequest, NextResponse } from "next/server";
import { OFFICIAL_CATALOG_FALLBACK } from "@/lib/coros/catalog";
import { CorosMcpClient } from "@/lib/coros/mcp-client";
import {
  readCorosSession,
  writeCorosSessionCookies,
} from "@/lib/coros/session";

export async function GET(request: NextRequest) {
  const refresh = request.nextUrl.searchParams.get("refresh") === "1";
  const session = await readCorosSession();

  if (!session) {
    return NextResponse.json({
      source: "catalog-spec",
      tools: OFFICIAL_CATALOG_FALLBACK,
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
      tools: OFFICIAL_CATALOG_FALLBACK,
      error:
        error instanceof Error
          ? error.message
          : "Impossible de lister les outils MCP en direct.",
    });
  }
}
