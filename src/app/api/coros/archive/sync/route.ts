import { NextRequest, NextResponse } from "next/server";
import { shiftIsoDate } from "@/lib/coros/archive-merge";
import { CorosMcpClient } from "@/lib/coros/mcp-client";
import { resolveOwnerContext } from "@/lib/coros/owner";
import {
  parseDailyHealthData,
  parseDevices,
  parseFitnessAssessment,
  parseHealthCheckTimeSeries,
  parseHeartRateTrend,
  parseRecoveryStatus,
  parseSleepHrv,
  parseSleepOverview,
  parseSportRecords,
  parseStressLevel,
  parseStressTimeSeries,
  parseTrainingLoadAssessment,
  parseUserInfo,
} from "@/lib/coros/parsers";
import {
  readCorosSession,
  writeCorosSessionCookies,
} from "@/lib/coros/session";
import {
  getArchiveStats,
  recordSyncRun,
  saveParsedCorosBatchToArchive,
} from "@/lib/db/owner-archive";

function isValidIsoDate(value?: string | null): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const dt = new Date(`${value}T12:00:00Z`);
  return !Number.isNaN(dt.getTime()) && dt.toISOString().slice(0, 10) === value;
}

function daysBetweenInclusive(startDate: string, endDate: string): number {
  const start = new Date(`${startDate}T12:00:00Z`).getTime();
  const end = new Date(`${endDate}T12:00:00Z`).getTime();
  return Math.floor((end - start) / (24 * 60 * 60 * 1000)) + 1;
}

export async function POST(request: NextRequest) {
  const session = await readCorosSession();
  if (!session) {
    return NextResponse.json(
      { error: "Authentification COROS requise." },
      { status: 401 },
    );
  }

  const client = new CorosMcpClient(session);
  const ownerCtx = await resolveOwnerContext(session, client);

  if (!ownerCtx.isOwner || !ownerCtx.userId) {
    return NextResponse.json(
      { error: "Accès réservé au propriétaire du site." },
      { status: 403 },
    );
  }

  if (!ownerCtx.archiveReady) {
    return NextResponse.json(
      {
        error: "Base Neon PostgreSQL ou clé de chiffrement non configurée.",
        missingConfig: ownerCtx.missingArchiveConfig,
      },
      { status: 503 },
    );
  }

  const body = (await request.json().catch(() => ({}))) as {
    mode?: "recent" | "backfill";
    startDate?: string;
    endDate?: string;
  };

  const mode = body.mode === "backfill" ? "backfill" : "recent";
  const todayIso = new Date().toISOString().slice(0, 10);

  let startDate: string;
  let endDate: string;

  if (mode === "backfill") {
    if (!isValidIsoDate(body.startDate) || !isValidIsoDate(body.endDate)) {
      return NextResponse.json(
        { error: "startDate et endDate valides (YYYY-MM-DD) requises en mode backfill." },
        { status: 400 },
      );
    }
    startDate = body.startDate;
    endDate = body.endDate;
  } else {
    endDate = isValidIsoDate(body.endDate) ? body.endDate : todayIso;
    startDate = isValidIsoDate(body.startDate)
      ? body.startDate
      : shiftIsoDate(endDate, -13);
  }

  if (startDate > endDate) {
    return NextResponse.json(
      { error: "startDate doit être antérieure ou égale à endDate." },
      { status: 400 },
    );
  }

  const spanDays = daysBetweenInclusive(startDate, endDate);
  if (spanDays > 31) {
    return NextResponse.json(
      {
        error:
          "Chaque tranche de synchronisation est limitée à 31 jours pour rester compatible Vercel.",
      },
      { status: 400 },
    );
  }

  const compactStart = startDate.replace(/-/g, "");
  const compactEnd = endDate.replace(/-/g, "");
  const actStart = shiftIsoDate(endDate, -29).replace(/-/g, "");

  const toolCalls: Record<
    string,
    () => ReturnType<CorosMcpClient["callTool"]>
  > =
    mode === "backfill"
      ? {
          sleep: () =>
            client.callTool(
              "querySleepOverview",
              { startDate: compactStart, endDate: compactEnd },
              { forceRefresh: true },
            ),
          hrv: () =>
            client.callTool(
              "querySleepHrv",
              { startDate: compactStart, endDate: compactEnd },
              { forceRefresh: true },
            ),
          restingHr: () =>
            client.callTool(
              "queryRestingHeartRate",
              { startDate: compactStart, endDate: compactEnd },
              { forceRefresh: true },
            ),
          avgHr: () =>
            client.callTool(
              "queryAvgHeartRate",
              { startDate: compactStart, endDate: compactEnd },
              { forceRefresh: true },
            ),
          stressLevel: () =>
            client.callTool(
              "queryStressLevel",
              { startDate: compactStart, endDate: compactEnd },
              { forceRefresh: true },
            ),
          dailyHealth: () =>
            client.callTool(
              "queryDailyHealthData",
              { startDate: compactStart, endDate: compactEnd },
              { forceRefresh: true },
            ),
          trainingLoad: () =>
            client.callTool(
              "queryTrainingLoadAssessment",
              { startDate: compactStart, endDate: compactEnd },
              { forceRefresh: true },
            ),
          activities: () =>
            client.callTool(
              "querySportRecords",
              { startDate: compactStart, endDate: compactEnd, limit: 80 },
              { forceRefresh: true },
            ),
        }
      : {
          recovery: () =>
            client.callTool("queryRecoveryStatus", {}, { forceRefresh: true }),
          sleep: () =>
            client.callTool(
              "querySleepOverview",
              { startDate: compactStart, endDate: compactEnd },
              { forceRefresh: true },
            ),
          hrv: () =>
            client.callTool(
              "querySleepHrv",
              { days: Math.min(7, spanDays) },
              { forceRefresh: true },
            ),
          restingHr: () =>
            client.callTool(
              "queryRestingHeartRate",
              { days: Math.max(30, spanDays) },
              { forceRefresh: true },
            ),
          avgHr: () =>
            client.callTool(
              "queryAvgHeartRate",
              { startDate: compactStart, endDate: compactEnd },
              { forceRefresh: true },
            ),
          stressLevel: () =>
            client.callTool(
              "queryStressLevel",
              { days: spanDays },
              { forceRefresh: true },
            ),
          stressSeries: () =>
            client.callTool(
              "queryStressTimeSeries",
              { days: Math.min(3, spanDays) },
              { forceRefresh: true },
            ),
          healthCheck: () =>
            client.callTool(
              "queryHealthCheckTimeSeries",
              { days: 7 },
              { forceRefresh: true },
            ),
          dailyHealth: () =>
            client.callTool(
              "queryDailyHealthData",
              { days: spanDays },
              { forceRefresh: true },
            ),
          trainingLoad: () =>
            client.callTool(
              "queryTrainingLoadAssessment",
              { days: spanDays },
              { forceRefresh: true },
            ),
          fitness: () =>
            client.callTool(
              "queryFitnessAssessmentOverview",
              {},
              { forceRefresh: true },
            ),
          activities: () =>
            client.callTool(
              "querySportRecords",
              { startDate: actStart, endDate: compactEnd, limit: 60 },
              { forceRefresh: true },
            ),
          userInfo: () =>
            client.callTool("queryUserInfo", {}, { forceRefresh: true }),
          devices: () =>
            client.callTool("queryDevices", {}, { forceRefresh: true }),
        };

  const keys = Object.keys(toolCalls);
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

  const sleepDays = parseSleepOverview(
    rawResponses.sleep || "",
    structuredMap.sleep,
  );
  const hrvDays = parseSleepHrv(rawResponses.hrv || "", structuredMap.hrv);
  let restingHrDays = parseHeartRateTrend(
    rawResponses.restingHr || "",
    structuredMap.restingHr,
  );
  if (mode === "backfill" && restingHrDays.length === 0) {
    const daysFromToday = Math.min(
      90,
      Math.max(30, daysBetweenInclusive(startDate, todayIso)),
    );
    try {
      const fallbackRes = await client.callTool(
        "queryRestingHeartRate",
        { days: daysFromToday },
        { forceRefresh: true },
      );
      if (!fallbackRes.isError) {
        restingHrDays = parseHeartRateTrend(
          fallbackRes.rawText,
          fallbackRes.structuredContent,
        );
        delete toolErrors.restingHr;
      }
    } catch {
      // Keep original error if fallback also fails
    }
  }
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
  const userProfile = parseUserInfo(
    rawResponses.userInfo || "",
    structuredMap.userInfo,
  );
  const devices = parseDevices(
    rawResponses.devices || "",
    structuredMap.devices,
  );

  try {
    const saved = await saveParsedCorosBatchToArchive(ownerCtx.userId, {
      sleepDays,
      hrvDays,
      restingHrDays,
      avgHrDays,
      stressDays,
      dailyHealth,
      trainingLoad,
      recoveryStatus,
      healthCheck,
      stressTimeline,
      activities,
      fitnessAssessment,
      userProfile,
      devices,
      selectedDate: mode === "recent" ? endDate : undefined,
      snapshotDate: endDate,
    });

    const firstError = Object.entries(toolErrors)[0]
      ? `${Object.entries(toolErrors)[0][0]}: ${Object.entries(toolErrors)[0][1]}`
      : null;

    await recordSyncRun(ownerCtx.userId, {
      oldestDate: saved.oldestDate ?? (mode === "backfill" ? startDate : undefined),
      newestDate: saved.newestDate ?? endDate,
      incrementChunks: true,
      lastError: firstError,
    });

    const stats = await getArchiveStats(ownerCtx.userId);
    const response = NextResponse.json({
      ok: true,
      mode,
      startDate,
      endDate,
      saved,
      toolErrors,
      stats,
    });

    if (client.wasRefreshed() || ownerCtx.sessionMutated) {
      const mergedSession = {
        ...client.getSession(),
        userId: ownerCtx.userId,
      };
      writeCorosSessionCookies(response, mergedSession);
    }
    return response;
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Erreur lors de l'enregistrement dans Neon PostgreSQL.",
      },
      { status: 500 },
    );
  }
}
