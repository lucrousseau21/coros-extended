import { NextRequest, NextResponse } from "next/server";
import { CorosMcpClient } from "@/lib/coros/mcp-client";
import {
  readCorosSession,
  writeCorosSessionCookies,
} from "@/lib/coros/session";
import { getMessages } from "@/lib/i18n/messages";
import { resolveLocaleFromNextRequest } from "@/lib/i18n/server";

export async function POST(request: NextRequest) {
  const locale = resolveLocaleFromNextRequest(request);
  const apiT = getMessages(locale).api;

  const body = (await request.json().catch(() => ({}))) as {
    tool?: string;
    arguments?: Record<string, unknown>;
  };

  if (!body.tool || typeof body.tool !== "string") {
    return NextResponse.json({ error: apiT.toolNameRequired }, { status: 400 });
  }

  const session = await readCorosSession();
  if (!session) {
    return NextResponse.json(
      { error: apiT.mcpAuthRequired },
      { status: 401 },
    );
  }

  try {
    const client = new CorosMcpClient(session);
    const outcome = await client.callTool(body.tool, body.arguments ?? {}, {
      forceRefresh: true,
    });
    const response = NextResponse.json(outcome);
    if (client.wasRefreshed()) {
      writeCorosSessionCookies(response, client.getSession());
    }
    return response;
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : apiT.mcpCallFailed,
      },
      { status: 500 },
    );
  }
}
