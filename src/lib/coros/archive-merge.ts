import crypto from "node:crypto";
import { buildMonthlyBackfillChunks, shiftIsoDate } from "./date-utils";
import type {
  ArchivedDailyRecord,
  CorosDevice,
  DailyHealthSummary,
  DailyLoadPoint,
  FitnessAssessment,
  HealthCheckSnapshot,
  HeartRateDay,
  HrvDay,
  RecoveryStatus,
  SleepDay,
  SportActivity,
  StressDay,
  StressPoint,
  TrainingLoadAssessment,
  UserProfile,
} from "./types";

export { buildMonthlyBackfillChunks, shiftIsoDate };

const USER_ID_CLAIMS = [
  "sub",
  "user_id",
  "userId",
  "openId",
  "openid",
  "uid",
  "account_id",
];

function decodeJwtPayload(token?: string | null): Record<string, unknown> | null {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 3 || !parts[1]) return null;
  try {
    const jsonStr = Buffer.from(parts[1], "base64url").toString("utf8");
    const parsed = JSON.parse(jsonStr);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return null;
  } catch {
    return null;
  }
}

function pickUserIdFromRecord(
  obj: Record<string, unknown> | null,
): string | undefined {
  if (!obj) return undefined;
  for (const key of USER_ID_CLAIMS) {
    const raw = obj[key];
    if (typeof raw === "string" && raw.trim()) {
      return raw.trim();
    }
    if (typeof raw === "number" && Number.isFinite(raw)) {
      return String(raw);
    }
  }
  return undefined;
}

export function extractJwtUserId(token?: string | null): string | undefined {
  return pickUserIdFromRecord(decodeJwtPayload(token));
}

export function extractUserIdFromTokenResponse(
  payload: Record<string, unknown>,
): string | undefined {
  const fromIdToken = extractJwtUserId(
    typeof payload.id_token === "string" ? payload.id_token : undefined,
  );
  if (fromIdToken) return fromIdToken;

  const fromAccessToken = extractJwtUserId(
    typeof payload.access_token === "string" ? payload.access_token : undefined,
  );
  if (fromAccessToken) return fromAccessToken;

  return pickUserIdFromRecord(payload);
}

export function buildProfileFingerprint(
  region: string,
  issuer: string,
  profile: UserProfile | null,
  rawText?: string,
): string | undefined {
  const explicit = rawText?.match(
    /(?:User\s*ID|Account\s*ID|Open\s*ID)\s*[:=]\s*([A-Za-z0-9_.:-]+)/i,
  )?.[1];
  if (explicit && explicit.trim()) {
    return explicit.trim();
  }

  const nickname = profile?.nickname?.trim() || "";
  const cleanRaw = rawText?.trim() || "";
  if (!nickname && !cleanRaw) {
    return undefined;
  }

  const material = [
    region,
    issuer,
    nickname.toLowerCase(),
    profile?.birthday?.trim() || "",
    profile?.gender?.trim().toLowerCase() || "",
    profile?.heightCm ? String(profile.heightCm) : "",
    !nickname ? cleanRaw.slice(0, 240) : "",
  ].join("|");

  const digest = crypto
    .createHash("sha256")
    .update(material, "utf8")
    .digest("hex")
    .slice(0, 24);
  return `fp:${digest}`;
}

export function isOwnerUserId(
  userId: string | undefined,
  configuredOwnerIds: string | undefined,
): boolean {
  if (!userId || !userId.trim()) return false;
  if (!configuredOwnerIds || !configuredOwnerIds.trim()) return false;

  const candidates = configuredOwnerIds
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (candidates.length === 0) return false;

  const userDigest = crypto
    .createHash("sha256")
    .update(userId.trim(), "utf8")
    .digest();

  let matched = false;
  for (const candidate of candidates) {
    const candidateDigest = crypto
      .createHash("sha256")
      .update(candidate, "utf8")
      .digest();
    if (crypto.timingSafeEqual(userDigest, candidateDigest)) {
      matched = true;
    }
  }
  return matched;
}

export function mergeDailyRecord(
  existing: ArchivedDailyRecord | null,
  incoming: Partial<ArchivedDailyRecord> & { date: string },
): ArchivedDailyRecord {
  const mergedStressTimeline =
    incoming.stressTimeline && incoming.stressTimeline.length > 0
      ? incoming.stressTimeline
      : existing?.stressTimeline;

  return {
    date: incoming.date,
    sleep: incoming.sleep ?? existing?.sleep,
    hrv: incoming.hrv ?? existing?.hrv,
    restingHr: incoming.restingHr ?? existing?.restingHr,
    avgHr: incoming.avgHr ?? existing?.avgHr,
    stress: incoming.stress ?? existing?.stress,
    stressTimeline: mergedStressTimeline,
    healthCheck: incoming.healthCheck ?? existing?.healthCheck,
    dailyHealth: incoming.dailyHealth ?? existing?.dailyHealth,
    loadPoint: incoming.loadPoint ?? existing?.loadPoint,
    recoveryStatus: incoming.recoveryStatus ?? existing?.recoveryStatus,
  };
}

export interface MergeDashboardArchiveInput {
  windowStart: string;
  requestedDate: string;
  activityWindowStart?: string;
  archivedDailyRecords: ArchivedDailyRecord[];
  archivedActivities: SportActivity[];
  archivedSnapshots?: {
    fitness?: FitnessAssessment | null;
    profile?: UserProfile | null;
    devices?: CorosDevice[];
    trainingLoadMeta?: Partial<TrainingLoadAssessment> | null;
  };
  live: {
    sleepDays: SleepDay[];
    hrvDays: HrvDay[];
    restingHrDays: HeartRateDay[];
    avgHrDays: HeartRateDay[];
    stressDays: StressDay[];
    stressTimeline: StressPoint[];
    healthCheck: HealthCheckSnapshot | null;
    dailyHealth: DailyHealthSummary[];
    recoveryStatus: RecoveryStatus | null;
    trainingLoad: TrainingLoadAssessment | null;
    fitnessAssessment: FitnessAssessment | null;
    activities: SportActivity[];
    userProfile: UserProfile | null;
    devices: CorosDevice[];
  };
}

function mergeDateKeyedSeries<T extends { date: string }>(
  archivedItems: Array<T | undefined>,
  liveItems: T[],
  windowStart: string,
  requestedDate: string,
): T[] {
  const byDate = new Map<string, T>();
  for (const item of archivedItems) {
    if (!item || !item.date) continue;
    if (item.date >= windowStart && item.date <= requestedDate) {
      byDate.set(item.date, item);
    }
  }
  for (const item of liveItems) {
    if (!item || !item.date) continue;
    if (item.date >= windowStart && item.date <= requestedDate) {
      byDate.set(item.date, item);
    }
  }
  return Array.from(byDate.values()).sort((a, b) =>
    a.date.localeCompare(b.date),
  );
}

export function mergeDashboardWithArchive(input: MergeDashboardArchiveInput) {
  const {
    windowStart,
    requestedDate,
    archivedDailyRecords,
    archivedActivities,
    archivedSnapshots,
    live,
  } = input;

  const sleepDays = mergeDateKeyedSeries(
    archivedDailyRecords.map((r) => r.sleep),
    live.sleepDays,
    windowStart,
    requestedDate,
  );
  const hrvDays = mergeDateKeyedSeries(
    archivedDailyRecords.map((r) => r.hrv),
    live.hrvDays,
    windowStart,
    requestedDate,
  );
  const restingHrDays = mergeDateKeyedSeries(
    archivedDailyRecords.map((r) =>
      r.restingHr ??
      (r.dailyHealth?.restingHr
        ? { date: r.date, bpm: r.dailyHealth.restingHr }
        : undefined),
    ),
    live.restingHrDays.length > 0
      ? live.restingHrDays
      : live.dailyHealth
          .filter((d) => d.restingHr && d.restingHr > 0)
          .map((d) => ({ date: d.date, bpm: d.restingHr! })),
    windowStart,
    requestedDate,
  );
  const avgHrDays = mergeDateKeyedSeries(
    archivedDailyRecords.map((r) =>
      r.avgHr ??
      (r.dailyHealth?.avgHr
        ? { date: r.date, bpm: r.dailyHealth.avgHr }
        : undefined),
    ),
    live.avgHrDays.length > 0
      ? live.avgHrDays
      : live.dailyHealth
          .filter((d) => d.avgHr && d.avgHr > 0)
          .map((d) => ({ date: d.date, bpm: d.avgHr! })),
    windowStart,
    requestedDate,
  );
  const liveStressWithFallback = (() => {
    const byDate = new Map<string, StressDay>();
    for (const d of live.dailyHealth) {
      if (
        d.date &&
        typeof d.avgStress === "number" &&
        Number.isFinite(d.avgStress) &&
        d.avgStress >= 0
      ) {
        byDate.set(d.date, {
          date: d.date,
          avgStress: Math.round(d.avgStress),
        });
      }
    }
    for (const s of live.stressDays) {
      if (
        s.date &&
        typeof s.avgStress === "number" &&
        Number.isFinite(s.avgStress) &&
        s.avgStress >= 0
      ) {
        byDate.set(s.date, s);
      }
    }
    return Array.from(byDate.values());
  })();

  const stressDays = mergeDateKeyedSeries(
    archivedDailyRecords.map((r) => {
      const timelineVals = (r.stressTimeline ?? [])
        .map((p) => p.value)
        .filter((v) => Number.isFinite(v) && v >= 0);
      const timelineMin =
        timelineVals.length > 0 ? Math.min(...timelineVals) : undefined;
      const timelineMax =
        timelineVals.length > 0 ? Math.max(...timelineVals) : undefined;
      const timelineAvg =
        timelineVals.length > 0
          ? Math.round(
              timelineVals.reduce((sum, v) => sum + v, 0) / timelineVals.length,
            )
          : undefined;

      if (r.stress) {
        return {
          ...r.stress,
          minStress: r.stress.minStress ?? timelineMin,
          maxStress: r.stress.maxStress ?? timelineMax,
        };
      }
      if (
        r.dailyHealth?.avgStress !== undefined &&
        Number.isFinite(r.dailyHealth.avgStress)
      ) {
        return {
          date: r.date,
          avgStress: Math.round(r.dailyHealth.avgStress),
          minStress: timelineMin,
          maxStress: timelineMax,
        };
      }
      if (timelineAvg !== undefined) {
        return {
          date: r.date,
          avgStress: timelineAvg,
          minStress: timelineMin,
          maxStress: timelineMax,
        };
      }
      return undefined;
    }),
    liveStressWithFallback,
    windowStart,
    requestedDate,
  );
  const dailyHealth = mergeDateKeyedSeries(
    archivedDailyRecords.map((r) => r.dailyHealth),
    live.dailyHealth,
    windowStart,
    requestedDate,
  );
  const mergedLoadSeries = mergeDateKeyedSeries<DailyLoadPoint>(
    archivedDailyRecords.map((r) => r.loadPoint),
    live.trainingLoad?.dailyLoadSeries ?? [],
    windowStart,
    requestedDate,
  );

  const actStart = input.activityWindowStart ?? windowStart;
  const activityById = new Map<string, SportActivity>();
  for (const act of archivedActivities) {
    if (act.date >= actStart && act.date <= requestedDate) {
      activityById.set(act.labelId, act);
    }
  }
  for (const act of live.activities) {
    if (act.date <= requestedDate) {
      activityById.set(act.labelId, act);
    }
  }
  const activities = Array.from(activityById.values()).sort((a, b) => {
    const dateDiff = b.date.localeCompare(a.date);
    if (dateDiff !== 0) return dateDiff;
    return (b.startTimestamp ?? 0) - (a.startTimestamp ?? 0);
  });

  const latestLoadPoint =
    mergedLoadSeries.length > 0
      ? mergedLoadSeries[mergedLoadSeries.length - 1]
      : undefined;

  const loadMetaFallback = archivedSnapshots?.trainingLoadMeta;
  const hasAnyLoad =
    Boolean(live.trainingLoad) ||
    mergedLoadSeries.length > 0 ||
    Boolean(loadMetaFallback);

  const trainingLoad: TrainingLoadAssessment | null = hasAnyLoad
    ? {
        weeklyLoad: live.trainingLoad?.weeklyLoad ?? loadMetaFallback?.weeklyLoad,
        baseFitness:
          latestLoadPoint?.baseFitness ??
          live.trainingLoad?.baseFitness ??
          loadMetaFallback?.baseFitness,
        loadImpact:
          latestLoadPoint?.loadImpact ??
          live.trainingLoad?.loadImpact ??
          loadMetaFallback?.loadImpact,
        loadRatio:
          latestLoadPoint?.loadRatio ??
          live.trainingLoad?.loadRatio ??
          loadMetaFallback?.loadRatio,
        intensityTrend:
          live.trainingLoad?.intensityTrend ?? loadMetaFallback?.intensityTrend,
        statusLabel:
          latestLoadPoint?.comment ??
          live.trainingLoad?.statusLabel ??
          loadMetaFallback?.statusLabel,
        recommendation:
          live.trainingLoad?.recommendation ?? loadMetaFallback?.recommendation,
        dailyLoadSeries: mergedLoadSeries,
        rawText: live.trainingLoad?.rawText ?? loadMetaFallback?.rawText,
      }
    : null;

  const archivedForDate = archivedDailyRecords.find(
    (r) => r.date === requestedDate,
  );

  const stressTimeline =
    live.stressTimeline.length > 0
      ? live.stressTimeline
      : (archivedForDate?.stressTimeline ?? []);

  const healthCheck =
    live.healthCheck &&
    (!live.healthCheck.date || live.healthCheck.date === requestedDate)
      ? live.healthCheck
      : (archivedForDate?.healthCheck ?? live.healthCheck);

  const recoveryStatus =
    live.recoveryStatus ?? archivedForDate?.recoveryStatus ?? null;

  const fitnessAssessment =
    live.fitnessAssessment ?? archivedSnapshots?.fitness ?? null;
  const userProfile = live.userProfile ?? archivedSnapshots?.profile ?? null;
  const devices =
    live.devices.length > 0
      ? live.devices
      : (archivedSnapshots?.devices ?? []);

  return {
    sleepDays,
    hrvDays,
    restingHrDays,
    avgHrDays,
    stressDays,
    stressTimeline,
    healthCheck,
    dailyHealth,
    recoveryStatus,
    trainingLoad,
    fitnessAssessment,
    activities,
    userProfile,
    devices,
  };
}
