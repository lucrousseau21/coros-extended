"use client";

import { useEffect, useRef, useState } from "react";
import {
  Activity,
  HeartPulse,
  Moon,
  ShieldCheck,
  Sparkles,
  Wind,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { GlassTabs } from "@/components/liquid-glass";
import { computeDailyRecoverySeries } from "@/lib/coros/metrics";
import type { DashboardPayload } from "@/lib/coros/types";

interface BiologyViewProps {
  data: DashboardPayload;
  initialSubTab?: "sleep" | "recovery" | "stress";
}

function formatHm(min: number): string {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return `${h}h${String(m).padStart(2, "0")}`;
}

export function BiologyView({
  data,
  initialSubTab = "sleep",
}: BiologyViewProps) {
  const [subTab, setSubTab] = useState<"sleep" | "recovery" | "stress">(
    initialSubTab,
  );
  const [selectedNightDate, setSelectedNightDate] = useState<string | null>(
    null,
  );
  const [selectedRecoveryDate, setSelectedRecoveryDate] = useState<
    string | null
  >(null);

  const sleepStripRef = useRef<HTMLDivElement | null>(null);
  const recoveryStripRef = useRef<HTMLDivElement | null>(null);

  const activeNight =
    (selectedNightDate
      ? data.sleepDays.find((n) => n.date === selectedNightDate)
      : undefined) ?? data.sleepDays[data.sleepDays.length - 1];

  const recoveryDays = computeDailyRecoverySeries({
    selectedDate: data.selectedDate,
    sleepDays: data.sleepDays,
    hrvDays: data.hrvDays,
    restingHrDays: data.restingHrDays,
    avgHrDays: data.avgHrDays,
    recoveryStatus: data.recoveryStatus,
  });

  const activeRecoveryDay =
    (selectedRecoveryDate
      ? recoveryDays.find((d) => d.date === selectedRecoveryDate)
      : undefined) ?? recoveryDays[recoveryDays.length - 1];

  const latestHrv =
    (activeRecoveryDay
      ? data.hrvDays.find((h) => h.date === activeRecoveryDay.date)
      : undefined) ?? data.hrvDays[data.hrvDays.length - 1];

  const lastSleepDate = data.sleepDays[data.sleepDays.length - 1]?.date ?? "";
  const lastRecoveryDate =
    recoveryDays[recoveryDays.length - 1]?.date ?? "";

  useEffect(() => {
    const el =
      subTab === "sleep"
        ? sleepStripRef.current
        : subTab === "recovery"
          ? recoveryStripRef.current
          : null;
    if (!el) return;
    requestAnimationFrame(() => {
      el.scrollLeft = el.scrollWidth;
    });
  }, [
    subTab,
    data.sleepDays.length,
    lastSleepDate,
    recoveryDays.length,
    lastRecoveryDate,
  ]);

  const sleepChartData = data.sleepDays.map((d) => ({
    date: d.date.slice(5),
    Profond: Number((d.deepMinutes / 60).toFixed(2)),
    REM: Number((d.remMinutes / 60).toFixed(2)),
    Léger: Number((d.lightMinutes / 60).toFixed(2)),
    score: d.sleepScore,
  }));

  const hrvTrendData = data.hrvDays.map((d) => ({
    date: d.date.slice(5),
    hrv: d.avgHrv,
    min: d.baselineMin ?? 55,
    max: d.baselineMax ?? 74,
  }));

  const rhrByDate = new Map(data.restingHrDays.map((r) => [r.date, r.bpm]));
  const avgByDate = new Map(data.avgHrDays.map((a) => [a.date, a.bpm]));
  const allHrDates = Array.from(
    new Set([...rhrByDate.keys(), ...avgByDate.keys()]),
  ).sort();
  const hrCombinedData = allHrDates.map((date) => ({
    date: date.slice(5),
    rhr: rhrByDate.get(date) ?? null,
    avgHr: avgByDate.get(date) ?? null,
  }));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-white">
            Biologie & Récupération
          </h2>
          <p className="text-xs text-slate-400">
            Sommeil COROS, VFC nocturne, FC repos, stress intra-journalier et bilan bien-être
          </p>
        </div>

        <div className="max-w-full">
          <GlassTabs
            aria-label="Sous-sections biologie"
            value={subTab}
            onValueChange={setSubTab}
            size="sm"
            options={[
              { value: "sleep", label: "Sommeil", icon: <Moon /> },
              {
                value: "recovery",
                label: (
                  <>
                    <span className="sm:hidden">VFC</span>
                    <span className="hidden sm:inline">Récup. & VFC</span>
                  </>
                ),
                icon: <HeartPulse />,
              },
              {
                value: "stress",
                label: (
                  <>
                    <span className="sm:hidden">Stress</span>
                    <span className="hidden sm:inline">Stress & Vitals</span>
                  </>
                ),
                icon: <Activity />,
              },
            ]}
          />
        </div>
      </div>

      {subTab === "sleep" ? (
        <div className="space-y-4">
          {/* Night Selector Strip */}
          {data.sleepDays.length > 0 ? (
            <div ref={sleepStripRef} className="flex gap-2 overflow-x-auto pb-1">
              {data.sleepDays.map((night) => {
                const isActive = activeNight?.date === night.date;
                return (
                  <button
                    key={night.date}
                    type="button"
                    onClick={() => setSelectedNightDate(night.date)}
                    className={`shrink-0 cursor-pointer rounded-2xl border px-3.5 py-2 text-left transition-colors ${
                      isActive
                        ? "border-sky-400/50 bg-sky-500/15 text-white"
                        : "border-white/8 bg-white/[0.03] text-slate-400 hover:bg-white/[0.06]"
                    }`}
                  >
                    <div className="font-mono text-[11px]">{night.date.slice(5)}</div>
                    <div className="mt-0.5 font-mono text-sm font-bold text-sky-300 tabular-nums">
                      {night.sleepScore ?? "—"}%
                    </div>
                  </button>
                );
              })}
            </div>
          ) : null}

          <div className="grid gap-4 lg:grid-cols-2">
            {/* Active Night Breakdown */}
            <section className="carbon-surface rounded-[26px] p-5">
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-xs font-semibold tracking-wider text-sky-400 uppercase">
                    Nuit sélectionnée · {activeNight?.date ?? "—"}
                  </span>
                  <div className="mt-1 flex items-baseline gap-3">
                    <span className="font-mono text-4xl font-extrabold text-white tabular-nums">
                      {activeNight ? formatHm(activeNight.totalMinutes) : "—"}
                    </span>
                    <span className="font-mono text-sm font-semibold text-sky-300">
                      Score {activeNight?.sleepScore ?? "—"}/100
                    </span>
                  </div>
                </div>
                <div className="text-right font-mono text-xs text-slate-400">
                  <div>
                    {activeNight?.windowStart ?? "—"} →{" "}
                    {activeNight?.windowEnd ?? "—"}
                  </div>
                  <div className="mt-1">
                    Siestes : {activeNight?.napsMinutes ?? 0} min
                  </div>
                </div>
              </div>

              {activeNight ? (
                <div className="mt-5 space-y-3">
                  <div className="flex h-4 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      style={{ width: `${activeNight.deepPct || 22}%` }}
                      className="bg-sky-600"
                    />
                    <div
                      style={{ width: `${activeNight.remPct || 25}%` }}
                      className="bg-teal-400"
                    />
                    <div
                      style={{ width: `${activeNight.lightPct || 48}%` }}
                      className="bg-sky-300/80"
                    />
                    <div
                      style={{
                        width: `${Math.max(
                          2,
                          100 -
                            (activeNight.deepPct +
                              activeNight.remPct +
                              activeNight.lightPct),
                        )}%`,
                      }}
                      className="bg-orange-400"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    <div className="carbon-subsurface rounded-2xl p-3">
                      <div className="text-[11px] text-slate-400">Profond</div>
                      <div className="mt-1 font-mono text-base font-bold text-sky-400 tabular-nums">
                        {formatHm(activeNight.deepMinutes)}
                      </div>
                      <div className="font-mono text-[11px] text-slate-400">
                        {activeNight.deepPct}%
                      </div>
                    </div>
                    <div className="carbon-subsurface rounded-2xl p-3">
                      <div className="text-[11px] text-slate-400">REM</div>
                      <div className="mt-1 font-mono text-base font-bold text-teal-400 tabular-nums">
                        {formatHm(activeNight.remMinutes)}
                      </div>
                      <div className="font-mono text-[11px] text-slate-400">
                        {activeNight.remPct}%
                      </div>
                    </div>
                    <div className="carbon-subsurface rounded-2xl p-3">
                      <div className="text-[11px] text-slate-400">Léger</div>
                      <div className="mt-1 font-mono text-base font-bold text-sky-200 tabular-nums">
                        {formatHm(activeNight.lightMinutes)}
                      </div>
                      <div className="font-mono text-[11px] text-slate-400">
                        {activeNight.lightPct}%
                      </div>
                    </div>
                    <div className="carbon-subsurface rounded-2xl p-3">
                      <div className="text-[11px] text-slate-400">Éveillé</div>
                      <div className="mt-1 font-mono text-base font-bold text-orange-300 tabular-nums">
                        {activeNight.awakeMinutes} min
                      </div>
                      <div className="font-mono text-[11px] text-slate-400">
                        Micro-éveils
                      </div>
                    </div>
                  </div>
                </div>
              ) : null}
            </section>

            {/* 7-Day Sleep Stacked Chart */}
            <section className="carbon-surface rounded-[26px] p-5">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    Durée & Phases ({sleepChartData.length || 14} jours)
                  </h3>
                  <p className="text-xs text-slate-400">
                    Heures de sommeil Profond, REM et Léger
                  </p>
                </div>
              </div>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={sleepChartData}>
                    <CartesianGrid
                      stroke="rgba(255,255,255,0.06)"
                      strokeDasharray="3 3"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="date"
                      stroke="#8B95A5"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      stroke="#8B95A5"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      unit="h"
                      width={30}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#10141B",
                        border: "1px solid rgba(255,255,255,0.12)",
                        borderRadius: "12px",
                        fontSize: "12px",
                      }}
                    />
                    <Bar dataKey="Profond" stackId="a" fill="#0284C7" radius={[0, 0, 4, 4]} />
                    <Bar dataKey="REM" stackId="a" fill="#2DD4BF" />
                    <Bar dataKey="Léger" stackId="a" fill="#7DD3FC" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>
        </div>
      ) : null}

      {subTab === "recovery" ? (
        <div className="space-y-4">
          {/* Recovery Day Selector Strip (same bubble style as Sleep tab) */}
          {recoveryDays.length > 0 ? (
            <div ref={recoveryStripRef} className="flex gap-2 overflow-x-auto pb-1">
              {recoveryDays.map((day) => {
                const isActive = activeRecoveryDay?.date === day.date;
                const activeClasses =
                  day.tier === "green"
                    ? "border-emerald-400/50 bg-emerald-500/15 text-white"
                    : day.tier === "amber"
                      ? "border-amber-400/50 bg-amber-500/15 text-white"
                      : "border-rose-400/50 bg-rose-500/15 text-white";
                const scoreColor =
                  day.tier === "green"
                    ? "text-emerald-300"
                    : day.tier === "amber"
                      ? "text-amber-300"
                      : "text-rose-300";
                return (
                  <button
                    key={day.date}
                    type="button"
                    onClick={() => setSelectedRecoveryDate(day.date)}
                    className={`shrink-0 cursor-pointer rounded-2xl border px-3.5 py-2 text-left transition-colors ${
                      isActive
                        ? activeClasses
                        : "border-white/8 bg-white/[0.03] text-slate-400 hover:bg-white/[0.06]"
                    }`}
                  >
                    <div className="font-mono text-[11px]">{day.date.slice(5)}</div>
                    <div
                      className={`mt-0.5 font-mono text-sm font-bold tabular-nums ${scoreColor}`}
                    >
                      {day.recoveryScore}%
                    </div>
                  </button>
                );
              })}
            </div>
          ) : null}

          <div className="grid gap-4 lg:grid-cols-2">
            {/* HRV Trend with COROS Baseline Band */}
            <section className="carbon-surface rounded-[26px] p-5">
              <div className="mb-3 flex items-start justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    VFC Nocturne & Plage normale COROS
                  </h3>
                  <p className="text-xs text-slate-400">
                    {activeRecoveryDay ? `${activeRecoveryDay.date} · ` : ""}
                    {latestHrv?.evaluation || "Évaluation physiologique"} · Plage{" "}
                    {latestHrv?.baselineMin ?? "—"}–{latestHrv?.baselineMax ?? "—"} ms
                  </p>
                </div>
                <span className="shrink-0 whitespace-nowrap font-mono text-xl font-bold text-emerald-300 tabular-nums">
                  {activeRecoveryDay?.hrvMs ?? latestHrv?.avgHrv ?? "—"} ms
                </span>
              </div>

              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={hrvTrendData}>
                    <CartesianGrid
                      stroke="rgba(255,255,255,0.06)"
                      strokeDasharray="3 3"
                      vertical={false}
                    />
                    {latestHrv?.baselineMin && latestHrv?.baselineMax ? (
                      <ReferenceArea
                        y1={latestHrv.baselineMin}
                        y2={latestHrv.baselineMax}
                        fill="#22D38A"
                        fillOpacity={0.12}
                      />
                    ) : null}
                    <XAxis
                      dataKey="date"
                      stroke="#8B95A5"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      stroke="#8B95A5"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      domain={["dataMin - 8", "dataMax + 8"]}
                      width={32}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#10141B",
                        border: "1px solid rgba(255,255,255,0.12)",
                        borderRadius: "12px",
                        fontSize: "12px",
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="hrv"
                      name="VFC (ms)"
                      stroke="#22D38A"
                      strokeWidth={2.5}
                      dot={{ r: 3.5, fill: "#22D38A" }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </section>

            {/* Intra-night HRV waveform + RHR/AvgHR */}
            <section className="carbon-surface rounded-[26px] p-5">
              <div className="mb-3 flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    FC au repos & FC moyenne
                  </h3>
                  <p className="text-xs text-slate-400">
                    {activeRecoveryDay ? `${activeRecoveryDay.date} · ` : ""}
                    Suivi cardiovasculaire sur {hrCombinedData.length || 14} jours (bpm)
                  </p>
                </div>
                <span className="shrink-0 whitespace-nowrap font-mono text-sm font-semibold text-rose-300 tabular-nums">
                  Repos {activeRecoveryDay?.restingHr ?? (data.hero.restingHr || "—")} bpm
                </span>
              </div>

            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={hrCombinedData}>
                  <CartesianGrid
                    stroke="rgba(255,255,255,0.06)"
                    strokeDasharray="3 3"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="date"
                    stroke="#8B95A5"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    stroke="#8B95A5"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    domain={["dataMin - 6", "dataMax + 6"]}
                    width={32}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#10141B",
                      border: "1px solid rgba(255,255,255,0.12)",
                      borderRadius: "12px",
                      fontSize: "12px",
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="rhr"
                    name="FC Repos"
                    stroke="#F43F5E"
                    strokeWidth={2.4}
                    dot={{ r: 3 }}
                    connectNulls
                  />
                  <Line
                    type="monotone"
                    dataKey="avgHr"
                    name="FC Moyenne"
                    stroke="#FB923C"
                    strokeWidth={2}
                    strokeDasharray="4 4"
                    dot={false}
                    connectNulls
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Intra-night HRV curve if returned by querySleepHrv */}
          {latestHrv && latestHrv.timeSeries.length > 0 ? (
            <section className="carbon-surface rounded-[26px] p-5 lg:col-span-2">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    Courbe VFC durant la dernière nuit ({latestHrv.date})
                  </h3>
                  <p className="text-xs text-slate-400">
                    Série temporelle nocturne issue de `querySleepHrv`
                  </p>
                </div>
              </div>
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={latestHrv.timeSeries}>
                    <defs>
                      <linearGradient id="nightHrvGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#22D38A" stopOpacity={0.45} />
                        <stop offset="95%" stopColor="#22D38A" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <XAxis
                      dataKey="time"
                      stroke="#8B95A5"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      stroke="#8B95A5"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      width={32}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#10141B",
                        border: "1px solid rgba(255,255,255,0.12)",
                        borderRadius: "12px",
                        fontSize: "12px",
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="value"
                      name="VFC (ms)"
                      stroke="#22D38A"
                      strokeWidth={2.2}
                      fill="url(#nightHrvGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>
          ) : null}
          </div>
        </div>
      ) : null}

      {subTab === "stress" ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {/* Stress Time Series */}
          <section className="carbon-surface rounded-[26px] p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-white">
                  Chronologie du stress (24h)
                </h3>
                <p className="text-xs text-slate-400">
                  Repos (0–25) · Bas (26–50) · Modéré (51–75) · Élevé (76–100)
                </p>
              </div>
              <span className="shrink-0 whitespace-nowrap font-mono text-lg font-bold text-teal-300 tabular-nums">
                Moy. {data.hero.avgStress ?? "—"}/100
              </span>
            </div>

            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.stressTimeline}>
                  <defs>
                    <linearGradient id="stressFullGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.48} />
                      <stop offset="65%" stopColor="#14B8A6" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#14B8A6" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    stroke="rgba(255,255,255,0.06)"
                    strokeDasharray="3 3"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="time"
                    stroke="#8B95A5"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    stroke="#8B95A5"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    domain={[0, 100]}
                    width={28}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#10141B",
                      border: "1px solid rgba(255,255,255,0.12)",
                      borderRadius: "12px",
                      fontSize: "12px",
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="value"
                    name="Stress"
                    stroke="#2DD4BF"
                    strokeWidth={2}
                    fill="url(#stressFullGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Complete Wellness Check (queryHealthCheckTimeSeries) */}
          <section className="carbon-surface rounded-[26px] p-5">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
                  <ShieldCheck className="size-4 text-emerald-400" />
                  Dernier Bilan Bien-être (Check complet)
                </h3>
                <p className="text-xs text-slate-400">
                  Mesuré le {data.healthCheck?.measuredAt || "—"}
                </p>
              </div>
              <Wind className="size-4 text-sky-400" />
            </div>

            {data.healthCheck ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <div className="carbon-subsurface rounded-2xl p-3.5">
                  <div className="text-xs text-slate-400">Fréquence Cardiaque</div>
                  <div className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">
                    {data.healthCheck.hr ?? "—"}{" "}
                    <span className="text-xs font-normal text-slate-400">bpm</span>
                  </div>
                </div>
                <div className="carbon-subsurface rounded-2xl p-3.5">
                  <div className="text-xs text-slate-400">VFC</div>
                  <div className="mt-1 font-mono text-2xl font-bold text-emerald-300 tabular-nums">
                    {data.healthCheck.hrv ?? "—"}{" "}
                    <span className="text-xs font-normal text-slate-400">ms</span>
                  </div>
                </div>
                <div className="carbon-subsurface rounded-2xl p-3.5">
                  <div className="text-xs text-slate-400">Stress</div>
                  <div className="mt-1 font-mono text-2xl font-bold text-amber-300 tabular-nums">
                    {data.healthCheck.stress ?? "—"}{" "}
                    <span className="text-xs font-normal text-slate-400">/100</span>
                  </div>
                </div>
                <div className="carbon-subsurface rounded-2xl p-3.5">
                  <div className="text-xs text-slate-400">Respiration</div>
                  <div className="mt-1 font-mono text-2xl font-bold text-sky-300 tabular-nums">
                    {data.healthCheck.respirationRate ?? "—"}{" "}
                    <span className="text-xs font-normal text-slate-400">rpm</span>
                  </div>
                </div>
                <div className="carbon-subsurface rounded-2xl p-3.5">
                  <div className="text-xs text-slate-400">SpO2</div>
                  <div className="mt-1 font-mono text-2xl font-bold text-teal-300 tabular-nums">
                    {data.healthCheck.spo2 ?? "—"}
                    <span className="text-xs font-normal text-slate-400">%</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex h-36 items-center justify-center rounded-2xl border border-dashed border-white/10 text-xs text-slate-400">
                Aucun bilan bien-être récent trouvé sur votre montre COROS.
              </div>
            )}

            {data.menstruation ? (
              <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.03] p-3.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                  <Sparkles className="size-3.5 text-sky-300" />
                  Suivi du cycle ({data.menstruation.phase || data.menstruation.status})
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  {data.menstruation.nextPeriodDate
                    ? `Prochain cycle estimé : ${data.menstruation.nextPeriodDate}`
                    : data.menstruation.notes || "Données synchronisées depuis COROS."}
                </p>
              </div>
            ) : null}
          </section>
        </div>
      ) : null}
    </div>
  );
}
