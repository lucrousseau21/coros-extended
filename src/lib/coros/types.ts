export type CorosRegion = "eu" | "us" | "cn" | "auto";

export const COROS_REGIONS: Record<
  CorosRegion,
  { label: string; shortLabel: string; issuer: string; mcpUrl: string }
> = {
  eu: {
    label: "Europe (mcpeu.coros.com)",
    shortLabel: "Europe",
    issuer: "https://mcpeu.coros.com",
    mcpUrl: "https://mcpeu.coros.com/mcp",
  },
  us: {
    label: "Amériques & Autre (mcpus.coros.com)",
    shortLabel: "US / Global",
    issuer: "https://mcpus.coros.com",
    mcpUrl: "https://mcpus.coros.com/mcp",
  },
  cn: {
    label: "Chine continentale (mcpcn.coros.com)",
    shortLabel: "Chine",
    issuer: "https://mcpcn.coros.com",
    mcpUrl: "https://mcpcn.coros.com/mcp",
  },
  auto: {
    label: "Routeur automatique (mcp.coros.com)",
    shortLabel: "Auto",
    issuer: "https://mcp.coros.com",
    mcpUrl: "https://mcp.coros.com/mcp",
  },
};

export interface CorosTokenSession {
  accessToken: string;
  refreshToken: string;
  expiresAtEpoch: number;
  tokenType: string;
  scope: string;
  clientId?: string;
  userId?: string;
  issuer: string;
  mcpUrl: string;
  region: CorosRegion;
}

export interface PendingCorosAuth {
  clientId: string;
  verifier: string;
  state: string;
  issuer: string;
  mcpUrl: string;
  region: CorosRegion;
  redirectUri: string;
  mode: "web" | "device";
  sessionId?: string;
  pollToken?: string;
  authorizeUrl?: string;
  createdAtEpoch: number;
}

export interface SleepNap {
  startTime?: string;
  endTime?: string;
  durationMinutes: number;
}

export interface SleepDay {
  date: string; // YYYY-MM-DD
  sleepScore: number | null;
  totalMinutes: number;
  mainSleepMinutes: number;
  deepMinutes: number;
  lightMinutes: number;
  remMinutes: number;
  awakeMinutes: number;
  deepPct: number;
  lightPct: number;
  remPct: number;
  windowStart?: string;
  windowEnd?: string;
  napsMinutes: number;
  naps?: SleepNap[];
  rawText?: string;
}

export interface HrvPoint {
  time: string;
  value: number;
}

export interface HrvDay {
  date: string; // YYYY-MM-DD
  avgHrv: number;
  baselineMin?: number;
  baselineMax?: number;
  evaluation?: string;
  timeSeries: HrvPoint[];
}

export interface HeartRateDay {
  date: string;
  bpm: number;
}

export interface StressDay {
  date: string;
  avgStress: number;
  maxStress?: number;
  minStress?: number;
}

export interface StressPoint {
  time: string;
  value: number;
  zone?: "rest" | "low" | "medium" | "high";
}

export interface HealthCheckSnapshot {
  measuredAt?: string;
  date?: string;
  hr?: number;
  hrv?: number;
  stress?: number;
  respirationRate?: number;
  spo2?: number;
  rawText?: string;
}

export interface DailyHealthSummary {
  date: string;
  steps?: number;
  calories?: number;
  workoutMinutes?: number;
  sleepMinutes?: number;
  avgHr?: number;
  restingHr?: number;
  avgStress?: number;
}

export interface RecoveryStatus {
  percent: number;
  level: string;
  hoursToFullRecovery?: number;
  rawText?: string;
}

export interface MenstruationSummary {
  status?: string;
  phase?: string;
  nextPeriodDate?: string;
  cycleDay?: number;
  notes?: string;
  rawText?: string;
}

export interface DailyLoadPoint {
  date: string;
  load: number;
  baseFitness?: number; // Long-Term Load (CTL)
  loadImpact?: number; // Short-Term Load (ATL)
  loadRatio?: number; // Load Ratio (ATL / CTL)
  comment?: string; // e.g., "Performance", "Maintaining"
  targetMin?: number;
  targetMax?: number;
}

export interface TrainingLoadAssessment {
  weeklyLoad?: number;
  baseFitness?: number; // CTL (Long-Term Load)
  loadImpact?: number; // ATL (Short-Term Load)
  loadRatio?: number; // Load Ratio (ATL / CTL)
  intensityTrend?: number;
  statusLabel?: string;
  recommendation?: string;
  dailyLoadSeries: DailyLoadPoint[];
  rawText?: string;
}

export interface RacePrediction {
  distanceLabel: string;
  predictedTime: string;
  pace?: string;
}

export interface FitnessAssessment {
  vo2max?: number;
  runningLevel?: number;
  thresholdPace?: string;
  thresholdHr?: number;
  runningPower?: number;
  aerobicEfficiency?: number;
  racePredictions: RacePrediction[];
  rawText?: string;
}

export interface SportActivity {
  labelId: string;
  sportType: number;
  sportName: string;
  title: string;
  date: string; // YYYY-MM-DD
  startTime?: string;
  startTimestamp?: number;
  endTimestamp?: number;
  durationSeconds: number;
  distanceKm: number;
  avgPace?: string;
  avgSpeedKmh?: number;
  avgHr?: number;
  maxHr?: number;
  calories?: number;
  trainingLoad?: number;
  elevationGain?: number;
  inProgress?: boolean;
  strainContribution: number;
  rawText?: string;
}

export interface ActivityLap {
  lapIndex: number;
  distanceMeters: number;
  durationSeconds: number;
  avgPaceSeconds?: number;
  adjustedPaceSeconds?: number;
  avgPower?: number;
  avgHr?: number;
  maxHr?: number;
  avgCadence?: number;
  maxCadence?: number;
  groundTime?: number;
  strideLengthCm?: number;
  elevGain?: number;
  totalDescent?: number;
}

export interface ActivityDetailResponse {
  labelId: string;
  sportType: number;
  inProgress?: boolean;
  summaryText: string;
  metrics: Record<string, string | number>;
  feedbackNotes?: string;
  laps: ActivityLap[];
  rawDetailText?: string;
  rawLapJson?: unknown;
}

export interface ScheduledWorkoutItem {
  idInPlan?: string;
  workoutId?: string;
  planId?: string;
  date: string; // YYYY-MM-DD
  name: string;
  sportType: number;
  sportName: string;
  durationMinutes?: number;
  distanceKm?: number;
  trainingLoad?: number;
  completed?: boolean;
  source: "plan" | "standalone";
  editable?: boolean;
  description?: string;
}

export interface TrainingScheduleDay {
  date: string;
  workouts: ScheduledWorkoutItem[];
}

export interface TrainingPlanSummary {
  planId: string;
  name: string;
  sportName?: string;
  status: number; // 0 not started, 1 in progress, 2 completed
  statusLabel: string;
  weeks?: number;
  startDate?: string;
  endDate?: string;
  editable?: boolean;
  sourceType?: string;
  description?: string;
}

export interface TrainingPlanDetails {
  planId: string;
  name: string;
  description?: string;
  phases: Array<{ name: string; weeks?: string; focus?: string }>;
  workouts: ScheduledWorkoutItem[];
  rawText?: string;
}

export interface WorkoutLibraryItem {
  workoutId: string;
  name: string;
  sportType: number;
  sportName: string;
  sourceType?: string;
  durationMinutes?: number;
  distanceKm?: number;
  trainingLoad?: number;
  updatedAt?: string;
  description?: string;
}

export interface UserProfile {
  nickname?: string;
  gender?: string;
  birthday?: string;
  heightCm?: number;
  weightKg?: number;
  timezone?: string;
  maxHr?: number;
  restingHr?: number;
  rawText?: string;
}

export interface CorosDevice {
  name: string;
  model?: string;
  serial?: string;
  firmware?: string;
  batteryPercent?: number;
}

export interface McpToolInfo {
  name: string;
  description?: string;
  inputSchema?: Record<string, unknown>;
}

export type RecoveryTier = "green" | "amber" | "red";

export interface BiometricHeroSummary {
  date: string;
  sleepScore: number;
  sleepDurationMinutes: number;
  sleepTargetMinutes: number;
  recoveryScore: number;
  recoveryTier: RecoveryTier;
  corosNativeRecoveryPct: number;
  hoursToFullRecovery: number;
  strainScore: number; // 0.0 - 21.0
  optimalStrainMin: number;
  optimalStrainMax: number;
  hrvMs: number;
  hrvBaselineMin?: number;
  hrvBaselineMax?: number;
  hrvDeltaPct?: number;
  restingHr: number;
  restingHrDelta?: number;
  avgHr?: number;
  avgStress?: number;
  respirationRate?: number;
  spo2?: number;
  steps?: number;
  calories?: number;
  coachTitle: string;
  coachSummary: string;
}

export interface ArchivedDailyRecord {
  date: string;
  sleep?: SleepDay;
  hrv?: HrvDay;
  restingHr?: HeartRateDay;
  avgHr?: HeartRateDay;
  stress?: StressDay;
  stressTimeline?: StressPoint[];
  healthCheck?: HealthCheckSnapshot;
  dailyHealth?: DailyHealthSummary;
  loadPoint?: DailyLoadPoint;
  recoveryStatus?: RecoveryStatus;
}

export interface ArchiveStats {
  totalDays: number;
  sleepDays: number;
  hrvDays: number;
  hrDays: number;
  stressDays: number;
  loadDays: number;
  totalActivities: number;
  oldestDate?: string;
  newestDate?: string;
  oldestBackfilledDate?: string;
  lastSyncedAt?: string;
  totalSyncChunks: number;
  encrypted: true;
}

export interface DashboardArchiveMeta {
  enabled: boolean;
  source: "merged" | "neon-only" | "live-only";
  totalDays: number;
  totalActivities: number;
  oldestDate?: string;
  newestDate?: string;
  warning?: string;
}

export interface DashboardPayload {
  source: "coros" | "demo";
  region?: CorosRegion;
  syncedAt: string;
  selectedDate: string;
  hero: BiometricHeroSummary;
  sleepDays: SleepDay[];
  hrvDays: HrvDay[];
  restingHrDays: HeartRateDay[];
  avgHrDays: HeartRateDay[];
  stressDays: StressDay[];
  stressTimeline: StressPoint[];
  healthCheck: HealthCheckSnapshot | null;
  dailyHealth: DailyHealthSummary[];
  recoveryStatus: RecoveryStatus | null;
  menstruation: MenstruationSummary | null;
  trainingLoad: TrainingLoadAssessment | null;
  fitnessAssessment: FitnessAssessment | null;
  activities: SportActivity[];
  schedule: TrainingScheduleDay[];
  userProfile: UserProfile | null;
  devices: CorosDevice[];
  toolErrors: Record<string, string>;
  rawResponses: Record<string, string>;
  archive?: DashboardArchiveMeta;
}
