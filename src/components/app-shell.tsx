"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Activity,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Globe,
  HeartPulse,
  Link2,
  RefreshCw,
  Sun,
} from "lucide-react";
import {
  GlassActionButton,
  GlassButtonGroup,
  GlassButtonGroupItem,
  GlassTabs,
  setGlassTempo,
} from "@/components/liquid-glass";
import { GlassDateReel } from "@/components/liquid-glass/glass-date-reel";
import {
  GlassPopover,
  GlassPopoverClose,
  GlassPopoverContent,
  GlassPopoverTitle,
  GlassPopoverTrigger,
} from "@/components/liquid-glass/glass-popover";
import { GlassToaster, toast } from "@/components/liquid-glass/glass-toast";
import { ActivityDetailDialog } from "@/components/activity-detail-dialog";
import { AmbientAura } from "@/components/ambient-aura";
import { BiologyView } from "@/components/views/biology-view";
import { ConnectView } from "@/components/views/connect-view";
import { StrainView } from "@/components/views/strain-view";
import { TodayView } from "@/components/views/today-view";
import { TrainingView } from "@/components/views/training-view";
import { buildDemoDashboard } from "@/lib/coros/demo-data";
import type {
  CorosRegion,
  DashboardPayload,
  SportActivity,
} from "@/lib/coros/types";
import { useI18n } from "@/lib/i18n/context";
import type { Locale } from "@/lib/i18n/locale";

type MainTab = "today" | "biology" | "strain" | "training" | "connect";

interface AuthStatusState {
  connected: boolean;
  region?: CorosRegion;
  issuer?: string;
  mcpUrl?: string;
  expiresAtEpoch?: number;
  hasLocalCliToken?: boolean;
  localCliRegion?: CorosRegion | null;
  isOwner?: boolean;
  archiveEnabled?: boolean;
  archiveMissingConfig?: string[];
  ownerSetupPending?: boolean;
  currentAccountId?: string;
}

type HistoryRangeDays = 14 | 30 | 90 | 180 | 365;

function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const dt = new Date(`${isoDate}T12:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return dt.toISOString().slice(0, 10);
}

function formatLocalizedDate(
  isoDate: string,
  intlLocale: string,
  todayLabel: string,
): string {
  try {
    const dt = new Date(`${isoDate}T12:00:00Z`);
    const today = new Date().toISOString().slice(0, 10);
    if (isoDate === today) return todayLabel;
    return dt.toLocaleDateString(intlLocale, {
      weekday: "short",
      day: "numeric",
      month: "short",
    });
  } catch {
    return isoDate;
  }
}

export function AppShell() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { locale, intlLocale, t, setLocale } = useI18n();

  const initialTabParam = searchParams.get("tab") as MainTab | null;
  const validTabs: MainTab[] = [
    "today",
    "biology",
    "strain",
    "training",
    "connect",
  ];
  const [activeTab, setActiveTab] = useState<MainTab>(
    initialTabParam && validTabs.includes(initialTabParam)
      ? initialTabParam
      : "today",
  );
  const [biologySubTab, setBiologySubTab] = useState<
    "sleep" | "recovery" | "stress"
  >("sleep");
  const [strainSubTab, setStrainSubTab] = useState<"load" | "activities">(
    "load",
  );
  const [trainingSubTab, setTrainingSubTab] = useState<
    "calendar" | "plans" | "gpx"
  >("calendar");

  const [selectedDate, setSelectedDate] = useState<string>(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [historyDays, setHistoryDays] = useState<HistoryRangeDays>(14);
  const [data, setData] = useState<DashboardPayload>(() =>
    buildDemoDashboard(new Date().toISOString().slice(0, 10), locale),
  );
  const [authStatus, setAuthStatus] = useState<AuthStatusState>({
    connected: false,
  });
  const [selectedActivity, setSelectedActivity] =
    useState<SportActivity | null>(null);
  const [activityModalOpen, setActivityModalOpen] = useState(false);

  const effectiveHistoryDays: HistoryRangeDays = authStatus.archiveEnabled
    ? historyDays
    : 14;

  const historyRangeOptions: Array<{
    value: `${HistoryRangeDays}`;
    label: string;
  }> = useMemo(
    () => [
      { value: "14", label: t.shell.historyRanges["14"] },
      { value: "30", label: t.shell.historyRanges["30"] },
      { value: "90", label: t.shell.historyRanges["90"] },
      { value: "180", label: t.shell.historyRanges["180"] },
      { value: "365", label: t.shell.historyRanges["365"] },
    ],
    [t],
  );

  useEffect(() => {
    setGlassTempo("quick");
  }, []);

  const fetchAuthStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/coros/status", { cache: "no-store" });
      if (res.ok) {
        const json = (await res.json()) as AuthStatusState;
        setAuthStatus(json);
        if (!json.archiveEnabled) {
          setHistoryDays(14);
        }
      }
    } catch {
      // Ignore transient status fetch failure
    }
  }, []);

  const fetchDashboard = useCallback(
    async (
      dateStr: string,
      forceRefresh = false,
      daysOverride?: HistoryRangeDays,
    ) => {
      const params = new URLSearchParams({
        days: String(daysOverride ?? effectiveHistoryDays),
        date: dateStr,
      });
      if (forceRefresh) params.set("refresh", "1");

      const res = await fetch(`/api/coros/dashboard?${params.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        if (res.status === 401) {
          toast.error(t.shell.toastSessionExpired);
          setAuthStatus({ connected: false });
          setHistoryDays(14);
          return;
        }
        throw new Error(t.shell.toastFetchError);
      }
      const payload = (await res.json()) as DashboardPayload;
      setData(payload);
    },
    [effectiveHistoryDays, t.shell.toastFetchError, t.shell.toastSessionExpired],
  );

  useEffect(() => {
    let cancelled = false;
    fetch("/api/auth/coros/status", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: AuthStatusState | null) => {
        if (!cancelled && json) {
          setAuthStatus(json);
          if (!json.archiveEnabled) {
            setHistoryDays(14);
          }
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams({
      days: String(effectiveHistoryDays),
      date: selectedDate,
    });
    fetch(`/api/coros/dashboard?${params.toString()}`, { cache: "no-store" })
      .then(async (res) => {
        if (cancelled) return;
        if (res.status === 401) {
          toast.error(t.shell.toastSessionExpired);
          setAuthStatus({ connected: false });
          setHistoryDays(14);
          return;
        }
        if (!res.ok) return;
        const payload = (await res.json()) as DashboardPayload;
        if (!cancelled) setData(payload);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [selectedDate, effectiveHistoryDays, locale, t.shell.toastSessionExpired]);

  // Handle OAuth callback flags cleanly
  useEffect(() => {
    const connected = searchParams.get("connected");
    const authError = searchParams.get("auth_error");
    if (connected === "1") {
      queueMicrotask(() => {
        toast.success(t.shell.toastConnected);
        void fetchAuthStatus();
        void fetchDashboard(selectedDate, true).catch(() => {});
        router.replace("/?tab=today", { scroll: false });
      });
    } else if (authError) {
      queueMicrotask(() => {
        toast.error(authError);
        setActiveTab("connect");
        router.replace("/?tab=connect", { scroll: false });
      });
    }
  }, [
    searchParams,
    router,
    fetchAuthStatus,
    fetchDashboard,
    selectedDate,
    t.shell.toastConnected,
  ]);

  function handleToggleLocale() {
    const nextLocale: Locale = locale === "fr" ? "en" : "fr";
    setLocale(nextLocale);
    if (data.source === "demo") {
      setData(buildDemoDashboard(selectedDate, nextLocale));
    }
  }

  async function handleManualSync() {
    await fetchAuthStatus();
    await fetchDashboard(selectedDate, true);
    toast.success(
      authStatus.connected ? t.shell.toastSyncedLive : t.shell.toastSyncedDemo,
    );
  }

  function handleNavigateTab(
    tab: "biology" | "strain" | "training" | "connect",
    subTab?: string,
  ) {
    setActiveTab(tab);
    if (
      tab === "biology" &&
      (subTab === "sleep" || subTab === "recovery" || subTab === "stress")
    ) {
      setBiologySubTab(subTab);
    }
    if (tab === "strain" && (subTab === "load" || subTab === "activities")) {
      setStrainSubTab(subTab);
    }
    if (
      tab === "training" &&
      (subTab === "calendar" || subTab === "plans" || subTab === "gpx")
    ) {
      setTrainingSubTab(subTab);
    }
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  const formattedSelectedDate = formatLocalizedDate(
    selectedDate,
    intlLocale,
    t.shell.todayLabel,
  );

  return (
    <div className="relative flex min-h-dvh flex-col pb-28 md:pb-10">
      <AmbientAura recoveryTier={data.hero.recoveryTier} activeTab={activeTab} />
      <GlassToaster
        title="COROS Extended"
        labels={{ less: t.common.showLess, clear: t.common.clear }}
      />

      {/* Top Navigation & Controls Header (all glass controls on this bar share md 40px height) */}
      <header className="safe-top sticky top-0 z-30 border-b border-white/[0.06] bg-[#080A0E]/75 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2.5 sm:px-6">
          {/* Brand */}
          <div className="flex min-w-0 items-center gap-2">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/[0.06]">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 1024 1024"
                fill="none"
                aria-hidden="true"
                className="size-5"
              >
                <path
                  fill="#F8273B"
                  d="M611.28637781 226.3848448l313.2594324 182.00737337L925.07539342 786.3244288 612.34554539 967.44210091l-52.8312832-28.51279417 245.1761334-182.36749028L804.22436181 437.85826304 562.20454798 254.81290525l49.08182983-28.42806045zM171.15984213 335.14018133l34.86779961 304.15059058 275.38359524 158.95988452 279.04831715-118.71151332v56.85612089l-313.7678336 181.11767325L120.10795918 728.9599067V366.78811193l51.03069867-31.62674745zM569.19505465 56.55789909l312.72984804 181.11767211 1.80058566 60.13954162-280.04393414-121.80428345-274.9175626 159.76485205-37.02850219 301.75687111-49.06064668-28.42806044 0.50840121-363.12504548L569.19505465 56.55789909z"
                />
              </svg>
            </div>
            <div className="flex min-w-0 items-center gap-2">
              <h1 className="whitespace-nowrap text-sm font-bold tracking-tight text-white">
                COROS <span className="hidden xs:inline sm:inline">Extended</span>
              </h1>
              <span
                className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase ${
                  data.source === "coros"
                    ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/35"
                    : "bg-sky-500/20 text-sky-300 ring-1 ring-sky-400/35"
                }`}
              >
                {data.source === "coros" ? t.common.live : t.common.demo}
              </span>
              {authStatus.archiveEnabled ? (
                <span
                  title={t.shell.neonTooltip}
                  className="hidden shrink-0 items-center rounded-full bg-violet-500/20 px-2 py-0.5 text-[10px] font-bold tracking-wider text-violet-200 uppercase ring-1 ring-violet-400/35 sm:inline-flex"
                >
                  NEON
                </span>
              ) : null}
            </div>
          </div>

          {/* Desktop Center Navigation */}
          <div className="hidden lg:block">
            <GlassTabs
              aria-label={t.nav.mainNavAria}
              value={activeTab}
              onValueChange={setActiveTab}
              size="md"
              options={[
                { value: "today", label: t.nav.today, icon: <Sun /> },
                { value: "biology", label: t.nav.biology, icon: <HeartPulse /> },
                { value: "strain", label: t.nav.strain, icon: <Activity /> },
                { value: "training", label: t.nav.training, icon: <Calendar /> },
                { value: "connect", label: t.nav.connect, icon: <Link2 /> },
              ]}
            />
          </div>

          {/* Right Language Toggle + Sync ActionButton */}
          <div className="flex shrink-0 items-center gap-2 pr-1">
            <button
              type="button"
              onClick={handleToggleLocale}
              aria-label={t.nav.switchLanguageAria}
              title={t.nav.switchLanguageAria}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3 text-xs font-bold tracking-wider text-slate-200 transition-colors hover:bg-white/[0.12] active:scale-[0.97]"
            >
              <Globe className="size-3.5 text-sky-400" />
              <span>{t.nav.languageBadge}</span>
            </button>

            <GlassActionButton
              size="md"
              material="tinted"
              className="bg-sky-500 text-white"
              icon={<RefreshCw />}
              pendingLabel={t.shell.syncPending}
              successLabel={t.shell.syncSuccess}
              errorLabel={t.shell.syncError}
              resetAfter={2200}
              onAction={handleManualSync}
            >
              <span className="hidden sm:inline">{t.shell.sync}</span>
              <span className="sm:hidden">{t.shell.syncShort}</span>
            </GlassActionButton>
          </div>
        </div>

        {/* Tablet Secondary Top Tabs (md..lg) */}
        <div className="mx-auto hidden max-w-6xl justify-center px-6 pb-2.5 md:flex lg:hidden">
          <GlassTabs
            aria-label={t.nav.tabletNavAria}
            value={activeTab}
            onValueChange={setActiveTab}
            size="md"
            options={[
              { value: "today", label: t.nav.today, icon: <Sun /> },
              { value: "biology", label: t.nav.biology, icon: <HeartPulse /> },
              { value: "strain", label: t.nav.strain, icon: <Activity /> },
              { value: "training", label: t.nav.training, icon: <Calendar /> },
              { value: "connect", label: t.nav.connect, icon: <Link2 /> },
            ]}
          />
        </div>
      </header>

      {/* Main Content Stage */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-3 pt-3 sm:px-6 sm:pt-5">
        {/* Date Navigator Row (dedicated clean row below sticky header so DateReel opens cleanly downward) */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span className="font-semibold text-slate-200">
              {formattedSelectedDate}
            </span>
            <span className="hidden font-mono text-[11px] sm:inline">
              {selectedDate}
            </span>
            {authStatus.archiveEnabled ? (
              <div className="ml-1">
                <GlassTabs
                  aria-label={t.shell.historyRangeAria}
                  size="sm"
                  value={`${effectiveHistoryDays}` as `${HistoryRangeDays}`}
                  onValueChange={(val) =>
                    setHistoryDays(Number(val) as HistoryRangeDays)
                  }
                  options={historyRangeOptions}
                />
              </div>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            <GlassButtonGroup
              aria-label={t.shell.changeDayAria}
              size="lg"
              material="clear"
            >
              <GlassButtonGroupItem
                aria-label={t.shell.prevDayAria}
                onClick={() => setSelectedDate((d) => shiftIsoDate(d, -1))}
              >
                <ChevronLeft />
              </GlassButtonGroupItem>
              <GlassButtonGroupItem
                aria-label={t.shell.nextDayAria}
                disabled={selectedDate >= todayIso}
                onClick={() => setSelectedDate((d) => shiftIsoDate(d, 1))}
              >
                <ChevronRight />
              </GlassButtonGroupItem>
            </GlassButtonGroup>

            <GlassPopover from="bottom">
              <GlassPopoverTrigger className="px-3.5 text-xs sm:text-sm">
                <Calendar className="size-3.5 text-sky-400" />
                <span>{formattedSelectedDate}</span>
              </GlassPopoverTrigger>
              <GlassPopoverContent
                over="edge"
                side="bottom"
                align="end"
                initialFocus="content"
                className="w-80"
              >
                <GlassPopoverTitle>{t.shell.pickDateTitle}</GlassPopoverTitle>
                <div className="flex justify-center py-1">
                  <GlassDateReel
                    mode="date"
                    aria-label={t.shell.displayedDateAria}
                    value={selectedDate}
                    max={todayIso}
                    locale={intlLocale}
                    intro={false}
                    onValueChange={(val) => {
                      if (val) setSelectedDate(val);
                    }}
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <GlassPopoverClose onClick={() => setSelectedDate(todayIso)}>
                    {t.shell.todayLabel}
                  </GlassPopoverClose>
                  <GlassPopoverClose variant="solid">
                    {t.common.ok}
                  </GlassPopoverClose>
                </div>
              </GlassPopoverContent>
            </GlassPopover>
          </div>
        </div>

        {data.source === "demo" && activeTab !== "connect" ? (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-sky-400/20 bg-sky-500/10 px-4 py-2.5 text-xs text-sky-100">
            <span>
              <strong>{t.shell.demoBannerPrefix}</strong> {t.shell.demoBannerBody}
            </span>
            <button
              type="button"
              onClick={() => setActiveTab("connect")}
              className="font-semibold text-sky-300 underline-offset-4 hover:underline"
            >
              {t.shell.demoBannerCta}
            </button>
          </div>
        ) : null}

        {activeTab === "today" ? (
          <TodayView
            data={data}
            onNavigateTab={handleNavigateTab}
            onSelectActivity={(act) => {
              setSelectedActivity(act);
              setActivityModalOpen(true);
            }}
          />
        ) : null}

        {activeTab === "biology" ? (
          <BiologyView data={data} initialSubTab={biologySubTab} />
        ) : null}

        {activeTab === "strain" ? (
          <StrainView
            data={data}
            initialSubTab={strainSubTab}
            onSelectActivity={(act) => {
              setSelectedActivity(act);
              setActivityModalOpen(true);
            }}
          />
        ) : null}

        {activeTab === "training" ? (
          <TrainingView
            data={data}
            initialSubTab={trainingSubTab}
            onRefreshDashboard={() =>
              fetchDashboard(selectedDate, true).catch(() => {})
            }
          />
        ) : null}

        {activeTab === "connect" ? (
          <ConnectView
            data={data}
            authStatus={authStatus}
            onAuthChanged={() => {
              fetchAuthStatus();
              fetchDashboard(selectedDate, true).catch(() => {});
            }}
          />
        ) : null}
      </main>

      {/* Mobile PWA Floating Bottom Liquid Glass Dock with clean backdrop scrim */}
      <nav
        aria-label={t.nav.mobileNavAria}
        className="safe-bottom pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center bg-gradient-to-t from-[#080A0E] via-[#080A0E]/85 to-transparent px-3 pt-6 pb-3 md:hidden"
      >
        <div className="pointer-events-auto">
          <GlassTabs
            aria-label={t.nav.mobileTabsAria}
            value={activeTab}
            onValueChange={setActiveTab}
            size="lg"
            className="max-w-full shadow-2xl"
            options={[
              {
                value: "today",
                label: (
                  <span className="hidden sm:inline">{t.nav.todayShort}</span>
                ),
                icon: <Sun />,
                "aria-label": t.nav.today,
              },
              {
                value: "biology",
                label: (
                  <span className="hidden sm:inline">{t.nav.biologyShort}</span>
                ),
                icon: <HeartPulse />,
                "aria-label": t.nav.biology,
              },
              {
                value: "strain",
                label: <span className="hidden sm:inline">{t.nav.strain}</span>,
                icon: <Activity />,
                "aria-label": t.nav.strain,
              },
              {
                value: "training",
                label: (
                  <span className="hidden sm:inline">{t.nav.training}</span>
                ),
                icon: <Calendar />,
                "aria-label": t.nav.trainingAria,
              },
              {
                value: "connect",
                label: <span className="hidden sm:inline">{t.nav.connect}</span>,
                icon: <Link2 />,
                "aria-label": t.nav.connectAria,
              },
            ]}
          />
        </div>
      </nav>

      {/* Activity Details & Laps Dialog */}
      <ActivityDetailDialog
        activity={selectedActivity}
        open={activityModalOpen}
        onOpenChange={setActivityModalOpen}
      />
    </div>
  );
}
