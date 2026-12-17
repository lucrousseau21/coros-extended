import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DAILY_STEPS_GOAL,
  DEFAULT_APP_PREFERENCES,
  formatDistance,
  formatElevation,
  formatPaceSeconds,
  formatPaceString,
  formatSleepGoal,
  sanitizePreferences,
} from "../units";

describe("App settings preferences sanitization", () => {
  it("fixes DAILY_STEPS_GOAL at 7000 and excludes stepsGoal from editable preferences", () => {
    assert.equal(DAILY_STEPS_GOAL, 7000);
    assert.equal("stepsGoal" in DEFAULT_APP_PREFERENCES, false);
  });

  it("returns defaults for invalid or empty input", () => {
    assert.deepEqual(sanitizePreferences(null), DEFAULT_APP_PREFERENCES);
    assert.deepEqual(sanitizePreferences(undefined), DEFAULT_APP_PREFERENCES);
    assert.deepEqual(sanitizePreferences("bad"), DEFAULT_APP_PREFERENCES);
    assert.deepEqual(sanitizePreferences({}), DEFAULT_APP_PREFERENCES);
  });

  it("clamps sleepGoalMinutes, strips legacy stepsGoal, and validates enum values", () => {
    const parsed = sanitizePreferences({
      unitSystem: "imperial",
      sleepGoalMinutes: 200,
      stepsGoal: 99999,
      ambientAura: false,
      glassTempo: "default",
      defaultTab: "strain",
      defaultHistoryDays: 90,
    });
    assert.deepEqual(parsed, {
      unitSystem: "imperial",
      sleepGoalMinutes: 360,
      ambientAura: false,
      glassTempo: "default",
      defaultTab: "strain",
      defaultHistoryDays: 90,
    });
    assert.equal("stepsGoal" in parsed, false);

    const rounded = sanitizePreferences({
      unitSystem: "stones",
      sleepGoalMinutes: 488, // -> 495 (nearest 15)
      stepsGoal: 10000,
      ambientAura: "yes",
      glassTempo: "fast",
      defaultTab: "connect", // not allowed as StartTab
      defaultHistoryDays: 42,
    });
    assert.deepEqual(rounded, {
      unitSystem: "metric",
      sleepGoalMinutes: 495,
      ambientAura: true,
      glassTempo: "quick",
      defaultTab: "today",
      defaultHistoryDays: 14,
    });
  });
});

describe("Metric & imperial formatting helpers", () => {
  it("formats distances cleanly in km and miles", () => {
    assert.equal(formatDistance(10, "metric", 1), "10.0 km");
    assert.equal(formatDistance(10, "imperial", 1), "6.2 mi");
    assert.equal(formatDistance(21.1, "metric", 2), "21.10 km");
    assert.equal(formatDistance(21.1, "imperial", 2), "13.11 mi");
    assert.equal(formatDistance(0, "imperial", 1), "0.0 mi");
  });

  it("formats elevation cleanly in meters and feet", () => {
    assert.equal(formatElevation(250, "metric"), "250 m");
    assert.equal(formatElevation(250, "imperial"), "820 ft");
    assert.equal(formatElevation(Number.NaN, "imperial"), "0 ft");
  });

  it("formats pace from seconds and /km strings", () => {
    assert.equal(formatPaceSeconds(270, "metric"), "4:30 /km");
    assert.equal(formatPaceSeconds(270, "imperial"), "7:15 /mi");
    assert.equal(formatPaceSeconds(0, "metric"), "—");
    assert.equal(formatPaceSeconds(undefined, "imperial"), "—");

    assert.equal(formatPaceString("4:30 /km", "metric"), "4:30 /km");
    assert.equal(formatPaceString("4:30 /km", "imperial"), "7:15 /mi");
    assert.equal(formatPaceString("4:15", "imperial"), "4:15");
    assert.equal(formatPaceString("", "metric"), "—");
  });

  it("formats sleep goals cleanly in French and English", () => {
    assert.equal(formatSleepGoal(480, "fr"), "8h00");
    assert.equal(formatSleepGoal(480, "en"), "8h 00m");
    assert.equal(formatSleepGoal(450, "fr"), "7h30");
    assert.equal(formatSleepGoal(450, "en"), "7h 30m");
  });
});
