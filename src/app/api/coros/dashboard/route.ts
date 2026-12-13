import { NextRequest, NextResponse } from "next/server";
import { buildDemoDashboard } from "@/lib/coros/demo-data";
import { CorosMcpClient } from "@/lib/coros/mcp-client";
import { computeBiometricHero } from "@/lib/coros/metrics";
import {
  normalizeDateIso,
  parseDailyHealthData,
  parseDevices,
  parseFitnessAssessment,
  parseHealthCheckTimeSeries,
  parseHeartRateTrend,
  parseMenstruationCycles,
  parseRecoveryStatus,
  parseSleepHrv,
  parseSleepOverview,
  parseSportRecords,
  parseStressLevel,
  parseStressTimeSeries,
  parseTrainingLoadAssessment,
  parseTrainingSchedule,
  parseUserInfo,
} from "@/lib/coros/parsers";
import {
  readCorosSession,
  writeCorosSessionCookies,
} from "@/lib/coros/session";
import type { DashboardPayload } from "@/lib/coros/types";

function toCompactDate(isoDate?: string | null): string | undefined {
  if (!isoDate) return undefined;
  const cleaned = isoDate.replace(/-/g, "");
  return /^\d{8}$/.test(cleaned) ? cleaned : undefined;
}

export async function GET(request: NextRequest) {
  const daysParam = Number.parseInt(
    request.nextUrl.searchParams.get("days") || "14",
    10,
  );
  const days = Number.isFinite(daysParam)
    ? Math.max(1, Math.min(30, daysParam))
    : 14;
  const hrvDaysWindow = Math.min(7, days);
  const requestedDate = normalizeDateIso(
    request.nextUrl.searchParams.get("date") || new Date().toISOString().slice(0, 10),
  );
  const forceDemo = request.nextUrl.searchParams.get("demo") === "1";
  const forceRefresh = request.nextUrl.searchParams.get("refresh") === "1";

  const session = forceDemo ? null : await readCorosSession();
  if (!session) {
    return NextResponse.json(buildDemoDashboard(requestedDate));
  }

  const client = new CorosMcpClient(session);
  const compactEnd = toCompactDate(requestedDate);
  const startDt = new Date(`${requestedDate}T12:00:00Z`);
  startDt.setUTCDate(startDt.getUTCDate() - (days - 1));
  const compactStart = startDt.toISOString().slice(0, 10).replace(/-/g, "");

  const actStartDt = new Date(`${requestedDate}T12:00:00Z`);
  actStartDt.setUTCDate(actStartDt.getUTCDate() - 30);
  const compactActivityStart = actStartDt.toISOString().slice(0, 10).replace(/-/g, "");

  const toolCalls = {
    recovery: () => client.callTool("queryRecoveryStatus", {}, { forceRefresh }),
    sleep: () =>
      client.callTool(
        "querySleepOverview",
        compactEnd ? { startDate: compactStart, endDate: compactEnd } : { days },
        { forceRefresh },
      ),
    hrv: () =>
      client.callTool(
        "querySleepHrv",
        { days: hrvDaysWindow },
        { forceRefresh },
      ),
    restingHr: () =>
      client.callTool("queryRestingHeartRate", { days }, { forceRefresh }),
    avgHr: () =>
      client.callTool(
        "queryAvgHeartRate",
        compactEnd ? { startDate: compactStart, endDate: compactEnd } : { days },
        { forceRefresh },
      ),
    stressLevel: () =>
      client.callTool("queryStressLevel", { days }, { forceRefresh }),
    stressSeries: () =>
      client.callTool(
        "queryStressTimeSeries",
        { days: Math.min(3, days) },
        { forceRefresh },
      ),
    healthCheck: () =>
      client.callTool(
        "queryHealthCheckTimeSeries",
        { days: 7 },
        { forceRefresh },
      ),
    dailyHealth: () =>
      client.callTool("queryDailyHealthData", { days }, { forceRefresh }),
    menstruation: () =>
      client.callTool("queryMenstruationCycles", {}, { forceRefresh }),
    trainingLoad: () =>
      client.callTool("queryTrainingLoadAssessment", { days }, { forceRefresh }),
    fitness: () =>
      client.callTool("queryFitnessAssessmentOverview", {}, { forceRefresh }),
    activities: () =>
      client.callTool(
        "querySportRecords",
        compactEnd
          ? { startDate: compactActivityStart, endDate: compactEnd, limit: 40 }
          : { limit: 40 },
        { forceRefresh },
      ),
    schedule: () =>
      client.callTool("queryTrainingSchedule", {}, { forceRefresh }),
    userInfo: () => client.callTool("queryUserInfo", {}, { forceRefresh }),
    devices: () => client.callTool("queryDevices", {}, { forceRefresh }),
  };

  const keys = Object.keys(toolCalls) as Array<keyof typeof toolCalls>;
  const settled = await Promise.allSettled(keys.map((k) => toolCalls[k]()));

  const rawResponses: Record<string, string> = {};
  const structuredMap: Record<string, unknown> = {};
  const toolErrors: Record<string, string> = {};

  keys.forEach((key, idx) => {
    const res = settled[idx];
    if (res.status === "fulfilled") {
      if (res.value.isError) {
        toolErrors[key] = res.value.rawText || "Erreur outil COROS";
      } else {
        rawResponses[key] = res.value.rawText;
        structuredMap[key] = res.value.structuredContent;
      }
    } else {
      toolErrors[key] =
        res.reason instanceof Error ? res.reason.message : "Appel échoué";
    }
  });

  // If every single tool failed with 401/auth, inform client cleanly
  const authFailures = Object.values(toolErrors).filter((e) =>
    /401|unauthorized|expired/i.test(e),
  ).length;
  if (Object.keys(rawResponses).length === 0 && authFailures > 0) {
    return NextResponse.json(
      { error: "Session COROS expirée. Veuillez vous reconnecter." },
      { status: 401 },
    );
  }

  const sleepDays = parseSleepOverview(
    rawResponses.sleep || "",
    structuredMap.sleep,
  );
  const hrvDays = parseSleepHrv(rawResponses.hrv || "", structuredMap.hrv);
  const restingHrDays = parseHeartRateTrend(
    rawResponses.restingHr || "",
    structuredMap.restingHr,
  );
  const avgHrDays = parseHeartRateTrend(
    rawResponses.avgHr || "",
    structuredMap.avgHr,
  );
  const stressDays = parseStressLevel(
    rawResponses.stressLevel || "",
    structuredMap.stressLevel,
  );
  const stressTimeline = parseStressTimeSeries(
    rawResponses.stressSeries || "",
    structuredMap.stressSeries,
  );
  const healthCheck = parseHealthCheckTimeSeries(
    rawResponses.healthCheck || "",
    structuredMap.healthCheck,
  );
  const dailyHealth = parseDailyHealthData(
    rawResponses.dailyHealth || "",
    structuredMap.dailyHealth,
  );
  const recoveryStatus = parseRecoveryStatus(
    rawResponses.recovery || "",
    structuredMap.recovery,
  );
  const menstruation = parseMenstruationCycles(
    rawResponses.menstruation || "",
    structuredMap.menstruation,
  );
  const trainingLoad = parseTrainingLoadAssessment(
    rawResponses.trainingLoad || "",
    structuredMap.trainingLoad,
  );
  const fitnessAssessment = parseFitnessAssessment(
    rawResponses.fitness || "",
    structuredMap.fitness,
  );
  const activities = parseSportRecords(
    rawResponses.activities || "",
    structuredMap.activities,
  );
  const schedule = parseTrainingSchedule(
    rawResponses.schedule || "",
    structuredMap.schedule,
  );
  const userProfile = parseUserInfo(
    rawResponses.userInfo || "",
    structuredMap.userInfo,
  );
  const devices = parseDevices(
    rawResponses.devices || "",
    structuredMap.devices,
  );

  const hero = computeBiometricHero({
    selectedDate: requestedDate,
    sleepDays,
    hrvDays,
    restingHrDays,
    avgHrDays,
    stressDays,
    dailyHealth,
    recoveryStatus,
    healthCheck,
    trainingLoad,
    activities,
  });

  const payload: DashboardPayload = {
    source: "coros",
    region: session.region,
    syncedAt: new Date().toISOString(),
    selectedDate: requestedDate,
    hero,
    sleepDays,
    hrvDays,
    restingHrDays,
    avgHrDays,
    stressDays,
    stressTimeline,
    healthCheck,
    dailyHealth,
    recoveryStatus,
    menstruation,
    trainingLoad,
    fitnessAssessment,
    activities,
    schedule,
    userProfile,
    devices,
    toolErrors,
    rawResponses,
  };

  const response = NextResponse.json(payload);
  if (client.wasRefreshed()) {
    writeCorosSessionCookies(response, client.getSession());
  }
  return response;
}
