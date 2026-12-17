import assert from "node:assert/strict";
import crypto from "node:crypto";
import { describe, it } from "node:test";
import {
  buildMonthlyBackfillChunks,
  extractJwtUserId,
  extractUserIdFromTokenResponse,
  isOwnerUserId,
  mergeDailyRecord,
  mergeDashboardWithArchive,
} from "../../coros/archive-merge";
import {
  decryptArchivePayload,
  deriveOwnerHash,
  encryptArchivePayload,
  resolveArchiveKeyMaterial,
} from "../archive-crypto";

function makeJwt(payload: Record<string, unknown>): string {
  const header = Buffer.from(
    JSON.stringify({ alg: "HS256", typ: "JWT" }),
  ).toString("base64url");
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${header}.${body}.sig`;
}

describe("Neon Archive Crypto", () => {
  it("encrypts and decrypts payloads with AES-256-GCM and rejects tampering or wrong keys", () => {
    const key = crypto.createHash("sha256").update("owner-secret-key").digest();
    const wrongKey = crypto.createHash("sha256").update("wrong-secret-key").digest();

    const sample = { date: "2026-12-13", sleepScore: 91, nested: [1, 2, 3] };
    const token = encryptArchivePayload(sample, key);
    assert.ok(token.startsWith("v1:"));

    const decrypted = decryptArchivePayload<typeof sample>(token, key);
    assert.deepEqual(decrypted, sample);

    // Wrong key must fail
    assert.equal(decryptArchivePayload(token, wrongKey), null);

    // Tampered token must fail authentication tag check
    const tampered = `${token.slice(0, -4)}AAAA`;
    assert.equal(decryptArchivePayload(tampered, key), null);
  });

  it("derives deterministic owner hashes isolated per userId and refuses ephemeral keys in production", () => {
    const key = crypto.createHash("sha256").update("archive-master-key").digest();
    const h1a = deriveOwnerHash("user-123", key);
    const h1b = deriveOwnerHash("user-123", key);
    const h2 = deriveOwnerHash("user-456", key);

    assert.equal(h1a, h1b);
    assert.equal(h1a.length, 64);
    assert.notEqual(h1a, h2);

    const prodNoKey = resolveArchiveKeyMaterial({
      NODE_ENV: "production",
    } as unknown as NodeJS.ProcessEnv);
    assert.equal(prodNoKey, null);

    const prodWithKey = resolveArchiveKeyMaterial({
      NODE_ENV: "production",
      COROS_DATA_ENCRYPTION_KEY: "a-very-strong-encryption-key-1234",
    } as unknown as NodeJS.ProcessEnv);
    assert.ok(Buffer.isBuffer(prodWithKey));
  });
});

describe("Owner Identity & Backfill Chunks", () => {
  it("extracts userId from id_token, access_token JWT, or direct OAuth fields", () => {
    const idJwt = makeJwt({ sub: "coros-uid-999" });
    const accessJwt = makeJwt({ openId: "open-abc-123" });

    assert.equal(extractJwtUserId(idJwt), "coros-uid-999");
    assert.equal(extractJwtUserId("opaque-token-without-dots"), undefined);

    assert.equal(
      extractUserIdFromTokenResponse({
        id_token: idJwt,
        access_token: accessJwt,
      }),
      "coros-uid-999",
    );
    assert.equal(
      extractUserIdFromTokenResponse({
        access_token: accessJwt,
      }),
      "open-abc-123",
    );
    assert.equal(
      extractUserIdFromTokenResponse({
        access_token: "opaque",
        userId: 424242,
      }),
      "424242",
    );
  });

  it("checks owner eligibility strictly (fail-closed, constant-time, comma-separated)", () => {
    assert.equal(isOwnerUserId("user-1", undefined), false);
    assert.equal(isOwnerUserId("user-1", ""), false);
    assert.equal(isOwnerUserId(undefined, "user-1"), false);
    assert.equal(isOwnerUserId("user-1", "user-2"), false);
    assert.equal(isOwnerUserId("user-1", "user-1"), true);
    assert.equal(isOwnerUserId("fp:abc123", "other-id, fp:abc123 , third"), true);
  });

  it("builds consecutive <= 31 day backfill chunks with zero gaps or overlaps", () => {
    const chunks = buildMonthlyBackfillChunks("2026-12-13", 3);
    assert.equal(chunks.length, 3);
    assert.deepEqual(chunks[0], { startDate: "2026-11-14", endDate: "2026-12-13" });
    assert.deepEqual(chunks[1], { startDate: "2026-10-15", endDate: "2026-11-13" });
    assert.deepEqual(chunks[2], { startDate: "2026-09-15", endDate: "2026-10-14" });

    for (const c of chunks) {
      const start = new Date(`${c.startDate}T12:00:00Z`).getTime();
      const end = new Date(`${c.endDate}T12:00:00Z`).getTime();
      const days = Math.floor((end - start) / 86400000) + 1;
      assert.ok(days >= 1 && days <= 31);
    }
  });
});

describe("Archive + Live Merge Logic", () => {
  it("merges daily records without losing existing fields", () => {
    const existing = {
      date: "2026-11-01",
      sleep: {
        date: "2026-11-01",
        sleepScore: 86,
        totalMinutes: 450,
        mainSleepMinutes: 450,
        deepMinutes: 100,
        lightMinutes: 230,
        remMinutes: 110,
        awakeMinutes: 10,
        deepPct: 22,
        lightPct: 51,
        remPct: 24,
        napsMinutes: 0,
      },
      stressTimeline: [{ time: "08:00", value: 25 }],
    };

    const merged = mergeDailyRecord(existing, {
      date: "2026-11-01",
      hrv: { date: "2026-11-01", avgHrv: 64, timeSeries: [] },
      stressTimeline: [],
    });

    assert.equal(merged.sleep?.sleepScore, 86);
    assert.equal(merged.hrv?.avgHrv, 64);
    assert.equal(merged.stressTimeline?.length, 1);
  });

  it("merges long archived history with live data, giving priority to live and computing historical load KPIs", () => {
    const merged = mergeDashboardWithArchive({
      windowStart: "2026-10-01",
      requestedDate: "2026-12-13",
      activityWindowStart: "2026-10-01",
      archivedDailyRecords: [
        {
          date: "2026-10-05",
          hrv: { date: "2026-10-05", avgHrv: 58, timeSeries: [] },
          dailyHealth: { date: "2026-10-05", steps: 8200, avgStress: 24 },
          loadPoint: {
            date: "2026-10-05",
            load: 60,
            baseFitness: 50,
            loadImpact: 60,
            loadRatio: 1.2,
            comment: "Optimized",
          },
        },
        {
          date: "2026-11-12",
          stressTimeline: [
            { time: "08:00", value: 20 },
            { time: "14:00", value: 40 },
          ],
        },
        {
          date: "2026-12-13",
          hrv: { date: "2026-12-13", avgHrv: 55, timeSeries: [] },
          stress: { date: "2026-12-13", avgStress: 29 },
        },
      ],
      archivedActivities: [
        {
          labelId: "act-old",
          sportType: 100,
          sportName: "Course à pied",
          title: "Sortie Octobre",
          date: "2026-10-05",
          durationSeconds: 3600,
          distanceKm: 12,
          strainContribution: 11.2,
        },
        {
          labelId: "act-dup",
          sportType: 100,
          sportName: "Course à pied",
          title: "Ancien titre",
          date: "2026-12-13",
          durationSeconds: 1800,
          distanceKm: 5,
          strainContribution: 6.4,
        },
      ],
      archivedSnapshots: {
        fitness: { vo2max: 49, runningLevel: 71, racePredictions: [] },
      },
      live: {
        sleepDays: [],
        hrvDays: [{ date: "2026-12-13", avgHrv: 69, timeSeries: [] }],
        restingHrDays: [],
        avgHrDays: [],
        stressDays: [],
        stressTimeline: [],
        healthCheck: null,
        dailyHealth: [{ date: "2026-12-12", steps: 7400, avgStress: 33 }],
        recoveryStatus: null,
        trainingLoad: {
          dailyLoadSeries: [
            {
              date: "2026-12-13",
              load: 34,
              baseFitness: 56,
              loadImpact: 34,
              loadRatio: 0.6,
              comment: "Performance",
            },
          ],
        },
        fitnessAssessment: null,
        activities: [
          {
            labelId: "act-dup",
            sportType: 100,
            sportName: "Course à pied",
            title: "Titre Live",
            date: "2026-12-13",
            durationSeconds: 1900,
            distanceKm: 5.2,
            strainContribution: 6.8,
          },
        ],
        userProfile: null,
        devices: [],
      },
    });

    // Live overwrites archived 2026-12-13, while archived 2026-10-05 stays intact
    assert.equal(merged.hrvDays.length, 2);
    assert.equal(merged.hrvDays[0].date, "2026-10-05");
    assert.equal(merged.hrvDays[1].avgHrv, 69);

    // Daily stress series populated across the 90-day range from stress, dailyHealth, and stressTimeline
    assert.deepEqual(merged.stressDays, [
      {
        date: "2026-10-05",
        avgStress: 24,
        minStress: undefined,
        maxStress: undefined,
      },
      {
        date: "2026-11-12",
        avgStress: 30,
        minStress: 20,
        maxStress: 40,
      },
      {
        date: "2026-12-12",
        avgStress: 33,
      },
      {
        date: "2026-12-13",
        avgStress: 29,
        minStress: undefined,
        maxStress: undefined,
      },
    ]);

    // Activities sorted descending and deduplicated with live winning
    assert.equal(merged.activities.length, 2);
    assert.equal(merged.activities[0].labelId, "act-dup");
    assert.equal(merged.activities[0].title, "Titre Live");
    assert.equal(merged.activities[1].labelId, "act-old");

    // Training load CTL/ATL derived chronologically up to requestedDate
    assert.equal(merged.trainingLoad?.baseFitness, 56);
    assert.equal(merged.trainingLoad?.loadImpact, 34);
    assert.equal(merged.trainingLoad?.loadRatio, 0.6);
    assert.equal(merged.trainingLoad?.statusLabel, "Performance");

    // Snapshot fallback
    assert.equal(merged.fitnessAssessment?.vo2max, 49);
  });
});
