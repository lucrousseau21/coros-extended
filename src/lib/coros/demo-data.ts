import type { Locale } from "@/lib/i18n/locale";
import { computeBiometricHero } from "./metrics";
import { computeActivityStrain } from "./parsers";
import type {
  ActivityDetailResponse,
  DashboardPayload,
  SportActivity,
  TrainingPlanDetails,
  TrainingPlanSummary,
  WorkoutLibraryItem,
} from "./types";

function isoDateDaysAgo(daysAgo: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

function isoDateDaysAhead(daysAhead: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + daysAhead);
  return d.toISOString().slice(0, 10);
}

function shiftIsoDateFrom(anchorIso: string, deltaDays: number): string {
  const d = new Date(`${anchorIso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

export function buildDemoDashboard(
  selectedDate?: string,
  locale: Locale = "fr",
  historyDays = 14,
): DashboardPayload {
  const isEn = locale === "en";
  const today = isoDateDaysAgo(0);
  const activeDate = selectedDate || today;
  const clampedDays = Math.max(1, Math.min(365, Math.round(historyDays)));

  const sleepDays = [
    {
      date: isoDateDaysAgo(6),
      sleepScore: 79,
      totalMinutes: 422,
      mainSleepMinutes: 422,
      deepMinutes: 93,
      lightMinutes: 224,
      remMinutes: 105,
      awakeMinutes: 14,
      deepPct: 22,
      lightPct: 53,
      remPct: 25,
      windowStart: "23:42",
      windowEnd: "06:58",
      napsMinutes: 0,
    },
    {
      date: isoDateDaysAgo(5),
      sleepScore: 84,
      totalMinutes: 454,
      mainSleepMinutes: 454,
      deepMinutes: 109,
      lightMinutes: 227,
      remMinutes: 118,
      awakeMinutes: 9,
      deepPct: 24,
      lightPct: 50,
      remPct: 26,
      windowStart: "23:18",
      windowEnd: "07:01",
      napsMinutes: 0,
    },
    {
      date: isoDateDaysAgo(4),
      sleepScore: 73,
      totalMinutes: 389,
      mainSleepMinutes: 389,
      deepMinutes: 82,
      lightMinutes: 214,
      remMinutes: 93,
      awakeMinutes: 19,
      deepPct: 21,
      lightPct: 55,
      remPct: 24,
      windowStart: "00:15",
      windowEnd: "07:03",
      napsMinutes: 0,
    },
    {
      date: isoDateDaysAgo(3),
      sleepScore: 88,
      totalMinutes: 471,
      mainSleepMinutes: 451,
      deepMinutes: 117,
      lightMinutes: 216,
      remMinutes: 118,
      awakeMinutes: 8,
      deepPct: 26,
      lightPct: 48,
      remPct: 26,
      windowStart: "23:05",
      windowEnd: "06:44",
      napsMinutes: 20,
    },
    {
      date: isoDateDaysAgo(2),
      sleepScore: 81,
      totalMinutes: 438,
      mainSleepMinutes: 438,
      deepMinutes: 101,
      lightMinutes: 223,
      remMinutes: 114,
      awakeMinutes: 11,
      deepPct: 23,
      lightPct: 51,
      remPct: 26,
      windowStart: "23:31",
      windowEnd: "07:00",
      napsMinutes: 0,
    },
    {
      date: isoDateDaysAgo(1),
      sleepScore: 76,
      totalMinutes: 412,
      mainSleepMinutes: 412,
      deepMinutes: 91,
      lightMinutes: 218,
      remMinutes: 103,
      awakeMinutes: 16,
      deepPct: 22,
      lightPct: 53,
      remPct: 25,
      windowStart: "23:54",
      windowEnd: "07:02",
      napsMinutes: 0,
    },
    {
      date: today,
      sleepScore: 91,
      totalMinutes: 477,
      mainSleepMinutes: 477,
      deepMinutes: 129,
      lightMinutes: 199,
      remMinutes: 149,
      awakeMinutes: 6,
      deepPct: 27,
      lightPct: 42,
      remPct: 31,
      windowStart: "23:12",
      windowEnd: "07:15",
      napsMinutes: 0,
    },
  ];

  const hrvCurveToday = [
    { time: "23:30", value: 52 },
    { time: "00:30", value: 61 },
    { time: "01:30", value: 68 },
    { time: "02:30", value: 74 },
    { time: "03:30", value: 79 },
    { time: "04:30", value: 72 },
    { time: "05:30", value: 84 },
    { time: "06:30", value: 77 },
    { time: "07:10", value: 71 },
  ];

  const hrvDays = [
    {
      date: isoDateDaysAgo(6),
      avgHrv: 59,
      baselineMin: 55,
      baselineMax: 74,
      evaluation: isEn ? "Within baseline" : "Dans la norme",
      timeSeries: hrvCurveToday,
    },
    {
      date: isoDateDaysAgo(5),
      avgHrv: 64,
      baselineMin: 55,
      baselineMax: 74,
      evaluation: isEn ? "Balanced" : "Équilibré",
      timeSeries: hrvCurveToday,
    },
    {
      date: isoDateDaysAgo(4),
      avgHrv: 53,
      baselineMin: 55,
      baselineMax: 74,
      evaluation: isEn ? "Mild fatigue" : "Fatigue légère",
      timeSeries: hrvCurveToday,
    },
    {
      date: isoDateDaysAgo(3),
      avgHrv: 67,
      baselineMin: 55,
      baselineMax: 74,
      evaluation: isEn ? "Optimal" : "Optimal",
      timeSeries: hrvCurveToday,
    },
    {
      date: isoDateDaysAgo(2),
      avgHrv: 62,
      baselineMin: 55,
      baselineMax: 74,
      evaluation: isEn ? "Balanced" : "Équilibré",
      timeSeries: hrvCurveToday,
    },
    {
      date: isoDateDaysAgo(1),
      avgHrv: 57,
      baselineMin: 55,
      baselineMax: 74,
      evaluation: isEn ? "Recovering" : "Récupération",
      timeSeries: hrvCurveToday,
    },
    {
      date: today,
      avgHrv: 71,
      baselineMin: 55,
      baselineMax: 74,
      evaluation: isEn ? "Optimal" : "Optimal",
      timeSeries: hrvCurveToday,
    },
  ];

  const restingHrDays = [
    { date: isoDateDaysAgo(6), bpm: 49 },
    { date: isoDateDaysAgo(5), bpm: 48 },
    { date: isoDateDaysAgo(4), bpm: 52 },
    { date: isoDateDaysAgo(3), bpm: 47 },
    { date: isoDateDaysAgo(2), bpm: 49 },
    { date: isoDateDaysAgo(1), bpm: 50 },
    { date: today, bpm: 46 },
  ];

  const avgHrDays = [
    { date: isoDateDaysAgo(6), bpm: 67 },
    { date: isoDateDaysAgo(5), bpm: 72 },
    { date: isoDateDaysAgo(4), bpm: 69 },
    { date: isoDateDaysAgo(3), bpm: 64 },
    { date: isoDateDaysAgo(2), bpm: 74 },
    { date: isoDateDaysAgo(1), bpm: 78 },
    { date: today, bpm: 68 },
  ];

  const DEMO_RECENT_STRESS = [29, 34, 44, 24, 31, 38, 26];
  const DEMO_OLDER_STRESS_CYCLE = [
    22, 28, 35, 41, 25, 19, 32, 48, 30, 23, 37, 54, 27, 21,
  ];
  const stressDays = Array.from({ length: clampedDays }, (_, idx) => {
    const daysAgoFromAnchor = clampedDays - 1 - idx;
    const date = shiftIsoDateFrom(activeDate, -daysAgoFromAnchor);
    const avgStress =
      daysAgoFromAnchor < DEMO_RECENT_STRESS.length
        ? DEMO_RECENT_STRESS[DEMO_RECENT_STRESS.length - 1 - daysAgoFromAnchor]
        : DEMO_OLDER_STRESS_CYCLE[
            (daysAgoFromAnchor - DEMO_RECENT_STRESS.length) %
              DEMO_OLDER_STRESS_CYCLE.length
          ];
    const minStress = Math.max(8, avgStress - 13 - (idx % 4));
    const maxStress = Math.min(92, avgStress + 24 + ((idx * 3) % 11));
    return { date, avgStress, minStress, maxStress };
  });

  const stressTimeline = [
    { time: "06:00", value: 14, zone: "rest" as const },
    { time: "07:30", value: 21, zone: "rest" as const },
    { time: "09:00", value: 42, zone: "low" as const },
    { time: "10:30", value: 56, zone: "medium" as const },
    { time: "12:00", value: 33, zone: "low" as const },
    { time: "13:30", value: 27, zone: "low" as const },
    { time: "15:00", value: 49, zone: "low" as const },
    { time: "16:30", value: 36, zone: "low" as const },
    { time: "18:00", value: 64, zone: "medium" as const },
    { time: "19:30", value: 24, zone: "rest" as const },
    { time: "21:00", value: 18, zone: "rest" as const },
  ];

  const dailyHealth = [
    { date: isoDateDaysAgo(6), steps: 11240, calories: 2380, workoutMinutes: 46, sleepMinutes: 422, restingHr: 49, avgHr: 67, avgStress: 29 },
    { date: isoDateDaysAgo(5), steps: 15820, calories: 2790, workoutMinutes: 68, sleepMinutes: 454, restingHr: 48, avgHr: 72, avgStress: 34 },
    { date: isoDateDaysAgo(4), steps: 8420, calories: 2050, workoutMinutes: 0, sleepMinutes: 389, restingHr: 52, avgHr: 69, avgStress: 44 },
    { date: isoDateDaysAgo(3), steps: 13450, calories: 2540, workoutMinutes: 55, sleepMinutes: 471, restingHr: 47, avgHr: 64, avgStress: 24 },
    { date: isoDateDaysAgo(2), steps: 17110, calories: 2940, workoutMinutes: 74, sleepMinutes: 438, restingHr: 49, avgHr: 74, avgStress: 31 },
    { date: isoDateDaysAgo(1), steps: 21430, calories: 3310, workoutMinutes: 98, sleepMinutes: 412, restingHr: 50, avgHr: 78, avgStress: 38 },
    { date: today, steps: 12840, calories: 2620, workoutMinutes: 52, sleepMinutes: 477, restingHr: 46, avgHr: 68, avgStress: 26 },
  ];

  const activities: SportActivity[] = [
    {
      labelId: "demo-run-today",
      sportType: 100,
      sportName: isEn ? "Running" : "Course à pied",
      title: isEn
        ? "Progressive Threshold Run — Riverside Park"
        : "Footing Seuil Progressif — Parc de Sceaux",
      date: today,
      startTime: "08:05",
      startTimestamp: Math.floor(Date.now() / 1000) - 18000,
      endTimestamp: Math.floor(Date.now() / 1000) - 14880,
      durationSeconds: 3120,
      distanceKm: 11.4,
      avgPace: "4:33 /km",
      avgHr: 154,
      maxHr: 174,
      calories: 742,
      trainingLoad: 112,
      elevationGain: 78,
      strainContribution: computeActivityStrain(3120, 112, 154),
    },
    {
      labelId: "demo-trail-yesterday",
      sportType: 102,
      sportName: "Trail",
      title: isEn
        ? "Rolling Long Trail Run — Ridge Loop"
        : "Sortie longue vallonnée — Forêt de Meudon",
      date: isoDateDaysAgo(1),
      startTime: "09:15",
      durationSeconds: 5880,
      distanceKm: 19.6,
      avgPace: "5:00 /km",
      avgHr: 151,
      maxHr: 171,
      calories: 1290,
      trainingLoad: 164,
      elevationGain: 465,
      strainContribution: computeActivityStrain(5880, 164, 151),
    },
    {
      labelId: "demo-track-2d",
      sportType: 103,
      sportName: isEn ? "Track" : "Piste",
      title: isEn
        ? "VO2max Track Intervals 6 × 1000 m (R: 1'30)"
        : "VMA 6 × 1000 m (R: 1'30)",
      date: isoDateDaysAgo(2),
      startTime: "18:30",
      durationSeconds: 2940,
      distanceKm: 10.2,
      avgPace: "4:48 /km",
      avgHr: 158,
      maxHr: 184,
      calories: 695,
      trainingLoad: 128,
      elevationGain: 12,
      strainContribution: computeActivityStrain(2940, 128, 158),
    },
    {
      labelId: "demo-bike-3d",
      sportType: 200,
      sportName: isEn ? "Cycling" : "Cyclisme",
      title: isEn
        ? "Active Recovery Spin — Valley Road"
        : "Récupération active Vallée de Chevreuse",
      date: isoDateDaysAgo(3),
      startTime: "17:10",
      durationSeconds: 3300,
      distanceKm: 28.4,
      avgPace: "31.0 km/h",
      avgHr: 128,
      maxHr: 146,
      calories: 520,
      trainingLoad: 58,
      elevationGain: 230,
      strainContribution: computeActivityStrain(3300, 58, 128),
    },
    {
      labelId: "demo-run-5d",
      sportType: 100,
      sportName: isEn ? "Running" : "Course à pied",
      title: isEn
        ? "Base Endurance Run — River Path"
        : "Endurance fondamentale bords de Seine",
      date: isoDateDaysAgo(5),
      startTime: "07:40",
      durationSeconds: 4080,
      distanceKm: 13.1,
      avgPace: "5:11 /km",
      avgHr: 142,
      maxHr: 156,
      calories: 825,
      trainingLoad: 96,
      elevationGain: 44,
      strainContribution: computeActivityStrain(4080, 96, 142),
    },
    {
      labelId: "demo-strength-6d",
      sportType: 400,
      sportName: isEn ? "Strength" : "Musculation",
      title: isEn
        ? "Core Stability & Runner Injury Prevention"
        : "Gainage & Prévention blessures coureur",
      date: isoDateDaysAgo(6),
      startTime: "18:00",
      durationSeconds: 2760,
      distanceKm: 0,
      avgHr: 116,
      maxHr: 139,
      calories: 310,
      trainingLoad: 42,
      strainContribution: computeActivityStrain(2760, 42, 116),
    },
  ];

  const recoveryStatus = {
    percent: 88,
    level: isEn ? "High" : "Élevée",
    hoursToFullRecovery: 4,
  };

  const healthCheck = {
    measuredAt: `${today} 07:18`,
    date: today,
    hr: 47,
    hrv: 71,
    stress: 21,
    respirationRate: 14.2,
    spo2: 98,
  };

  const trainingLoad = {
    weeklyLoad: 600,
    baseFitness: 78,
    loadImpact: 86,
    intensityTrend: 8,
    statusLabel: isEn
      ? "Optimal — Controlled Progression"
      : "Optimal — Progression maîtrisée",
    recommendation: isEn
      ? "Your acute load stays well aligned with your base fitness (ratio 1.10). Ideal window to maintain your half-marathon build."
      : "Votre charge aiguë reste alignée sur votre forme de base (ratio 1.10). Fenêtre idéale pour conserver le rythme semi-marathon.",
    dailyLoadSeries: [
      { date: isoDateDaysAgo(6), load: 42 },
      { date: isoDateDaysAgo(5), load: 96 },
      { date: isoDateDaysAgo(4), load: 12 },
      { date: isoDateDaysAgo(3), load: 58 },
      { date: isoDateDaysAgo(2), load: 128 },
      { date: isoDateDaysAgo(1), load: 164 },
      { date: today, load: 112 },
    ],
  };

  const fitnessAssessment = {
    vo2max: 58,
    runningLevel: 84,
    thresholdPace: "4:08 /km",
    thresholdHr: 171,
    runningPower: 318,
    aerobicEfficiency: 1.48,
    racePredictions: [
      { distanceLabel: "5 km", predictedTime: "18:24", pace: "3:41 /km" },
      { distanceLabel: "10 km", predictedTime: "38:12", pace: "3:49 /km" },
      {
        distanceLabel: isEn ? "Half Marathon" : "Semi-marathon",
        predictedTime: "1:24:35",
        pace: "4:01 /km",
      },
      { distanceLabel: "Marathon", predictedTime: "2:59:10", pace: "4:15 /km" },
    ],
  };

  const schedule = [
    {
      date: today,
      workouts: [
        {
          idInPlan: "sched-1",
          planId: "plan-semi-8w",
          date: today,
          name: isEn
            ? "Progressive Threshold 3 × 2000m"
            : "Footing Seuil Progressif 3 × 2000m",
          sportType: 1,
          sportName: isEn ? "Running" : "Course à pied",
          durationMinutes: 55,
          distanceKm: 11.5,
          trainingLoad: 110,
          completed: true,
          source: "plan" as const,
          editable: false,
          description: isEn
            ? "20' Z2 warmup + 3 × 2000m at 4:10/km (R: 2' jog) + 10' cooldown."
            : "Échauffement 20' Z2 + 3 × 2000m à 4:10/km (R: 2' trot) + Retour au calme 10'.",
        },
      ],
    },
    {
      date: isoDateDaysAhead(1),
      workouts: [
        {
          idInPlan: "sched-2",
          planId: "plan-semi-8w",
          date: isoDateDaysAhead(1),
          name: isEn
            ? "Easy Recovery Run Z1–Z2"
            : "Footing Récupération Z1-Z2",
          sportType: 1,
          sportName: isEn ? "Running" : "Course à pied",
          durationMinutes: 40,
          distanceKm: 7.5,
          trainingLoad: 54,
          completed: false,
          source: "plan" as const,
          editable: true,
          description: isEn
            ? "40 min conversational effort (< 142 bpm)."
            : "40 min en aisance respiratoire stricte (< 142 bpm).",
        },
      ],
    },
    {
      date: isoDateDaysAhead(2),
      workouts: [
        {
          idInPlan: "sched-3",
          planId: "plan-semi-8w",
          date: isoDateDaysAhead(2),
          name: isEn
            ? "Threshold Intervals 4 × 8 min"
            : "Fractionné Seuil 4 × 8 min",
          sportType: 1,
          sportName: isEn ? "Running" : "Course à pied",
          durationMinutes: 65,
          distanceKm: 13.5,
          trainingLoad: 132,
          completed: false,
          source: "plan" as const,
          editable: true,
          description: isEn
            ? "20' Z2 + 4 × 8' half-marathon pace (4:02–4:08 /km), 2'30 recovery + 10' cooldown."
            : "20' Z2 + 4 × 8' allure semi (4:02–4:08 /km), récup 2'30 + 10' calme.",
        },
      ],
    },
    {
      date: isoDateDaysAhead(3),
      workouts: [
        {
          idInPlan: "sched-4",
          date: isoDateDaysAhead(3),
          name: isEn ? "Easy Aerobic Cycling" : "Vélo endurance douce",
          sportType: 2,
          sportName: isEn ? "Cycling" : "Cyclisme",
          durationMinutes: 50,
          distanceKm: 25,
          trainingLoad: 55,
          completed: false,
          source: "standalone" as const,
          editable: true,
          description: isEn
            ? "High cadence 90 rpm in Zone 2 without pushing climbs."
            : "Vélocité 90 rpm en Zone 2 sans forcer sur les côtes.",
        },
      ],
    },
    {
      date: isoDateDaysAhead(4),
      workouts: [],
    },
    {
      date: isoDateDaysAhead(5),
      workouts: [
        {
          idInPlan: "sched-5",
          planId: "plan-semi-8w",
          date: isoDateDaysAhead(5),
          name: isEn
            ? "Long Run Race-Pace Finish"
            : "Sortie Longue Allure Spécifique",
          sportType: 5,
          sportName: "Trail",
          durationMinutes: 95,
          distanceKm: 18.0,
          trainingLoad: 156,
          completed: false,
          source: "plan" as const,
          editable: true,
          description: isEn
            ? "65' Z2 + 2 × 15' at 4:05 /km on rolling dirt trails."
            : "65' Z2 + 2 × 15' à 4:05 /km sur chemin roulant.",
        },
      ],
    },
  ];

  const hero = computeBiometricHero({
    selectedDate: activeDate,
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

  return {
    source: "demo",
    region: isEn ? "us" : "eu",
    syncedAt: new Date().toISOString(),
    selectedDate: activeDate,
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
    menstruation: null,
    trainingLoad,
    fitnessAssessment,
    activities,
    schedule,
    userProfile: {
      nickname: isEn ? "Alex M. (Demo Preview)" : "Luc R. (Aperçu Démo)",
      gender: isEn ? "Male" : "Homme",
      heightCm: 179,
      weightKg: 69,
      timezone: isEn ? "UTC" : "Europe/Paris",
      maxHr: 191,
      restingHr: 46,
    },
    devices: [
      {
        name: "COROS PACE 3",
        model: "PACE 3",
        firmware: "v3.0810.0",
        batteryPercent: 74,
      },
      {
        name: "COROS HR Monitor",
        model: isEn ? "HR Armband" : "Brassard FC",
        firmware: "v2.04.0",
        batteryPercent: 86,
      },
    ],
    toolErrors: {},
    rawResponses: {},
  };
}

export function buildDemoActivityDetail(
  labelId: string,
  sportType = 100,
  locale: Locale = "fr",
): ActivityDetailResponse {
  const isEn = locale === "en";
  return {
    labelId,
    sportType,
    inProgress: false,
    summaryText: isEn
      ? "Duration: 52:00 | Distance: 11.40 km | Avg Pace: 4:33 /km | Avg HR: 154 bpm | Power: 294 W | Load: 112"
      : "Durée: 52:00 | Distance: 11.40 km | Allure moyenne: 4:33 /km | FC moyenne: 154 bpm | Puissance: 294 W | Charge: 112",
    metrics: isEn
      ? {
          Duration: "52:00",
          Distance: "11.40 km",
          "Avg Pace": "4:33 /km",
          "Avg HR": "154 bpm",
          "Max HR": "174 bpm",
          "Avg Power": "294 W",
          "Avg Cadence": "178 spm",
          "Avg Stride": "124 cm",
          "Elev Gain": "78 m",
          Calories: "742 kcal",
        }
      : {
          Durée: "52:00",
          Distance: "11.40 km",
          "Allure moy.": "4:33 /km",
          "FC moy.": "154 bpm",
          "FC max.": "174 bpm",
          "Puissance moy.": "294 W",
          "Cadence moy.": "178 ppm",
          "Foulée moy.": "124 cm",
          "Dénivelé +": "78 m",
          Calories: "742 kcal",
        },
    feedbackNotes: isEn
      ? "Smooth effort across all 3 threshold blocks. Legs felt snappy."
      : "Sensations fluides sur les 3 blocs au seuil. Jambe légère.",
    laps: [
      { lapIndex: 1, distanceMeters: 1000, durationSeconds: 298, avgPaceSeconds: 298, adjustedPaceSeconds: 294, avgPower: 256, avgHr: 136, maxHr: 143, avgCadence: 172, groundTime: 248, strideLengthCm: 116, elevGain: 6, totalDescent: 2 },
      { lapIndex: 2, distanceMeters: 1000, durationSeconds: 292, avgPaceSeconds: 292, adjustedPaceSeconds: 290, avgPower: 264, avgHr: 141, maxHr: 147, avgCadence: 174, groundTime: 242, strideLengthCm: 118, elevGain: 4, totalDescent: 5 },
      { lapIndex: 3, distanceMeters: 1000, durationSeconds: 288, avgPaceSeconds: 288, adjustedPaceSeconds: 286, avgPower: 271, avgHr: 144, maxHr: 150, avgCadence: 175, groundTime: 238, strideLengthCm: 120, elevGain: 8, totalDescent: 3 },
      { lapIndex: 4, distanceMeters: 1000, durationSeconds: 252, avgPaceSeconds: 252, adjustedPaceSeconds: 249, avgPower: 316, avgHr: 161, maxHr: 166, avgCadence: 182, groundTime: 218, strideLengthCm: 131, elevGain: 9, totalDescent: 4 },
      { lapIndex: 5, distanceMeters: 1000, durationSeconds: 249, avgPaceSeconds: 249, adjustedPaceSeconds: 248, avgPower: 320, avgHr: 165, maxHr: 170, avgCadence: 183, groundTime: 214, strideLengthCm: 132, elevGain: 3, totalDescent: 6 },
      { lapIndex: 6, distanceMeters: 1000, durationSeconds: 286, avgPaceSeconds: 286, adjustedPaceSeconds: 285, avgPower: 274, avgHr: 149, maxHr: 155, avgCadence: 176, groundTime: 234, strideLengthCm: 121, elevGain: 5, totalDescent: 5 },
      { lapIndex: 7, distanceMeters: 1000, durationSeconds: 248, avgPaceSeconds: 248, adjustedPaceSeconds: 245, avgPower: 324, avgHr: 166, maxHr: 172, avgCadence: 184, groundTime: 211, strideLengthCm: 134, elevGain: 12, totalDescent: 4 },
      { lapIndex: 8, distanceMeters: 1000, durationSeconds: 245, avgPaceSeconds: 245, adjustedPaceSeconds: 244, avgPower: 329, avgHr: 169, maxHr: 174, avgCadence: 185, groundTime: 209, strideLengthCm: 135, elevGain: 7, totalDescent: 9 },
      { lapIndex: 9, distanceMeters: 1000, durationSeconds: 289, avgPaceSeconds: 289, adjustedPaceSeconds: 287, avgPower: 270, avgHr: 152, maxHr: 160, avgCadence: 176, groundTime: 235, strideLengthCm: 120, elevGain: 6, totalDescent: 6 },
      { lapIndex: 10, distanceMeters: 1000, durationSeconds: 266, avgPaceSeconds: 266, adjustedPaceSeconds: 264, avgPower: 298, avgHr: 159, maxHr: 165, avgCadence: 180, groundTime: 224, strideLengthCm: 126, elevGain: 8, totalDescent: 7 },
      { lapIndex: 11, distanceMeters: 1400, durationSeconds: 407, avgPaceSeconds: 291, adjustedPaceSeconds: 289, avgPower: 268, avgHr: 148, maxHr: 157, avgCadence: 175, groundTime: 239, strideLengthCm: 119, elevGain: 10, totalDescent: 12 },
    ],
  };
}

export function buildDemoTrainingData(locale: Locale = "fr"): {
  plans: TrainingPlanSummary[];
  planDetails: Record<string, TrainingPlanDetails>;
  library: WorkoutLibraryItem[];
} {
  const isEn = locale === "en";
  const plans: TrainingPlanSummary[] = [
    {
      planId: "plan-semi-8w",
      name: isEn
        ? "Sub-1:25 Half Marathon Plan (8 weeks)"
        : "Prépa Semi-Marathon Sub 1h25 (8 semaines)",
      sportName: isEn ? "Running" : "Course à pied",
      status: 1,
      statusLabel: isEn ? "In Progress" : "En cours",
      weeks: 8,
      startDate: isoDateDaysAgo(21),
      editable: true,
      sourceType: "mcp",
      description: isEn
        ? "Progressive build toward 4:01 /km goal pace with 2 quality sessions per week plus a race-specific long run."
        : "Progression progressive vers l'allure 4:01 /km avec 2 séances qualité par semaine + sortie longue spécifique.",
    },
    {
      planId: "plan-trail-winter",
      name: isEn
        ? "Winter Aerobic Base & Hill Strength"
        : "Socle Aérobie & Côtes Hiver",
      sportName: "Trail",
      status: 2,
      statusLabel: isEn ? "Completed" : "Terminé",
      weeks: 6,
      startDate: isoDateDaysAgo(70),
      editable: false,
      sourceType: "custom",
    },
  ];

  const planDetails: Record<string, TrainingPlanDetails> = {
    "plan-semi-8w": {
      planId: "plan-semi-8w",
      name: isEn
        ? "Sub-1:25 Half Marathon Plan (8 weeks)"
        : "Prépa Semi-Marathon Sub 1h25 (8 semaines)",
      description: isEn
        ? "Plan generated and synced via COROS MCP. Focuses on lactate threshold and running economy."
        : "Plan généré et synchronisé via COROS MCP. Focus seuil lactique et économie de course.",
      phases: isEn
        ? [
            {
              name: "Phase 1 — Aerobic Base & Strength",
              weeks: "Weeks 1–2",
              focus: "Z2 volume + strides",
            },
            {
              name: "Phase 2 — Threshold Development",
              weeks: "Weeks 3–5",
              focus: "2000m / 8' half-marathon blocks",
            },
            {
              name: "Phase 3 — Race-Specific & Taper",
              weeks: "Weeks 6–8",
              focus: "Goal pace + 35% taper",
            },
          ]
        : [
            {
              name: "Phase 1 — Base Aérobie & Renforcement",
              weeks: "Semaines 1–2",
              focus: "Volume Z2 + lignes droites",
            },
            {
              name: "Phase 2 — Développement Seuil",
              weeks: "Semaines 3–5",
              focus: "Blocs 2000m / 8' allure semi",
            },
            {
              name: "Phase 3 — Spécifique & Affûtage",
              weeks: "Semaines 6–8",
              focus: "Allure course + taper -35%",
            },
          ],
      workouts: [],
    },
  };

  const library: WorkoutLibraryItem[] = [
    {
      workoutId: "wo-ef-45",
      name: isEn ? "Base Endurance 45'" : "Endurance Fondamentale 45'",
      sportType: 1,
      sportName: isEn ? "Running" : "Course à pied",
      sourceType: "custom",
      durationMinutes: 45,
      distanceKm: 8.5,
      trainingLoad: 58,
      description: isEn
        ? "45 min in heart rate Zone 2 (65–75% HRmax)."
        : "45 min en Zone 2 cardiaque (65–75% FCmax).",
    },
    {
      workoutId: "wo-seuil-3x10",
      name: isEn
        ? "Threshold 3 × 10 min Half-Marathon Pace"
        : "Seuil 3 × 10 min Allure Semi",
      sportType: 1,
      sportName: isEn ? "Running" : "Course à pied",
      sourceType: "mcp",
      durationMinutes: 65,
      distanceKm: 13.8,
      trainingLoad: 134,
      description: isEn
        ? "20' Z2 + 3 × 10' @ 4:02–4:08 /km (R: 2'30) + 10' cooldown."
        : "20' Z2 + 3 × 10' @ 4:02–4:08 /km (R: 2'30) + 10' calme.",
    },
    {
      workoutId: "wo-vma-30-30",
      name: isEn ? "VO2max 2 × (10 × 30\"/30\")" : "VMA 2 × (10 × 30\"/30\")",
      sportType: 1,
      sportName: isEn ? "Running" : "Course à pied",
      sourceType: "official",
      durationMinutes: 48,
      distanceKm: 9.8,
      trainingLoad: 118,
      description: isEn
        ? "Classic VO2max session with 3 min recovery between sets."
        : "Classique de développement VO2max avec 3' entre les 2 séries.",
    },
    {
      workoutId: "wo-trail-cotes",
      name: isEn
        ? "Short Trail Hill Repeats 10 × 45\""
        : "Côtes Courtes Trail 10 × 45\"",
      sportType: 5,
      sportName: "Trail",
      sourceType: "custom",
      durationMinutes: 60,
      distanceKm: 10.5,
      trainingLoad: 122,
      description: isEn
        ? "25' warmup + 10 steep hill sprints (8–10% grade) + easy jog down."
        : "Échauffement 25' + 10 côtes dynamiques pente 8–10% + redescente trot.",
    },
    {
      workoutId: "wo-velo-recup",
      name: isEn ? "Recovery Ride 50' Z1" : "Vélo Récupération 50' Z1",
      sportType: 2,
      sportName: isEn ? "Cycling" : "Cyclisme",
      sourceType: "custom",
      durationMinutes: 50,
      distanceKm: 24,
      trainingLoad: 48,
      description: isEn
        ? "Zero-impact active recovery spin at 90–95 rpm."
        : "Drainage actif sans impact articulaire à 90–95 rpm.",
    },
  ];

  return { plans, planDetails, library };
}
