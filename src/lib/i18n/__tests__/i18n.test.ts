import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getOfficialCatalogFallback } from "../../coros/catalog";
import {
  buildDemoActivityDetail,
  buildDemoDashboard,
  buildDemoTrainingData,
} from "../../coros/demo-data";
import { computeBiometricHero } from "../../coros/metrics";
import { localizeRaceDistance, resolveSportName } from "../../coros/parsers";
import {
  detectLocaleFromAcceptLanguage,
  getIntlLocale,
  normalizeLocale,
  resolveRequestLocale,
} from "../locale";
import { messages } from "../messages";

function collectLeafEntries(
  obj: Record<string, unknown>,
  prefix = "",
): Array<[string, string]> {
  const out: Array<[string, string]> = [];
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (typeof v === "string") {
      out.push([path, v]);
    } else if (v && typeof v === "object" && !Array.isArray(v)) {
      out.push(...collectLeafEntries(v as Record<string, unknown>, path));
    }
  }
  return out;
}

describe("i18n locale detection & resolution", () => {
  it("normalizes locale strings accurately", () => {
    assert.equal(normalizeLocale("fr"), "fr");
    assert.equal(normalizeLocale("fr-FR"), "fr");
    assert.equal(normalizeLocale("FR_CA"), "fr");
    assert.equal(normalizeLocale("en"), "en");
    assert.equal(normalizeLocale("en-US"), "en");
    assert.equal(normalizeLocale("de-DE"), null);
    assert.equal(normalizeLocale(""), null);
    assert.equal(normalizeLocale(null), null);
  });

  it("detects French vs non-French from Accept-Language header", () => {
    assert.equal(
      detectLocaleFromAcceptLanguage("fr-FR,fr;q=0.9,en-US;q=0.8"),
      "fr",
    );
    assert.equal(detectLocaleFromAcceptLanguage("fr"), "fr");
    assert.equal(detectLocaleFromAcceptLanguage("fr-CA"), "fr");
    assert.equal(detectLocaleFromAcceptLanguage("fr-CH,de-CH;q=0.8"), "fr");
    assert.equal(detectLocaleFromAcceptLanguage("de-DE;q=0.5,fr-FR;q=0.9"), "fr");

    assert.equal(detectLocaleFromAcceptLanguage("en-US,en;q=0.9"), "en");
    assert.equal(
      detectLocaleFromAcceptLanguage("en-GB,en;q=0.9,fr;q=0.5"),
      "en",
    );
    assert.equal(detectLocaleFromAcceptLanguage("de-DE,de;q=0.9"), "en");
    assert.equal(detectLocaleFromAcceptLanguage("es-ES"), "en");
    assert.equal(detectLocaleFromAcceptLanguage("ja"), "en");
    assert.equal(detectLocaleFromAcceptLanguage("fr;q=0,en;q=0.8"), "en");

    assert.equal(detectLocaleFromAcceptLanguage("*"), null);
    assert.equal(detectLocaleFromAcceptLanguage(""), null);
    assert.equal(detectLocaleFromAcceptLanguage(undefined), null);
  });

  it("resolves locale precedence: cookie -> Accept-Language -> FR country -> en", () => {
    assert.equal(
      resolveRequestLocale({
        cookieLocale: "en",
        acceptLanguage: "fr-FR",
        countryCode: "FR",
      }),
      "en",
    );
    assert.equal(
      resolveRequestLocale({
        cookieLocale: "fr",
        acceptLanguage: "en-US",
        countryCode: "US",
      }),
      "fr",
    );
    assert.equal(
      resolveRequestLocale({
        cookieLocale: null,
        acceptLanguage: "en-US,en;q=0.9",
        countryCode: "FR",
      }),
      "en",
    );
    assert.equal(
      resolveRequestLocale({
        cookieLocale: null,
        acceptLanguage: null,
        countryCode: "FR",
      }),
      "fr",
    );
    assert.equal(
      resolveRequestLocale({
        cookieLocale: null,
        acceptLanguage: "*",
        countryCode: "fr",
      }),
      "fr",
    );
    assert.equal(
      resolveRequestLocale({
        cookieLocale: null,
        acceptLanguage: null,
        countryCode: "US",
      }),
      "en",
    );
    assert.equal(
      resolveRequestLocale({
        cookieLocale: null,
        acceptLanguage: null,
        countryCode: null,
      }),
      "en",
    );
    assert.equal(getIntlLocale("fr"), "fr-FR");
    assert.equal(getIntlLocale("en"), "en-US");
  });
});

describe("i18n message dictionary parity", () => {
  it("has identical keys and non-empty strings in fr and en", () => {
    const frEntries = collectLeafEntries(
      messages.fr as unknown as Record<string, unknown>,
    );
    const enEntries = collectLeafEntries(
      messages.en as unknown as Record<string, unknown>,
    );
    const frMap = new Map(frEntries);
    const enMap = new Map(enEntries);

    assert.equal(frMap.size, enMap.size);
    for (const [key, val] of frMap) {
      assert.ok(val.trim().length > 0, `Empty FR value for ${key}`);
      const enVal = enMap.get(key);
      assert.ok(
        typeof enVal === "string" && enVal.trim().length > 0,
        `Missing or empty EN value for ${key}`,
      );
    }
  });
});

describe("Localized COROS domain outputs", () => {
  it("localizes demo dashboard, activity detail, training data, hero guidance, and catalog", () => {
    const enDash = buildDemoDashboard("2026-10-15", "en");
    const frDash = buildDemoDashboard("2026-10-15", "fr");
    assert.equal(enDash.hero.coachTitle, "Ready to perform");
    assert.equal(frDash.hero.coachTitle, "Prêt pour performer");
    assert.equal(enDash.activities[0].sportName, "Running");
    assert.equal(frDash.activities[0].sportName, "Course à pied");
    assert.equal(
      enDash.fitnessAssessment?.racePredictions[2].distanceLabel,
      "Half Marathon",
    );
    assert.equal(
      frDash.fitnessAssessment?.racePredictions[2].distanceLabel,
      "Semi-marathon",
    );

    const enDetail = buildDemoActivityDetail("demo-run-today", 100, "en");
    const frDetail = buildDemoActivityDetail("demo-run-today", 100, "fr");
    assert.ok(enDetail.summaryText.startsWith("Duration:"));
    assert.ok(frDetail.summaryText.startsWith("Durée:"));

    const enTrain = buildDemoTrainingData("en");
    const frTrain = buildDemoTrainingData("fr");
    assert.equal(enTrain.plans[0].statusLabel, "In Progress");
    assert.equal(frTrain.plans[0].statusLabel, "En cours");

    const heroAmberEn = computeBiometricHero({
      selectedDate: "2026-10-15",
      sleepDays: enDash.sleepDays,
      hrvDays: enDash.hrvDays,
      restingHrDays: enDash.restingHrDays,
      avgHrDays: enDash.avgHrDays,
      stressDays: enDash.stressDays,
      dailyHealth: enDash.dailyHealth,
      recoveryStatus: { percent: 25, level: "Low" },
      healthCheck: enDash.healthCheck,
      trainingLoad: enDash.trainingLoad,
      activities: enDash.activities,
      locale: "en",
    });
    assert.equal(heroAmberEn.coachTitle, "Controlled load advised");

    const heroRedEn = computeBiometricHero({
      selectedDate: "2026-10-15",
      sleepDays: [{ date: "2026-10-15", sleepScore: 25, totalMinutes: 240, mainSleepMinutes: 240, deepMinutes: 20, deepPct: 8, lightMinutes: 180, lightPct: 75, remMinutes: 20, remPct: 8, awakeMinutes: 20, napsMinutes: 0 }],
      hrvDays: [{ date: "2026-10-15", avgHrv: 20, baselineMin: 60, baselineMax: 80, timeSeries: [] }],
      restingHrDays: [{ date: "2026-10-15", bpm: 65 }],
      avgHrDays: enDash.avgHrDays,
      stressDays: enDash.stressDays,
      dailyHealth: [],
      recoveryStatus: { percent: 15, level: "Low" },
      healthCheck: null,
      trainingLoad: enDash.trainingLoad,
      activities: enDash.activities,
      locale: "en",
    });
    assert.equal(heroRedEn.coachTitle, "Recovery priority");

    assert.equal(resolveSportName(100, undefined, "en"), "Running");
    assert.equal(resolveSportName(100, undefined, "fr"), "Course à pied");
    assert.equal(localizeRaceDistance("Semi-marathon", "en"), "Half Marathon");
    assert.equal(localizeRaceDistance("Half Marathon", "fr"), "Semi-marathon");

    const enCatalog = getOfficialCatalogFallback("en");
    const frCatalog = getOfficialCatalogFallback("fr");
    assert.equal(enCatalog.length, frCatalog.length);
    assert.ok(enCatalog[0].description?.includes("Search activities"));
  });
});
