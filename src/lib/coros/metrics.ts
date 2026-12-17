import type { Locale } from "@/lib/i18n/locale";
import type {
  BiometricHeroSummary,
  DailyHealthSummary,
  HealthCheckSnapshot,
  HeartRateDay,
  HrvDay,
  RecoveryStatus,
  RecoveryTier,
  SleepDay,
  SportActivity,
  StressDay,
  TrainingLoadAssessment,
} from "./types";

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function getRecoveryTier(score: number): RecoveryTier {
  if (score >= 67) return "green";
  if (score >= 34) return "amber";
  return "red";
}

export function getOptimalStrainWindow(recoveryScore: number): {
  min: number;
  max: number;
} {
  if (recoveryScore >= 80) return { min: 14.0, max: 18.2 };
  if (recoveryScore >= 67) return { min: 12.0, max: 16.0 };
  if (recoveryScore >= 50) return { min: 9.0, max: 13.0 };
  if (recoveryScore >= 34) return { min: 6.5, max: 10.5 };
  return { min: 2.0, max: 7.0 };
}

export type StressZone = "rest" | "low" | "medium" | "high";

export interface DailyStressPoint {
  date: string;
  avgStress: number;
  minStress?: number;
  maxStress?: number;
  zone: StressZone;
}

export function getStressZone(stress: number): StressZone {
  if (stress <= 25) return "rest";
  if (stress <= 50) return "low";
  if (stress <= 75) return "medium";
  return "high";
}

export function computeDailyStressSeries(params: {
  stressDays: StressDay[];
  dailyHealth?: DailyHealthSummary[];
  windowStart?: string;
  endDate?: string;
}): DailyStressPoint[] {
  const { stressDays, dailyHealth = [], windowStart, endDate } = params;
  const byDate = new Map<string, StressDay>();

  for (const item of dailyHealth) {
    if (
      !item.date ||
      typeof item.avgStress !== "number" ||
      !Number.isFinite(item.avgStress) ||
      item.avgStress < 0
    ) {
      continue;
    }
    byDate.set(item.date, {
      date: item.date,
      avgStress: Math.round(item.avgStress),
    });
  }

  for (const item of stressDays) {
    if (
      !item.date ||
      typeof item.avgStress !== "number" ||
      !Number.isFinite(item.avgStress) ||
      item.avgStress < 0
    ) {
      continue;
    }
    const existing = byDate.get(item.date);
    byDate.set(item.date, {
      date: item.date,
      avgStress: Math.round(item.avgStress),
      minStress:
        item.minStress !== undefined && Number.isFinite(item.minStress)
          ? Math.round(item.minStress)
          : existing?.minStress,
      maxStress:
        item.maxStress !== undefined && Number.isFinite(item.maxStress)
          ? Math.round(item.maxStress)
          : existing?.maxStress,
    });
  }

  return Array.from(byDate.values())
    .filter((d) => {
      if (windowStart && d.date < windowStart) return false;
      if (endDate && d.date > endDate) return false;
      return true;
    })
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((d) => ({
      date: d.date,
      avgStress: d.avgStress,
      minStress: d.minStress,
      maxStress: d.maxStress,
      zone: getStressZone(d.avgStress),
    }));
}

export interface DailyRecoveryPoint {
  date: string;
  recoveryScore: number;
  tier: RecoveryTier;
  hrvMs?: number;
  restingHr?: number;
  avgHr?: number;
  sleepScore?: number | null;
}

export function computeDailyRecoverySeries(params: {
  selectedDate: string;
  sleepDays: SleepDay[];
  hrvDays: HrvDay[];
  restingHrDays: HeartRateDay[];
  avgHrDays: HeartRateDay[];
  recoveryStatus: RecoveryStatus | null;
}): DailyRecoveryPoint[] {
  const {
    selectedDate,
    sleepDays,
    hrvDays,
    restingHrDays,
    avgHrDays,
    recoveryStatus,
  } = params;

  const sleepByDate = new Map(sleepDays.map((d) => [d.date, d]));
  const hrvByDate = new Map(hrvDays.map((d) => [d.date, d]));
  const rhrByDate = new Map(restingHrDays.map((d) => [d.date, d]));
  const avgHrByDate = new Map(avgHrDays.map((d) => [d.date, d]));

  const allDates = Array.from(
    new Set([
      ...hrvByDate.keys(),
      ...rhrByDate.keys(),
      ...sleepByDate.keys(),
    ]),
  ).sort();

  const hrvValues = hrvDays.map((d) => d.avgHrv).filter((v) => v > 0);
  const globalHrvBaseline =
    hrvValues.length > 0
      ? hrvValues.reduce((a, b) => a + b, 0) / hrvValues.length
      : 60;

  const rhrValues = restingHrDays.map((d) => d.bpm).filter((v) => v > 0);
  const rhrBaseline =
    rhrValues.length > 0
      ? rhrValues.reduce((a, b) => a + b, 0) / rhrValues.length
      : 50;

  return allDates.map((date) => {
    const sleep = sleepByDate.get(date);
    const hrv = hrvByDate.get(date);
    const rhr = rhrByDate.get(date);
    const avgHr = avgHrByDate.get(date);

    const hrvBaselineMid =
      hrv?.baselineMin && hrv?.baselineMax
        ? (hrv.baselineMin + hrv.baselineMax) / 2
        : globalHrvBaseline;

    const hrvDeltaPct =
      hrv?.avgHrv && hrvBaselineMid > 0
        ? Math.round(((hrv.avgHrv - hrvBaselineMid) / hrvBaselineMid) * 100)
        : undefined;

    const restingHrDelta =
      rhr?.bpm !== undefined ? Math.round(rhr.bpm - rhrBaseline) : undefined;

    const sleepScore =
      sleep?.sleepScore ??
      (sleep && sleep.totalMinutes > 0
        ? clamp(
            Math.round(
              (sleep.totalMinutes / 480) * 72 +
                (sleep.deepPct ?? 20) * 0.65 +
                (sleep.remPct ?? 20) * 0.55 -
                (sleep.awakeMinutes ?? 10) * 0.25,
            ),
            15,
            99,
          )
        : null);

    const nativePct =
      date === selectedDate && recoveryStatus?.percent !== undefined
        ? recoveryStatus.percent
        : undefined;

    const hrvComp =
      hrvDeltaPct !== undefined
        ? clamp(72 + hrvDeltaPct * 1.4, 25, 98)
        : (nativePct ?? 75);
    const rhrComp =
      restingHrDelta !== undefined
        ? clamp(75 - restingHrDelta * 3.5, 25, 98)
        : (nativePct ?? 75);
    const sleepComp = sleepScore ?? 75;

    const recoveryScore =
      nativePct !== undefined
        ? clamp(
            Math.round(
              nativePct * 0.55 +
                hrvComp * 0.25 +
                rhrComp * 0.1 +
                sleepComp * 0.1,
            ),
            5,
            99,
          )
        : clamp(
            Math.round(hrvComp * 0.55 + rhrComp * 0.25 + sleepComp * 0.2),
            5,
            99,
          );

    return {
      date,
      recoveryScore,
      tier: getRecoveryTier(recoveryScore),
      hrvMs: hrv?.avgHrv,
      restingHr: rhr?.bpm,
      avgHr: avgHr?.bpm,
      sleepScore,
    };
  });
}

export function computeBiometricHero(params: {
  selectedDate: string;
  sleepDays: SleepDay[];
  hrvDays: HrvDay[];
  restingHrDays: HeartRateDay[];
  avgHrDays: HeartRateDay[];
  stressDays: StressDay[];
  dailyHealth: DailyHealthSummary[];
  recoveryStatus: RecoveryStatus | null;
  healthCheck: HealthCheckSnapshot | null;
  trainingLoad: TrainingLoadAssessment | null;
  activities: SportActivity[];
  locale?: Locale;
}): BiometricHeroSummary {
  const {
    selectedDate,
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
    locale = "fr",
  } = params;

  const sleep =
    sleepDays.find((d) => d.date === selectedDate) ??
    sleepDays[sleepDays.length - 1];
  const hrv =
    hrvDays.find((d) => d.date === selectedDate) ?? hrvDays[hrvDays.length - 1];
  const rhr =
    restingHrDays.find((d) => d.date === selectedDate) ??
    restingHrDays[restingHrDays.length - 1];
  const avgHr =
    avgHrDays.find((d) => d.date === selectedDate) ??
    avgHrDays[avgHrDays.length - 1];
  const stress =
    stressDays.find((d) => d.date === selectedDate) ??
    stressDays[stressDays.length - 1];
  const daily =
    dailyHealth.find((d) => d.date === selectedDate) ??
    dailyHealth[dailyHealth.length - 1];

  // 1. Sleep Score (0 - 100)
  const sleepDurationMinutes =
    sleep?.totalMinutes || sleep?.mainSleepMinutes || daily?.sleepMinutes || 0;
  const sleepTargetMinutes = 480; // 8h00
  const computedSleepScore =
    sleep?.sleepScore ??
    (sleepDurationMinutes > 0
      ? clamp(
          Math.round(
            (sleepDurationMinutes / sleepTargetMinutes) * 72 +
              (sleep?.deepPct ?? 20) * 0.65 +
              (sleep?.remPct ?? 20) * 0.55 -
              (sleep?.awakeMinutes ?? 10) * 0.25,
          ),
          15,
          99,
        )
      : 0);

  // 2. Recovery Score (0 - 100): blends native COROS Recovery % + HRV baseline + RHR delta + Sleep
  const hrvValues = hrvDays.map((d) => d.avgHrv).filter((v) => v > 0);
  const hrvBaselineMid =
    hrv?.baselineMin && hrv?.baselineMax
      ? (hrv.baselineMin + hrv.baselineMax) / 2
      : hrvValues.length > 0
        ? hrvValues.reduce((a, b) => a + b, 0) / hrvValues.length
        : hrv?.avgHrv || 60;

  const currentHrv = hrv?.avgHrv ?? healthCheck?.hrv ?? 0;
  const hrvDeltaPct =
    currentHrv > 0 && hrvBaselineMid > 0
      ? Math.round(((currentHrv - hrvBaselineMid) / hrvBaselineMid) * 100)
      : undefined;

  const rhrValues = restingHrDays.map((d) => d.bpm).filter((v) => v > 0);
  const rhrBaseline =
    rhrValues.length > 0
      ? rhrValues.reduce((a, b) => a + b, 0) / rhrValues.length
      : rhr?.bpm || 50;
  const currentRhr = rhr?.bpm ?? daily?.restingHr ?? healthCheck?.hr ?? 0;
  const restingHrDelta =
    currentRhr > 0 ? Math.round(currentRhr - rhrBaseline) : undefined;

  const nativePct = recoveryStatus?.percent ?? 75;
  const hrvScoreComponent =
    hrvDeltaPct !== undefined ? clamp(72 + hrvDeltaPct * 1.4, 25, 98) : nativePct;
  const rhrScoreComponent =
    restingHrDelta !== undefined
      ? clamp(75 - restingHrDelta * 3.5, 25, 98)
      : nativePct;

  const recoveryScore = clamp(
    Math.round(
      nativePct * 0.55 +
        hrvScoreComponent * 0.25 +
        rhrScoreComponent * 0.1 +
        (computedSleepScore || 75) * 0.1,
    ),
    5,
    99,
  );
  const recoveryTier = getRecoveryTier(recoveryScore);

  // 3. Strain Score (0.0 - 21.0)
  const dayActivities = activities.filter((a) => a.date === selectedDate);
  const dayLoadFromActivities = dayActivities.reduce(
    (sum, act) => sum + (act.trainingLoad ?? 0),
    0,
  );
  const dayLoadFromSeries = trainingLoad?.dailyLoadSeries.find(
    (d) => d.date === selectedDate,
  )?.load;

  const totalEffectiveLoad =
    dayLoadFromActivities > 0
      ? dayLoadFromActivities
      : dayLoadFromSeries ??
        (dayActivities.reduce((sum, a) => sum + a.durationSeconds / 60, 0) * 1.4 +
          (daily?.steps ? Math.min(24, daily.steps / 600) : 12));

  const strainScore = clamp(
    Number((21 * (1 - Math.exp(-Math.max(8, totalEffectiveLoad) / 120))).toFixed(1)),
    0.5,
    20.9,
  );

  const optimal = getOptimalStrainWindow(recoveryScore);

  // 4. Coach Guidance (FR / EN)
  let coachTitle =
    locale === "en" ? "Ready to perform" : "Prêt pour performer";
  let coachSummary =
    locale === "en"
      ? "Your overnight HRV and COROS recovery are in the green. You can aim for a structured session within your target strain zone."
      : "Votre VFC nocturne et votre récupération COROS sont dans le vert. Vous pouvez viser une séance structurée dans la zone d'effort cible.";

  if (recoveryTier === "red") {
    coachTitle =
      locale === "en" ? "Recovery priority" : "Priorité récupération";
    coachSummary =
      locale === "en"
        ? "Fatigue signals detected (lower HRV or incomplete recovery). Prioritize easy endurance, mobility, and sleep."
        : "Signaux de fatigue détectés (VFC en baisse ou récupération incomplète). Privilégiez l'endurance très douce, la mobilité et le sommeil.";
  } else if (recoveryTier === "amber") {
    coachTitle =
      locale === "en"
        ? "Controlled load advised"
        : "Charge maîtrisée conseillée";
    coachSummary =
      locale === "en"
        ? "Your body is absorbing recent training. Stay in base aerobic pace or keep strictly within your target zone today."
        : "Votre organisme assimile l'entraînement récent. Restez en endurance fondamentale ou respectez strictement votre zone cible aujourd'hui.";
  } else if (strainScore >= optimal.max) {
    coachTitle =
      locale === "en" ? "Strain target reached" : "Objectif d'effort atteint";
    coachSummary =
      locale === "en"
        ? `Today's strain (${strainScore.toFixed(1)}) is at the top of your optimal window (${optimal.min.toFixed(1)}–${optimal.max.toFixed(1)}). Focus on cooldown and hydration.`
        : `Effort du jour (${strainScore.toFixed(1)}) au sommet de votre fenêtre optimale (${optimal.min.toFixed(1)}–${optimal.max.toFixed(1)}). Place au retour au calme et à l'hydratation.`;
  }

  return {
    date: selectedDate,
    sleepScore: computedSleepScore,
    sleepDurationMinutes,
    sleepTargetMinutes,
    recoveryScore,
    recoveryTier,
    corosNativeRecoveryPct: nativePct,
    hoursToFullRecovery: recoveryStatus?.hoursToFullRecovery ?? 0,
    strainScore,
    optimalStrainMin: optimal.min,
    optimalStrainMax: optimal.max,
    hrvMs: Math.round(currentHrv),
    hrvBaselineMin: hrv?.baselineMin,
    hrvBaselineMax: hrv?.baselineMax,
    hrvDeltaPct,
    restingHr: Math.round(currentRhr),
    restingHrDelta,
    avgHr: avgHr?.bpm ?? daily?.avgHr,
    avgStress: stress?.avgStress ?? daily?.avgStress ?? healthCheck?.stress,
    respirationRate: healthCheck?.respirationRate,
    spo2: healthCheck?.spo2,
    steps: daily?.steps,
    calories: daily?.calories,
    coachTitle,
    coachSummary,
  };
}
