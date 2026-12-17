import type { Locale } from "@/lib/i18n/locale";
import type {
  ActivityDetailResponse,
  ActivityLap,
  CorosDevice,
  DailyHealthSummary,
  FitnessAssessment,
  HealthCheckSnapshot,
  HeartRateDay,
  HrvDay,
  HrvPoint,
  MenstruationSummary,
  RacePrediction,
  RecoveryStatus,
  ScheduledWorkoutItem,
  SleepDay,
  SportActivity,
  StressDay,
  StressPoint,
  TrainingLoadAssessment,
  TrainingPlanDetails,
  TrainingPlanSummary,
  TrainingScheduleDay,
  UserProfile,
  WorkoutLibraryItem,
} from "./types";

const SPORT_NAMES_FR: Record<number, string> = {
  1: "Course à pied",
  2: "Cyclisme",
  3: "Natation",
  4: "Repos / Muscu",
  5: "Trail",
  100: "Course à pied",
  101: "Tapis de course",
  102: "Trail",
  103: "Piste",
  104: "Randonnée",
  105: "Marche",
  200: "Cyclisme",
  201: "Home Trainer",
  202: "Gravel / VTT",
  300: "Natation piscine",
  301: "Eau libre",
  400: "Musculation",
  402: "Renforcement",
  500: "Triathlon",
  9807: "Randonnée / Multi",
};

const SPORT_NAMES_EN: Record<number, string> = {
  1: "Running",
  2: "Cycling",
  3: "Swimming",
  4: "Rest / Strength",
  5: "Trail",
  100: "Running",
  101: "Treadmill",
  102: "Trail",
  103: "Track",
  104: "Hike",
  105: "Walking",
  200: "Cycling",
  201: "Indoor Cycling",
  202: "Gravel / MTB",
  300: "Pool Swim",
  301: "Open Water",
  400: "Strength",
  402: "Conditioning",
  500: "Triathlon",
  9807: "Hike / Multisport",
};

export function resolveSportName(
  code: number,
  fallbackText?: string,
  locale: Locale = "fr",
): string {
  const dict = locale === "en" ? SPORT_NAMES_EN : SPORT_NAMES_FR;
  if (dict[code]) return dict[code];
  if (code >= 100 && code < 200) {
    return locale === "en" ? "Run / Trail" : "Course / Trail";
  }
  if (code >= 200 && code < 300) {
    return locale === "en" ? "Cycling" : "Cyclisme";
  }
  if (code >= 300 && code < 400) {
    return locale === "en" ? "Swimming" : "Natation";
  }
  if (code >= 400 && code < 500) {
    return locale === "en" ? "Strength" : "Renforcement";
  }
  if (fallbackText && !/^Sport\(\d+\)$/i.test(fallbackText.trim())) {
    const clean = fallbackText.trim();
    if (locale === "en" && clean === "Séance COROS") {
      return "COROS Workout";
    }
    return clean;
  }
  return code ? `Sport #${code}` : locale === "en" ? "Activity" : "Activité";
}

export function localizeRaceDistance(
  distanceLabel: string,
  locale: Locale = "fr",
): string {
  if (locale === "en" && distanceLabel === "Semi-marathon") {
    return "Half Marathon";
  }
  if (locale === "fr" && distanceLabel === "Half Marathon") {
    return "Semi-marathon";
  }
  return distanceLabel;
}

export function tryParseJson(raw: unknown): unknown {
  if (raw !== undefined && raw !== null && typeof raw === "object") {
    return raw;
  }
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    try {
      return JSON.parse(trimmed);
    } catch {
      // try embedded JSON block
    }
  }
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) {
    try {
      return JSON.parse(fenced[1].trim());
    } catch {
      return null;
    }
  }
  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    try {
      return JSON.parse(trimmed.slice(firstBrace, lastBrace + 1));
    } catch {
      return null;
    }
  }
  return null;
}

export function parseDurationMinutes(value: string | number | undefined): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value > 1000 ? Math.round(value / 60) : Math.round(value);
  }
  if (typeof value !== "string") return 0;
  const hMatch = value.match(/(\d+)\s*h/i);
  const mMatch = value.match(/(\d+)\s*(?:min|m\b)/i);
  if (hMatch || mMatch) {
    return (hMatch ? Number(hMatch[1]) * 60 : 0) + (mMatch ? Number(mMatch[1]) : 0);
  }
  const colonParts = value.trim().split(":").map(Number);
  if (colonParts.length === 3 && colonParts.every((n) => !Number.isNaN(n))) {
    return colonParts[0] * 60 + colonParts[1];
  }
  if (colonParts.length === 2 && colonParts.every((n) => !Number.isNaN(n))) {
    return colonParts[0] * 60 + colonParts[1];
  }
  const plain = Number.parseFloat(value);
  return Number.isFinite(plain) ? Math.round(plain) : 0;
}

export function parseDurationSeconds(value: string | number | undefined): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.round(value);
  }
  if (typeof value !== "string") return 0;
  const trimmed = value.trim();
  const parts = trimmed.split(":").map((p) => Number.parseFloat(p));
  if (parts.length === 3 && parts.every((n) => !Number.isNaN(n))) {
    return Math.round(parts[0] * 3600 + parts[1] * 60 + parts[2]);
  }
  if (parts.length === 2 && parts.every((n) => !Number.isNaN(n))) {
    return Math.round(parts[0] * 60 + parts[1]);
  }
  const h = trimmed.match(/(\d+)\s*h/i);
  const m = trimmed.match(/(\d+)\s*min/i);
  const s = trimmed.match(/(\d+)\s*s/i);
  if (h || m || s) {
    return (
      (h ? Number(h[1]) * 3600 : 0) +
      (m ? Number(m[1]) * 60 : 0) +
      (s ? Number(s[1]) : 0)
    );
  }
  const num = Number.parseFloat(trimmed);
  return Number.isFinite(num) ? Math.round(num) : 0;
}

export function normalizeDateIso(input?: string | number): string {
  if (input === undefined || input === null) return "";
  const str = String(input).trim();
  const iso = str.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const compact = str.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (compact) return `${compact[1]}-${compact[2]}-${compact[3]}`;
  return str;
}

function extractNumber(line: string, pattern: RegExp): number | undefined {
  const m = line.match(pattern);
  if (!m) return undefined;
  const num = Number.parseFloat(m[1].replace(",", "."));
  return Number.isFinite(num) ? num : undefined;
}

export function unwrapEscapedText(rawText: string): string {
  let current = rawText.trim();
  for (let i = 0; i < 2; i += 1) {
    if (current.startsWith('"') && current.endsWith('"')) {
      try {
        const parsed = JSON.parse(current);
        if (typeof parsed === "string") {
          current = parsed.trim();
          continue;
        }
      } catch {
        // ignore
      }
    }
    break;
  }
  if (!current.includes("\n") && current.includes("\\n")) {
    current = current
      .replace(/\\r\\n/g, "\n")
      .replace(/\\n/g, "\n")
      .replace(/\\t/g, "\t");
  }
  return current;
}

function splitDateBlocks(rawText: string): Array<{ date: string; block: string }> {
  const lines = unwrapEscapedText(rawText).split(/\r?\n/);
  const blocks: Array<{ date: string; lines: string[] }> = [];
  let current: { date: string; lines: string[] } | null = null;

  for (const line of lines) {
    const dateMatch = line.match(/\b(20\d{2}[-/]?\d{2}[-/]?\d{2})\b/);
    if (
      dateMatch &&
      /^\s*(?:[-*•=]+\s*)?(?:#+\s*)?(?:\*\*)?(?:Date\s*:\s*)?(?:\d+\.\s*)?20\d{2}/i.test(
        line,
      )
    ) {
      const normalized = normalizeDateIso(dateMatch[1].replace(/\//g, "-"));
      if (!current || current.date !== normalized) {
        current = { date: normalized, lines: [line] };
        blocks.push(current);
        continue;
      }
    }
    if (current) {
      current.lines.push(line);
    } else if (dateMatch) {
      current = {
        date: normalizeDateIso(dateMatch[1].replace(/\//g, "-")),
        lines: [line],
      };
      blocks.push(current);
    }
  }

  return blocks.map((b) => ({ date: b.date, block: b.lines.join("\n") }));
}

export function parseSleepOverview(
  rawText: string,
  structured?: unknown,
): SleepDay[] {
  const json = tryParseJson(structured ?? rawText);
  if (json && typeof json === "object") {
    const arr = Array.isArray(json)
      ? json
      : Array.isArray((json as Record<string, unknown>).records)
        ? ((json as Record<string, unknown>).records as unknown[])
        : Array.isArray((json as Record<string, unknown>).days)
          ? ((json as Record<string, unknown>).days as unknown[])
          : null;
    if (arr && arr.length > 0) {
      return arr
        .map((item) => {
          const obj = item as Record<string, unknown>;
          const date = normalizeDateIso(
            String(obj.date ?? obj.wakeDate ?? obj.happenDay ?? ""),
          );
          const mainSleepMinutes = parseDurationMinutes(
            (obj.mainSleepMinutes as number | string) ??
              (obj.mainSleep as number | string) ??
              (obj.asleepMinutes as number | string) ??
              0,
          );
          const totalMinutes =
            parseDurationMinutes(
              (obj.totalMinutes as number | string) ??
                (obj.dailySleep as number | string) ??
                0,
            ) || mainSleepMinutes;
          const deepPct = Number(obj.deepPct ?? obj.deepRatio ?? 0);
          const lightPct = Number(obj.lightPct ?? obj.lightRatio ?? 0);
          const remPct = Number(obj.remPct ?? obj.remRatio ?? 0);
          const awakeMinutes = parseDurationMinutes(
            (obj.awakeMinutes as number | string) ??
              (obj.awakeTime as number | string) ??
              0,
          );
          const deepMinutes =
            Number(obj.deepMinutes) ||
            Math.round((mainSleepMinutes * deepPct) / 100);
          const remMinutes =
            Number(obj.remMinutes) ||
            Math.round((mainSleepMinutes * remPct) / 100);
          const lightMinutes =
            Number(obj.lightMinutes) ||
            Math.max(0, mainSleepMinutes - deepMinutes - remMinutes);

          return {
            date,
            sleepScore:
              obj.sleepScore !== undefined ? Number(obj.sleepScore) : null,
            totalMinutes,
            mainSleepMinutes,
            deepMinutes,
            lightMinutes,
            remMinutes,
            awakeMinutes,
            deepPct,
            lightPct,
            remPct,
            windowStart:
              typeof obj.windowStart === "string" ? obj.windowStart : undefined,
            windowEnd:
              typeof obj.windowEnd === "string" ? obj.windowEnd : undefined,
            napsMinutes: parseDurationMinutes(
              (obj.napsMinutes as number | string) ?? 0,
            ),
          } satisfies SleepDay;
        })
        .filter((d) => d.date);
    }
  }

  const blocks = splitDateBlocks(rawText);
  const days: SleepDay[] = [];
  for (const { date, block } of blocks) {
    const sleepScore = extractNumber(
      block,
      /(?:Sleep Score|Score de sommeil)\s*:\s*(\d+(?:\.\d+)?)/i,
    );
    const dailySleepStr = block.match(/(?:Daily Sleep|Sommeil total)\s*:\s*([^\n(]+)/i)?.[1];
    const mainSleepStr = block.match(/(?:Main Sleep(?:\s*\(asleep\))?|Sommeil principal)\s*:\s*([^\n(]+)/i)?.[1];
    const mainSleepMinutes = parseDurationMinutes(mainSleepStr || dailySleepStr);
    const totalMinutes = parseDurationMinutes(dailySleepStr) || mainSleepMinutes;

    const deepPct =
      extractNumber(block, /Deep(?:\s*Sleep)?\s*(?:Ratio)?\s*:\s*(\d+(?:\.\d+)?)\s*%/i) ?? 0;
    const lightPct =
      extractNumber(block, /Light(?:\s*Sleep)?\s*(?:Ratio)?\s*:\s*(\d+(?:\.\d+)?)\s*%/i) ?? 0;
    const remPct =
      extractNumber(block, /REM(?:\s*Sleep)?\s*(?:Ratio)?\s*:\s*(\d+(?:\.\d+)?)\s*%/i) ?? 0;
    const awakeMinutes =
      extractNumber(block, /Awake(?:\s*Time)?\s*:\s*(\d+)\s*min/i) ?? 0;
    const napsMinutes =
      extractNumber(block, /Naps(?:\s*Total)?\s*:\s*(\d+)\s*min/i) ?? 0;

    const windowMatch = block.match(
      /Main Sleep Window\s*:\s*(?:\d{4}-\d{2}-\d{2}\s+)?(\d{2}:\d{2})\s*[-–]\s*(?:\d{4}-\d{2}-\d{2}\s+)?(\d{2}:\d{2})/i,
    );

    const deepMinutes = Math.round((mainSleepMinutes * deepPct) / 100);
    const remMinutes = Math.round((mainSleepMinutes * remPct) / 100);
    const lightMinutes =
      lightPct > 0
        ? Math.round((mainSleepMinutes * lightPct) / 100)
        : Math.max(0, mainSleepMinutes - deepMinutes - remMinutes);

    if (sleepScore !== undefined || mainSleepMinutes > 0 || totalMinutes > 0) {
      days.push({
        date,
        sleepScore: sleepScore ?? null,
        totalMinutes,
        mainSleepMinutes,
        deepMinutes,
        lightMinutes,
        remMinutes,
        awakeMinutes,
        deepPct,
        lightPct,
        remPct,
        windowStart: windowMatch?.[1],
        windowEnd: windowMatch?.[2],
        napsMinutes,
        rawText: block,
      });
    }
  }
  return days;
}

export function parseSleepHrv(rawText: string, structured?: unknown): HrvDay[] {
  const json = tryParseJson(structured ?? rawText);
  if (json && typeof json === "object") {
    const arr = Array.isArray(json)
      ? json
      : Array.isArray((json as Record<string, unknown>).records)
        ? ((json as Record<string, unknown>).records as unknown[])
        : null;
    if (arr && arr.length > 0) {
      return arr
        .map((item) => {
          const obj = item as Record<string, unknown>;
          return {
            date: normalizeDateIso(String(obj.date ?? obj.happenDay ?? "")),
            avgHrv: Number(obj.avgHrv ?? obj.hrv ?? 0),
            baselineMin:
              obj.baselineMin !== undefined ? Number(obj.baselineMin) : undefined,
            baselineMax:
              obj.baselineMax !== undefined ? Number(obj.baselineMax) : undefined,
            evaluation:
              typeof obj.evaluation === "string" ? obj.evaluation : undefined,
            timeSeries: Array.isArray(obj.timeSeries)
              ? (obj.timeSeries as HrvPoint[])
              : [],
          } satisfies HrvDay;
        })
        .filter((d) => d.date && d.avgHrv > 0);
    }
  }

  const days: HrvDay[] = [];
  const blocks = splitDateBlocks(rawText);

  // Global normal range if printed at header
  const globalRange = rawText.match(
    /(?:Normal\s*Range|Baseline|Plage normale)\s*:\s*(\d+(?:\.\d+)?)\s*[-–~]\s*(\d+(?:\.\d+)?)\s*ms/i,
  );
  const globalMin = globalRange ? Number(globalRange[1]) : undefined;
  const globalMax = globalRange ? Number(globalRange[2]) : undefined;

  for (const { date, block } of blocks) {
    const avgHrv =
      extractNumber(block, /(?:Average\s*HRV|Sleep\s*HRV|HRV)\s*:\s*(\d+(?:\.\d+)?)\s*ms?/i) ??
      extractNumber(block, /:\s*(\d+(?:\.\d+)?)\s*ms/i);
    const localRange = block.match(
      /(?:Normal\s*Range|Baseline)\s*:\s*(\d+(?:\.\d+)?)\s*[-–~]\s*(\d+(?:\.\d+)?)/i,
    );
    const evalMatch = block.match(/(?:Evaluation|Assessment|Status)\s*:\s*([^\n]+)/i);

    const timeSeries: HrvPoint[] = [];
    const tsMatches = block.matchAll(/\b(\d{2}:\d{2})\b[^\d\n]{1,12}(\d{2,3})\s*ms?/gi);
    for (const m of tsMatches) {
      const val = Number(m[2]);
      if (val >= 10 && val <= 250) {
        timeSeries.push({ time: m[1], value: val });
      }
    }

    if (avgHrv !== undefined && avgHrv > 0) {
      days.push({
        date,
        avgHrv,
        baselineMin: localRange ? Number(localRange[1]) : globalMin,
        baselineMax: localRange ? Number(localRange[2]) : globalMax,
        evaluation: evalMatch?.[1]?.trim(),
        timeSeries,
      });
    }
  }

  // Fallback line-by-line list "2026-10-15: 64 ms"
  if (days.length === 0) {
    const lineMatches = rawText.matchAll(
      /(20\d{2}-\d{2}-\d{2})[^\d\n]{1,24}(\d+(?:\.\d+)?)\s*ms/gi,
    );
    for (const m of lineMatches) {
      days.push({
        date: m[1],
        avgHrv: Number(m[2]),
        baselineMin: globalMin,
        baselineMax: globalMax,
        timeSeries: [],
      });
    }
  }

  return days;
}

export function parseHeartRateTrend(
  rawText: string,
  structured?: unknown,
): HeartRateDay[] {
  const json = tryParseJson(structured ?? rawText);
  if (Array.isArray(json)) {
    return json
      .map((item) => {
        const obj = item as Record<string, unknown>;
        return {
          date: normalizeDateIso(String(obj.date ?? obj.happenDay ?? "")),
          bpm: Number(obj.bpm ?? obj.restingHr ?? obj.avgHr ?? obj.value ?? 0),
        };
      })
      .filter((d) => d.date && d.bpm > 0);
  }

  const results: HeartRateDay[] = [];
  const lines = unwrapEscapedText(rawText).split(/\r?\n/);
  let currentDate = "";
  for (const line of lines) {
    const d = line.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
    if (d) currentDate = d[1];
    const bpmMatch =
      line.match(/(\d{2,3})\s*bpm/i) ??
      line.match(/(?:Resting\s*HR|Average\s*HR|HR|^\s*20\d{2}-\d{2}-\d{2})\s*:\s*(\d{2,3})\b/i);
    if (currentDate && bpmMatch) {
      const bpm = Number(bpmMatch[1]);
      if (bpm >= 25 && bpm <= 220 && !results.some((r) => r.date === currentDate)) {
        results.push({ date: currentDate, bpm });
      }
    }
  }
  return results;
}

export function parseStressLevel(
  rawText: string,
  structured?: unknown,
): StressDay[] {
  const json = tryParseJson(structured ?? rawText);
  if (json && typeof json === "object") {
    const arr = Array.isArray(json)
      ? json
      : Array.isArray((json as Record<string, unknown>).records)
        ? ((json as Record<string, unknown>).records as unknown[])
        : Array.isArray((json as Record<string, unknown>).days)
          ? ((json as Record<string, unknown>).days as unknown[])
          : Array.isArray((json as Record<string, unknown>).data)
            ? ((json as Record<string, unknown>).data as unknown[])
            : null;
    if (arr) {
      const byDate = new Map<string, StressDay>();
      for (const item of arr) {
        const obj = item as Record<string, unknown>;
        const date = normalizeDateIso(String(obj.date ?? obj.happenDay ?? ""));
        const avgStress = Number(
          obj.avgStress ?? obj.avg ?? obj.stress ?? obj.value ?? Number.NaN,
        );
        if (!date || !Number.isFinite(avgStress) || avgStress < 0) continue;
        const maxRaw = obj.maxStress ?? obj.max;
        const minRaw = obj.minStress ?? obj.min;
        const maxStress =
          maxRaw !== undefined && Number.isFinite(Number(maxRaw))
            ? Number(maxRaw)
            : undefined;
        const minStress =
          minRaw !== undefined && Number.isFinite(Number(minRaw))
            ? Number(minRaw)
            : undefined;
        byDate.set(date, {
          date,
          avgStress: Math.round(avgStress),
          maxStress: maxStress !== undefined ? Math.round(maxStress) : undefined,
          minStress: minStress !== undefined ? Math.round(minStress) : undefined,
        });
      }
      return Array.from(byDate.values()).sort((a, b) =>
        a.date.localeCompare(b.date),
      );
    }
  }

  const byDate = new Map<string, StressDay>();
  for (const { date, block } of splitDateBlocks(rawText)) {
    const val =
      extractNumber(
        block,
        /(?:Average\s*Stress|Avg\s*Stress|Stress|Average|Avg)\s*:?\s*(?:Avg\s*)?(\d+(?:\.\d+)?)/i,
      ) ??
      extractNumber(block, /20\d{2}[-/]?\d{2}[-/]?\d{2}\s*:\s*(\d{1,3})\b/) ??
      extractNumber(block, /:\s*(\d{1,3})\b/);
    const maxStress = extractNumber(
      block,
      /(?:Max(?:imum)?(?:\s*Stress)?|Peak)\s*:?\s*(\d+(?:\.\d+)?)/i,
    );
    const minStress = extractNumber(
      block,
      /(?:Min(?:imum)?(?:\s*Stress)?|Lowest)\s*:?\s*(\d+(?:\.\d+)?)/i,
    );
    if (val !== undefined && val >= 0 && val <= 100) {
      byDate.set(date, {
        date,
        avgStress: Math.round(val),
        maxStress:
          maxStress !== undefined && maxStress >= 0 && maxStress <= 100
            ? Math.round(maxStress)
            : undefined,
        minStress:
          minStress !== undefined && minStress >= 0 && minStress <= 100
            ? Math.round(minStress)
            : undefined,
      });
    }
  }
  return Array.from(byDate.values()).sort((a, b) =>
    a.date.localeCompare(b.date),
  );
}

export function parseStressTimeSeries(
  rawText: string,
  structured?: unknown,
): StressPoint[] {
  const json = tryParseJson(structured ?? rawText);
  if (Array.isArray(json)) {
    return json
      .map((item) => {
        const obj = item as Record<string, unknown>;
        const value = Number(obj.value ?? obj.stress ?? 0);
        return {
          time: String(obj.time ?? obj.timestamp ?? ""),
          value,
          zone: classifyStressZone(value),
        };
      })
      .filter((p) => p.time);
  }

  const points: StressPoint[] = [];
  const matches = rawText.matchAll(/\b(\d{2}:\d{2})\b[^\d\n]{1,12}(\d{1,3})\b/g);
  for (const m of matches) {
    const value = Number(m[2]);
    if (value >= 0 && value <= 100) {
      points.push({
        time: m[1],
        value,
        zone: classifyStressZone(value),
      });
    }
  }
  return points;
}

function classifyStressZone(value: number): StressPoint["zone"] {
  if (value <= 25) return "rest";
  if (value <= 50) return "low";
  if (value <= 75) return "medium";
  return "high";
}

export function parseHealthCheckTimeSeries(
  rawText: string,
  structured?: unknown,
): HealthCheckSnapshot | null {
  const json = tryParseJson(structured ?? rawText);
  if (json && typeof json === "object" && !Array.isArray(json)) {
    const obj = json as Record<string, unknown>;
    return {
      measuredAt:
        typeof obj.measuredAt === "string" ? obj.measuredAt : undefined,
      date: typeof obj.date === "string" ? normalizeDateIso(obj.date) : undefined,
      hr: obj.hr !== undefined ? Number(obj.hr) : undefined,
      hrv: obj.hrv !== undefined ? Number(obj.hrv) : undefined,
      stress: obj.stress !== undefined ? Number(obj.stress) : undefined,
      respirationRate:
        obj.respirationRate !== undefined
          ? Number(obj.respirationRate)
          : undefined,
      spo2: obj.spo2 !== undefined ? Number(obj.spo2) : undefined,
      rawText,
    };
  }
  if (!rawText.trim()) return null;

  const hr = extractNumber(rawText, /(?:Heart\s*Rate|HR)\s*:\s*(\d+(?:\.\d+)?)/i);
  const hrv = extractNumber(rawText, /HRV\s*:\s*(\d+(?:\.\d+)?)/i);
  const stress = extractNumber(rawText, /Stress\s*:\s*(\d+(?:\.\d+)?)/i);
  const respirationRate = extractNumber(
    rawText,
    /(?:Respiration(?:\s*Rate)?|Respiratory\s*Rate|Breathing(?:\s*Rate)?)\s*:\s*(\d+(?:\.\d+)?)/i,
  );
  const spo2 = extractNumber(rawText, /SpO2\s*:\s*(\d+(?:\.\d+)?)/i);
  const dateMatch = rawText.match(/\b(20\d{2}-\d{2}-\d{2})(?:\s+(\d{2}:\d{2}))?/);

  if (
    hr === undefined &&
    hrv === undefined &&
    stress === undefined &&
    respirationRate === undefined &&
    spo2 === undefined
  ) {
    return null;
  }

  return {
    date: dateMatch?.[1],
    measuredAt: dateMatch
      ? `${dateMatch[1]}${dateMatch[2] ? ` ${dateMatch[2]}` : ""}`
      : undefined,
    hr,
    hrv,
    stress,
    respirationRate,
    spo2,
    rawText,
  };
}

export function parseDailyHealthData(
  rawText: string,
  structured?: unknown,
): DailyHealthSummary[] {
  const json = tryParseJson(structured ?? rawText);
  if (Array.isArray(json)) {
    return json
      .map((item) => {
        const obj = item as Record<string, unknown>;
        return {
          date: normalizeDateIso(String(obj.date ?? obj.happenDay ?? "")),
          steps: obj.steps !== undefined ? Number(obj.steps) : undefined,
          calories: obj.calories !== undefined ? Number(obj.calories) : undefined,
          workoutMinutes:
            obj.workoutMinutes !== undefined
              ? Number(obj.workoutMinutes)
              : undefined,
          sleepMinutes:
            obj.sleepMinutes !== undefined ? Number(obj.sleepMinutes) : undefined,
          avgHr: obj.avgHr !== undefined ? Number(obj.avgHr) : undefined,
          restingHr:
            obj.restingHr !== undefined ? Number(obj.restingHr) : undefined,
          avgStress:
            obj.avgStress !== undefined ? Number(obj.avgStress) : undefined,
        };
      })
      .filter((d) => d.date);
  }

  const days: DailyHealthSummary[] = [];
  for (const { date, block } of splitDateBlocks(rawText)) {
    const stepsRaw = block.match(/Steps\s*:\s*([\d,]+)/i)?.[1];
    const steps = stepsRaw
      ? Number.parseInt(stepsRaw.replace(/,/g, ""), 10)
      : undefined;
    const calories = extractNumber(block, /Calories\s*:\s*(\d+(?:\.\d+)?)/i);
    const workoutStr = block.match(
      /(?:Workout(?:\s*Duration)?|Exercise)\s*:\s*([^|\n]+)/i,
    )?.[1];
    const restingHr = extractNumber(
      block,
      /Resting\s*(?:HR|Heart\s*Rate)\s*:\s*(\d+)/i,
    );
    const avgHr = extractNumber(
      block,
      /(?:Average|Avg)\s*(?:HR|Heart\s*Rate)\s*:\s*(\d+)/i,
    );
    const avgStress = extractNumber(
      block,
      /(?:Average\s*)?Stress\s*:\s*(?:Avg\s*)?(\d+)/i,
    );

    days.push({
      date,
      steps: Number.isFinite(steps) ? steps : undefined,
      calories,
      workoutMinutes: workoutStr ? parseDurationMinutes(workoutStr) : undefined,
      restingHr,
      avgHr,
      avgStress,
    });
  }
  return days;
}

export function parseRecoveryStatus(
  rawText: string,
  structured?: unknown,
  locale: Locale = "fr",
): RecoveryStatus | null {
  const json = tryParseJson(structured ?? rawText);
  if (json && typeof json === "object" && !Array.isArray(json)) {
    const obj = json as Record<string, unknown>;
    const percent = Number(
      obj.percent ?? obj.recoveryPercent ?? obj.recovery ?? 0,
    );
    if (Number.isFinite(percent) && percent > 0) {
      return {
        percent,
        level: String(
          obj.level ?? obj.status ?? (locale === "en" ? "Good" : "Bonne"),
        ),
        hoursToFullRecovery:
          obj.hoursToFullRecovery !== undefined
            ? Number(obj.hoursToFullRecovery)
            : undefined,
        rawText,
      };
    }
  }
  if (!rawText.trim()) return null;

  const percent =
    extractNumber(rawText, /(\d+(?:\.\d+)?)\s*%/) ??
    extractNumber(rawText, /Recovery\s*:\s*(\d+(?:\.\d+)?)/i);
  if (percent === undefined) return null;

  const levelMatch = rawText.match(/(?:Level|Status|État)\s*:\s*([^\n]+)/i);
  const hoursMatch = rawText.match(/(\d+(?:\.\d+)?)\s*(?:h|hours?)/i);

  const fallbackLevel =
    locale === "en"
      ? percent >= 70
        ? "High"
        : percent >= 40
          ? "Moderate"
          : "Fatigue"
      : percent >= 70
        ? "Élevée"
        : percent >= 40
          ? "Modérée"
          : "Fatigue";

  return {
    percent: Math.max(0, Math.min(100, Math.round(percent))),
    level: levelMatch?.[1]?.trim() || fallbackLevel,
    hoursToFullRecovery: hoursMatch ? Number(hoursMatch[1]) : undefined,
    rawText,
  };
}

export function parseMenstruationCycles(
  rawText: string,
  structured?: unknown,
): MenstruationSummary | null {
  if (!rawText.trim() && !structured) return null;
  if (/no\s+(?:menstrual|cycle)\s+data|not\s+configured|unavailable/i.test(rawText)) {
    return null;
  }
  const json = tryParseJson(structured ?? rawText);
  if (json && typeof json === "object" && !Array.isArray(json)) {
    const obj = json as Record<string, unknown>;
    return {
      status: typeof obj.status === "string" ? obj.status : undefined,
      phase: typeof obj.phase === "string" ? obj.phase : undefined,
      nextPeriodDate:
        typeof obj.nextPeriodDate === "string" ? obj.nextPeriodDate : undefined,
      cycleDay: obj.cycleDay !== undefined ? Number(obj.cycleDay) : undefined,
      notes: typeof obj.notes === "string" ? obj.notes : undefined,
      rawText,
    };
  }
  const phase = rawText.match(/Phase\s*:\s*([^\n]+)/i)?.[1]?.trim();
  const status = rawText.match(/Status\s*:\s*([^\n]+)/i)?.[1]?.trim();
  const nextPeriodDate = rawText.match(/Next\s*Period\s*:\s*([^\n]+)/i)?.[1]?.trim();
  if (!phase && !status && !nextPeriodDate) return null;
  return { phase, status, nextPeriodDate, rawText };
}

function computeRacePace(timeStr: string, distanceKm: number): string | undefined {
  const parts = timeStr.split(":").map(Number);
  if (parts.some((n) => !Number.isFinite(n))) return undefined;
  let totalSeconds = 0;
  if (parts.length === 3) {
    totalSeconds = parts[0] * 3600 + parts[1] * 60 + parts[2];
  } else if (parts.length === 2) {
    totalSeconds = parts[0] * 60 + parts[1];
  } else {
    return undefined;
  }
  if (totalSeconds <= 0 || distanceKm <= 0) return undefined;
  const secPerKm = Math.round(totalSeconds / distanceKm);
  const mins = Math.floor(secPerKm / 60);
  const secs = secPerKm % 60;
  return `${mins}:${String(secs).padStart(2, "0")} /km`;
}

export function parseTrainingLoadAssessment(
  rawText: string,
  structured?: unknown,
): TrainingLoadAssessment | null {
  const cleanText = unwrapEscapedText(rawText);
  const json = tryParseJson(structured ?? cleanText);
  if (json && typeof json === "object" && !Array.isArray(json)) {
    const obj = json as Record<string, unknown>;
    const series = Array.isArray(obj.dailyLoadSeries)
      ? ([...(obj.dailyLoadSeries as TrainingLoadAssessment["dailyLoadSeries"])].sort(
          (a, b) => a.date.localeCompare(b.date),
        ))
      : [];
    return {
      weeklyLoad:
        obj.weeklyLoad !== undefined ? Number(obj.weeklyLoad) : undefined,
      baseFitness:
        obj.baseFitness !== undefined ? Number(obj.baseFitness) : undefined,
      loadImpact:
        obj.loadImpact !== undefined ? Number(obj.loadImpact) : undefined,
      loadRatio:
        obj.loadRatio !== undefined ? Number(obj.loadRatio) : undefined,
      intensityTrend:
        obj.intensityTrend !== undefined ? Number(obj.intensityTrend) : undefined,
      statusLabel:
        typeof obj.statusLabel === "string" ? obj.statusLabel : undefined,
      recommendation:
        typeof obj.recommendation === "string" ? obj.recommendation : undefined,
      dailyLoadSeries: series,
      rawText: cleanText,
    };
  }
  if (!cleanText) return null;

  const dailyLoadSeries = splitDateBlocks(cleanText)
    .map(({ date, block }) => {
      const loadImpact = extractNumber(
        block,
        /(?:Short[- ]?Term\s*Load|Load\s*Impact|ATL)\s*:\s*(\d+(?:\.\d+)?)/i,
      );
      const baseFitness = extractNumber(
        block,
        /(?:Long[- ]?Term\s*Load|Base\s*Fitness|CTL)\s*:\s*(\d+(?:\.\d+)?)/i,
      );
      const loadRatio = extractNumber(
        block,
        /Load\s*Ratio\s*:\s*(\d+(?:\.\d+)?)/i,
      );
      const comment = block
        .match(/(?:Comment|Status|Assessment)\s*:\s*([^\n]+)/i)?.[1]
        ?.trim();
      const load =
        loadImpact ??
        extractNumber(block, /(?:Training\s*)?Load\s*:\s*(\d+(?:\.\d+)?)/i) ??
        0;
      return {
        date,
        load,
        baseFitness,
        loadImpact,
        loadRatio,
        comment,
      };
    })
    .filter(
      (d) =>
        d.load > 0 ||
        d.baseFitness !== undefined ||
        d.loadImpact !== undefined,
    )
    .sort((a, b) => a.date.localeCompare(b.date));

  const latest =
    dailyLoadSeries.length > 0
      ? dailyLoadSeries[dailyLoadSeries.length - 1]
      : undefined;

  const weeklyLoad = extractNumber(
    cleanText,
    /(?:Weekly\s*(?:Training\s*)?Load|Total\s*Load|7[- ]?Day\s*Load)\s*:\s*(\d+(?:\.\d+)?)/i,
  );
  const baseFitness =
    latest?.baseFitness ??
    extractNumber(
      cleanText,
      /(?:Long[- ]?Term\s*Load|Base\s*Fitness(?:\s*\(CTL\))?)\s*:\s*(\d+(?:\.\d+)?)/i,
    );
  const loadImpact =
    latest?.loadImpact ??
    extractNumber(
      cleanText,
      /(?:Short[- ]?Term\s*Load|Load\s*Impact(?:\s*\(ATL\))?)\s*:\s*(\d+(?:\.\d+)?)/i,
    );
  const loadRatio =
    latest?.loadRatio ??
    extractNumber(cleanText, /Load\s*Ratio\s*:\s*(\d+(?:\.\d+)?)/i);
  const intensityTrend = extractNumber(
    cleanText,
    /Intensity\s*Trend\s*:\s*([+-]?\d+(?:\.\d+)?)/i,
  );
  const statusLabel =
    latest?.comment ??
    cleanText
      .match(/(?:Comment|Status|Assessment)\s*:\s*([^\n]+)/i)?.[1]
      ?.trim();

  return {
    weeklyLoad,
    baseFitness,
    loadImpact,
    loadRatio,
    intensityTrend,
    statusLabel,
    dailyLoadSeries,
    rawText: cleanText,
  };
}

export function parseFitnessAssessment(
  rawText: string,
  structured?: unknown,
  locale: Locale = "fr",
): FitnessAssessment | null {
  const cleanText = unwrapEscapedText(rawText);
  const json = tryParseJson(structured ?? cleanText);
  if (json && typeof json === "object" && !Array.isArray(json)) {
    const obj = json as Record<string, unknown>;
    return {
      vo2max: obj.vo2max !== undefined ? Number(obj.vo2max) : undefined,
      runningLevel:
        obj.runningLevel !== undefined ? Number(obj.runningLevel) : undefined,
      thresholdPace:
        typeof obj.thresholdPace === "string" ? obj.thresholdPace : undefined,
      thresholdHr:
        obj.thresholdHr !== undefined ? Number(obj.thresholdHr) : undefined,
      runningPower:
        obj.runningPower !== undefined ? Number(obj.runningPower) : undefined,
      racePredictions: Array.isArray(obj.racePredictions)
        ? (obj.racePredictions as RacePrediction[]).map((p) => ({
            ...p,
            distanceLabel: localizeRaceDistance(p.distanceLabel, locale),
          }))
        : [],
      rawText: cleanText,
    };
  }
  if (!cleanText) return null;

  const vo2max = extractNumber(cleanText, /VO2\s*max\s*:\s*(\d+(?:\.\d+)?)/i);
  const runningLevel = extractNumber(
    cleanText,
    /Running\s*(?:Level|Performance)\s*:\s*(\d+(?:\.\d+)?)/i,
  );
  const thresholdPace = cleanText.match(/Threshold\s*Pace\s*:\s*([^\n]+)/i)?.[1]?.trim();
  const thresholdHr = extractNumber(
    cleanText,
    /(?:Lactate\s*)?Threshold\s*(?:HR|Heart\s*Rate)\s*:\s*(\d+)/i,
  );
  const runningPower = extractNumber(
    cleanText,
    /(?:Running|Threshold)\s*Power\s*:\s*(\d+)/i,
  );

  const racePredictions: RacePrediction[] = [];
  const racePatterns: Array<[string, RegExp, number]> = [
    ["5 km", /\b5\s*km?(?:\s*Prediction)?\s*:\s*([0-9:]+)/i, 5],
    ["10 km", /\b10\s*km?(?:\s*Prediction)?\s*:\s*([0-9:]+)/i, 10],
    [
      locale === "en" ? "Half Marathon" : "Semi-marathon",
      /(?:Half\s*Marathon|21\.1\s*km|Semi)(?:\s*Prediction)?\s*:\s*([0-9:]+)/i,
      21.0975,
    ],
    ["Marathon", /(?<!Half\s)Marathon(?:\s*Prediction)?\s*:\s*([0-9:]+)/i, 42.195],
  ];
  for (const [label, regex, distanceKm] of racePatterns) {
    const m = cleanText.match(regex);
    if (m?.[1]) {
      racePredictions.push({
        distanceLabel: label,
        predictedTime: m[1],
        pace: computeRacePace(m[1], distanceKm),
      });
    }
  }

  return {
    vo2max,
    runningLevel,
    thresholdPace,
    thresholdHr,
    runningPower,
    racePredictions,
    rawText: cleanText,
  };
}

export function parseSportRecords(
  rawText: string,
  structured?: unknown,
  locale: Locale = "fr",
): SportActivity[] {
  const cleanText = unwrapEscapedText(rawText);
  const json = tryParseJson(structured ?? cleanText);
  if (json && typeof json === "object") {
    const arr = Array.isArray(json)
      ? json
      : Array.isArray((json as Record<string, unknown>).records)
        ? ((json as Record<string, unknown>).records as unknown[])
        : Array.isArray((json as Record<string, unknown>).activities)
          ? ((json as Record<string, unknown>).activities as unknown[])
          : null;
    if (arr && arr.length > 0) {
      return arr.map((item, idx) => {
        const obj = item as Record<string, unknown>;
        const sportType = Number(obj.sportType ?? obj.sportCode ?? 100);
        const sportName = resolveSportName(
          sportType,
          typeof obj.sportName === "string" ? obj.sportName : undefined,
          locale,
        );
        // COROS MCP Issue #8: workout name is often placed in `location`
        const titleCandidate =
          (typeof obj.title === "string" && obj.title) ||
          (typeof obj.name === "string" && obj.name) ||
          (typeof obj.location === "string" && obj.location) ||
          sportName;
        const durationSeconds = parseDurationSeconds(
          (obj.durationSeconds as number | string) ??
            (obj.duration as number | string) ??
            0,
        );
        const distanceKm = Number(obj.distanceKm ?? obj.distance ?? 0);
        const trainingLoad =
          obj.trainingLoad !== undefined ? Number(obj.trainingLoad) : undefined;
        return {
          labelId: String(obj.labelId ?? obj.id ?? `act-${idx}`),
          sportType,
          sportName,
          title: titleCandidate,
          date: normalizeDateIso(String(obj.date ?? "")),
          startTime: typeof obj.startTime === "string" ? obj.startTime : undefined,
          startTimestamp:
            obj.startTimestamp !== undefined
              ? Number(obj.startTimestamp)
              : undefined,
          endTimestamp:
            obj.endTimestamp !== undefined ? Number(obj.endTimestamp) : undefined,
          durationSeconds,
          distanceKm,
          avgPace: typeof obj.avgPace === "string" ? obj.avgPace : undefined,
          avgHr: obj.avgHr !== undefined ? Number(obj.avgHr) : undefined,
          maxHr: obj.maxHr !== undefined ? Number(obj.maxHr) : undefined,
          calories: obj.calories !== undefined ? Number(obj.calories) : undefined,
          trainingLoad,
          elevationGain:
            obj.elevationGain !== undefined ? Number(obj.elevationGain) : undefined,
          inProgress: Boolean(obj.inProgress),
          strainContribution: computeActivityStrain(
            durationSeconds,
            trainingLoad,
            Number(obj.avgHr ?? 0),
          ),
        } satisfies SportActivity;
      });
    }
  }

  // Parse COROS numbered/bulleted markdown/text blocks:
  // "1. Sport(9807) — 2026-10-03" or "- Running (100) - 2026-10-03"
  const activities: SportActivity[] = [];
  const chunks = cleanText.split(/\n(?=\s*(?:\d+\.|[-*•])\s+)/);

  for (const chunk of chunks) {
    if (!/(?:\d+\.|[-*•])\s+/.test(chunk)) continue;
    const headerMatch = chunk.match(
      /^\s*(?:\d+\.|[-*•])\s+([^\n—-]+?)(?:\s*[—-]\s*(20\d{2}-\d{2}-\d{2}))?(?:\n|$)/,
    );
    if (!headerMatch) continue;

    const rawSportHeader = headerMatch[1].replace(/\*\*/g, "").trim();
    const sportCodeMatch =
      rawSportHeader.match(/Sport\((\d+)\)/i) ??
      chunk.match(/sportType\s*[:=]\s*(\d+)/i);
    const sportType = sportCodeMatch ? Number(sportCodeMatch[1]) : 100;
    const sportName = resolveSportName(sportType, rawSportHeader, locale);

    const date =
      headerMatch[2] ||
      normalizeDateIso(chunk.match(/\b(20\d{2}-\d{2}-\d{2})\b/)?.[1] || "");

    const labelId =
      chunk.match(/labelId\s*[:=]\s*["']?([A-Za-z0-9_-]+)["']?/i)?.[1] ||
      chunk.match(/ID\s*[:=]\s*["']?([A-Za-z0-9_-]+)["']?/i)?.[1] ||
      `coros-${date}-${activities.length + 1}`;

    const durationStr = chunk.match(/Duration\s*:\s*([0-9:hm\s]+)/i)?.[1];
    const durationSeconds = parseDurationSeconds(durationStr);
    const distanceKm =
      extractNumber(chunk, /Distance\s*:\s*(\d+(?:\.\d+)?)\s*km/i) ?? 0;
    const avgPace = chunk.match(/Average\s*Pace\s*:\s*([^\n|]+)/i)?.[1]?.trim();
    const avgHr = extractNumber(chunk, /(?:Average\s*Heart\s*Rate|Avg\s*HR)\s*:\s*(\d+)/i);
    const maxHr = extractNumber(chunk, /Max\s*HR\s*:\s*(\d+)/i);
    const calories = extractNumber(chunk, /Calories\s*:\s*(\d+)/i);
    const trainingLoad = extractNumber(chunk, /(?:Training\s*)?Load\s*:\s*(\d+)/i);
    const elevationGain = extractNumber(chunk, /(?:Elevation\s*Gain|Ascent)\s*:\s*(\d+)/i);

    // Issue #8: COROS returns workout title in Location field
    const locationTitle = chunk.match(/Location\s*:\s*([^\n|]+)/i)?.[1]?.trim();
    const explicitTitle = chunk.match(/(?:Name|Title)\s*:\s*([^\n|]+)/i)?.[1]?.trim();
    const title = explicitTitle || locationTitle || sportName;

    const inProgress = /in\s+progress|en\s+cours/i.test(chunk);

    const startTs = extractNumber(chunk, /startTimestamp\s*[:=]\s*(\d+)/i);
    const endTs = extractNumber(chunk, /endTimestamp\s*[:=]\s*(\d+)/i);

    activities.push({
      labelId,
      sportType,
      sportName,
      title,
      date,
      startTimestamp: startTs,
      endTimestamp: endTs,
      durationSeconds,
      distanceKm,
      avgPace,
      avgHr,
      maxHr,
      calories,
      trainingLoad,
      elevationGain,
      inProgress,
      strainContribution: computeActivityStrain(
        durationSeconds,
        trainingLoad,
        avgHr ?? 0,
      ),
      rawText: chunk,
    });
  }

  return activities;
}

export function computeActivityStrain(
  durationSeconds: number,
  trainingLoad?: number,
  avgHr = 0,
): number {
  const effectiveLoad =
    trainingLoad && trainingLoad > 0
      ? trainingLoad
      : Math.max(8, (durationSeconds / 60) * (avgHr > 155 ? 2.1 : avgHr > 135 ? 1.5 : 1.0));
  const raw = 21 * (1 - Math.exp(-effectiveLoad / 120));
  return Math.min(20.9, Math.max(0.5, Number(raw.toFixed(1))));
}

export function parseActivityDetail(
  labelId: string,
  sportType: number,
  rawDetailText: string,
  rawLapText: string,
  structuredDetail?: unknown,
  structuredLap?: unknown,
): ActivityDetailResponse {
  const inProgress = /in\s+progress/i.test(rawDetailText) || /in\s+progress/i.test(rawLapText);
  const metrics: Record<string, string | number> = {};

  const detailJson = tryParseJson(structuredDetail ?? rawDetailText);
  if (detailJson && typeof detailJson === "object" && !Array.isArray(detailJson)) {
    for (const [k, v] of Object.entries(detailJson as Record<string, unknown>)) {
      if (typeof v === "string" || typeof v === "number") {
        metrics[k] = v;
      }
    }
  } else {
    for (const line of rawDetailText.split(/\r?\n/)) {
      const m = line.match(/^\s*([^:]{2,40})\s*:\s*(.+)$/);
      if (m) {
        metrics[m[1].trim()] = m[2].trim();
      }
    }
  }

  const feedbackMatch = rawDetailText.match(/(?:Feedback|Notes?)\s*:\s*([^\n]+)/i);

  // Parse lapGroups JSON (handling Issue #28 duplicate groups & zero-distance groups)
  const lapJson = tryParseJson(structuredLap ?? rawLapText);
  let laps: ActivityLap[] = [];

  if (lapJson && typeof lapJson === "object") {
    const obj = lapJson as Record<string, unknown>;
    const groups = Array.isArray(obj.lapGroups)
      ? (obj.lapGroups as Array<{ laps?: Array<Record<string, unknown>> }>)
      : Array.isArray(obj.laps)
        ? [{ laps: obj.laps as Array<Record<string, unknown>> }]
        : [];

    if (groups.length > 0) {
      // Prefer the group whose laps actually have distance > 0 (avoids Issue #28 redundant zero-distance groups)
      const scored = groups
        .filter((g) => Array.isArray(g.laps) && g.laps.length > 0)
        .map((g) => {
          const list = g.laps!;
          const nonZeroDist = list.filter((l) => Number(l.distance ?? 0) > 0).length;
          return { list, score: nonZeroDist * 100 + list.length };
        })
        .sort((a, b) => b.score - a.score);

      const best = scored[0]?.list ?? [];
      laps = best.map((l, idx) => {
        const rawDist = Number(l.distance ?? 0);
        // COROS lap JSON stores distance in cm (e.g. 100000 = 1000m) when > 20000 per lap
        const distanceMeters =
          rawDist > 20000 ? Math.round(rawDist / 100) : Math.round(rawDist);
        return {
          lapIndex: Number(l.lapIndex ?? idx + 1),
          distanceMeters,
          durationSeconds: Number(l.time ?? l.duration ?? 0),
          avgPaceSeconds:
            l.avgPace !== undefined ? Number(l.avgPace) : undefined,
          adjustedPaceSeconds:
            l.adjustedPace !== undefined ? Number(l.adjustedPace) : undefined,
          avgPower: l.avgPower !== undefined ? Number(l.avgPower) : undefined,
          avgHr: l.avgHr !== undefined ? Number(l.avgHr) : undefined,
          maxHr: l.maxHr !== undefined ? Number(l.maxHr) : undefined,
          avgCadence:
            l.avgCadence !== undefined ? Number(l.avgCadence) : undefined,
          maxCadence:
            l.maxCadence !== undefined ? Number(l.maxCadence) : undefined,
          groundTime:
            l.groundTime !== undefined ? Number(l.groundTime) : undefined,
          strideLengthCm:
            l.avgStrideLength !== undefined
              ? Number(l.avgStrideLength)
              : undefined,
          elevGain: l.elevGain !== undefined ? Number(l.elevGain) : undefined,
          totalDescent:
            l.totalDescent !== undefined ? Number(l.totalDescent) : undefined,
        };
      });
    }
  }

  return {
    labelId,
    sportType,
    inProgress,
    summaryText: rawDetailText,
    metrics,
    feedbackNotes: feedbackMatch?.[1]?.trim(),
    laps,
    rawDetailText,
    rawLapJson: lapJson ?? rawLapText,
  };
}

export function parseFitDownloadUrls(
  rawText: string,
  structured?: unknown,
): Array<{ fileName: string; url: string }> {
  const json = tryParseJson(structured ?? rawText);
  if (Array.isArray(json)) {
    return json
      .map((item) => {
        const o = item as Record<string, unknown>;
        return {
          fileName: String(o.fileName ?? o.name ?? "activity.fit"),
          url: String(o.url ?? o.downloadUrl ?? ""),
        };
      })
      .filter((x) => x.url.startsWith("http"));
  }
  const urls: Array<{ fileName: string; url: string }> = [];
  const matches = rawText.matchAll(/(https?:\/\/[^\s"'<>]+?\.fit[^\s"'<>]*)/gi);
  for (const m of matches) {
    urls.push({
      fileName: `coros-activity-${urls.length + 1}.fit`,
      url: m[1],
    });
  }
  if (urls.length === 0) {
    const generic = rawText.matchAll(/(https?:\/\/[^\s"'<>]+)/gi);
    for (const m of generic) {
      urls.push({
        fileName: `coros-activity-${urls.length + 1}.fit`,
        url: m[1],
      });
    }
  }
  return urls;
}

export function parseTrainingSchedule(
  rawText: string,
  structured?: unknown,
  locale: Locale = "fr",
): TrainingScheduleDay[] {
  const json = tryParseJson(structured ?? rawText);
  if (Array.isArray(json)) {
    return json.map((d) => {
      const obj = d as Record<string, unknown>;
      const date = normalizeDateIso(String(obj.date ?? ""));
      const rawWorkouts = Array.isArray(obj.workouts) ? obj.workouts : [];
      return {
        date,
        workouts: rawWorkouts.map((w) => {
          const wo = w as Record<string, unknown>;
          const sportType = Number(wo.sportType ?? 1);
          return {
            idInPlan: wo.idInPlan ? String(wo.idInPlan) : undefined,
            workoutId: wo.workoutId ? String(wo.workoutId) : undefined,
            planId: wo.planId ? String(wo.planId) : undefined,
            date,
            name: String(
              wo.name ??
                wo.title ??
                (locale === "en" ? "Scheduled Workout" : "Séance planifiée"),
            ),
            sportType,
            sportName: resolveSportName(sportType, undefined, locale),
            durationMinutes:
              wo.durationMinutes !== undefined
                ? Number(wo.durationMinutes)
                : undefined,
            distanceKm:
              wo.distanceKm !== undefined ? Number(wo.distanceKm) : undefined,
            trainingLoad:
              wo.trainingLoad !== undefined
                ? Number(wo.trainingLoad)
                : undefined,
            completed: Boolean(wo.completed),
            source: wo.planId ? "plan" : "standalone",
            editable: wo.editable !== undefined ? Boolean(wo.editable) : true,
          } satisfies ScheduledWorkoutItem;
        }),
      };
    });
  }

  const byDate = new Map<string, ScheduledWorkoutItem[]>();
  for (const { date, block } of splitDateBlocks(rawText)) {
    const items: ScheduledWorkoutItem[] = [];
    for (const line of block.split(/\r?\n/)) {
      if (/^\s*20\d{2}-\d{2}-\d{2}/.test(line) && !line.includes(":")) continue;
      const workoutMatch = line.match(
        /(?:^|\d+\.\s*|-\s*)(.+?)(?:\s*\|\s*(\d+)\s*min)?(?:\s*\|\s*(\d+(?:\.\d+)?)\s*km)?$/,
      );
      if (!workoutMatch || line.trim().length < 4) continue;
      if (/^20\d{2}-\d{2}-\d{2}$/.test(line.trim())) continue;
      const name = workoutMatch[1].replace(/^20\d{2}-\d{2}-\d{2}\s*[:—-]?\s*/, "").trim();
      if (!name || /no workouts|rest day/i.test(name)) continue;
      const idInPlan = line.match(/idInPlan\s*[:=]\s*(\S+)/i)?.[1];
      const planId = line.match(/planId\s*[:=]\s*(\S+)/i)?.[1];
      const sportType = /cycling|vélo/i.test(name) ? 2 : /trail/i.test(name) ? 5 : 1;

      items.push({
        idInPlan,
        planId,
        date,
        name,
        sportType,
        sportName: resolveSportName(sportType, undefined, locale),
        durationMinutes: workoutMatch[2] ? Number(workoutMatch[2]) : undefined,
        distanceKm: workoutMatch[3] ? Number(workoutMatch[3]) : undefined,
        completed: /completed|terminé/i.test(line),
        source: planId ? "plan" : "standalone",
        editable: true,
      });
    }
    byDate.set(date, items);
  }

  return Array.from(byDate.entries()).map(([date, workouts]) => ({
    date,
    workouts,
  }));
}

export function parseTrainingPlanLibrary(
  rawText: string,
  structured?: unknown,
  locale: Locale = "fr",
): TrainingPlanSummary[] {
  const statusLabelFor = (status: number) =>
    locale === "en"
      ? status === 1
        ? "In Progress"
        : status === 2
          ? "Completed"
          : "Upcoming"
      : status === 1
        ? "En cours"
        : status === 2
          ? "Terminé"
          : "À venir";

  const json = tryParseJson(structured ?? rawText);
  if (Array.isArray(json)) {
    return json.map((item, idx) => {
      const o = item as Record<string, unknown>;
      const status = Number(o.status ?? 1);
      return {
        planId: String(o.planId ?? o.id ?? idx),
        name: String(
          o.name ?? (locale === "en" ? "Training Plan" : "Plan d'entraînement"),
        ),
        sportName: typeof o.sportName === "string" ? o.sportName : undefined,
        status,
        statusLabel: statusLabelFor(status),
        weeks: o.weeks !== undefined ? Number(o.weeks) : undefined,
        startDate: typeof o.startDate === "string" ? o.startDate : undefined,
        editable: o.editable !== undefined ? Boolean(o.editable) : status === 1,
        sourceType: typeof o.planType === "string" ? o.planType : undefined,
      };
    });
  }

  const plans: TrainingPlanSummary[] = [];
  for (const chunk of rawText.split(/\n(?=\s*\d+\.\s+)/)) {
    const title = chunk.match(/^\s*\d+\.\s+([^\n]+)/)?.[1]?.trim();
    if (!title) continue;
    const planId =
      chunk.match(/planId\s*[:=]\s*(\S+)/i)?.[1] || `plan-${plans.length + 1}`;
    const weeks = extractNumber(chunk, /(\d+)\s*weeks?/i);
    const status = /completed/i.test(chunk) ? 2 : /not started/i.test(chunk) ? 0 : 1;
    plans.push({
      planId,
      name: title,
      status,
      statusLabel: statusLabelFor(status),
      weeks,
      editable: /editable\s*[:=]\s*true/i.test(chunk) || status === 1,
    });
  }
  return plans;
}

export function parseTrainingPlanDetails(
  planId: string,
  rawText: string,
  structured?: unknown,
  locale: Locale = "fr",
): TrainingPlanDetails {
  const json = tryParseJson(structured ?? rawText);
  if (json && typeof json === "object" && !Array.isArray(json)) {
    const o = json as Record<string, unknown>;
    return {
      planId,
      name: String(
        o.name ?? (locale === "en" ? "Plan Details" : "Détails du plan"),
      ),
      description:
        typeof o.description === "string" ? o.description : undefined,
      phases: Array.isArray(o.phases)
        ? (o.phases as TrainingPlanDetails["phases"])
        : [],
      workouts: Array.isArray(o.workouts)
        ? (o.workouts as ScheduledWorkoutItem[])
        : [],
      rawText,
    };
  }
  return {
    planId,
    name:
      rawText.split(/\r?\n/)[0]?.trim() ||
      (locale === "en" ? "Training Plan" : "Plan d'entraînement"),
    phases: [],
    workouts: [],
    rawText,
  };
}

export function parseWorkoutLibrary(
  rawText: string,
  structured?: unknown,
  locale: Locale = "fr",
): WorkoutLibraryItem[] {
  const json = tryParseJson(structured ?? rawText);
  if (Array.isArray(json)) {
    return json.map((item, idx) => {
      const o = item as Record<string, unknown>;
      const sportType = Number(o.sportType ?? 1);
      return {
        workoutId: String(o.workoutId ?? o.id ?? idx),
        name: String(o.name ?? (locale === "en" ? "Workout" : "Séance")),
        sportType,
        sportName: resolveSportName(sportType, undefined, locale),
        sourceType: typeof o.courseType === "string" ? o.courseType : undefined,
        durationMinutes:
          o.durationMinutes !== undefined
            ? Number(o.durationMinutes)
            : undefined,
        distanceKm:
          o.distanceKm !== undefined ? Number(o.distanceKm) : undefined,
      };
    });
  }
  const items: WorkoutLibraryItem[] = [];
  for (const chunk of rawText.split(/\n(?=\s*\d+\.\s+)/)) {
    const name = chunk.match(/^\s*\d+\.\s+([^\n]+)/)?.[1]?.trim();
    if (!name) continue;
    const workoutId =
      chunk.match(/workoutId\s*[:=]\s*(\S+)/i)?.[1] || `wo-${items.length + 1}`;
    const sportType = /cycling|bike/i.test(chunk) ? 2 : /trail/i.test(chunk) ? 5 : 1;
    items.push({
      workoutId,
      name,
      sportType,
      sportName: resolveSportName(sportType, undefined, locale),
      durationMinutes: extractNumber(chunk, /(\d+)\s*min/i),
      distanceKm: extractNumber(chunk, /(\d+(?:\.\d+)?)\s*km/i),
    });
  }
  return items;
}

export function parseUserInfo(
  rawText: string,
  structured?: unknown,
): UserProfile | null {
  const json = tryParseJson(structured ?? rawText);
  if (json && typeof json === "object" && !Array.isArray(json)) {
    const o = json as Record<string, unknown>;
    return {
      nickname:
        typeof o.nickname === "string"
          ? o.nickname
          : typeof o.name === "string"
            ? o.name
            : undefined,
      gender: typeof o.gender === "string" ? o.gender : undefined,
      birthday: typeof o.birthday === "string" ? o.birthday : undefined,
      heightCm: o.height !== undefined ? Number(o.height) : undefined,
      weightKg: o.weight !== undefined ? Number(o.weight) : undefined,
      timezone: typeof o.timezone === "string" ? o.timezone : undefined,
      rawText,
    };
  }
  if (!rawText.trim()) return null;
  return {
    nickname: rawText.match(/(?:Nickname|Name|Nom)\s*:\s*([^\n]+)/i)?.[1]?.trim(),
    gender: rawText.match(/(?:Gender|Sexe)\s*:\s*([^\n]+)/i)?.[1]?.trim(),
    birthday: rawText.match(/(?:Birthday|Birth)\s*:\s*([^\n]+)/i)?.[1]?.trim(),
    heightCm: extractNumber(rawText, /Height\s*:\s*(\d+)/i),
    weightKg: extractNumber(rawText, /Weight\s*:\s*(\d+(?:\.\d+)?)/i),
    timezone: rawText.match(/Timezone\s*:\s*([^\n]+)/i)?.[1]?.trim(),
    rawText,
  };
}

export function parseDevices(
  rawText: string,
  structured?: unknown,
  locale: Locale = "fr",
): CorosDevice[] {
  const json = tryParseJson(structured ?? rawText);
  if (Array.isArray(json)) {
    return json.map((item) => {
      const o = item as Record<string, unknown>;
      return {
        name: String(
          o.name ??
            o.deviceName ??
            (locale === "en" ? "COROS Watch" : "Montre COROS"),
        ),
        model: typeof o.model === "string" ? o.model : undefined,
        firmware: typeof o.firmware === "string" ? o.firmware : undefined,
        batteryPercent:
          o.batteryPercent !== undefined ? Number(o.batteryPercent) : undefined,
      };
    });
  }
  const devices: CorosDevice[] = [];
  for (const line of rawText.split(/\r?\n/)) {
    const m = line.match(/(COROS\s+[A-Z0-9\s]+(?:PRO|SOLAR)?)/i);
    if (m) {
      devices.push({ name: m[1].trim() });
    }
  }
  return devices;
}
