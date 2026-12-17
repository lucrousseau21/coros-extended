import { NextRequest, NextResponse } from "next/server";
import {
  mergeDashboardWithArchive,
  shiftIsoDate,
} from "@/lib/coros/archive-merge";
import { buildDemoDashboard } from "@/lib/coros/demo-data";
import { CorosMcpClient } from "@/lib/coros/mcp-client";
import {
  computeBiometricHero,
  computeDailyStressSeries,
} from "@/lib/coros/metrics";
import { resolveOwnerContext } from "@/lib/coros/owner";
import {
  localizeRaceDistance,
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
  resolveSportName,
} from "@/lib/coros/parsers";
import {
  readCorosSession,
  writeCorosSessionCookies,
} from "@/lib/coros/session";
import type {
  ArchivedDailyRecord,
  CorosDevice,
  DashboardArchiveMeta,
  DashboardPayload,
  FitnessAssessment,
  SportActivity,
  StressDay,
  TrainingLoadAssessment,
  UserProfile,
} from "@/lib/coros/types";
import {
  getArchiveStats,
  readArchiveRange,
  recordSyncRun,
  saveParsedCorosBatchToArchive,
} from "@/lib/db/owner-archive";
import { getMessages } from "@/lib/i18n/messages";
import { resolveLocaleFromNextRequest } from "@/lib/i18n/server";

function toCompactDate(isoDate?: string | null): string | undefined {
  if (!isoDate) return undefined;
  const cleaned = isoDate.replace(/-/g, "");
  return /^\d{8}$/.test(cleaned) ? cleaned : undefined;
}

export async function GET(request: NextRequest) {
  const locale = resolveLocaleFromNextRequest(request);
  const apiT = getMessages(locale).api;

  const requestedDate = normalizeDateIso(
    request.nextUrl.searchParams.get("date") ||
      new Date().toISOString().slice(0, 10),
  );
  const forceDemo = request.nextUrl.searchParams.get("demo") === "1";
  const forceRefresh = request.nextUrl.searchParams.get("refresh") === "1";

  const daysParam = Number.parseInt(
    request.nextUrl.searchParams.get("days") || "14",
    10,
  );

  const session = forceDemo ? null : await readCorosSession();
  if (!session) {
    const demoDays = Number.isFinite(daysParam)
      ? Math.max(1, Math.min(365, daysParam))
      : 14;
    return NextResponse.json(
      buildDemoDashboard(requestedDate, locale, demoDays),
    );
  }

  const client = new CorosMcpClient(session);
  const ownerCtx = await resolveOwnerContext(session, client);
  const archiveActive =
    ownerCtx.isOwner && ownerCtx.archiveReady && Boolean(ownerCtx.userId);

  const maxDays = archiveActive ? 365 : 30;
  const days = Number.isFinite(daysParam)
    ? Math.max(1, Math.min(maxDays, daysParam))
    : 14;

  const windowStart = shiftIsoDate(requestedDate, -(days - 1));
  const thirtyDaysBeforeRequested = shiftIsoDate(requestedDate, -30);
  const activityWindowStart =
    windowStart < thirtyDaysBeforeRequested
      ? windowStart
      : thirtyDaysBeforeRequested;

  let archivedDailyRecords: ArchivedDailyRecord[] = [];
  let archivedActivities: SportActivity[] = [];
  let archivedSnapshots: {
    fitness?: FitnessAssessment | null;
    profile?: UserProfile | null;
    devices?: CorosDevice[];
    trainingLoadMeta?: Partial<TrainingLoadAssessment> | null;
  } = {};
  let archiveWarning: string | undefined;

  if (archiveActive && ownerCtx.userId) {
    try {
      const archived = await readArchiveRange(
        ownerCtx.userId,
        windowStart,
        requestedDate,
        activityWindowStart,
      );
      archivedDailyRecords = archived.dailyRecords;
      archivedActivities = archived.activities;
      archivedSnapshots = archived.snapshots;
    } catch (err) {
      archiveWarning =
        err instanceof Error ? err.message : apiT.archiveReadUnavailable;
    }
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  const recentCutoff = shiftIsoDate(todayIso, -14);
  const isRecentDate = requestedDate >= recentCutoff;
  const hasArchivedDay = archivedDailyRecords.some(
    (r) => r.date === requestedDate,
  );
  const shouldFetchLive =
    !archiveActive ||
    forceRefresh ||
    isRecentDate ||
    !hasArchivedDay ||
    Boolean(archiveWarning);

  const mcpDays = archiveActive ? Math.min(days, 14) : Math.min(days, 30);
  const hrvDaysWindow = Math.min(7, mcpDays);
  const compactEnd = toCompactDate(requestedDate);
  const compactStart = toCompactDate(shiftIsoDate(requestedDate, -(mcpDays - 1)));
  const compactActivityStart = toCompactDate(thirtyDaysBeforeRequested);

  const rawResponses: Record<string, string> = {};
  const structuredMap: Record<string, unknown> = {};
  const toolErrors: Record<string, string> = {};

  if (shouldFetchLive) {
    const toolCalls = {
      recovery: () =>
        client.callTool("queryRecoveryStatus", {}, { forceRefresh }),
      sleep: () =>
        client.callTool(
          "querySleepOverview",
          compactEnd
            ? { startDate: compactStart, endDate: compactEnd }
            : { days: mcpDays },
          { forceRefresh },
        ),
      hrv: () =>
        client.callTool(
          "querySleepHrv",
          { days: hrvDaysWindow },
          { forceRefresh },
        ),
      restingHr: () =>
        client.callTool(
          "queryRestingHeartRate",
          { days: mcpDays },
          { forceRefresh },
        ),
      avgHr: () =>
        client.callTool(
          "queryAvgHeartRate",
          compactEnd
            ? { startDate: compactStart, endDate: compactEnd }
            : { days: mcpDays },
          { forceRefresh },
        ),
      stressLevel: () =>
        client.callTool(
          "queryStressLevel",
          requestedDate < todayIso && compactEnd
            ? { startDate: compactStart, endDate: compactEnd }
            : { days: mcpDays },
          { forceRefresh },
        ),
      stressSeries: () =>
        client.callTool(
          "queryStressTimeSeries",
          { days: Math.min(3, mcpDays) },
          { forceRefresh },
        ),
      healthCheck: () =>
        client.callTool(
          "queryHealthCheckTimeSeries",
          { days: 7 },
          { forceRefresh },
        ),
      dailyHealth: () =>
        client.callTool(
          "queryDailyHealthData",
          requestedDate < todayIso && compactEnd
            ? { startDate: compactStart, endDate: compactEnd }
            : { days: mcpDays },
          { forceRefresh },
        ),
      menstruation: () =>
        client.callTool("queryMenstruationCycles", {}, { forceRefresh }),
      trainingLoad: () =>
        client.callTool(
          "queryTrainingLoadAssessment",
          { days: mcpDays },
          { forceRefresh },
        ),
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

    keys.forEach((key, idx) => {
      const res = settled[idx];
      if (res.status === "fulfilled") {
        if (res.value.isError) {
          toolErrors[key] = res.value.rawText || apiT.corosToolError;
        } else {
          rawResponses[key] = res.value.rawText;
          structuredMap[key] = res.value.structuredContent;
        }
      } else {
        toolErrors[key] =
          res.reason instanceof Error ? res.reason.message : apiT.callFailed;
      }
    });

    // If every single tool failed with 401/auth (and no archived fallback exists), inform client cleanly
    const authFailures = Object.values(toolErrors).filter((e) =>
      /401|unauthorized|expired/i.test(e),
    ).length;
    if (
      Object.keys(rawResponses).length === 0 &&
      authFailures > 0 &&
      archivedDailyRecords.length === 0
    ) {
      return NextResponse.json(
        { error: apiT.sessionExpired },
        { status: 401 },
      );
    }
  }

  const liveSleepDays = parseSleepOverview(
    rawResponses.sleep || "",
    structuredMap.sleep,
  );
  const liveHrvDays = parseSleepHrv(
    rawResponses.hrv || "",
    structuredMap.hrv,
  );
  const liveRestingHrDays = parseHeartRateTrend(
    rawResponses.restingHr || "",
    structuredMap.restingHr,
  );
  const liveAvgHrDays = parseHeartRateTrend(
    rawResponses.avgHr || "",
    structuredMap.avgHr,
  );
  const liveStressDays = parseStressLevel(
    rawResponses.stressLevel || "",
    structuredMap.stressLevel,
  );
  const liveStressTimeline = parseStressTimeSeries(
    rawResponses.stressSeries || "",
    structuredMap.stressSeries,
  );
  const liveHealthCheck = parseHealthCheckTimeSeries(
    rawResponses.healthCheck || "",
    structuredMap.healthCheck,
  );
  const liveDailyHealth = parseDailyHealthData(
    rawResponses.dailyHealth || "",
    structuredMap.dailyHealth,
  );
  const liveRecoveryStatus = parseRecoveryStatus(
    rawResponses.recovery || "",
    structuredMap.recovery,
    locale,
  );
  const menstruation = parseMenstruationCycles(
    rawResponses.menstruation || "",
    structuredMap.menstruation,
  );
  const liveTrainingLoad = parseTrainingLoadAssessment(
    rawResponses.trainingLoad || "",
    structuredMap.trainingLoad,
  );
  const liveFitnessAssessment = parseFitnessAssessment(
    rawResponses.fitness || "",
    structuredMap.fitness,
    locale,
  );
  const liveActivities = parseSportRecords(
    rawResponses.activities || "",
    structuredMap.activities,
    locale,
  );
  const schedule = parseTrainingSchedule(
    rawResponses.schedule || "",
    structuredMap.schedule,
    locale,
  );
  const liveUserProfile = parseUserInfo(
    rawResponses.userInfo || "",
    structuredMap.userInfo,
  );
  const liveDevices = parseDevices(
    rawResponses.devices || "",
    structuredMap.devices,
    locale,
  );

  // Persist fresh MCP data into private Neon archive (owner only, fail-safe)
  if (
    archiveActive &&
    ownerCtx.userId &&
    shouldFetchLive &&
    Object.keys(rawResponses).length > 0 &&
    !archiveWarning
  ) {
    try {
      const saved = await saveParsedCorosBatchToArchive(ownerCtx.userId, {
        sleepDays: liveSleepDays,
        hrvDays: liveHrvDays,
        restingHrDays: liveRestingHrDays,
        avgHrDays: liveAvgHrDays,
        stressDays: liveStressDays,
        dailyHealth: liveDailyHealth,
        trainingLoad: liveTrainingLoad,
        recoveryStatus: liveRecoveryStatus,
        healthCheck: liveHealthCheck,
        stressTimeline: liveStressTimeline,
        activities: liveActivities,
        fitnessAssessment: liveFitnessAssessment,
        userProfile: liveUserProfile,
        devices: liveDevices,
        selectedDate: requestedDate,
        snapshotDate: requestedDate,
      });
      await recordSyncRun(ownerCtx.userId, {
        oldestDate: saved.oldestDate,
        newestDate: saved.newestDate,
        incrementChunks: false,
      });
    } catch (err) {
      archiveWarning =
        err instanceof Error ? err.message : apiT.archiveSaveUnavailable;
    }
  }

  let sleepDays = liveSleepDays;
  let hrvDays = liveHrvDays;
  let restingHrDays = liveRestingHrDays;
  let avgHrDays = liveAvgHrDays;
  let stressDays: StressDay[] = computeDailyStressSeries({
    stressDays: liveStressDays,
    dailyHealth: liveDailyHealth,
    windowStart,
    endDate: requestedDate,
  }).map(({ date, avgStress, minStress, maxStress }) => ({
    date,
    avgStress,
    minStress,
    maxStress,
  }));
  let stressTimeline = liveStressTimeline;
  let healthCheck = liveHealthCheck;
  let dailyHealth = liveDailyHealth;
  let recoveryStatus = liveRecoveryStatus;
  let trainingLoad = liveTrainingLoad;
  let fitnessAssessment = liveFitnessAssessment;
  let activities = liveActivities;
  let userProfile = liveUserProfile;
  let devices = liveDevices;
  let archiveMeta: DashboardArchiveMeta | undefined;

  if (archiveActive && ownerCtx.userId) {
    const merged = mergeDashboardWithArchive({
      windowStart,
      requestedDate,
      activityWindowStart,
      archivedDailyRecords,
      archivedActivities,
      archivedSnapshots,
      live: {
        sleepDays: liveSleepDays,
        hrvDays: liveHrvDays,
        restingHrDays: liveRestingHrDays,
        avgHrDays: liveAvgHrDays,
        stressDays: liveStressDays,
        stressTimeline: liveStressTimeline,
        healthCheck: liveHealthCheck,
        dailyHealth: liveDailyHealth,
        recoveryStatus: liveRecoveryStatus,
        trainingLoad: liveTrainingLoad,
        fitnessAssessment: liveFitnessAssessment,
        activities: liveActivities,
        userProfile: liveUserProfile,
        devices: liveDevices,
      },
    });

    sleepDays = merged.sleepDays;
    hrvDays = merged.hrvDays;
    restingHrDays = merged.restingHrDays;
    avgHrDays = merged.avgHrDays;
    stressDays = merged.stressDays;
    stressTimeline = merged.stressTimeline;
    healthCheck = merged.healthCheck;
    dailyHealth = merged.dailyHealth;
    recoveryStatus = merged.recoveryStatus;
    trainingLoad = merged.trainingLoad;
    fitnessAssessment = merged.fitnessAssessment
      ? {
          ...merged.fitnessAssessment,
          racePredictions: merged.fitnessAssessment.racePredictions.map((p) => ({
            ...p,
            distanceLabel: localizeRaceDistance(p.distanceLabel, locale),
          })),
        }
      : null;
    activities = merged.activities.map((a) => ({
      ...a,
      sportName: resolveSportName(a.sportType, a.sportName, locale),
    }));
    userProfile = merged.userProfile;
    devices = merged.devices;

    let totalDays = archivedDailyRecords.length;
    let totalActivities = archivedActivities.length;
    let oldestDate: string | undefined;
    let newestDate: string | undefined;

    if (!archiveWarning) {
      try {
        const stats = await getArchiveStats(ownerCtx.userId);
        totalDays = stats.totalDays;
        totalActivities = stats.totalActivities;
        oldestDate = stats.oldestDate;
        newestDate = stats.newestDate;
      } catch {
        // Fallback to range counts if stats query fails
      }
    }

    const archiveSource: DashboardArchiveMeta["source"] = archiveWarning
      ? "live-only"
      : shouldFetchLive
        ? "merged"
        : "neon-only";

    archiveMeta = {
      enabled: true,
      source: archiveSource,
      totalDays,
      totalActivities,
      oldestDate,
      newestDate,
      warning: archiveWarning,
    };
  }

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
    locale,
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
    archive: archiveMeta,
  };

  const response = NextResponse.json(payload);
  if (client.wasRefreshed() || ownerCtx.sessionMutated) {
    const updated = {
      ...client.getSession(),
      userId: ownerCtx.userId,
    };
    writeCorosSessionCookies(response, updated);
  }
  return response;
}
