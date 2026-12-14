import { NextRequest, NextResponse } from "next/server";
import { buildDemoTrainingData } from "@/lib/coros/demo-data";
import { CorosMcpClient } from "@/lib/coros/mcp-client";
import {
  readCorosSession,
  writeCorosSessionCookies,
} from "@/lib/coros/session";
import { getMessages } from "@/lib/i18n/messages";
import { resolveLocaleFromNextRequest } from "@/lib/i18n/server";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ workoutId: string }> },
) {
  const locale = resolveLocaleFromNextRequest(request);
  const apiT = getMessages(locale).api;

  const { workoutId } = await context.params;
  const date = request.nextUrl.searchParams.get("date");
  const idInPlan = request.nextUrl.searchParams.get("idInPlan");

  const session = await readCorosSession();
  if (!session || workoutId.startsWith("wo-") || workoutId.startsWith("sched-")) {
    const demo = buildDemoTrainingData(locale);
    const match = demo.library.find((w) => w.workoutId === workoutId);
    return NextResponse.json({
      workoutId,
      name: match?.name || apiT.fallbackWorkoutName,
      rawText: match?.description || apiT.fallbackWorkoutDesc,
      editable: true,
    });
  }

  const client = new CorosMcpClient(session);
  const outcome =
    date && idInPlan
      ? await client.callTool("queryScheduledWorkoutDetails", {
          date: date.replace(/-/g, ""),
          idInPlan,
        })
      : await client.callTool("queryWorkoutDetails", { workoutId });

  const response = NextResponse.json({
    workoutId,
    rawText: outcome.rawText,
    structuredContent: outcome.structuredContent,
    isError: outcome.isError,
  });
  if (client.wasRefreshed()) {
    writeCorosSessionCookies(response, client.getSession());
  }
  return response;
}
