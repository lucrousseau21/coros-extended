import { NextRequest, NextResponse } from "next/server";
import { normalizeRegion } from "@/lib/coros/oauth";
import {
  detectLocalCorosCliToken,
  writeCorosSessionCookies,
} from "@/lib/coros/session";

export async function POST(request: NextRequest) {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      { error: "Import local désactivé en production." },
      { status: 403 },
    );
  }

  const body = (await request.json().catch(() => ({}))) as {
    region?: string;
  };
  const preferred = body.region ? normalizeRegion(body.region) : undefined;
  const match = detectLocalCorosCliToken(preferred);

  if (!match) {
    return NextResponse.json(
      {
        error:
          "Aucun jeton local trouvé dans ~/.coros-mcp-skill-gateway/. Connectez-vous via OAuth ou via `npx coros-mcp`.",
      },
      { status: 404 },
    );
  }

  const response = NextResponse.json({
    connected: true,
    region: match.region,
    issuer: match.session.issuer,
  });
  writeCorosSessionCookies(response, match.session);
  return response;
}
