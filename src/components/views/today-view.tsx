"use client";

import { useState } from "react";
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
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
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
import type {
  DashboardPayload,
  SportActivity,
} from "@/lib/coros/types";

interface TodayViewProps {
  data: DashboardPayload;
  onNavigateTab: (tab: "biology" | "strain" | "training" | "connect", subTab?: string) => void;
  onSelectActivity: (activity: SportActivity) => void;
}

function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return h > 0 ? `${h}h${String(m).padStart(2, "0")}` : `${m} min`;
}

export function TodayView({
  data,
  onNavigateTab,
  onSelectActivity,
}: TodayViewProps) {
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

  const stepsGoal = 10000;
  const stepsPct = hero.steps
    ? Math.min(100, Math.round((hero.steps / stepsGoal) * 100))
    : 0;

  function handleRingClick(ring: FocusRingKey) {
    setFocusRing(ring);
    if (ring === "sleep") onNavigateTab("biology", "sleep");
    if (ring === "recovery") onNavigateTab("biology", "recovery");
    if (ring === "strain") onNavigateTab("strain", "load");
  }

  return (
    <div className="space-y-5">
      {/* Hero 3-Ring Cluster: Sommeil, Récupération, Effort */}
      <section aria-label="Anneaux biométriques principaux">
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
              <span>Briefing du jour</span>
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
              Effort cible
            </span>
            <span className="font-mono text-xl font-bold text-orange-300 tabular-nums">
              {hero.optimalStrainMin.toFixed(1)}–{hero.optimalStrainMax.toFixed(1)}
            </span>
            <span className="text-xs text-slate-400">
              COROS Récup. {hero.corosNativeRecoveryPct}%
              {hero.hoursToFullRecovery > 0
                ? ` · 100% dans ${hero.hoursToFullRecovery}h`
                : " · Complète"}
            </span>
          </div>
        </div>
      </GlassCard>

      {/* Moniteur Santé (Bevel 5-vital matrix) */}
      <section className="carbon-surface rounded-[26px] p-4 sm:p-5">
        <div className="mb-3.5 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-white">
              Moniteur Santé & Vitals
            </h3>
            <p className="text-xs text-slate-400">
              Signaux physiologiques nocturnes et bilan bien-être COROS
            </p>
          </div>
          <GlassButton
            size="sm"
            material="tinted"
            className="bg-white/10 text-slate-100"
            onClick={() => onNavigateTab("biology", "stress")}
            icon={<ArrowUpRight />}
          >
            Détails
          </GlassButton>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          <button
            type="button"
            onClick={() => onNavigateTab("biology", "recovery")}
            className="carbon-subsurface flex flex-col justify-between rounded-2xl p-3 text-left transition-colors hover:bg-white/[0.06]"
          >
            <div className="flex items-center justify-between text-[11px] font-medium text-slate-400">
              <span>VFC Nocturne</span>
              <span className="size-2 rounded-full bg-emerald-400" />
            </div>
            <div className="mt-2 font-mono text-xl font-bold text-white tabular-nums">
              {hero.hrvMs || "—"} <span className="text-xs font-normal text-slate-400">ms</span>
            </div>
            <div className="mt-1 text-[11px] text-emerald-300 tabular-nums">
              {hero.hrvDeltaPct !== undefined
                ? `${hero.hrvDeltaPct >= 0 ? "+" : ""}${hero.hrvDeltaPct}% vs base`
                : hero.hrvBaselineMin
                  ? `Base ${hero.hrvBaselineMin}–${hero.hrvBaselineMax}`
                  : "Sommeil"}
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab("biology", "recovery")}
            className="carbon-subsurface flex flex-col justify-between rounded-2xl p-3 text-left transition-colors hover:bg-white/[0.06]"
          >
            <div className="flex items-center justify-between text-[11px] font-medium text-slate-400">
              <span>FC Repos</span>
              <HeartPulse className="size-3.5 text-rose-400" />
            </div>
            <div className="mt-2 font-mono text-xl font-bold text-white tabular-nums">
              {hero.restingHr || "—"} <span className="text-xs font-normal text-slate-400">bpm</span>
            </div>
            <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
              {hero.restingHrDelta !== undefined
                ? `${hero.restingHrDelta > 0 ? "+" : ""}${hero.restingHrDelta} bpm vs moy.`
                : "Repos matinal"}
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab("biology", "stress")}
            className="carbon-subsurface flex flex-col justify-between rounded-2xl p-3 text-left transition-colors hover:bg-white/[0.06]"
          >
            <div className="flex items-center justify-between text-[11px] font-medium text-slate-400">
              <span>Respiration</span>
              <Wind className="size-3.5 text-sky-400" />
            </div>
            <div className="mt-2 font-mono text-xl font-bold text-white tabular-nums">
              {hero.respirationRate ?? "—"}{" "}
              <span className="text-xs font-normal text-slate-400">rpm</span>
            </div>
            <div className="mt-1 text-[11px] text-sky-300">Normale</div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab("biology", "stress")}
            className="carbon-subsurface flex flex-col justify-between rounded-2xl p-3 text-left transition-colors hover:bg-white/[0.06]"
          >
            <div className="flex items-center justify-between text-[11px] font-medium text-slate-400">
              <span>SpO2</span>
              <Thermometer className="size-3.5 text-teal-400" />
            </div>
            <div className="mt-2 font-mono text-xl font-bold text-white tabular-nums">
              {hero.spo2 ?? "—"}
              <span className="text-xs font-normal text-slate-400">%</span>
            </div>
            <div className="mt-1 text-[11px] text-teal-300">Oxygénation</div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab("biology", "stress")}
            className="carbon-subsurface col-span-2 flex flex-col justify-between rounded-2xl p-3 text-left transition-colors hover:bg-white/[0.06] sm:col-span-1"
          >
            <div className="flex items-center justify-between text-[11px] font-medium text-slate-400">
              <span>Stress</span>
              <Zap className="size-3.5 text-amber-400" />
            </div>
            <div className="mt-2 font-mono text-xl font-bold text-white tabular-nums">
              {hero.avgStress ?? "—"}{" "}
              <span className="text-xs font-normal text-slate-400">/100</span>
            </div>
            <div className="mt-1 text-[11px] text-amber-300">
              {hero.avgStress !== undefined && hero.avgStress <= 30
                ? "Calme"
                : hero.avgStress !== undefined && hero.avgStress <= 55
                  ? "Modéré"
                  : "Soutenu"}
            </div>
          </button>
        </div>
      </section>

      {/* 2-Column Split: Daily Activity & Stress Timeline + Sleep Phases Summary */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Stress & Daily Steps/Calories */}
        <section className="carbon-surface flex flex-col justify-between rounded-[26px] p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-white">
                Activité & Charge nerveuse
              </h3>
              <p className="text-xs text-slate-400">
                Pas quotidiens, dépense et courbe de stress COROS
              </p>
            </div>
            <div className="flex items-center gap-3 font-mono text-xs text-slate-300 tabular-nums">
              <span className="flex items-center gap-1">
                <Footprints className="size-3.5 text-sky-400" />
                {hero.steps?.toLocaleString("fr-FR") ?? "—"}
              </span>
              <span>{hero.calories ? `${hero.calories} kcal` : "—"}</span>
            </div>
          </div>

          <div className="mt-3 space-y-1.5">
            <div className="flex justify-between text-[11px] text-slate-400">
              <span>Objectif pas ({stepsGoal.toLocaleString("fr-FR")})</span>
              <span className="font-mono text-slate-200">{stepsPct}%</span>
            </div>
            <Progress value={stepsPct} className="h-1.5 bg-white/10" />
          </div>

          <div className="mt-4 h-32 w-full">
            {data.stressTimeline.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.stressTimeline}>
                  <defs>
                    <linearGradient id="todayStressGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#14B8A6" stopOpacity={0.55} />
                      <stop offset="95%" stopColor="#14B8A6" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#10141B",
                      border: "1px solid rgba(255,255,255,0.12)",
                      borderRadius: "12px",
                      fontSize: "12px",
                    }}
                    formatter={(val) => [`${val ?? 0} / 100`, "Stress"]}
                  />
                  <Area
                    type="monotone"
                    dataKey="value"
                    stroke="#2DD4BF"
                    strokeWidth={2}
                    fill="url(#todayStressGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center rounded-2xl border border-dashed border-white/10 text-xs text-slate-500">
                Aucune série intra-journalière disponible pour cette date
              </div>
            )}
          </div>
        </section>

        {/* Sleep Stages Quick Card */}
        <section className="carbon-surface flex flex-col justify-between rounded-[26px] p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
                <Moon className="size-4 text-sky-400" />
                Architecture du sommeil
              </h3>
              <p className="text-xs text-slate-400">
                {latestSleep?.windowStart && latestSleep?.windowEnd
                  ? `Fenêtre ${latestSleep.windowStart} → ${latestSleep.windowEnd}`
                  : "Dernière nuit enregistrée"}
              </p>
            </div>
            <GlassButton
              size="sm"
              material="tinted"
              className="bg-white/10 text-slate-100"
              onClick={() => onNavigateTab("biology", "sleep")}
            >
              Historique
            </GlassButton>
          </div>

          {latestSleep ? (
            <div className="mt-4 space-y-4">
              {/* Segmented sleep architecture bar */}
              <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  style={{ width: `${latestSleep.deepPct || 22}%` }}
                  className="bg-sky-600 transition-all"
                  title={`Profond ${latestSleep.deepPct}%`}
                />
                <div
                  style={{ width: `${latestSleep.remPct || 25}%` }}
                  className="bg-teal-400 transition-all"
                  title={`REM ${latestSleep.remPct}%`}
                />
                <div
                  style={{ width: `${latestSleep.lightPct || 48}%` }}
                  className="bg-sky-300/80 transition-all"
                  title={`Léger ${latestSleep.lightPct}%`}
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
                  title={`Éveil ${latestSleep.awakeMinutes} min`}
                />
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                <div className="carbon-subsurface rounded-xl p-2.5">
                  <div className="flex items-center gap-1.5 text-slate-400">
                    <span className="size-2 shrink-0 rounded-full bg-sky-600" />
                    Profond
                  </div>
                  <div className="mt-1 font-mono font-bold text-white tabular-nums">
                    {latestSleep.deepPct}%
                  </div>
                </div>
                <div className="carbon-subsurface rounded-xl p-2.5">
                  <div className="flex items-center gap-1.5 text-slate-400">
                    <span className="size-2 shrink-0 rounded-full bg-teal-400" />
                    REM
                  </div>
                  <div className="mt-1 font-mono font-bold text-white tabular-nums">
                    {latestSleep.remPct}%
                  </div>
                </div>
                <div className="carbon-subsurface rounded-xl p-2.5">
                  <div className="flex items-center gap-1.5 text-slate-400">
                    <span className="size-2 shrink-0 rounded-full bg-sky-300" />
                    Léger
                  </div>
                  <div className="mt-1 font-mono font-bold text-white tabular-nums">
                    {latestSleep.lightPct}%
                  </div>
                </div>
                <div className="carbon-subsurface rounded-xl p-2.5">
                  <div className="flex items-center gap-1.5 text-slate-400">
                    <span className="size-2 shrink-0 rounded-full bg-orange-400" />
                    Éveil
                  </div>
                  <div className="mt-1 font-mono font-bold text-white tabular-nums">
                    {latestSleep.awakeMinutes}m
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <p className="mt-4 text-xs text-slate-400">
              Synchronisez votre montre COROS pour afficher les phases de sommeil.
            </p>
          )}
        </section>
      </div>

      {/* Today's Activities & Planned Sessions */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="carbon-surface rounded-[26px] p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
              <Activity className="size-4 text-orange-400" />
              Séances récentes
            </h3>
            <GlassButton
              size="sm"
              material="tinted"
              className="bg-white/10 text-slate-100"
              onClick={() => onNavigateTab("strain", "activities")}
            >
              Tout voir
            </GlassButton>
          </div>

          <div className="space-y-2.5">
            {displayActivities.map((act) => (
              <button
                key={act.labelId}
                type="button"
                onClick={() => onSelectActivity(act)}
                className="carbon-subsurface flex w-full items-center justify-between gap-3 rounded-2xl p-3 text-left transition-colors hover:bg-white/[0.06]"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-semibold text-white">
                      {act.title}
                    </span>
                    {act.inProgress ? (
                      <GlassBadge className="bg-emerald-500 text-white">
                        ACTIF
                      </GlassBadge>
                    ) : null}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-xs text-slate-400 tabular-nums">
                    <span>{act.sportName}</span>
                    <span>·</span>
                    <span>{act.date}</span>
                    <span>·</span>
                    <span>{formatDuration(act.durationSeconds)}</span>
                    {act.distanceKm > 0 ? (
                      <>
                        <span>·</span>
                        <span>{act.distanceKm.toFixed(1)} km</span>
                      </>
                    ) : null}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-mono text-base font-bold text-orange-300 tabular-nums">
                    {act.strainContribution.toFixed(1)}
                  </div>
                  <div className="text-[10px] tracking-wider text-slate-400 uppercase">
                    Effort
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>

        <section className="carbon-surface rounded-[26px] p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
              <CalendarClock className="size-4 text-emerald-400" />
              Programme du calendrier
            </h3>
            <GlassButton
              size="sm"
              material="tinted"
              className="bg-white/10 text-slate-100"
              onClick={() => onNavigateTab("training", "calendar")}
            >
              Calendrier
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
                      {item.completed ? "Terminé" : "Prévu"}
                    </span>
                  </div>
                  <div className="mt-1 font-mono text-xs text-slate-400 tabular-nums">
                    {item.sportName}
                    {item.durationMinutes ? ` · ${item.durationMinutes} min` : ""}
                    {item.distanceKm ? ` · ${item.distanceKm} km` : ""}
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
              Journée sans séance planifiée sur COROS
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
