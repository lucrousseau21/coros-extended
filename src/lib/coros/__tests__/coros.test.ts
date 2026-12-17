import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildDemoDashboard } from "../demo-data";
import {
  computeBiometricHero,
  computeDailyStressSeries,
  getOptimalStrainWindow,
  getRecoveryTier,
  getStressZone,
} from "../metrics";
import {
  parseActivityDetail,
  parseDailyHealthData,
  parseFitnessAssessment,
  parseHealthCheckTimeSeries,
  parseHeartRateTrend,
  parseRecoveryStatus,
  parseSleepHrv,
  parseSleepOverview,
  parseSportRecords,
  parseStressLevel,
  parseTrainingLoadAssessment,
} from "../parsers";
import {
  decryptPayload,
  encryptPayload,
  splitIntoChunks,
} from "../session-crypto";

describe("COROS MCP parsers", () => {
  it("parses official querySleepOverview text output", () => {
    const sample = `Sleep Overview

2026-10-15
Sleep Score: 91
Daily Sleep: 7h 57min (incl. naps)
Main Sleep (asleep): 7h 57min
Deep Sleep Ratio: 27%
Light Sleep Ratio: 41%
REM Ratio: 31%
Awake Time: 5 min
Main Sleep Window: 2026-10-15 00:28 - 2026-10-15 08:30
Naps Total: 0 min`;

    const days = parseSleepOverview(sample);
    assert.equal(days.length, 1);
    assert.equal(days[0].date, "2026-10-15");
    assert.equal(days[0].sleepScore, 91);
    assert.equal(days[0].mainSleepMinutes, 477);
    assert.equal(days[0].deepPct, 27);
    assert.equal(days[0].lightPct, 41);
    assert.equal(days[0].remPct, 31);
    assert.equal(days[0].awakeMinutes, 5);
    assert.equal(days[0].windowStart, "00:28");
    assert.equal(days[0].windowEnd, "08:30");
    assert.equal(days[0].napsMinutes, 0);
  });

  it("parses querySportRecords with Location-as-title (Issue #8) and in-progress flag", () => {
    const sample = `Sport Records — 2026-09-19 to 2026-10-18 (2 records)

1. Sport(9807) — 2026-10-03
   labelId: 441928371
   Duration: 2:12:38 | Distance: 12.03 km
   Average Pace: 11:01 /km
   Location: Sortie longue et vallonnée
   Average Heart Rate: 142 bpm | Load: 118

2. Sport(100) — 2026-10-18
   labelId: 991827364
   Status: in progress
   Duration: 0:28:10 | Distance: 5.50 km
   Location: Footing Matinal`;

    const records = parseSportRecords(sample);
    assert.equal(records.length, 2);
    assert.equal(records[0].sportType, 9807);
    assert.equal(records[0].labelId, "441928371");
    assert.equal(records[0].title, "Sortie longue et vallonnée");
    assert.equal(records[0].distanceKm, 12.03);
    assert.equal(records[0].durationSeconds, 2 * 3600 + 12 * 60 + 38);
    assert.equal(records[0].trainingLoad, 118);

    assert.equal(records[1].inProgress, true);
    assert.equal(records[1].sportName, "Course à pied");
    assert.equal(records[1].title, "Footing Matinal");
  });

  it("selects non-zero lapGroup (Issue #28) and converts cm distance cleanly", () => {
    const detailText = `Sport(100) Activity Details
Workout Time: 36:04
Distance: 10.00 km
Average Pace: 3:36 /km
Average Heart Rate: 162 bpm`;

    const lapJson = JSON.stringify({
      lapGroups: [
        {
          laps: [{ lapIndex: 1, distance: 0, time: 360.41, avgHr: 143 }],
        },
        {
          laps: [
            {
              lapIndex: 1,
              distance: 100000,
              time: 360.41,
              avgPace: 360.41,
              avgPower: 236,
              avgHr: 143,
              maxHr: 152,
              groundTime: 269,
              avgCadence: 155,
              avgStrideLength: 107,
              elevGain: 7.0,
              totalDescent: 4.0,
              adjustedPace: 355,
            },
          ],
        },
      ],
    });

    const parsed = parseActivityDetail("441", 100, detailText, lapJson);
    assert.equal(parsed.laps.length, 1);
    assert.equal(parsed.laps[0].distanceMeters, 1000);
    assert.equal(parsed.laps[0].avgPower, 236);
    assert.equal(parsed.laps[0].avgHr, 143);
    assert.equal(parsed.laps[0].groundTime, 269);
    assert.equal(parsed.laps[0].strideLengthCm, 107);
  });

  it("parses HRV, Recovery Status, Fitness Assessment, and Health Check", () => {
    const hrv = parseSleepHrv(
      `Normal Range: 52 - 74 ms\n2026-10-15\nAverage HRV: 68 ms\nEvaluation: Balanced`,
    );
    assert.equal(hrv.length, 1);
    assert.equal(hrv[0].avgHrv, 68);
    assert.equal(hrv[0].baselineMin, 52);
    assert.equal(hrv[0].baselineMax, 74);

    const rec = parseRecoveryStatus("Recovery: 84%\nLevel: High\n6 hours to full recovery");
    assert.equal(rec?.percent, 84);
    assert.equal(rec?.hoursToFullRecovery, 6);

    const fit = parseFitnessAssessment(
      "VO2max: 58\nRunning Level: 84\nThreshold Pace: 4:08 /km\nThreshold HR: 171\n5km: 18:24\n10km: 38:12\nHalf Marathon: 1:24:35\nMarathon: 2:59:10",
    );
    assert.equal(fit?.vo2max, 58);
    assert.equal(fit?.racePredictions.length, 4);

    const check = parseHealthCheckTimeSeries(
      "2026-10-15 07:15\nHR: 47 bpm\nHRV: 71 ms\nStress: 21\nRespiration Rate: 14.2 rpm\nSpO2: 98%",
    );
    assert.equal(check?.spo2, 98);
    assert.equal(check?.respirationRate, 14.2);

    const escapedFit = parseFitnessAssessment(
      '"VO2max: 49\\nRunning Level: 71\\nThreshold Pace: 5:24 /km\\n5 km Prediction: 26:01\\n10 km Prediction: 54:37\\nHalf Marathon Prediction: 2:03:51\\nMarathon Prediction: 4:24:50"',
    );
    assert.equal(escapedFit?.vo2max, 49);
    assert.equal(escapedFit?.thresholdPace, "5:24 /km");
    assert.equal(escapedFit?.racePredictions.length, 4);
    assert.equal(escapedFit?.racePredictions[0].predictedTime, "26:01");
    assert.equal(escapedFit?.racePredictions[0].pace, "5:12 /km");
    assert.equal(escapedFit?.racePredictions[2].predictedTime, "2:03:51");
  });

  it("parses live COROS EU queryTrainingLoadAssessment format and sorts chronologically", () => {
    const sample = `Training Load Assessment
========================

2026-12-13
Comment: Performance
Short-Term Load: 34
Long-Term Load: 56
Load Ratio: 0.60

2026-12-12
Comment: Performance
Short-Term Load: 40
Long-Term Load: 58
Load Ratio: 0.68

2026-12-07
Comment: Maintaining
Short-Term Load: 57
Long-Term Load: 62
Load Ratio: 0.91`;

    const parsed = parseTrainingLoadAssessment(sample);
    assert.ok(parsed);
    assert.equal(parsed.baseFitness, 56);
    assert.equal(parsed.loadImpact, 34);
    assert.equal(parsed.loadRatio, 0.6);
    assert.equal(parsed.statusLabel, "Performance");
    assert.equal(parsed.dailyLoadSeries.length, 3);
    // Chronological ascending order (oldest -> newest)
    assert.equal(parsed.dailyLoadSeries[0].date, "2026-12-07");
    assert.equal(parsed.dailyLoadSeries[0].load, 57);
    assert.equal(parsed.dailyLoadSeries[0].baseFitness, 62);
    assert.equal(parsed.dailyLoadSeries[2].date, "2026-12-13");
    assert.equal(parsed.dailyLoadSeries[2].load, 34);
    assert.equal(parsed.dailyLoadSeries[2].baseFitness, 56);
  });

  it("parses live COROS EU queryDailyHealthData (--- YYYYMMDD ---) and queryRestingHeartRate", () => {
    const dailySample = `Daily Health Data — Last 7 days | Resting HR: 44 bpm | HRV Baseline: 42 ms
Note: sleep entries are dated by their wake-up day.

--- 20261207 ---
Steps: 8,046 | Calories: 342 kcal | Exercise: 6 min
Stress: Avg 24

--- 20261213 ---
Steps: 213 | Calories: 68 kcal | Exercise: 0 min
Stress: Avg 16`;

    const daily = parseDailyHealthData(dailySample);
    assert.equal(daily.length, 2);
    assert.equal(daily[0].date, "2026-12-07");
    assert.equal(daily[0].steps, 8046);
    assert.equal(daily[0].calories, 342);
    assert.equal(daily[0].workoutMinutes, 6);
    assert.equal(daily[0].avgStress, 24);
    assert.equal(daily[1].date, "2026-12-13");
    assert.equal(daily[1].steps, 213);

    const rhr = parseHeartRateTrend(
      `Resting Heart Rate — Last 30 days\n========================\n\n2026-12-13: 51 bpm\n2026-11-14: 49 bpm`,
    );
    assert.equal(rhr.length, 2);
    assert.equal(rhr[0].bpm, 51);
    assert.equal(rhr[1].date, "2026-11-14");
    assert.equal(rhr[1].bpm, 49);
  });

  it("parses daily stress levels (avg/min/max) and sorts chronologically", () => {
    const stressText = `Stress Level — Last 14 days
========================

--- 20261213 ---
Stress: Avg 26 | Min: 12 | Max: 64

--- 20261207 ---
Average Stress: 38
Min Stress: 15
Max Stress: 72`;

    const parsed = parseStressLevel(stressText);
    assert.deepEqual(parsed, [
      { date: "2026-12-07", avgStress: 38, minStress: 15, maxStress: 72 },
      { date: "2026-12-13", avgStress: 26, minStress: 12, maxStress: 64 },
    ]);

    const series = computeDailyStressSeries({
      stressDays: parsed,
      dailyHealth: [
        { date: "2026-12-10", steps: 7100, avgStress: 55 },
        { date: "2026-12-13", steps: 9200, avgStress: 30 },
      ],
      windowStart: "2026-12-07",
      endDate: "2026-12-13",
    });
    assert.equal(series.length, 3);
    assert.equal(series[0].date, "2026-12-07");
    assert.equal(series[0].zone, "low");
    assert.equal(series[1].date, "2026-12-10");
    assert.equal(series[1].avgStress, 55);
    assert.equal(series[1].zone, "medium");
    assert.equal(series[2].date, "2026-12-13");
    assert.equal(series[2].avgStress, 26); // stressDays wins over dailyHealth
    assert.equal(series[2].minStress, 12);
    assert.equal(series[2].zone, "low");

    assert.equal(getStressZone(20), "rest");
    assert.equal(getStressZone(35), "low");
    assert.equal(getStressZone(60), "medium");
    assert.equal(getStressZone(80), "high");

    const demo14 = buildDemoDashboard("2026-12-17", "fr", 14);
    const demo90 = buildDemoDashboard("2026-12-17", "fr", 90);
    assert.equal(demo14.stressDays.length, 14);
    assert.equal(demo90.stressDays.length, 90);
    assert.equal(demo90.stressDays[89].date, "2026-12-17");
  });
});

describe("Biometric scoring engine", () => {
  it("computes consistent Sleep, Recovery tiers, and 0-21 Strain", () => {
    assert.equal(getRecoveryTier(82), "green");
    assert.equal(getRecoveryTier(55), "amber");
    assert.equal(getRecoveryTier(24), "red");

    const window = getOptimalStrainWindow(85);
    assert.equal(window.min, 14.0);
    assert.equal(window.max, 18.2);

    const hero = computeBiometricHero({
      selectedDate: "2026-10-15",
      sleepDays: [
        {
          date: "2026-10-15",
          sleepScore: 91,
          totalMinutes: 477,
          mainSleepMinutes: 477,
          deepMinutes: 129,
          lightMinutes: 196,
          remMinutes: 148,
          awakeMinutes: 5,
          deepPct: 27,
          lightPct: 41,
          remPct: 31,
          napsMinutes: 0,
        },
      ],
      hrvDays: [{ date: "2026-10-15", avgHrv: 71, baselineMin: 55, baselineMax: 74, timeSeries: [] }],
      restingHrDays: [{ date: "2026-10-15", bpm: 46 }],
      avgHrDays: [{ date: "2026-10-15", bpm: 68 }],
      stressDays: [{ date: "2026-10-15", avgStress: 26 }],
      dailyHealth: [{ date: "2026-10-15", steps: 12000, calories: 2600 }],
      recoveryStatus: { percent: 88, level: "High", hoursToFullRecovery: 4 },
      healthCheck: { hr: 47, hrv: 71, stress: 21, respirationRate: 14.2, spo2: 98 },
      trainingLoad: { weeklyLoad: 580, dailyLoadSeries: [{ date: "2026-10-15", load: 112 }] },
      activities: [
        {
          labelId: "1",
          sportType: 100,
          sportName: "Course à pied",
          title: "Seuil",
          date: "2026-10-15",
          durationSeconds: 3120,
          distanceKm: 11.4,
          trainingLoad: 112,
          strainContribution: 12.7,
        },
      ],
    });

    assert.equal(hero.sleepScore, 91);
    assert.equal(hero.recoveryTier, "green");
    assert.ok(hero.strainScore > 10 && hero.strainScore < 16);
  });
});

describe("Encrypted chunked session cookies", () => {
  it("encrypts, splits into <3KB chunks, reassembles, and detects tampering", () => {
    const bigSession = {
      accessToken: "jwt.".repeat(1100),
      refreshToken: "ref.".repeat(400),
      expiresAtEpoch: 1900000000,
      tokenType: "Bearer",
      scope: "openid offline_access mcp.tools",
      issuer: "https://mcpeu.coros.com",
      mcpUrl: "https://mcpeu.coros.com/mcp",
      region: "eu",
    };

    const sealed = encryptPayload(bigSession);
    const chunks = splitIntoChunks(sealed, 2800);
    assert.ok(chunks.length >= 2);
    for (const chunk of chunks) {
      assert.ok(chunk.length <= 2800);
    }

    const restored = decryptPayload<typeof bigSession>(chunks.join(""));
    assert.deepEqual(restored, bigSession);

    const tampered = `${sealed.slice(0, -4)}AAAA`;
    assert.equal(decryptPayload(tampered), null);
  });
});
