import { NextResponse } from "next/server";
import { clearMcpCacheForSession } from "@/lib/coros/mcp-client";
import {
  clearCorosSessionCookies,
  readCorosSession,
} from "@/lib/coros/session";

export async function POST() {
  const session = await readCorosSession();
  if (session) {
    clearMcpCacheForSession(session);
  }
  const response = NextResponse.json({ ok: true });
  clearCorosSessionCookies(response);
  return response;
}
