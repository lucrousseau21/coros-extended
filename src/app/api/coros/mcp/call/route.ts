import { NextRequest, NextResponse } from "next/server";
import { CorosMcpClient } from "@/lib/coros/mcp-client";
import {
  readCorosSession,
  writeCorosSessionCookies,
} from "@/lib/coros/session";

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as {
    tool?: string;
    arguments?: Record<string, unknown>;
  };

  if (!body.tool || typeof body.tool !== "string") {
    return NextResponse.json({ error: "Nom d'outil requis." }, { status: 400 });
  }

  const session = await readCorosSession();
  if (!session) {
    return NextResponse.json(
      {
        error:
          "Connectez d'abord votre compte COROS pour exécuter un appel MCP en direct.",
      },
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
        error:
          error instanceof Error ? error.message : "Erreur lors de l'appel MCP.",
      },
      { status: 500 },
    );
  }
}
