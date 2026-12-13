import { NextRequest, NextResponse } from "next/server";
import { CorosMcpClient } from "@/lib/coros/mcp-client";
import {
  readCorosSession,
  writeCorosSessionCookies,
} from "@/lib/coros/session";

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as {
    fileName?: string;
    fileContent?: string;
    routeType?: number;
    routeName?: string;
  };

  if (!body.fileName || !body.fileContent) {
    return NextResponse.json(
      { error: "Fichier GPX ou KML requis." },
      { status: 400 },
    );
  }

  if (!/\.(gpx|kml)$/i.test(body.fileName)) {
    return NextResponse.json(
      { error: "Seuls les fichiers .gpx et .kml sont acceptés." },
      { status: 400 },
    );
  }

  const session = await readCorosSession();
  if (!session) {
    return NextResponse.json(
      {
        error:
          "Mode Démo actif. Connectez votre compte COROS pour envoyer ce parcours directement vers l'application COROS.",
      },
      { status: 401 },
    );
  }

  const client = new CorosMcpClient(session);
  const args: Record<string, unknown> = {
    fileName: body.fileName,
    fileContent: body.fileContent,
    routeType: Number(body.routeType ?? 2),
  };
  if (body.routeName?.trim()) {
    args.routeName = body.routeName.trim().slice(0, 95);
  }

  const outcome = await client.callTool("uploadRouteFile", args);
  const response = NextResponse.json(
    {
      ok: !outcome.isError,
      rawText: outcome.rawText,
      structuredContent: outcome.structuredContent,
    },
    { status: outcome.isError ? 422 : 200 },
  );

  if (client.wasRefreshed()) {
    writeCorosSessionCookies(response, client.getSession());
  }
  return response;
}
