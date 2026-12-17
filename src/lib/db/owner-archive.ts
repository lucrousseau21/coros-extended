import "server-only";
import { mergeDailyRecord } from "@/lib/coros/archive-merge";
import type {
  ActivityDetailResponse,
  ArchiveStats,
  ArchivedDailyRecord,
  CorosDevice,
  DailyHealthSummary,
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
} from "@/lib/coros/types";
import {
  decryptArchivePayload,
  deriveOwnerHash,
  encryptArchivePayload,
  resolveArchiveKeyMaterial,
} from "./archive-crypto";
import { ensureArchiveSchema, getSql } from "./neon";

export type SnapshotType =
  | "fitness"
  | "profile"
  | "devices"
  | "training_load_meta";

function isIsoDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

async function requireArchiveContext(userId: string) {
  const key = resolveArchiveKeyMaterial();
  if (!key) {
    throw new Error(
      "Clé de chiffrement archive manquante (COROS_DATA_ENCRYPTION_KEY ou COROS_SESSION_SECRET).",
    );
  }
  await ensureArchiveSchema();
  const sql = getSql();
  const ownerHash = deriveOwnerHash(userId, key);
  return { sql, key, ownerHash };
}

export async function upsertDailyRecordsBatch(
  userId: string,
  records: Array<Partial<ArchivedDailyRecord> & { date: string }>,
): Promise<number> {
  const incomingByDate = new Map<
    string,
    Partial<ArchivedDailyRecord> & { date: string }
  >();

  for (const item of records) {
    if (!item.date || !isIsoDate(item.date)) continue;
    const prev = incomingByDate.get(item.date) ?? null;
    incomingByDate.set(
      item.date,
      prev ? mergeDailyRecord(prev, item) : { ...item },
    );
  }

  if (incomingByDate.size === 0) return 0;

  const { sql, key, ownerHash } = await requireArchiveContext(userId);
  const dates = Array.from(incomingByDate.keys()).sort();
  const minDate = dates[0];
  const maxDate = dates[dates.length - 1];

  const existingRows = (await sql`
    SELECT record_date, payload_enc
    FROM coros_daily_records
    WHERE owner_hash = ${ownerHash}
      AND record_date >= ${minDate}
      AND record_date <= ${maxDate}
  `) as Array<{ record_date: string; payload_enc: string }>;

  const existingMap = new Map<string, ArchivedDailyRecord>();
  for (const row of existingRows) {
    if (!incomingByDate.has(row.record_date)) continue;
    const dec = decryptArchivePayload<ArchivedDailyRecord>(row.payload_enc, key);
    if (dec) {
      existingMap.set(row.record_date, dec);
    }
  }

  const rowsToWrite = dates.map((date) => {
    const incoming = incomingByDate.get(date)!;
    const merged = mergeDailyRecord(existingMap.get(date) ?? null, incoming);
    return {
      date,
      payloadEnc: encryptArchivePayload(merged, key),
      hasSleep: Boolean(merged.sleep),
      hasHrv: Boolean(merged.hrv),
      hasHr: Boolean(merged.restingHr || merged.avgHr),
      hasStress: Boolean(
        merged.stress ||
          (merged.stressTimeline && merged.stressTimeline.length > 0),
      ),
      hasLoad: Boolean(merged.loadPoint),
      hasDailyHealth: Boolean(merged.dailyHealth),
    };
  });

  await sql.transaction((txn) =>
    rowsToWrite.map(
      (row) => txn`
        INSERT INTO coros_daily_records (
          owner_hash,
          record_date,
          payload_enc,
          has_sleep,
          has_hrv,
          has_hr,
          has_stress,
          has_load,
          has_daily_health,
          updated_at
        ) VALUES (
          ${ownerHash},
          ${row.date},
          ${row.payloadEnc},
          ${row.hasSleep},
          ${row.hasHrv},
          ${row.hasHr},
          ${row.hasStress},
          ${row.hasLoad},
          ${row.hasDailyHealth},
          NOW()
        )
        ON CONFLICT (owner_hash, record_date) DO UPDATE SET
          payload_enc = EXCLUDED.payload_enc,
          has_sleep = EXCLUDED.has_sleep,
          has_hrv = EXCLUDED.has_hrv,
          has_hr = EXCLUDED.has_hr,
          has_stress = EXCLUDED.has_stress,
          has_load = EXCLUDED.has_load,
          has_daily_health = EXCLUDED.has_daily_health,
          updated_at = NOW()
      `,
    ),
  );

  return rowsToWrite.length;
}

export async function upsertActivitiesBatch(
  userId: string,
  activities: SportActivity[],
): Promise<number> {
  const byId = new Map<string, SportActivity>();
  for (const act of activities) {
    if (!act.labelId || !act.date || !isIsoDate(act.date)) continue;
    byId.set(act.labelId, act);
  }
  if (byId.size === 0) return 0;

  const { sql, key, ownerHash } = await requireArchiveContext(userId);
  const items = Array.from(byId.values()).map((act) => ({
    labelId: act.labelId,
    date: act.date,
    sportType: Math.round(Number.isFinite(act.sportType) ? act.sportType : 100),
    payloadEnc: encryptArchivePayload(act, key),
  }));

  await sql.transaction((txn) =>
    items.map(
      (item) => txn`
        INSERT INTO coros_activities (
          owner_hash,
          label_id,
          activity_date,
          sport_type,
          payload_enc,
          updated_at
        ) VALUES (
          ${ownerHash},
          ${item.labelId},
          ${item.date},
          ${item.sportType},
          ${item.payloadEnc},
          NOW()
        )
        ON CONFLICT (owner_hash, label_id) DO UPDATE SET
          activity_date = EXCLUDED.activity_date,
          sport_type = EXCLUDED.sport_type,
          payload_enc = EXCLUDED.payload_enc,
          detail_enc = COALESCE(coros_activities.detail_enc, EXCLUDED.detail_enc),
          updated_at = NOW()
      `,
    ),
  );

  return items.length;
}

export async function upsertActivityDetail(
  userId: string,
  activity: SportActivity | null,
  detail: ActivityDetailResponse,
): Promise<void> {
  const { sql, key, ownerHash } = await requireArchiveContext(userId);
  const detailEnc = encryptArchivePayload(detail, key);

  if (activity && isIsoDate(activity.date)) {
    const summaryEnc = encryptArchivePayload(activity, key);
    const sportType = Math.round(
      Number.isFinite(activity.sportType) ? activity.sportType : 100,
    );
    await sql`
      INSERT INTO coros_activities (
        owner_hash,
        label_id,
        activity_date,
        sport_type,
        payload_enc,
        detail_enc,
        updated_at
      ) VALUES (
        ${ownerHash},
        ${activity.labelId},
        ${activity.date},
        ${sportType},
        ${summaryEnc},
        ${detailEnc},
        NOW()
      )
      ON CONFLICT (owner_hash, label_id) DO UPDATE SET
        activity_date = EXCLUDED.activity_date,
        sport_type = EXCLUDED.sport_type,
        payload_enc = EXCLUDED.payload_enc,
        detail_enc = EXCLUDED.detail_enc,
        updated_at = NOW()
    `;
    return;
  }

  const totalSeconds = detail.laps.reduce(
    (sum, lap) => sum + (lap.durationSeconds || 0),
    0,
  );
  const totalKm = Number(
    (
      detail.laps.reduce((sum, lap) => sum + (lap.distanceMeters || 0), 0) /
      1000
    ).toFixed(2),
  );
  const fallbackActivity: SportActivity = {
    labelId: detail.labelId,
    sportType: detail.sportType,
    sportName: "Séance COROS",
    title: "Séance COROS",
    date: new Date().toISOString().slice(0, 10),
    durationSeconds: totalSeconds,
    distanceKm: totalKm,
    strainContribution: 0,
  };
  const fallbackEnc = encryptArchivePayload(fallbackActivity, key);
  const sportType = Math.round(
    Number.isFinite(detail.sportType) ? detail.sportType : 100,
  );

  await sql`
    INSERT INTO coros_activities (
      owner_hash,
      label_id,
      activity_date,
      sport_type,
      payload_enc,
      detail_enc,
      updated_at
    ) VALUES (
      ${ownerHash},
      ${detail.labelId},
      ${fallbackActivity.date},
      ${sportType},
      ${fallbackEnc},
      ${detailEnc},
      NOW()
    )
    ON CONFLICT (owner_hash, label_id) DO UPDATE SET
      detail_enc = EXCLUDED.detail_enc,
      updated_at = NOW()
  `;
}

export async function getArchivedActivityDetail(
  userId: string,
  labelId: string,
): Promise<ActivityDetailResponse | null> {
  const { sql, key, ownerHash } = await requireArchiveContext(userId);
  const rows = (await sql`
    SELECT detail_enc
    FROM coros_activities
    WHERE owner_hash = ${ownerHash}
      AND label_id = ${labelId}
    LIMIT 1
  `) as Array<{ detail_enc: string | null }>;

  const enc = rows[0]?.detail_enc;
  if (!enc) return null;
  return decryptArchivePayload<ActivityDetailResponse>(enc, key);
}

export async function upsertSnapshot(
  userId: string,
  type: SnapshotType,
  date: string,
  value: unknown,
): Promise<void> {
  if (!value || !isIsoDate(date)) return;
  const { sql, key, ownerHash } = await requireArchiveContext(userId);
  const payloadEnc = encryptArchivePayload(value, key);

  await sql`
    INSERT INTO coros_snapshots (
      owner_hash,
      snapshot_type,
      snapshot_date,
      payload_enc,
      updated_at
    ) VALUES (
      ${ownerHash},
      ${type},
      ${date},
      ${payloadEnc},
      NOW()
    )
    ON CONFLICT (owner_hash, snapshot_type, snapshot_date) DO UPDATE SET
      payload_enc = EXCLUDED.payload_enc,
      updated_at = NOW()
  `;
}

export async function readArchiveRange(
  userId: string,
  startDate: string,
  endDate: string,
  activityStartDate: string,
): Promise<{
  dailyRecords: ArchivedDailyRecord[];
  activities: SportActivity[];
  snapshots: {
    fitness?: FitnessAssessment | null;
    profile?: UserProfile | null;
    devices?: CorosDevice[];
    trainingLoadMeta?: Partial<TrainingLoadAssessment> | null;
  };
}> {
  const { sql, key, ownerHash } = await requireArchiveContext(userId);

  const [dailyRows, activityRows, snapshotRows] = (await Promise.all([
    sql`
      SELECT payload_enc
      FROM coros_daily_records
      WHERE owner_hash = ${ownerHash}
        AND record_date >= ${startDate}
        AND record_date <= ${endDate}
      ORDER BY record_date ASC
    `,
    sql`
      SELECT payload_enc
      FROM coros_activities
      WHERE owner_hash = ${ownerHash}
        AND activity_date >= ${activityStartDate}
        AND activity_date <= ${endDate}
      ORDER BY activity_date DESC
      LIMIT 500
    `,
    sql`
      SELECT DISTINCT ON (snapshot_type) snapshot_type, snapshot_date, payload_enc
      FROM coros_snapshots
      WHERE owner_hash = ${ownerHash}
        AND snapshot_date <= ${endDate}
      ORDER BY snapshot_type, snapshot_date DESC
    `,
  ])) as [
    Array<{ payload_enc: string }>,
    Array<{ payload_enc: string }>,
    Array<{ snapshot_type: string; snapshot_date: string; payload_enc: string }>,
  ];

  const dailyRecords: ArchivedDailyRecord[] = [];
  for (const row of dailyRows) {
    const dec = decryptArchivePayload<ArchivedDailyRecord>(row.payload_enc, key);
    if (dec) dailyRecords.push(dec);
  }

  const activities: SportActivity[] = [];
  for (const row of activityRows) {
    const dec = decryptArchivePayload<SportActivity>(row.payload_enc, key);
    if (dec) activities.push(dec);
  }

  const snapshots: {
    fitness?: FitnessAssessment | null;
    profile?: UserProfile | null;
    devices?: CorosDevice[];
    trainingLoadMeta?: Partial<TrainingLoadAssessment> | null;
  } = {};

  for (const row of snapshotRows) {
    if (row.snapshot_type === "fitness") {
      snapshots.fitness = decryptArchivePayload<FitnessAssessment>(
        row.payload_enc,
        key,
      );
    } else if (row.snapshot_type === "profile") {
      snapshots.profile = decryptArchivePayload<UserProfile>(row.payload_enc, key);
    } else if (row.snapshot_type === "devices") {
      snapshots.devices =
        decryptArchivePayload<CorosDevice[]>(row.payload_enc, key) ?? undefined;
    } else if (row.snapshot_type === "training_load_meta") {
      snapshots.trainingLoadMeta = decryptArchivePayload<
        Partial<TrainingLoadAssessment>
      >(row.payload_enc, key);
    }
  }

  return { dailyRecords, activities, snapshots };
}

export async function recordSyncRun(
  userId: string,
  meta: {
    oldestDate?: string;
    newestDate?: string;
    incrementChunks?: boolean;
    lastError?: string | null;
  },
): Promise<void> {
  const { sql, ownerHash } = await requireArchiveContext(userId);
  const oldest =
    meta.oldestDate && isIsoDate(meta.oldestDate) ? meta.oldestDate : null;
  const newest =
    meta.newestDate && isIsoDate(meta.newestDate) ? meta.newestDate : null;
  const chunkDelta = meta.incrementChunks ? 1 : 0;
  const lastError = meta.lastError ?? null;

  await sql`
    INSERT INTO coros_sync_runs (
      owner_hash,
      last_synced_at,
      oldest_backfilled_date,
      newest_synced_date,
      total_sync_chunks,
      last_error
    ) VALUES (
      ${ownerHash},
      NOW(),
      ${oldest},
      ${newest},
      ${chunkDelta},
      ${lastError}
    )
    ON CONFLICT (owner_hash) DO UPDATE SET
      last_synced_at = NOW(),
      oldest_backfilled_date = CASE
        WHEN EXCLUDED.oldest_backfilled_date IS NULL THEN coros_sync_runs.oldest_backfilled_date
        WHEN coros_sync_runs.oldest_backfilled_date IS NULL THEN EXCLUDED.oldest_backfilled_date
        ELSE LEAST(coros_sync_runs.oldest_backfilled_date, EXCLUDED.oldest_backfilled_date)
      END,
      newest_synced_date = CASE
        WHEN EXCLUDED.newest_synced_date IS NULL THEN coros_sync_runs.newest_synced_date
        WHEN coros_sync_runs.newest_synced_date IS NULL THEN EXCLUDED.newest_synced_date
        ELSE GREATEST(coros_sync_runs.newest_synced_date, EXCLUDED.newest_synced_date)
      END,
      total_sync_chunks = coros_sync_runs.total_sync_chunks + ${chunkDelta},
      last_error = EXCLUDED.last_error
  `;
}

export async function getArchiveStats(userId: string): Promise<ArchiveStats> {
  const { sql, ownerHash } = await requireArchiveContext(userId);

  const [dailyAgg, actAgg, runRows] = (await Promise.all([
    sql`
      SELECT
        COUNT(*)::int AS total_days,
        COUNT(*) FILTER (WHERE has_sleep)::int AS sleep_days,
        COUNT(*) FILTER (WHERE has_hrv)::int AS hrv_days,
        COUNT(*) FILTER (WHERE has_hr)::int AS hr_days,
        COUNT(*) FILTER (WHERE has_stress)::int AS stress_days,
        COUNT(*) FILTER (WHERE has_load)::int AS load_days,
        MIN(record_date) AS oldest_date,
        MAX(record_date) AS newest_date
      FROM coros_daily_records
      WHERE owner_hash = ${ownerHash}
    `,
    sql`
      SELECT
        COUNT(*)::int AS total_activities,
        MIN(activity_date) AS oldest_act_date,
        MAX(activity_date) AS newest_act_date
      FROM coros_activities
      WHERE owner_hash = ${ownerHash}
    `,
    sql`
      SELECT
        last_synced_at,
        oldest_backfilled_date,
        newest_synced_date,
        total_sync_chunks
      FROM coros_sync_runs
      WHERE owner_hash = ${ownerHash}
      LIMIT 1
    `,
  ])) as [
    Array<{
      total_days: number;
      sleep_days: number;
      hrv_days: number;
      hr_days: number;
      stress_days: number;
      load_days: number;
      oldest_date: string | null;
      newest_date: string | null;
    }>,
    Array<{
      total_activities: number;
      oldest_act_date: string | null;
      newest_act_date: string | null;
    }>,
    Array<{
      last_synced_at: string | Date | null;
      oldest_backfilled_date: string | null;
      newest_synced_date: string | null;
      total_sync_chunks: number | null;
    }>,
  ];

  const d = dailyAgg[0];
  const a = actAgg[0];
  const r = runRows[0];

  const oldestCandidates = [d?.oldest_date, a?.oldest_act_date].filter(
    (v): v is string => Boolean(v),
  );
  const newestCandidates = [d?.newest_date, a?.newest_act_date].filter(
    (v): v is string => Boolean(v),
  );

  const lastSyncedAt =
    r?.last_synced_at instanceof Date
      ? r.last_synced_at.toISOString()
      : typeof r?.last_synced_at === "string"
        ? r.last_synced_at
        : undefined;

  return {
    totalDays: Number(d?.total_days ?? 0),
    sleepDays: Number(d?.sleep_days ?? 0),
    hrvDays: Number(d?.hrv_days ?? 0),
    hrDays: Number(d?.hr_days ?? 0),
    stressDays: Number(d?.stress_days ?? 0),
    loadDays: Number(d?.load_days ?? 0),
    totalActivities: Number(a?.total_activities ?? 0),
    oldestDate: oldestCandidates.sort()[0],
    newestDate: newestCandidates.sort().reverse()[0],
    oldestBackfilledDate: r?.oldest_backfilled_date ?? undefined,
    lastSyncedAt,
    totalSyncChunks: Number(r?.total_sync_chunks ?? 0),
    encrypted: true,
  };
}

export async function exportAllOwnerArchive(userId: string) {
  const { sql, key, ownerHash } = await requireArchiveContext(userId);

  const [stats, dailyRows, activityRows, snapshotRows] = (await Promise.all([
    getArchiveStats(userId),
    sql`
      SELECT record_date, payload_enc
      FROM coros_daily_records
      WHERE owner_hash = ${ownerHash}
      ORDER BY record_date ASC
    `,
    sql`
      SELECT label_id, activity_date, payload_enc, detail_enc
      FROM coros_activities
      WHERE owner_hash = ${ownerHash}
      ORDER BY activity_date DESC
    `,
    sql`
      SELECT snapshot_type, snapshot_date, payload_enc
      FROM coros_snapshots
      WHERE owner_hash = ${ownerHash}
      ORDER BY snapshot_date DESC, snapshot_type ASC
    `,
  ])) as [
    ArchiveStats,
    Array<{ record_date: string; payload_enc: string }>,
    Array<{
      label_id: string;
      activity_date: string;
      payload_enc: string;
      detail_enc: string | null;
    }>,
    Array<{ snapshot_type: string; snapshot_date: string; payload_enc: string }>,
  ];

  const dailyRecords: ArchivedDailyRecord[] = [];
  for (const row of dailyRows) {
    const dec = decryptArchivePayload<ArchivedDailyRecord>(row.payload_enc, key);
    if (dec) dailyRecords.push(dec);
  }

  const activities: Array<{
    summary: SportActivity;
    detail?: ActivityDetailResponse;
  }> = [];
  for (const row of activityRows) {
    const summary = decryptArchivePayload<SportActivity>(row.payload_enc, key);
    if (!summary) continue;
    const detail = row.detail_enc
      ? decryptArchivePayload<ActivityDetailResponse>(row.detail_enc, key) ??
        undefined
      : undefined;
    activities.push({ summary, detail });
  }

  const snapshots: Array<{ type: string; date: string; data: unknown }> = [];
  for (const row of snapshotRows) {
    const data = decryptArchivePayload<unknown>(row.payload_enc, key);
    if (data !== null) {
      snapshots.push({
        type: row.snapshot_type,
        date: row.snapshot_date,
        data,
      });
    }
  }

  return {
    exportedAt: new Date().toISOString(),
    stats,
    dailyRecords,
    activities,
    snapshots,
  };
}

export interface SaveParsedCorosBatchParams {
  sleepDays: SleepDay[];
  hrvDays: HrvDay[];
  restingHrDays: HeartRateDay[];
  avgHrDays: HeartRateDay[];
  stressDays: StressDay[];
  dailyHealth: DailyHealthSummary[];
  trainingLoad: TrainingLoadAssessment | null;
  recoveryStatus: RecoveryStatus | null;
  healthCheck: HealthCheckSnapshot | null;
  stressTimeline: StressPoint[];
  activities: SportActivity[];
  fitnessAssessment: FitnessAssessment | null;
  userProfile: UserProfile | null;
  devices: CorosDevice[];
  selectedDate?: string;
  snapshotDate?: string;
}

export async function saveParsedCorosBatchToArchive(
  userId: string,
  params: SaveParsedCorosBatchParams,
): Promise<{
  savedDaily: number;
  savedActivities: number;
  oldestDate?: string;
  newestDate?: string;
}> {
  const byDate = new Map<
    string,
    Partial<ArchivedDailyRecord> & { date: string }
  >();

  const touch = (date: string) => {
    let rec = byDate.get(date);
    if (!rec) {
      rec = { date };
      byDate.set(date, rec);
    }
    return rec;
  };

  for (const item of params.sleepDays) {
    if (isIsoDate(item.date)) touch(item.date).sleep = item;
  }
  for (const item of params.hrvDays) {
    if (isIsoDate(item.date)) touch(item.date).hrv = item;
  }
  for (const item of params.restingHrDays) {
    if (isIsoDate(item.date)) touch(item.date).restingHr = item;
  }
  for (const item of params.avgHrDays) {
    if (isIsoDate(item.date)) touch(item.date).avgHr = item;
  }
  for (const item of params.stressDays) {
    if (isIsoDate(item.date)) touch(item.date).stress = item;
  }
  for (const item of params.dailyHealth) {
    if (!isIsoDate(item.date)) continue;
    const rec = touch(item.date);
    rec.dailyHealth = item;
    if (!rec.restingHr && item.restingHr && item.restingHr > 0) {
      rec.restingHr = { date: item.date, bpm: item.restingHr };
    }
    if (!rec.avgHr && item.avgHr && item.avgHr > 0) {
      rec.avgHr = { date: item.date, bpm: item.avgHr };
    }
    if (
      !rec.stress &&
      typeof item.avgStress === "number" &&
      Number.isFinite(item.avgStress) &&
      item.avgStress >= 0
    ) {
      rec.stress = { date: item.date, avgStress: Math.round(item.avgStress) };
    }
  }
  for (const item of params.trainingLoad?.dailyLoadSeries ?? []) {
    if (isIsoDate(item.date)) touch(item.date).loadPoint = item;
  }

  if (params.healthCheck) {
    const hcDate = params.healthCheck.date ?? params.selectedDate;
    if (hcDate && isIsoDate(hcDate)) {
      touch(hcDate).healthCheck = params.healthCheck;
    }
  }
  if (params.recoveryStatus && params.selectedDate && isIsoDate(params.selectedDate)) {
    touch(params.selectedDate).recoveryStatus = params.recoveryStatus;
  }
  if (
    params.stressTimeline.length > 0 &&
    params.selectedDate &&
    isIsoDate(params.selectedDate)
  ) {
    touch(params.selectedDate).stressTimeline = params.stressTimeline;
  }

  const dailyInputs = Array.from(byDate.values());
  const snapshotDate =
    params.snapshotDate ?? params.selectedDate ?? new Date().toISOString().slice(0, 10);

  const snapshotTasks: Promise<void>[] = [];
  if (params.fitnessAssessment) {
    snapshotTasks.push(
      upsertSnapshot(userId, "fitness", snapshotDate, params.fitnessAssessment),
    );
  }
  if (params.userProfile) {
    snapshotTasks.push(
      upsertSnapshot(userId, "profile", snapshotDate, params.userProfile),
    );
  }
  if (params.devices.length > 0) {
    snapshotTasks.push(
      upsertSnapshot(userId, "devices", snapshotDate, params.devices),
    );
  }
  if (params.trainingLoad) {
    const meta: Partial<TrainingLoadAssessment> = {
      weeklyLoad: params.trainingLoad.weeklyLoad,
      baseFitness: params.trainingLoad.baseFitness,
      loadImpact: params.trainingLoad.loadImpact,
      loadRatio: params.trainingLoad.loadRatio,
      intensityTrend: params.trainingLoad.intensityTrend,
      statusLabel: params.trainingLoad.statusLabel,
      recommendation: params.trainingLoad.recommendation,
    };
    snapshotTasks.push(
      upsertSnapshot(userId, "training_load_meta", snapshotDate, meta),
    );
  }

  const [savedDaily, savedActivities] = await Promise.all([
    upsertDailyRecordsBatch(userId, dailyInputs),
    upsertActivitiesBatch(userId, params.activities),
    ...snapshotTasks,
  ]);

  const allDates = [
    ...dailyInputs.map((d) => d.date),
    ...params.activities.map((a) => a.date).filter(isIsoDate),
  ].sort();

  return {
    savedDaily,
    savedActivities,
    oldestDate: allDates[0],
    newestDate: allDates[allDates.length - 1],
  };
}
