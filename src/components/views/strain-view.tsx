"use client";

import { useMemo, useState } from "react";
import {
  Activity,
  Award,
  Flame,
  Gauge,
  Search,
  Timer,
  TrendingUp,
} from "lucide-react";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  GlassBadge,
  GlassTabs,
} from "@/components/liquid-glass";
import { GlassInput } from "@/components/liquid-glass/glass-input";
import type { DashboardPayload, SportActivity } from "@/lib/coros/types";

interface StrainViewProps {
  data: DashboardPayload;
  initialSubTab?: "load" | "activities";
  onSelectActivity: (activity: SportActivity) => void;
}

function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.round(seconds % 60);
  if (h > 0) return `${h}h${String(m).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function StrainView({
  data,
  initialSubTab = "load",
  onSelectActivity,
}: StrainViewProps) {
  const [subTab, setSubTab] = useState<"load" | "activities">(initialSubTab);
  const [query, setQuery] = useState("");
  const [sportFilter, setSportFilter] = useState<string>("all");

  const { trainingLoad, fitnessAssessment, hero } = data;

  const sportCategories = useMemo(() => {
    const names = Array.from(new Set(data.activities.map((a) => a.sportName)));
    return ["all", ...names];
  }, [data.activities]);

  const filteredActivities = useMemo(() => {
    return data.activities.filter((act) => {
      const matchesSport =
        sportFilter === "all" || act.sportName === sportFilter;
      const q = query.trim().toLowerCase();
      const matchesQuery =
        !q ||
        act.title.toLowerCase().includes(q) ||
        act.sportName.toLowerCase().includes(q) ||
        act.date.includes(q);
      return matchesSport && matchesQuery;
    });
  }, [data.activities, query, sportFilter]);

  const loadSeries = useMemo(() => {
    const sorted = [...(trainingLoad?.dailyLoadSeries ?? [])].sort((a, b) =>
      a.date.localeCompare(b.date),
    );
    return sorted.map((d) => ({
      date: d.date.slice(5),
      load: d.load,
      baseFitness: d.baseFitness,
      loadRatio: d.loadRatio,
    }));
  }, [trainingLoad]);

  const hasBaseFitnessSeries = loadSeries.some(
    (d) => d.baseFitness !== undefined,
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-white">
            Effort, Charge & Fitness Lab
          </h2>
          <p className="text-xs text-slate-400">
            Indice Strain (0–21), Base Fitness COROS, VO2max, prédictions et séances
          </p>
        </div>

        <GlassTabs
          aria-label="Sous-sections effort"
          value={subTab}
          onValueChange={setSubTab}
          size="md"
          options={[
            { value: "load", label: "Charge & Forme", icon: <Gauge /> },
            { value: "activities", label: "Activités", icon: <Activity /> },
          ]}
        />
      </div>

      {subTab === "load" ? (
        <div className="space-y-4">
          {/* Top KPI Row */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="carbon-surface rounded-2xl p-4">
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <Flame className="size-3.5 text-orange-400" />
                Effort du jour
              </div>
              <div className="mt-1.5 font-mono text-2xl font-extrabold text-orange-300 tabular-nums">
                {hero.strainScore.toFixed(1)}
                <span className="text-xs font-normal text-slate-400"> / 21</span>
              </div>
              <div className="mt-1 text-[11px] text-slate-400">
                Zone cible {hero.optimalStrainMin.toFixed(0)}–{hero.optimalStrainMax.toFixed(0)}
              </div>
            </div>

            <div className="carbon-surface rounded-2xl p-4">
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <TrendingUp className="size-3.5 text-sky-400" />
                Base Fitness (CTL)
              </div>
              <div className="mt-1.5 font-mono text-2xl font-extrabold text-white tabular-nums">
                {trainingLoad?.baseFitness ?? "—"}
              </div>
              <div className="mt-1 text-[11px] text-sky-300">
                {trainingLoad?.weeklyLoad !== undefined
                  ? `Charge hebdo : ${trainingLoad.weeklyLoad}`
                  : trainingLoad?.statusLabel
                    ? `Statut : ${trainingLoad.statusLabel}`
                    : "Charge long terme"}
              </div>
            </div>

            <div className="carbon-surface rounded-2xl p-4">
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <Activity className="size-3.5 text-amber-400" />
                Impact Charge (ATL)
              </div>
              <div className="mt-1.5 font-mono text-2xl font-extrabold text-white tabular-nums">
                {trainingLoad?.loadImpact ?? "—"}
              </div>
              <div className="mt-1 text-[11px] text-amber-300">
                {trainingLoad?.loadRatio !== undefined
                  ? `Ratio charge : ${trainingLoad.loadRatio.toFixed(2)}`
                  : trainingLoad?.intensityTrend !== undefined
                    ? `Tendance : ${trainingLoad.intensityTrend >= 0 ? "+" : ""}${trainingLoad.intensityTrend}`
                    : "Charge court terme"}
              </div>
            </div>

            <div className="carbon-surface rounded-2xl p-4">
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <Award className="size-3.5 text-emerald-400" />
                VO2max & Niveau
              </div>
              <div className="mt-1.5 font-mono text-2xl font-extrabold text-emerald-300 tabular-nums">
                {fitnessAssessment?.vo2max ?? "—"}
                <span className="text-xs font-normal text-slate-400"> ml/kg</span>
              </div>
              <div className="mt-1 text-[11px] text-slate-400">
                Niveau course : {fitnessAssessment?.runningLevel ?? "—"}
              </div>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {/* Training Load Bar & CTL Line Chart */}
            <section className="carbon-surface rounded-[26px] p-5">
              <div className="mb-3 flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    Charge d&apos;entraînement COROS ({loadSeries.length || 7} jours)
                  </h3>
                  <p className="text-xs text-slate-400">
                    {trainingLoad?.statusLabel
                      ? `${trainingLoad.statusLabel}${trainingLoad.loadRatio !== undefined ? ` · Ratio ${trainingLoad.loadRatio.toFixed(2)}` : ""}`
                      : "Équilibre charge court terme (ATL) / base fitness (CTL)"}
                  </p>
                </div>
                {hasBaseFitnessSeries ? (
                  <div className="flex items-center gap-3 text-[11px] text-slate-400">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="size-2 rounded-sm bg-orange-500" />
                      ATL
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="size-2 rounded-full bg-sky-400" />
                      CTL
                    </span>
                  </div>
                ) : null}
              </div>

              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={loadSeries}>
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
                    <Bar
                      dataKey="load"
                      name="Charge CT (ATL)"
                      fill="#F97316"
                      radius={[8, 8, 0, 0]}
                    />
                    {hasBaseFitnessSeries ? (
                      <Line
                        type="monotone"
                        dataKey="baseFitness"
                        name="Base Fitness (CTL)"
                        stroke="#38BDF8"
                        strokeWidth={2.5}
                        dot={{ r: 3, fill: "#38BDF8" }}
                      />
                    ) : null}
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
              {trainingLoad?.recommendation ? (
                <p className="mt-3 text-xs leading-relaxed text-slate-300">
                  {trainingLoad.recommendation}
                </p>
              ) : null}
            </section>

            {/* Fitness Lab & Race Predictions */}
            <section className="carbon-surface rounded-[26px] p-5">
              <div className="mb-4">
                <h3 className="text-sm font-semibold text-white">
                  Fitness Lab & Prédictions de course
                </h3>
                <p className="text-xs text-slate-400">
                  Seuils physiologiques et projections EvoLab COROS
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div className="carbon-subsurface rounded-2xl p-3">
                  <div className="text-[11px] text-slate-400">Allure Seuil</div>
                  <div className="mt-1 font-mono text-base font-bold text-sky-300 tabular-nums">
                    {fitnessAssessment?.thresholdPace ?? "—"}
                  </div>
                </div>
                {fitnessAssessment?.thresholdHr ? (
                  <div className="carbon-subsurface rounded-2xl p-3">
                    <div className="text-[11px] text-slate-400">FC Seuil</div>
                    <div className="mt-1 font-mono text-base font-bold text-rose-300 tabular-nums">
                      {fitnessAssessment.thresholdHr} bpm
                    </div>
                  </div>
                ) : (
                  <div className="carbon-subsurface rounded-2xl p-3">
                    <div className="text-[11px] text-slate-400">VO2max</div>
                    <div className="mt-1 font-mono text-base font-bold text-emerald-300 tabular-nums">
                      {fitnessAssessment?.vo2max
                        ? `${fitnessAssessment.vo2max} ml/kg`
                        : "—"}
                    </div>
                  </div>
                )}
                {fitnessAssessment?.runningPower ? (
                  <div className="carbon-subsurface rounded-2xl p-3">
                    <div className="text-[11px] text-slate-400">Puissance</div>
                    <div className="mt-1 font-mono text-base font-bold text-orange-300 tabular-nums">
                      {fitnessAssessment.runningPower} W
                    </div>
                  </div>
                ) : (
                  <div className="carbon-subsurface rounded-2xl p-3">
                    <div className="text-[11px] text-slate-400">Niveau course</div>
                    <div className="mt-1 font-mono text-base font-bold text-amber-300 tabular-nums">
                      {fitnessAssessment?.runningLevel ?? "—"}
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-4 space-y-2">
                {(fitnessAssessment?.racePredictions ?? []).map((pred) => (
                  <div
                    key={pred.distanceLabel}
                    className="carbon-subsurface flex items-center justify-between rounded-2xl px-3.5 py-2.5"
                  >
                    <div className="flex items-center gap-2">
                      <Timer className="size-3.5 text-emerald-400" />
                      <span className="text-sm font-medium text-white">
                        {pred.distanceLabel}
                      </span>
                    </div>
                    <div className="text-right font-mono tabular-nums">
                      <span className="text-sm font-bold text-emerald-300">
                        {pred.predictedTime}
                      </span>
                      {pred.pace ? (
                        <span className="ml-2 text-xs text-slate-400">
                          ({pred.pace})
                        </span>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Search & Sport Filter Bar */}
          <div className="flex flex-wrap items-center gap-3">
            <GlassInput
              value={query}
              onValueChange={setQuery}
              placeholder="Rechercher une séance, un lieu, une date..."
              clearLabel="Effacer"
              size="md"
              start={<Search className="size-4 text-slate-400" />}
              className="w-full sm:w-80"
            />
            <div className="flex flex-wrap gap-2">
              {sportCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSportFilter(cat)}
                  className={`h-9 rounded-full border px-3.5 text-xs font-semibold transition-colors ${
                    sportFilter === cat
                      ? "border-orange-400/50 bg-orange-500/20 text-orange-200"
                      : "border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]"
                  }`}
                >
                  {cat === "all" ? "Tous les sports" : cat}
                </button>
              ))}
            </div>
          </div>

          {/* Activities List */}
          <div className="grid gap-3 md:grid-cols-2">
            {filteredActivities.map((act) => (
              <button
                key={act.labelId}
                type="button"
                onClick={() => onSelectActivity(act)}
                className="carbon-surface group flex w-full min-w-0 flex-col justify-between overflow-hidden rounded-[24px] p-4 text-left transition-all hover:border-white/20 hover:bg-white/[0.04]"
              >
                <div className="flex w-full min-w-0 items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="text-xs font-semibold tracking-wider text-orange-300 uppercase">
                        {act.sportName}
                      </span>
                      <span className="font-mono text-xs text-slate-400">
                        {act.date}
                      </span>
                      {act.inProgress ? (
                        <GlassBadge className="bg-emerald-500 text-white">
                          ACTIF
                        </GlassBadge>
                      ) : null}
                    </div>
                    <h3 className="mt-1 truncate text-base font-bold text-white group-hover:text-sky-200">
                      {act.title}
                    </h3>
                  </div>

                  <div className="shrink-0 rounded-2xl bg-orange-500/15 px-3 py-1.5 text-right">
                    <div className="font-mono text-lg font-extrabold text-orange-300 tabular-nums">
                      {act.strainContribution.toFixed(1)}
                    </div>
                    <div className="text-[10px] tracking-wider text-orange-200/80 uppercase">
                      Strain
                    </div>
                  </div>
                </div>

                <div className="mt-4 grid w-full grid-cols-2 gap-x-3 gap-y-2 border-t border-white/[0.07] pt-3 font-mono text-xs tabular-nums sm:grid-cols-4">
                  <div className="min-w-0">
                    <div className="text-[10px] text-slate-400 uppercase">Durée</div>
                    <div className="mt-0.5 truncate font-semibold text-white">
                      {formatDuration(act.durationSeconds)}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] text-slate-400 uppercase">Dist.</div>
                    <div className="mt-0.5 truncate font-semibold text-white">
                      {act.distanceKm > 0 ? `${act.distanceKm.toFixed(1)} km` : "—"}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] text-slate-400 uppercase">Allure</div>
                    <div className="mt-0.5 truncate font-semibold text-sky-300">
                      {act.avgPace || "—"}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] text-slate-400 uppercase">FC Moy</div>
                    <div className="mt-0.5 truncate font-semibold text-rose-300">
                      {act.avgHr ? `${act.avgHr} bpm` : "—"}
                    </div>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
