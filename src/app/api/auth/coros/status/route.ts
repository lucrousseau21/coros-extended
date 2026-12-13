import { NextResponse } from "next/server";
import {
  detectLocalCorosCliToken,
  readCorosSession,
} from "@/lib/coros/session";

export async function GET() {
  const session = await readCorosSession();
  const localCli = session ? null : detectLocalCorosCliToken();

  if (!session) {
    return NextResponse.json({
      connected: false,
      hasLocalCliToken: Boolean(localCli),
      localCliRegion: localCli?.region ?? null,
    });
  }

  return NextResponse.json({
    connected: true,
    region: session.region,
    issuer: session.issuer,
    mcpUrl: session.mcpUrl,
    expiresAtEpoch: session.expiresAtEpoch,
    scope: session.scope,
    hasLocalCliToken: false,
  });
}
