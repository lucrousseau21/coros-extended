import { NextRequest, NextResponse } from "next/server";
import { buildDemoTrainingData } from "@/lib/coros/demo-data";
import { CorosMcpClient } from "@/lib/coros/mcp-client";
import { parseTrainingPlanDetails } from "@/lib/coros/parsers";
import {
  readCorosSession,
  writeCorosSessionCookies,
} from "@/lib/coros/session";
import { getMessages } from "@/lib/i18n/messages";
import { resolveLocaleFromNextRequest } from "@/lib/i18n/server";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ planId: string }> },
) {
  const locale = resolveLocaleFromNextRequest(request);
  const apiT = getMessages(locale).api;

  const { planId } = await context.params;
  const startDay = request.nextUrl.searchParams.get("startDay") || undefined;
  const endDay = request.nextUrl.searchParams.get("endDay") || undefined;

  const session = await readCorosSession();
  if (!session || planId.startsWith("plan-")) {
    const demo = buildDemoTrainingData(locale);
    return NextResponse.json(
      demo.planDetails[planId] ?? {
        planId,
        name: apiT.fallbackPlanName,
        phases: [],
        workouts: [],
      },
    );
  }

  const client = new CorosMcpClient(session);
  const args: Record<string, unknown> = { planId };
  if (startDay) args.startDay = startDay.replace(/-/g, "");
  if (endDay) args.endDay = endDay.replace(/-/g, "");

  const outcome = await client.callTool("queryTrainingPlanDetails", args);
  const details = parseTrainingPlanDetails(
    planId,
    outcome.rawText,
    outcome.structuredContent,
    locale,
  );

  const response = NextResponse.json(details);
  if (client.wasRefreshed()) {
    writeCorosSessionCookies(response, client.getSession());
  }
  return response;
}
