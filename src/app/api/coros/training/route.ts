import { NextRequest, NextResponse } from "next/server";
import {
  buildDemoDashboard,
  buildDemoTrainingData,
} from "@/lib/coros/demo-data";
import { CorosMcpClient } from "@/lib/coros/mcp-client";
import {
  parseTrainingPlanLibrary,
  parseTrainingSchedule,
  parseWorkoutLibrary,
} from "@/lib/coros/parsers";
import {
  readCorosSession,
  writeCorosSessionCookies,
} from "@/lib/coros/session";

export async function GET(request: NextRequest) {
  const startDate = request.nextUrl.searchParams.get("startDate") || undefined;
  const endDate = request.nextUrl.searchParams.get("endDate") || undefined;
  const forceRefresh = request.nextUrl.searchParams.get("refresh") === "1";

  const session = await readCorosSession();
  if (!session) {
    const demoDash = buildDemoDashboard();
    const demoTrain = buildDemoTrainingData();
    return NextResponse.json({
      source: "demo",
      schedule: demoDash.schedule,
      plans: demoTrain.plans,
      library: demoTrain.library,
    });
  }

  const client = new CorosMcpClient(session);
  const scheduleArgs: Record<string, unknown> = {};
  if (startDate) scheduleArgs.startDate = startDate.replace(/-/g, "");
  if (endDate) scheduleArgs.endDate = endDate.replace(/-/g, "");

  const [schedRes, plansRes, libRes] = await Promise.allSettled([
    client.callTool("queryTrainingSchedule", scheduleArgs, { forceRefresh }),
    client.callTool(
      "queryTrainingPlanLibrary",
      { statusList: [0, 1, 2] },
      { forceRefresh },
    ),
    client.callTool("queryWorkoutLibrary", {}, { forceRefresh }),
  ]);

  const schedule =
    schedRes.status === "fulfilled" && !schedRes.value.isError
      ? parseTrainingSchedule(
          schedRes.value.rawText,
          schedRes.value.structuredContent,
        )
      : [];
  const plans =
    plansRes.status === "fulfilled" && !plansRes.value.isError
      ? parseTrainingPlanLibrary(
          plansRes.value.rawText,
          plansRes.value.structuredContent,
        )
      : [];
  const library =
    libRes.status === "fulfilled" && !libRes.value.isError
      ? parseWorkoutLibrary(
          libRes.value.rawText,
          libRes.value.structuredContent,
        )
      : [];

  const response = NextResponse.json({
    source: "coros",
    schedule,
    plans,
    library,
    raw: {
      schedule: schedRes.status === "fulfilled" ? schedRes.value.rawText : "",
      plans: plansRes.status === "fulfilled" ? plansRes.value.rawText : "",
      library: libRes.status === "fulfilled" ? libRes.value.rawText : "",
    },
  });

  if (client.wasRefreshed()) {
    writeCorosSessionCookies(response, client.getSession());
  }
  return response;
}
