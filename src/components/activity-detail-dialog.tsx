"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  Download,
  Heart,
  Mountain,
  SlidersHorizontal,
  Timer,
  Zap,
} from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  GlassBadge,
  GlassButton,
} from "@/components/liquid-glass";
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle,
} from "@/components/liquid-glass/glass-dialog";
import { toast } from "@/components/liquid-glass/glass-toast";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { buildDemoActivityDetail } from "@/lib/coros/demo-data";
import { resolveSportName } from "@/lib/coros/parsers";
import type {
  ActivityDetailResponse,
  SportActivity,
} from "@/lib/coros/types";
import { useI18n } from "@/lib/i18n/context";
import { formatMessage } from "@/lib/i18n/messages";
import { usePreferences } from "@/lib/settings/preferences";
import {
  formatDistance,
  formatElevation,
  formatPaceSeconds,
} from "@/lib/settings/units";

interface ActivityDetailDialogProps {
  activity: SportActivity | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function formatDuration(seconds?: number): string {
  if (!seconds || seconds <= 0) return "—";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.round(seconds % 60);
  if (h > 0) {
    return `${h}h${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function ActivityDetailDialog({
  activity,
  open,
  onOpenChange,
}: ActivityDetailDialogProps) {
  const { locale, t } = useI18n();
  const { preferences } = usePreferences();
  const [liveDetail, setLiveDetail] = useState<ActivityDetailResponse | null>(
    null,
  );
  const [failedLabelId, setFailedLabelId] = useState<string | null>(null);
  const [segmentStartMin, setSegmentStartMin] = useState(0);
  const [segmentEndMin, setSegmentEndMin] = useState(15);
  const [segmentResult, setSegmentResult] = useState<string | null>(null);
  const [segmentLoading, setSegmentLoading] = useState(false);
  const [fitLoading, setFitLoading] = useState(false);
  const [fitFiles, setFitFiles] = useState<
    Array<{ fileName: string; url: string }>
  >([]);

  const isDemoActivity = Boolean(activity?.labelId.startsWith("demo-"));
  const demoDetail = useMemo(
    () =>
      isDemoActivity && activity
        ? buildDemoActivityDetail(activity.labelId, activity.sportType, locale)
        : null,
    [isDemoActivity, activity, locale],
  );
  const detail = isDemoActivity ? demoDetail : liveDetail;

  const loading = Boolean(
    open &&
      activity &&
      !isDemoActivity &&
      liveDetail?.labelId !== activity.labelId &&
      failedLabelId !== activity.labelId,
  );

  useEffect(() => {
    if (!open || !activity || isDemoActivity) return;
    let cancelled = false;
    const totalMins = Math.max(5, Math.round(activity.durationSeconds / 60));

    fetch(
      `/api/coros/activity/${encodeURIComponent(activity.labelId)}?sportType=${activity.sportType}`,
    )
      .then((res) => {
        if (!res.ok) throw new Error("HTTP error");
        return res.json();
      })
      .then((data: ActivityDetailResponse) => {
        if (!cancelled) {
          setLiveDetail(data);
          setFailedLabelId(null);
          setSegmentResult(null);
          setFitFiles([]);
          setSegmentStartMin(Math.max(0, totalMins - 15));
          setSegmentEndMin(totalMins);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setFailedLabelId(activity.labelId);
          toast.error(t.activityDialog.toastLoadError);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [open, activity, isDemoActivity, t.activityDialog.toastLoadError]);

  async function handleAnalyzeSegment() {
    if (!activity) return;
    setSegmentLoading(true);
    try {
      const baseStart =
        activity.startTimestamp ??
        Math.floor(Date.now() / 1000) - activity.durationSeconds;
      const startTimestamp = baseStart + segmentStartMin * 60;
      const endTimestamp =
        baseStart + Math.max(segmentStartMin + 1, segmentEndMin) * 60;

      const res = await fetch(
        `/api/coros/activity/${encodeURIComponent(activity.labelId)}/segment`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sportType: activity.sportType,
            startTimestamp,
            endTimestamp,
          }),
        },
      );
      const data = (await res.json()) as {
        summary?: string;
        rawText?: string;
        error?: string;
      };
      setSegmentResult(
        data.summary ||
          data.rawText ||
          data.error ||
          t.activityDialog.segmentDone,
      );
    } catch {
      toast.error(t.activityDialog.toastSegmentError);
    } finally {
      setSegmentLoading(false);
    }
  }

  async function handleFetchFit() {
    if (!activity) return;
    setFitLoading(true);
    try {
      const res = await fetch(
        `/api/coros/activity/${encodeURIComponent(activity.labelId)}/fit?sportType=${activity.sportType}`,
      );
      const data = (await res.json()) as {
        files?: Array<{ fileName: string; url: string }>;
        note?: string;
        rawText?: string;
      };
      if (data.files && data.files.length > 0) {
        setFitFiles(data.files);
        toast.success(t.activityDialog.toastFitReady);
      } else {
        toast.info(
          data.note || data.rawText || t.activityDialog.toastFitEmpty,
        );
      }
    } catch {
      toast.error(t.activityDialog.toastFitError);
    } finally {
      setFitLoading(false);
    }
  }

  const chartData =
    detail?.laps.map((lap) => ({
      lap: `${t.activityDialog.lapPrefix}${lap.lapIndex}`,
      hr: lap.avgHr ?? null,
      power: lap.avgPower ?? null,
      speedKmh:
        lap.avgPaceSeconds && lap.avgPaceSeconds > 0
          ? Number((3600 / lap.avgPaceSeconds).toFixed(1))
          : null,
    })) ?? [];

  const maxMinutes = activity
    ? Math.max(5, Math.round(activity.durationSeconds / 60))
    : 60;

  return (
    <GlassDialog open={open} onOpenChange={onOpenChange}>
      <GlassDialogContent className="w-[min(94vw,46rem)]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <GlassDialogTitle className="text-left">
              {activity?.title || t.activityDialog.defaultTitle}
            </GlassDialogTitle>
            <GlassDialogDescription className="mt-1.5 text-left">
              {activity
                ? `${resolveSportName(activity.sportType, activity.sportName, locale)} · ${activity.date} · ${t.activityDialog.strainPrefix} ${activity.strainContribution.toFixed(1)}`
                : ""}
            </GlassDialogDescription>
          </div>
          {activity?.inProgress ? (
            <GlassBadge className="bg-emerald-500 text-white">
              {t.common.active}
            </GlassBadge>
          ) : null}
        </div>

        <div className="mt-4 max-h-[60dvh] min-h-0 space-y-4 overflow-y-auto pr-1 text-left">
          {loading ? (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {[1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} className="h-16 rounded-2xl bg-white/10" />
                ))}
              </div>
              <Skeleton className="h-44 rounded-2xl bg-white/10" />
            </div>
          ) : (
            <>
              {/* Key KPI Grid */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                    <Timer className="size-3.5 text-sky-400" />
                    {t.activityDialog.duration}
                  </div>
                  <div className="mt-1 font-mono text-lg font-bold text-white tabular-nums">
                    {formatDuration(activity?.durationSeconds)}
                  </div>
                </div>
                <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                    <Activity className="size-3.5 text-orange-400" />
                    {t.activityDialog.distance}
                  </div>
                  <div className="mt-1 font-mono text-lg font-bold text-white tabular-nums">
                    {activity?.distanceKm
                      ? formatDistance(
                          activity.distanceKm,
                          preferences.unitSystem,
                          2,
                        )
                      : "—"}
                  </div>
                </div>
                <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                    <Heart className="size-3.5 text-rose-400" />
                    {t.activityDialog.avgMaxHr}
                  </div>
                  <div className="mt-1 font-mono text-lg font-bold text-white tabular-nums">
                    {activity?.avgHr ?? "—"}
                    <span className="text-xs text-slate-400">
                      {" "}
                      / {activity?.maxHr ?? "—"} bpm
                    </span>
                  </div>
                </div>
                <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                    <Mountain className="size-3.5 text-emerald-400" />
                    {t.activityDialog.loadElev}
                  </div>
                  <div className="mt-1 font-mono text-lg font-bold text-white tabular-nums">
                    {activity?.trainingLoad ?? "—"}
                    <span className="text-xs text-slate-400">
                      {" "}
                      · +
                      {formatElevation(
                        activity?.elevationGain ?? 0,
                        preferences.unitSystem,
                      )}
                    </span>
                  </div>
                </div>
              </div>

              {/* Feedback note if logged */}
              {detail?.feedbackNotes ? (
                <div className="rounded-2xl border border-sky-400/20 bg-sky-500/10 p-3 text-xs text-sky-100">
                  <span className="font-semibold">
                    {t.activityDialog.athleteFeedback}{" "}
                  </span>
                  {detail.feedbackNotes}
                </div>
              ) : null}

              {/* Lap Telemetry Chart */}
              {chartData.length > 0 ? (
                <div className="rounded-2xl border border-white/10 bg-black/25 p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-200">
                      {t.activityDialog.lapChartTitle}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {formatMessage(t.activityDialog.lapsCount, {
                        count: chartData.length,
                      })}
                    </span>
                  </div>
                  <div className="h-44 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={chartData}>
                        <CartesianGrid
                          stroke="rgba(255,255,255,0.06)"
                          strokeDasharray="3 3"
                          vertical={false}
                        />
                        <XAxis
                          dataKey="lap"
                          stroke="#8B95A5"
                          fontSize={11}
                          tickLine={false}
                          axisLine={false}
                        />
                        <YAxis
                          yAxisId="left"
                          stroke="#FB7185"
                          fontSize={11}
                          tickLine={false}
                          axisLine={false}
                          domain={["dataMin - 8", "dataMax + 6"]}
                          width={34}
                        />
                        <YAxis
                          yAxisId="right"
                          orientation="right"
                          stroke="#F97316"
                          fontSize={11}
                          tickLine={false}
                          axisLine={false}
                          width={36}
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
                          yAxisId="left"
                          type="monotone"
                          dataKey="hr"
                          name={t.activityDialog.hrSeries}
                          stroke="#FB7185"
                          strokeWidth={2.2}
                          dot={{ r: 2.5 }}
                        />
                        <Line
                          yAxisId="right"
                          type="monotone"
                          dataKey="power"
                          name={t.activityDialog.powerSeries}
                          stroke="#F97316"
                          strokeWidth={2}
                          dot={false}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              ) : null}

              {/* Splits Table */}
              {detail && detail.laps.length > 0 ? (
                <div className="rounded-2xl border border-white/10 bg-black/25 p-2">
                  <div className="px-2 py-1.5 text-xs font-semibold text-slate-200">
                    {t.activityDialog.splitsTitle}
                  </div>
                  <Table>
                    <TableHeader>
                      <TableRow className="border-white/10 hover:bg-transparent">
                        <TableHead className="text-[11px] text-slate-400">
                          {t.activityDialog.colLap}
                        </TableHead>
                        <TableHead className="text-[11px] text-slate-400">
                          {t.activityDialog.colDist}
                        </TableHead>
                        <TableHead className="text-[11px] text-slate-400">
                          {t.activityDialog.colPace}
                        </TableHead>
                        <TableHead className="text-[11px] text-slate-400">
                          {t.activityDialog.colHr}
                        </TableHead>
                        <TableHead className="text-[11px] text-slate-400">
                          {t.activityDialog.colPower}
                        </TableHead>
                        <TableHead className="text-[11px] text-slate-400">
                          {t.activityDialog.colCad}
                        </TableHead>
                        <TableHead className="text-[11px] text-slate-400">
                          {t.activityDialog.colGct}
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {detail.laps.map((lap) => (
                        <TableRow
                          key={lap.lapIndex}
                          className="border-white/[0.06] font-mono text-xs tabular-nums"
                        >
                          <TableCell className="font-semibold text-white">
                            #{lap.lapIndex}
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-slate-300">
                            {lap.distanceMeters > 0
                              ? formatDistance(
                                  lap.distanceMeters / 1000,
                                  preferences.unitSystem,
                                  2,
                                )
                              : "—"}
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-sky-300">
                            {formatPaceSeconds(
                              lap.avgPaceSeconds,
                              preferences.unitSystem,
                            )}
                          </TableCell>
                          <TableCell className="text-rose-300">
                            {lap.avgHr ?? "—"}
                          </TableCell>
                          <TableCell className="text-orange-300">
                            {lap.avgPower ? `${lap.avgPower} W` : "—"}
                          </TableCell>
                          <TableCell className="text-slate-300">
                            {lap.avgCadence ?? "—"}
                          </TableCell>
                          <TableCell className="text-slate-400">
                            {lap.groundTime ? `${lap.groundTime} ms` : "—"}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              ) : detail?.summaryText ? (
                <pre className="whitespace-pre-wrap rounded-2xl border border-white/10 bg-black/30 p-3 font-mono text-xs text-slate-300">
                  {detail.summaryText}
                </pre>
              ) : null}

              {/* Custom Window Segment Analyzer (queryCustomActivityLapData) */}
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                    <SlidersHorizontal className="size-3.5 text-sky-400" />
                    {t.activityDialog.customWindowTitle}
                  </div>
                  <div className="flex items-center gap-2 font-mono text-xs text-slate-300">
                    <label className="flex items-center gap-1">
                      {t.activityDialog.from}
                      <input
                        type="number"
                        min={0}
                        max={maxMinutes - 1}
                        value={segmentStartMin}
                        onChange={(e) =>
                          setSegmentStartMin(Number(e.target.value))
                        }
                        className="w-14 rounded-lg border border-white/15 bg-black/40 px-2 py-1 text-center text-white"
                      />
                      m
                    </label>
                    <label className="flex items-center gap-1">
                      {t.activityDialog.to}
                      <input
                        type="number"
                        min={1}
                        max={maxMinutes}
                        value={segmentEndMin}
                        onChange={(e) =>
                          setSegmentEndMin(Number(e.target.value))
                        }
                        className="w-14 rounded-lg border border-white/15 bg-black/40 px-2 py-1 text-center text-white"
                      />
                      m
                    </label>
                    <GlassButton
                      size="sm"
                      material="tinted"
                      className="bg-sky-500/80 text-white"
                      onClick={handleAnalyzeSegment}
                      disabled={segmentLoading}
                      icon={<Zap />}
                    >
                      {segmentLoading
                        ? t.activityDialog.analyzing
                        : t.activityDialog.analyze}
                    </GlassButton>
                  </div>
                </div>
                {segmentResult ? (
                  <p className="mt-2 rounded-xl bg-black/30 p-2.5 font-mono text-xs text-emerald-300">
                    {segmentResult}
                  </p>
                ) : null}
              </div>

              {/* .FIT Download Links */}
              {fitFiles.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {fitFiles.map((f) => (
                    <a
                      key={f.url}
                      href={f.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-4 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25"
                    >
                      <Download className="size-3.5" />
                      {t.activityDialog.downloadPrefix} {f.fileName}
                    </a>
                  ))}
                </div>
              ) : null}
            </>
          )}
        </div>

        <GlassDialogFooter>
          <GlassDialogClose>{t.common.close}</GlassDialogClose>
          <button
            type="button"
            data-glass-pick=""
            onClick={handleFetchFit}
            disabled={fitLoading}
            className="inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-full bg-[#0091ff] px-5 text-[15px] font-semibold whitespace-nowrap text-white outline-none transition-[background-color,scale] duration-150 select-none hover:brightness-110 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Download className="size-4 shrink-0" />
            {fitLoading
              ? t.activityDialog.preparingFit
              : t.activityDialog.fitFileBtn}
          </button>
        </GlassDialogFooter>
      </GlassDialogContent>
    </GlassDialog>
  );
}
