import type { Locale } from "@/lib/i18n/locale";

export type UnitSystem = "metric" | "imperial";
export type StartTab = "today" | "biology" | "strain" | "training";
export type HistoryRangePref = 14 | 30 | 90 | 180 | 365;
export type GlassTempoPref = "quick" | "default";

export interface AppPreferences {
  unitSystem: UnitSystem;
  sleepGoalMinutes: number;
  stepsGoal: number;
  ambientAura: boolean;
  glassTempo: GlassTempoPref;
  defaultTab: StartTab;
  defaultHistoryDays: HistoryRangePref;
}

export const DEFAULT_APP_PREFERENCES: AppPreferences = {
  unitSystem: "metric",
  sleepGoalMinutes: 480,
  stepsGoal: 10000,
  ambientAura: true,
  glassTempo: "quick",
  defaultTab: "today",
  defaultHistoryDays: 14,
};

export const KM_TO_MILES = 0.621371;
export const METERS_TO_FEET = 3.28084;

const VALID_UNITS = new Set<UnitSystem>(["metric", "imperial"]);
const VALID_TEMPOS = new Set<GlassTempoPref>(["quick", "default"]);
const VALID_START_TABS = new Set<StartTab>([
  "today",
  "biology",
  "strain",
  "training",
]);
const VALID_HISTORY_RANGES = new Set<HistoryRangePref>([14, 30, 90, 180, 365]);

export function sanitizePreferences(raw: unknown): AppPreferences {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_APP_PREFERENCES };
  }

  const obj = raw as Record<string, unknown>;

  const unitSystem =
    typeof obj.unitSystem === "string" &&
    VALID_UNITS.has(obj.unitSystem as UnitSystem)
      ? (obj.unitSystem as UnitSystem)
      : DEFAULT_APP_PREFERENCES.unitSystem;

  const glassTempo =
    typeof obj.glassTempo === "string" &&
    VALID_TEMPOS.has(obj.glassTempo as GlassTempoPref)
      ? (obj.glassTempo as GlassTempoPref)
      : DEFAULT_APP_PREFERENCES.glassTempo;

  const defaultTab =
    typeof obj.defaultTab === "string" &&
    VALID_START_TABS.has(obj.defaultTab as StartTab)
      ? (obj.defaultTab as StartTab)
      : DEFAULT_APP_PREFERENCES.defaultTab;

  const defaultHistoryDays =
    typeof obj.defaultHistoryDays === "number" &&
    VALID_HISTORY_RANGES.has(obj.defaultHistoryDays as HistoryRangePref)
      ? (obj.defaultHistoryDays as HistoryRangePref)
      : DEFAULT_APP_PREFERENCES.defaultHistoryDays;

  const ambientAura =
    typeof obj.ambientAura === "boolean"
      ? obj.ambientAura
      : DEFAULT_APP_PREFERENCES.ambientAura;

  let sleepGoalMinutes = DEFAULT_APP_PREFERENCES.sleepGoalMinutes;
  if (
    typeof obj.sleepGoalMinutes === "number" &&
    Number.isFinite(obj.sleepGoalMinutes)
  ) {
    const rounded = Math.round(obj.sleepGoalMinutes / 15) * 15;
    sleepGoalMinutes = Math.min(600, Math.max(360, rounded));
  }

  let stepsGoal = DEFAULT_APP_PREFERENCES.stepsGoal;
  if (typeof obj.stepsGoal === "number" && Number.isFinite(obj.stepsGoal)) {
    const rounded = Math.round(obj.stepsGoal / 500) * 500;
    stepsGoal = Math.min(20000, Math.max(4000, rounded));
  }

  return {
    unitSystem,
    sleepGoalMinutes,
    stepsGoal,
    ambientAura,
    glassTempo,
    defaultTab,
    defaultHistoryDays,
  };
}

export function formatDistance(
  km: number,
  unitSystem: UnitSystem,
  decimals = 1,
): string {
  if (!Number.isFinite(km) || km <= 0) {
    return unitSystem === "imperial"
      ? `${(0).toFixed(decimals)} mi`
      : `${(0).toFixed(decimals)} km`;
  }
  if (unitSystem === "imperial") {
    return `${(km * KM_TO_MILES).toFixed(decimals)} mi`;
  }
  return `${km.toFixed(decimals)} km`;
}

export function formatElevation(
  meters: number,
  unitSystem: UnitSystem,
): string {
  if (!Number.isFinite(meters)) {
    return unitSystem === "imperial" ? "0 ft" : "0 m";
  }
  if (unitSystem === "imperial") {
    return `${Math.round(meters * METERS_TO_FEET)} ft`;
  }
  return `${Math.round(meters)} m`;
}

export function formatPaceSeconds(
  secPerKm: number | undefined,
  unitSystem: UnitSystem,
): string {
  if (!secPerKm || !Number.isFinite(secPerKm) || secPerKm <= 0) {
    return "—";
  }
  const scaled = unitSystem === "imperial" ? secPerKm * 1.609344 : secPerKm;
  const totalSec = Math.round(scaled);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  const unit = unitSystem === "imperial" ? "/mi" : "/km";
  return `${mins}:${String(secs).padStart(2, "0")} ${unit}`;
}

export function formatPaceString(
  paceStr: string | undefined,
  unitSystem: UnitSystem,
): string {
  if (!paceStr || !paceStr.trim()) return "—";
  if (unitSystem === "imperial") {
    const match = paceStr.trim().match(/^(\d+):(\d{2})\s*\/km$/i);
    if (match) {
      const mins = Number.parseInt(match[1], 10);
      const secs = Number.parseInt(match[2], 10);
      if (Number.isFinite(mins) && Number.isFinite(secs)) {
        return formatPaceSeconds(mins * 60 + secs, "imperial");
      }
    }
  }
  return paceStr;
}

export function formatSleepGoal(minutes: number, locale: Locale): string {
  const safe = Math.max(0, Math.round(minutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  return locale === "fr"
    ? `${h}h${String(m).padStart(2, "0")}`
    : `${h}h ${String(m).padStart(2, "0")}m`;
}
