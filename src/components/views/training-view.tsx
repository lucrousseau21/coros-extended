"use client";

import { useEffect, useMemo, useState, type ChangeEvent } from "react";
import {
  Calendar,
  CheckCircle2,
  ClipboardList,
  Compass,
  Plus,
  Route,
  Upload,
} from "lucide-react";
import {
  GlassButton,
  GlassTabs,
} from "@/components/liquid-glass";
import {
  GlassAccordion,
  GlassAccordionContent,
  GlassAccordionItem,
  GlassAccordionTrigger,
} from "@/components/liquid-glass/glass-accordion";
import { GlassDateReel } from "@/components/liquid-glass/glass-date-reel";
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle,
  GlassDialogTrigger,
} from "@/components/liquid-glass/glass-dialog";
import { GlassInput } from "@/components/liquid-glass/glass-input";
import { GlassSelect } from "@/components/liquid-glass/glass-select";
import { GlassSlideToConfirm } from "@/components/liquid-glass/glass-slide-to-confirm";
import { toast } from "@/components/liquid-glass/glass-toast";
import { buildDemoTrainingData } from "@/lib/coros/demo-data";
import { resolveSportName } from "@/lib/coros/parsers";
import type {
  DashboardPayload,
  ScheduledWorkoutItem,
  TrainingPlanDetails,
  TrainingPlanSummary,
  TrainingScheduleDay,
  WorkoutLibraryItem,
} from "@/lib/coros/types";
import { useI18n } from "@/lib/i18n/context";
import { formatMessage } from "@/lib/i18n/messages";
import { usePreferences } from "@/lib/settings/preferences";
import { formatDistance } from "@/lib/settings/units";

interface TrainingViewProps {
  data: DashboardPayload;
  initialSubTab?: "calendar" | "plans" | "gpx";
  onRefreshDashboard: () => void;
}

export function TrainingView({
  data,
  initialSubTab = "calendar",
  onRefreshDashboard,
}: TrainingViewProps) {
  const { locale, intlLocale, t } = useI18n();
  const { preferences } = usePreferences();
  const demoData = useMemo(() => buildDemoTrainingData(locale), [locale]);

  const [subTab, setSubTab] = useState<"calendar" | "plans" | "gpx">(
    initialSubTab,
  );
  const [liveSchedule, setLiveSchedule] = useState<TrainingScheduleDay[] | null>(
    null,
  );
  const [livePlans, setLivePlans] = useState<TrainingPlanSummary[]>([]);
  const [liveLibrary, setLiveLibrary] = useState<WorkoutLibraryItem[]>([]);
  const [livePlanDetailsMap, setLivePlanDetailsMap] = useState<
    Record<string, TrainingPlanDetails>
  >({});
  const [inspectedWorkout, setInspectedWorkout] = useState<string | null>(null);
  const [inspectedTitle, setInspectedTitle] = useState<string>("");

  const schedule =
    data.source === "demo" ? data.schedule : (liveSchedule ?? data.schedule);
  const plans = data.source === "demo" ? demoData.plans : livePlans;
  const library = data.source === "demo" ? demoData.library : liveLibrary;
  const planDetailsMap =
    data.source === "demo" ? demoData.planDetails : livePlanDetailsMap;

  // Schedule modal state
  const [scheduleDialogOpen, setScheduleDialogOpen] = useState(false);
  const [scheduleDate, setScheduleDate] = useState<string>(data.selectedDate);
  const [selectedLibraryId, setSelectedLibraryId] = useState<string>("");
  const [quickTitleOverride, setQuickTitleOverride] = useState<string | null>(
    null,
  );
  const [quickSport, setQuickSport] = useState<string>("1");
  const [quickMinutes, setQuickMinutes] = useState<string>("40");
  const [submittingSchedule, setSubmittingSchedule] = useState(false);

  const effectiveSelectedLibraryId =
    selectedLibraryId && library.some((w) => w.workoutId === selectedLibraryId)
      ? selectedLibraryId
      : (library[0]?.workoutId ?? "");
  const quickTitle = quickTitleOverride ?? t.training.defaultQuickTitle;

  // GPX / KML upload state
  const [routeFileName, setRouteFileName] = useState<string>("");
  const [routeContent, setRouteContent] = useState<string>("");
  const [routeName, setRouteName] = useState<string>("");
  const [routeType, setRouteType] = useState<string>("2");

  useEffect(() => {
    if (data.source !== "coros") return;
    let cancelled = false;
    fetch("/api/coros/training")
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          res: {
            schedule?: TrainingScheduleDay[];
            plans?: TrainingPlanSummary[];
            library?: WorkoutLibraryItem[];
          } | null,
        ) => {
          if (cancelled || !res) return;
          if (res.schedule && res.schedule.length > 0) {
            setLiveSchedule(res.schedule);
          }
          if (res.plans) setLivePlans(res.plans);
          if (res.library) setLiveLibrary(res.library);
        },
      )
      .catch(() => {
        // Keep dashboard schedule fallback
      });

    return () => {
      cancelled = true;
    };
  }, [data.source, data.syncedAt, locale]);

  async function handleExpandPlan(planId: string) {
    if (planDetailsMap[planId] || data.source !== "coros") return;
    try {
      const res = await fetch(
        `/api/coros/training/plan/${encodeURIComponent(planId)}`,
      );
      if (!res.ok) throw new Error("Failed");
      const details = (await res.json()) as TrainingPlanDetails;
      setLivePlanDetailsMap((prev) => ({ ...prev, [planId]: details }));
    } catch {
      toast.error(t.training.toastPlanDetailError);
    }
  }

  async function handleInspectWorkout(item: ScheduledWorkoutItem) {
    setInspectedTitle(item.name);
    setInspectedWorkout(t.training.loadingDetails);
    try {
      const params = new URLSearchParams();
      if (item.date) params.set("date", item.date);
      if (item.idInPlan) params.set("idInPlan", item.idInPlan);
      const id = item.workoutId || item.idInPlan || "wo-ef-45";
      const res = await fetch(
        `/api/coros/training/workout/${encodeURIComponent(id)}?${params.toString()}`,
      );
      const json = (await res.json()) as { rawText?: string; name?: string };
      setInspectedWorkout(
        json.rawText || item.description || t.training.workoutReadyFallback,
      );
    } catch {
      setInspectedWorkout(
        item.description || t.training.workoutErrorFallback,
      );
    }
  }

  async function handleCreateOrSchedule(mode: "library" | "quick") {
    setSubmittingSchedule(true);
    try {
      const payload =
        mode === "library"
          ? {
              action: "schedule",
              workoutId: effectiveSelectedLibraryId,
              date: scheduleDate,
            }
          : {
              action: "create_scheduled",
              date: scheduleDate,
              quickTitle,
              quickSportType: Number(quickSport),
              quickMinutes: Number(quickMinutes),
            };

      const res = await fetch("/api/coros/training/schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        toast.error(json.error || t.training.toastScheduleError);
        return;
      }
      toast.success(t.training.toastScheduleSuccess);
      setScheduleDialogOpen(false);
      onRefreshDashboard();
    } catch {
      toast.error(t.training.toastScheduleNetworkError);
    } finally {
      setSubmittingSchedule(false);
    }
  }

  function handleRouteFileSelected(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!/\.(gpx|kml)$/i.test(file.name)) {
      toast.error(t.training.toastInvalidRouteFile);
      return;
    }
    setRouteFileName(file.name);
    if (!routeName) {
      setRouteName(file.name.replace(/\.(gpx|kml)$/i, ""));
    }
    const reader = new FileReader();
    reader.onload = () => {
      setRouteContent(String(reader.result || ""));
    };
    reader.readAsText(file);
  }

  async function handleUploadRoute() {
    if (!routeFileName || !routeContent) {
      throw new Error(t.training.toastSelectRouteFirst);
    }
    const res = await fetch("/api/coros/routes/upload", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fileName: routeFileName,
        fileContent: routeContent,
        routeType: Number(routeType),
        routeName: routeName || undefined,
      }),
    });
    const json = (await res.json()) as {
      ok?: boolean;
      error?: string;
      rawText?: string;
    };
    if (!res.ok) {
      throw new Error(json.error || t.training.toastUploadError);
    }
    toast.success(t.training.toastUploadSuccess);
  }

  const todayStr = data.selectedDate;
  const maxScheduleDate = new Date(
    new Date(`${data.selectedDate}T12:00:00Z`).getTime() + 89 * 86400 * 1000,
  )
    .toISOString()
    .slice(0, 10);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-white">
            {t.training.title}
          </h2>
          <p className="text-xs text-slate-400">{t.training.subtitle}</p>
        </div>

        <div className="max-w-full">
          <GlassTabs
            aria-label={t.training.subTabsAria}
            value={subTab}
            onValueChange={setSubTab}
            size="sm"
            options={[
              {
                value: "calendar",
                label: (
                  <>
                    <span className="sm:hidden">{t.training.calendarShort}</span>
                    <span className="hidden sm:inline">
                      {t.training.calendarFull}
                    </span>
                  </>
                ),
                icon: <Calendar />,
              },
              {
                value: "plans",
                label: (
                  <>
                    <span className="sm:hidden">{t.training.plansShort}</span>
                    <span className="hidden sm:inline">
                      {t.training.plansFull}
                    </span>
                  </>
                ),
                icon: <ClipboardList />,
              },
              {
                value: "gpx",
                label: (
                  <>
                    <span className="sm:hidden">{t.training.gpxShort}</span>
                    <span className="hidden sm:inline">
                      {t.training.gpxFull}
                    </span>
                  </>
                ),
                icon: <Route />,
              },
            ]}
          />
        </div>
      </div>

      {subTab === "calendar" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-slate-400">{t.training.syncNote}</span>

            <GlassDialog
              open={scheduleDialogOpen}
              onOpenChange={setScheduleDialogOpen}
            >
              <GlassDialogTrigger
                material="tinted"
                size="md"
                className="bg-emerald-500/85 text-white"
                icon={<Plus />}
              >
                {t.training.scheduleBtn}
              </GlassDialogTrigger>
              <GlassDialogContent className="w-[min(94vw,32rem)]">
                <GlassDialogTitle className="text-left">
                  {t.training.dialogTitle}
                </GlassDialogTitle>
                <GlassDialogDescription className="mt-1.5 text-left">
                  {t.training.dialogDesc}
                </GlassDialogDescription>

                <div className="mt-4 max-h-[58dvh] min-h-0 space-y-4 overflow-y-auto pr-1 text-left">
                  <div className="flex flex-col items-center rounded-2xl border border-white/10 bg-black/25 p-3">
                    <span className="mb-2 text-xs font-medium text-slate-300">
                      {t.training.targetDate}
                    </span>
                    <GlassDateReel
                      mode="date"
                      aria-label={t.training.dateAria}
                      value={scheduleDate}
                      min={todayStr}
                      max={maxScheduleDate}
                      locale={intlLocale}
                      intro={false}
                      onValueChange={(val) => {
                        if (val) setScheduleDate(val);
                      }}
                    />
                  </div>

                  {library.length > 0 ? (
                    <div className="space-y-2 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
                      <GlassSelect
                        label={t.training.fromLibrary}
                        value={effectiveSelectedLibraryId}
                        onValueChange={(v) => v && setSelectedLibraryId(v)}
                        className="w-full"
                        options={library.map((item) => ({
                          value: item.workoutId,
                          label: `${item.name} (${resolveSportName(item.sportType, item.sportName, locale)})`,
                        }))}
                      />
                      <GlassButton
                        size="md"
                        material="tinted"
                        className="w-full bg-sky-500/80 text-white"
                        onClick={() => handleCreateOrSchedule("library")}
                        disabled={
                          submittingSchedule || !effectiveSelectedLibraryId
                        }
                      >
                        {t.training.scheduleSelected}
                      </GlassButton>
                    </div>
                  ) : null}

                  <div className="space-y-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
                    <div className="text-xs font-semibold text-slate-200">
                      {t.training.orQuickWorkout}
                    </div>
                    <GlassInput
                      value={quickTitle}
                      onValueChange={(v) => setQuickTitleOverride(v)}
                      placeholder={t.training.workoutNamePlaceholder}
                      className="w-full"
                    />
                    <div className="grid grid-cols-2 gap-3">
                      <GlassSelect
                        label={t.training.sportLabel}
                        value={quickSport}
                        onValueChange={(v) => v && setQuickSport(v)}
                        className="w-full"
                        options={[
                          { value: "1", label: t.training.sports.run },
                          { value: "5", label: t.training.sports.trail },
                          { value: "2", label: t.training.sports.bike },
                        ]}
                      />
                      <div className="flex flex-col gap-2">
                        <label className="text-sm font-medium text-white">
                          {t.training.durationMin}
                        </label>
                        <GlassInput
                          type="number"
                          value={quickMinutes}
                          onValueChange={setQuickMinutes}
                          size="lg"
                          className="w-full"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <GlassDialogFooter>
                  <GlassDialogClose>{t.common.cancel}</GlassDialogClose>
                  <button
                    type="button"
                    data-glass-pick=""
                    onClick={() => handleCreateOrSchedule("quick")}
                    disabled={submittingSchedule}
                    className="inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-full bg-[#0091ff] px-5 text-[15px] font-semibold whitespace-nowrap text-white outline-none transition-[background-color,scale] duration-150 select-none hover:brightness-110 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {submittingSchedule
                      ? t.training.sending
                      : t.training.createOnCoros}
                  </button>
                </GlassDialogFooter>
              </GlassDialogContent>
            </GlassDialog>
          </div>

          {/* Calendar Grid */}
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {schedule.map((day) => (
              <div
                key={day.date}
                className="carbon-surface flex flex-col justify-between rounded-[24px] p-4"
              >
                <div className="mb-3 flex items-center justify-between border-b border-white/[0.06] pb-2">
                  <span className="font-mono text-xs font-semibold text-sky-300">
                    {day.date}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {day.workouts.length}{" "}
                    {day.workouts.length > 1
                      ? t.training.workoutPlural
                      : t.training.workoutSingular}
                  </span>
                </div>

                {day.workouts.length > 0 ? (
                  <div className="space-y-2">
                    {day.workouts.map((wo, idx) => (
                      <button
                        key={wo.idInPlan || idx}
                        type="button"
                        onClick={() => handleInspectWorkout(wo)}
                        className="carbon-subsurface w-full rounded-2xl p-3 text-left transition-colors hover:bg-white/[0.06]"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-sm font-semibold text-white">
                            {wo.name}
                          </span>
                          {wo.completed ? (
                            <CheckCircle2 className="size-4 shrink-0 text-emerald-400" />
                          ) : null}
                        </div>
                        <div className="mt-1 font-mono text-xs text-slate-400 tabular-nums">
                          {resolveSportName(wo.sportType, wo.sportName, locale)}
                          {wo.durationMinutes
                            ? ` · ${wo.durationMinutes} ${t.common.min}`
                            : ""}
                          {wo.distanceKm
                            ? ` · ${formatDistance(
                                wo.distanceKm,
                                preferences.unitSystem,
                                1,
                              )}`
                            : ""}
                        </div>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="flex h-20 items-center justify-center rounded-2xl border border-dashed border-white/10 text-xs text-slate-500">
                    {t.training.restDay}
                  </div>
                )}
              </div>
            ))}
          </div>

          {inspectedWorkout ? (
            <div className="carbon-surface rounded-[24px] p-4">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-semibold text-white">
                  {t.training.workoutDetailPrefix} {inspectedTitle}
                </h4>
                <button
                  type="button"
                  onClick={() => setInspectedWorkout(null)}
                  className="text-xs text-slate-400 hover:text-white"
                >
                  {t.common.close}
                </button>
              </div>
              <p className="mt-2 whitespace-pre-wrap font-mono text-xs leading-relaxed text-slate-300">
                {inspectedWorkout}
              </p>
            </div>
          ) : null}
        </div>
      ) : null}

      {subTab === "plans" ? (
        <div className="space-y-5">
          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-white">
              {t.training.plansTitle}
            </h3>

            {plans.length > 0 ? (
              <div className="rounded-[26px] bg-gradient-to-br from-sky-500/15 via-emerald-500/10 to-orange-500/15 p-3 sm:p-4">
                <GlassAccordion variant="tiles" className="w-full">
                  {plans.map((plan) => {
                    const details = planDetailsMap[plan.planId];
                    const statusLabel =
                      plan.status === 1
                        ? t.training.statusInProgress
                        : plan.status === 2
                          ? t.training.statusCompleted
                          : t.training.statusUpcoming;
                    return (
                      <GlassAccordionItem
                        key={plan.planId}
                        value={plan.planId}
                      >
                        <GlassAccordionTrigger
                          onClick={() => handleExpandPlan(plan.planId)}
                        >
                          <div className="flex w-full items-center justify-between gap-3 pr-2 text-left">
                            <div>
                              <div className="text-sm font-semibold">
                                {plan.name}
                              </div>
                              <div className="text-xs opacity-70">
                                {plan.sportName || t.training.enduranceFallback}{" "}
                                ·{" "}
                                {plan.weeks
                                  ? `${plan.weeks} ${t.training.weeks}`
                                  : t.training.multiWeek}
                              </div>
                            </div>
                            <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold">
                              {statusLabel}
                            </span>
                          </div>
                        </GlassAccordionTrigger>
                        <GlassAccordionContent>
                          <div className="space-y-3 text-xs leading-relaxed">
                            {plan.description || details?.description ? (
                              <p className="opacity-85">
                                {details?.description || plan.description}
                              </p>
                            ) : null}
                            {details?.phases && details.phases.length > 0 ? (
                              <div className="grid gap-2 sm:grid-cols-3">
                                {details.phases.map((p, idx) => (
                                  <div
                                    key={idx}
                                    className="rounded-xl border border-white/10 bg-black/25 p-2.5"
                                  >
                                    <div className="font-semibold">{p.name}</div>
                                    <div className="mt-0.5 opacity-70">
                                      {p.weeks} {p.focus ? `· ${p.focus}` : ""}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            ) : details?.rawText ? (
                              <pre className="whitespace-pre-wrap font-mono text-[11px] opacity-80">
                                {details.rawText}
                              </pre>
                            ) : (
                              <span className="opacity-70">
                                {t.training.loadingPhases}
                              </span>
                            )}
                          </div>
                        </GlassAccordionContent>
                      </GlassAccordionItem>
                    );
                  })}
                </GlassAccordion>
              </div>
            ) : (
              <div className="carbon-surface rounded-2xl p-6 text-center text-xs text-slate-400">
                {t.training.noPlans}
              </div>
            )}
          </section>

          <section className="carbon-surface rounded-[26px] p-5">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-white">
                  {t.training.libraryTitle}
                </h3>
                <p className="text-xs text-slate-400">
                  {t.training.librarySubtitle}
                </p>
              </div>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {library.map((item) => (
                <div
                  key={item.workoutId}
                  className="carbon-subsurface flex flex-col justify-between rounded-2xl p-3.5"
                >
                  <div>
                    <div className="flex items-center justify-between text-[11px] text-sky-300">
                      <span>
                        {resolveSportName(item.sportType, item.sportName, locale)}
                      </span>
                      <span className="uppercase opacity-75">
                        {item.sourceType || "COROS"}
                      </span>
                    </div>
                    <div className="mt-1 text-sm font-semibold text-white">
                      {item.name}
                    </div>
                    {item.description ? (
                      <p className="mt-1.5 text-xs text-slate-400">
                        {item.description}
                      </p>
                    ) : null}
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-white/[0.06] pt-2.5 font-mono text-xs text-slate-300">
                    <span>
                      {item.durationMinutes
                        ? `${item.durationMinutes} ${t.common.min}`
                        : "—"}
                      {item.distanceKm
                        ? ` · ${formatDistance(
                            item.distanceKm,
                            preferences.unitSystem,
                            1,
                          )}`
                        : ""}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedLibraryId(item.workoutId);
                        setScheduleDialogOpen(true);
                      }}
                      className="text-xs font-semibold text-emerald-300 hover:text-emerald-200"
                    >
                      {t.training.scheduleCta}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : null}

      {subTab === "gpx" ? (
        <section className="carbon-surface rounded-[26px] p-5">
          <div className="max-w-xl space-y-4">
            <div>
              <h3 className="flex items-center gap-2 text-base font-bold text-white">
                <Compass className="size-4 text-sky-400" />
                {t.training.gpxTitle}
              </h3>
              <p className="mt-1 text-xs text-slate-400">
                {t.training.gpxSubtitle}
              </p>
            </div>

            <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-white/20 bg-white/[0.03] px-4 py-8 text-center transition-colors hover:border-sky-400/50 hover:bg-sky-500/5">
              <Upload className="size-6 text-sky-400" />
              <div className="text-sm font-semibold text-white">
                {routeFileName || t.training.chooseFile}
              </div>
              <div className="text-xs text-slate-400">
                {routeContent
                  ? formatMessage(t.training.loadedKb, {
                      kb: Math.round(routeContent.length / 1024),
                    })
                  : t.training.xmlHint}
              </div>
              <input
                type="file"
                accept=".gpx,.kml"
                onChange={handleRouteFileSelected}
                className="sr-only"
              />
            </label>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <label className="text-sm font-medium text-white">
                  {t.training.routeName}
                </label>
                <GlassInput
                  value={routeName}
                  onValueChange={setRouteName}
                  placeholder={t.training.routePlaceholder}
                  size="lg"
                  className="w-full"
                />
              </div>

              <GlassSelect
                label={t.training.navType}
                value={routeType}
                onValueChange={(v) => v && setRouteType(v)}
                className="w-full"
                options={[
                  { value: "2", label: t.training.navRun },
                  { value: "1", label: t.training.navBike },
                ]}
              />
            </div>

            <div className="pt-2">
              <GlassSlideToConfirm
                size="md"
                pendingLabel={t.training.slidePending}
                successLabel={t.training.slideSuccess}
                errorLabel={t.training.slideError}
                fillClassName="bg-sky-500 text-white"
                disabled={!routeFileName || !routeContent}
                onConfirm={handleUploadRoute}
                onConfirmError={(err) => {
                  toast.error(
                    err instanceof Error
                      ? err.message
                      : t.training.toastGpxGenericError,
                  );
                }}
              >
                {t.training.slidePrompt}
              </GlassSlideToConfirm>
            </div>
          </div>
        </section>
      ) : null}
    </div>
  );
}
