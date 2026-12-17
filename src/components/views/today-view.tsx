"use client";

import { useMemo, useState } from "react";
import {
  Activity,
  ArrowUpRight,
  CalendarClock,
  Footprints,
  HeartPulse,
  Moon,
  Sparkles,
  Thermometer,
  Wind,
  Zap,
} from "lucide-react";
import {
  Bar,
  BarChart,
  Rectangle,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type BarShapeProps,
} from "recharts";
import {
  GlassBadge,
  GlassButton,
  GlassCard,
} from "@/components/liquid-glass";
import { Progress } from "@/components/ui/progress";
import {
  BiometricRings,
  type FocusRingKey,
} from "@/components/biometric-rings";
import {
  computeDailyStressSeries,
  type StressZone,
} from "@/lib/coros/metrics";
import { resolveSportName } from "@/lib/coros/parsers";
import type {
  DashboardPayload,
  SportActivity,
} from "@/lib/coros/types";
import { useI18n } from "@/lib/i18n/context";
import { formatMessage } from "@/lib/i18n/messages";
import { usePreferences } from "@/lib/settings/preferences";
import { DAILY_STEPS_GOAL, formatDistance } from "@/lib/settings/units";

const STRESS_ZONE_COLORS: Record<StressZone, string> = {
  rest: "#2DD4BF",
  low: "#38BDF8",
  medium: "#F59E0B",
  high: "#F43F5E",
};

interface TodayViewProps {
  data: DashboardPayload;
  onNavigateTab: (tab: "biology" | "strain" | "training" | "connect", subTab?: string) => void;
  onSelectActivity: (activity: SportActivity) => void;
}

function formatDuration(seconds: number, minUnit: string): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return h > 0 ? `${h}h${String(m).padStart(2, "0")}` : `${m} ${minUnit}`;
}

export function TodayView({
  data,
  onNavigateTab,
  onSelectActivity,
}: TodayViewProps) {
  const { locale, intlLocale, t } = useI18n();
  const { preferences } = usePreferences();
  const [focusRing, setFocusRing] = useState<FocusRingKey>("recovery");
  const { hero } = data;

  const latestSleep =
    data.sleepDays.find((d) => d.date === data.selectedDate) ??
    data.sleepDays[data.sleepDays.length - 1];

  const todaySchedule =
    data.schedule.find((d) => d.date === data.selectedDate)?.workouts ??
    data.schedule[0]?.workouts ??
    [];

  const todayActivities = data.activities.filter(
    (a) => a.date === data.selectedDate,
  );
  const displayActivities =
    todayActivities.length > 0 ? todayActivities : data.activities.slice(0, 2);

  const stepsGoal = DAILY_STEPS_GOAL;
  const stepsPct = hero.steps
    ? Math.min(100, Math.round((hero.steps / stepsGoal) * 100))
    : 0;

  const dailyStressChartData = useMemo(() => {
    const series = computeDailyStressSeries({
      stressDays: data.stressDays,
      dailyHealth: data.dailyHealth,
    });
    return series.map((d) => ({
      date: d.date.slice(5),
      fullDate: d.date,
      avgStress: d.avgStress,
      fill: STRESS_ZONE_COLORS[d.zone],
      fillOpacity: d.date === data.selectedDate ? 1 : 0.75,
    }));
  }, [data.dailyHealth, data.selectedDate, data.stressDays]);

  const periodAvgStress = useMemo(() => {
    if (dailyStressChartData.length === 0) return hero.avgStress;
    const sum = dailyStressChartData.reduce((acc, d) => acc + d.avgStress, 0);
    return Math.round(sum / dailyStressChartData.length);
  }, [dailyStressChartData, hero.avgStress]);

  function handleRingClick(ring: FocusRingKey) {
    setFocusRing(ring);
    if (ring === "sleep") onNavigateTab("biology", "sleep");
    if (ring === "recovery") onNavigateTab("biology", "recovery");
    if (ring === "strain") onNavigateTab("strain", "load");
  }

  return (
    <div className="space-y-5">
      {/* Hero 3-Ring Cluster: Sleep, Recovery, Strain */}
      <section aria-label={t.rings.sectionAria}>
        <BiometricRings
          hero={hero}
          selectedRing={focusRing}
          onSelectRing={handleRingClick}
        />
      </section>

      {/* Coach Guidance Focal Liquid Glass Card (sits over AmbientAura gradients) */}
      <GlassCard
        blur={6}
        tint={0.28}
        className="relative overflow-hidden rounded-[26px] p-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-emerald-300 uppercase">
              <Sparkles className="size-3.5" />
              <span>{t.today.dailyBriefing}</span>
            </div>
            <h2 className="text-lg font-bold tracking-tight text-white">
              {hero.coachTitle}
            </h2>
            <p className="max-w-2xl text-sm leading-relaxed text-slate-300">
              {hero.coachSummary}
            </p>
          </div>

          <div className="flex flex-col items-end gap-1.5 text-right">
            <span className="text-[11px] font-medium text-slate-400 uppercase">
              {t.today.targetStrain}
            </span>
            <span className="font-mono text-xl font-bold text-orange-300 tabular-nums">
              {hero.optimalStrainMin.toFixed(1)}–{hero.optimalStrainMax.toFixed(1)}
            </span>
            <span className="text-xs text-slate-400">
              {t.today.corosRecov} {hero.corosNativeRecoveryPct}%
              {hero.hoursToFullRecovery > 0
                ? ` · ${formatMessage(t.today.fullInHours, { hours: hero.hoursToFullRecovery })}`
                : ` · ${t.today.fullComplete}`}
            </span>
          </div>
        </div>
      </GlassCard>

      {/* Health Monitor (5-vital matrix) */}
      <section className="carbon-surface rounded-[26px] p-4 sm:p-5">
        <div className="mb-3.5 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-white">
              {t.today.healthMonitorTitle}
            </h3>
            <p className="text-xs text-slate-400">
              {t.today.healthMonitorSubtitle}
            </p>
          </div>
          <GlassButton
            size="sm"
            material="tinted"
            className="bg-white/10 text-slate-100"
            onClick={() => onNavigateTab("biology", "stress")}
            icon={<ArrowUpRight />}
          >
            {t.common.details}
          </GlassButton>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          <button
            type="button"
            onClick={() => onNavigateTab("biology", "recovery")}
            className="carbon-subsurface flex flex-col justify-between rounded-2xl p-3 text-left transition-colors hover:bg-white/[0.06]"
          >
            <div className="flex items-center justify-between text-[11px] font-medium text-slate-400">
              <span>{t.today.sleepHrv}</span>
              <span className="size-2 rounded-full bg-emerald-400" />
            </div>
            <div className="mt-2 font-mono text-xl font-bold text-white tabular-nums">
              {hero.hrvMs || "—"}{" "}
              <span className="text-xs font-normal text-slate-400">ms</span>
            </div>
            <div className="mt-1 text-[11px] text-emerald-300 tabular-nums">
              {hero.hrvDeltaPct !== undefined
                ? `${hero.hrvDeltaPct >= 0 ? "+" : ""}${hero.hrvDeltaPct}% ${t.today.vsBaseline}`
                : hero.hrvBaselineMin
                  ? `${t.today.baseline} ${hero.hrvBaselineMin}–${hero.hrvBaselineMax}`
                  : t.today.overnight}
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab("biology", "recovery")}
            className="carbon-subsurface flex flex-col justify-between rounded-2xl p-3 text-left transition-colors hover:bg-white/[0.06]"
          >
            <div className="flex items-center justify-between text-[11px] font-medium text-slate-400">
              <span>{t.today.restingHr}</span>
              <HeartPulse className="size-3.5 text-rose-400" />
            </div>
            <div className="mt-2 font-mono text-xl font-bold text-white tabular-nums">
              {hero.restingHr || "—"}{" "}
              <span className="text-xs font-normal text-slate-400">bpm</span>
            </div>
            <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
              {hero.restingHrDelta !== undefined
                ? `${hero.restingHrDelta > 0 ? "+" : ""}${hero.restingHrDelta} bpm ${t.today.vsAvg}`
                : t.today.morningRest}
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab("biology", "stress")}
            className="carbon-subsurface flex flex-col justify-between rounded-2xl p-3 text-left transition-colors hover:bg-white/[0.06]"
          >
            <div className="flex items-center justify-between text-[11px] font-medium text-slate-400">
              <span>{t.today.respiration}</span>
              <Wind className="size-3.5 text-sky-400" />
            </div>
            <div className="mt-2 font-mono text-xl font-bold text-white tabular-nums">
              {hero.respirationRate ?? "—"}{" "}
              <span className="text-xs font-normal text-slate-400">rpm</span>
            </div>
            <div className="mt-1 text-[11px] text-sky-300">
              {t.today.normal}
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab("biology", "stress")}
            className="carbon-subsurface flex flex-col justify-between rounded-2xl p-3 text-left transition-colors hover:bg-white/[0.06]"
          >
            <div className="flex items-center justify-between text-[11px] font-medium text-slate-400">
              <span>{t.today.spo2}</span>
              <Thermometer className="size-3.5 text-teal-400" />
            </div>
            <div className="mt-2 font-mono text-xl font-bold text-white tabular-nums">
              {hero.spo2 ?? "—"}
              <span className="text-xs font-normal text-slate-400">%</span>
            </div>
            <div className="mt-1 text-[11px] text-teal-300">
              {t.today.oxygenation}
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab("biology", "stress")}
            className="carbon-subsurface col-span-2 flex flex-col justify-between rounded-2xl p-3 text-left transition-colors hover:bg-white/[0.06] sm:col-span-1"
          >
            <div className="flex items-center justify-between text-[11px] font-medium text-slate-400">
              <span>{t.today.stress}</span>
              <Zap className="size-3.5 text-amber-400" />
            </div>
            <div className="mt-2 font-mono text-xl font-bold text-white tabular-nums">
              {hero.avgStress ?? "—"}{" "}
              <span className="text-xs font-normal text-slate-400">/100</span>
            </div>
            <div className="mt-1 text-[11px] text-amber-300">
              {hero.avgStress !== undefined && hero.avgStress <= 30
                ? t.today.calm
                : hero.avgStress !== undefined && hero.avgStress <= 55
                  ? t.today.moderate
                  : t.today.elevated}
            </div>
          </button>
        </div>
      </section>

      {/* 2-Column Split: Daily Activity & Stress Timeline + Sleep Phases Summary */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Stress & Daily Steps/Calories */}
        <section className="carbon-surface flex min-w-0 flex-col justify-between rounded-[26px] p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-white">
                {t.today.activityTitle}
              </h3>
              <p className="text-xs text-slate-400">
                {t.today.activitySubtitle}
              </p>
            </div>
            <div className="flex items-center gap-3 font-mono text-xs text-slate-300 tabular-nums">
              <span className="flex items-center gap-1">
                <Footprints className="size-3.5 text-sky-400" />
                {hero.steps?.toLocaleString(intlLocale) ?? "—"}
              </span>
              <span>{hero.calories ? `${hero.calories} kcal` : "—"}</span>
            </div>
          </div>

          <div className="mt-3 space-y-1.5">
            <div className="flex justify-between text-[11px] text-slate-400">
              <span>
                {formatMessage(t.today.stepsGoal, {
                  goal: stepsGoal.toLocaleString(intlLocale),
                })}
              </span>
              <span className="font-mono text-slate-200">{stepsPct}%</span>
            </div>
            <Progress value={stepsPct} className="h-1.5 bg-white/10" />
          </div>

          <div className="mt-4 space-y-1.5">
            {dailyStressChartData.length > 0 ? (
              <>
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>
                    {formatMessage(t.today.dailyStressSummary, {
                      days: dailyStressChartData.length,
                      avg: periodAvgStress ?? "—",
                    })}
                  </span>
                </div>
                <div className="h-28 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={dailyStressChartData}>
                      <XAxis
                        dataKey="date"
                        stroke="#64748B"
                        fontSize={10}
                        tickLine={false}
                        axisLine={false}
                        minTickGap={18}
                      />
                      <YAxis hide domain={[0, 100]} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#10141B",
                          border: "1px solid rgba(255,255,255,0.12)",
                          borderRadius: "12px",
                          fontSize: "12px",
                        }}
                        labelFormatter={(_label, payload) =>
                          String(payload?.[0]?.payload?.fullDate ?? _label)
                        }
                        formatter={(val) => [`${val ?? 0} / 100`, t.today.stress]}
                      />
                      <Bar
                        dataKey="avgStress"
                        maxBarSize={18}
                        radius={[4, 4, 0, 0]}
                        shape={(props: BarShapeProps) => {
                          const entry = props.payload as
                            | { fill?: string; fillOpacity?: number }
                            | undefined;
                          return (
                            <Rectangle
                              {...props}
                              fill={entry?.fill ?? "#2DD4BF"}
                              fillOpacity={entry?.fillOpacity ?? 0.8}
                            />
                          );
                        }}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </>
            ) : (
              <div className="flex h-28 items-center justify-center rounded-2xl border border-dashed border-white/10 text-xs text-slate-500">
                {t.today.noDailyStress}
              </div>
            )}
          </div>
        </section>

        {/* Sleep Stages Quick Card */}
        <section className="carbon-surface flex min-w-0 flex-col justify-between rounded-[26px] p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
                <Moon className="size-4 text-sky-400" />
                {t.today.sleepCardTitle}
              </h3>
              <p className="text-xs text-slate-400">
                {latestSleep?.windowStart && latestSleep?.windowEnd
                  ? formatMessage(t.today.sleepWindow, {
                      start: latestSleep.windowStart,
                      end: latestSleep.windowEnd,
                    })
                  : t.today.latestNight}
              </p>
            </div>
            <GlassButton
              size="sm"
              material="tinted"
              className="bg-white/10 text-slate-100"
              onClick={() => onNavigateTab("biology", "sleep")}
            >
              {t.common.history}
            </GlassButton>
          </div>

          {latestSleep ? (
            <div className="mt-4 space-y-4">
              {/* Segmented sleep architecture bar */}
              <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  style={{ width: `${latestSleep.deepPct || 22}%` }}
                  className="bg-sky-600 transition-all"
                  title={`${t.today.deep} ${latestSleep.deepPct}%`}
                />
                <div
                  style={{ width: `${latestSleep.remPct || 25}%` }}
                  className="bg-teal-400 transition-all"
                  title={`${t.today.rem} ${latestSleep.remPct}%`}
                />
                <div
                  style={{ width: `${latestSleep.lightPct || 48}%` }}
                  className="bg-sky-300/80 transition-all"
                  title={`${t.today.light} ${latestSleep.lightPct}%`}
                />
                <div
                  style={{
                    width: `${Math.max(
                      2,
                      100 -
                        (latestSleep.deepPct +
                          latestSleep.remPct +
                          latestSleep.lightPct),
                    )}%`,
                  }}
                  className="bg-orange-400/85 transition-all"
                  title={`${t.today.awake} ${latestSleep.awakeMinutes} ${t.common.min}`}
                />
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                <div className="carbon-subsurface rounded-xl p-2.5">
                  <div className="flex items-center gap-1.5 text-slate-400">
                    <span className="size-2 shrink-0 rounded-full bg-sky-600" />
                    {t.today.deep}
                  </div>
                  <div className="mt-1 font-mono font-bold text-white tabular-nums">
                    {latestSleep.deepPct}%
                  </div>
                </div>
                <div className="carbon-subsurface rounded-xl p-2.5">
                  <div className="flex items-center gap-1.5 text-slate-400">
                    <span className="size-2 shrink-0 rounded-full bg-teal-400" />
                    {t.today.rem}
                  </div>
                  <div className="mt-1 font-mono font-bold text-white tabular-nums">
                    {latestSleep.remPct}%
                  </div>
                </div>
                <div className="carbon-subsurface rounded-xl p-2.5">
                  <div className="flex items-center gap-1.5 text-slate-400">
                    <span className="size-2 shrink-0 rounded-full bg-sky-300" />
                    {t.today.light}
                  </div>
                  <div className="mt-1 font-mono font-bold text-white tabular-nums">
                    {latestSleep.lightPct}%
                  </div>
                </div>
                <div className="carbon-subsurface rounded-xl p-2.5">
                  <div className="flex items-center gap-1.5 text-slate-400">
                    <span className="size-2 shrink-0 rounded-full bg-orange-400" />
                    {t.today.awake}
                  </div>
                  <div className="mt-1 font-mono font-bold text-white tabular-nums">
                    {latestSleep.awakeMinutes}m
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <p className="mt-4 text-xs text-slate-400">{t.today.syncPrompt}</p>
          )}
        </section>
      </div>

      {/* Today's Activities & Planned Sessions */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="carbon-surface min-w-0 rounded-[26px] p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="flex min-w-0 items-center gap-2 text-sm font-semibold text-white">
              <Activity className="size-4 shrink-0 text-orange-400" />
              <span className="truncate">{t.today.recentWorkouts}</span>
            </h3>
            <GlassButton
              size="sm"
              material="tinted"
              className="bg-white/10 text-slate-100"
              onClick={() => onNavigateTab("strain", "activities")}
            >
              {t.common.viewAll}
            </GlassButton>
          </div>

          <div className="space-y-2.5">
            {displayActivities.map((act) => (
              <button
                key={act.labelId}
                type="button"
                onClick={() => onSelectActivity(act)}
                className="carbon-subsurface flex w-full min-w-0 items-center justify-between gap-3 rounded-2xl p-3 text-left transition-colors hover:bg-white/[0.06]"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-semibold text-white">
                      {act.title}
                    </span>
                    {act.inProgress ? (
                      <GlassBadge className="bg-emerald-500 text-white">
                        {t.common.active}
                      </GlassBadge>
                    ) : null}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-xs text-slate-400 tabular-nums">
                    <span>{resolveSportName(act.sportType, act.sportName, locale)}</span>
                    <span>·</span>
                    <span>{act.date}</span>
                    <span>·</span>
                    <span>{formatDuration(act.durationSeconds, t.common.min)}</span>
                    {act.distanceKm > 0 ? (
                      <>
                        <span>·</span>
                        <span>
                          {formatDistance(
                            act.distanceKm,
                            preferences.unitSystem,
                            1,
                          )}
                        </span>
                      </>
                    ) : null}
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="font-mono text-base font-bold text-orange-300 tabular-nums">
                    {act.strainContribution.toFixed(1)}
                  </div>
                  <div className="text-[10px] tracking-wider text-slate-400 uppercase">
                    {t.today.strainLabel}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>

        <section className="carbon-surface min-w-0 rounded-[26px] p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
              <CalendarClock className="size-4 text-emerald-400" />
              {t.today.scheduleTitle}
            </h3>
            <GlassButton
              size="sm"
              material="tinted"
              className="bg-white/10 text-slate-100"
              onClick={() => onNavigateTab("training", "calendar")}
            >
              {t.today.calendarBtn}
            </GlassButton>
          </div>

          {todaySchedule.length > 0 ? (
            <div className="space-y-2.5">
              {todaySchedule.map((item, idx) => (
                <div
                  key={item.idInPlan || idx}
                  className="carbon-subsurface rounded-2xl p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-white">
                      {item.name}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        item.completed
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-sky-500/20 text-sky-300"
                      }`}
                    >
                      {item.completed ? t.today.completed : t.today.planned}
                    </span>
                  </div>
                  <div className="mt-1 font-mono text-xs text-slate-400 tabular-nums">
                    {resolveSportName(item.sportType, item.sportName, locale)}
                    {item.durationMinutes
                      ? ` · ${item.durationMinutes} ${t.common.min}`
                      : ""}
                    {item.distanceKm
                      ? ` · ${formatDistance(
                          item.distanceKm,
                          preferences.unitSystem,
                          1,
                        )}`
                      : ""}
                  </div>
                  {item.description ? (
                    <p className="mt-1.5 text-xs text-slate-300">
                      {item.description}
                    </p>
                  ) : null}
                </div>
              ))}
            </div>
          ) : (
            <div className="flex h-32 items-center justify-center rounded-2xl border border-dashed border-white/10 text-xs text-slate-400">
              {t.today.noSchedule}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
