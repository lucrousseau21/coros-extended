"use client";

import { useMemo, useState } from "react";
import {
  CheckCircle2,
  Compass,
  Download,
  Footprints,
  Globe,
  Link2,
  LogOut,
  Minus,
  Moon,
  Palette,
  Plus,
  RefreshCw,
  RotateCcw,
  Ruler,
  Settings,
  Smartphone,
  Sparkles,
  Target,
  Watch,
} from "lucide-react";
import {
  GlassButton,
  GlassButtonGroup,
  GlassButtonGroupItem,
  GlassTabs,
} from "@/components/liquid-glass";
import { GlassSelect } from "@/components/liquid-glass/glass-select";
import { toast } from "@/components/liquid-glass/glass-toast";
import { usePwaInstall } from "@/components/pwa-register";
import type { CorosRegion } from "@/lib/coros/types";
import { useI18n } from "@/lib/i18n/context";
import type { Locale, LocalePreference } from "@/lib/i18n/locale";
import { usePreferences } from "@/lib/settings/preferences";
import {
  formatSleepGoal,
  type GlassTempoPref,
  type HistoryRangePref,
  type StartTab,
  type UnitSystem,
} from "@/lib/settings/units";

export interface SettingsAuthStatus {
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

interface SettingsViewProps {
  authStatus: SettingsAuthStatus;
  dataSource: "coros" | "demo";
  onNavigateConnect: () => void;
  onSync: () => Promise<void>;
  onAuthChanged: () => void;
  onLocaleChange: (nextLocale: Locale) => void;
  onHistoryDaysChange: (days: HistoryRangePref) => void;
}

const SLEEP_PRESETS = [420, 450, 480, 510, 540] as const;
const STEP_PRESETS = [6000, 8000, 10000, 12000, 15000] as const;

function formatPresetHours(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h}h` : `${h}h${m}`;
}

export function SettingsView({
  authStatus,
  dataSource,
  onNavigateConnect,
  onSync,
  onAuthChanged,
  onLocaleChange,
  onHistoryDaysChange,
}: SettingsViewProps) {
  const { locale, detectedLocale, localePreference, intlLocale, t, setLocalePreference } =
    useI18n();
  const { preferences, updatePreferences, resetPreferences } = usePreferences();
  const { canInstall, isStandalone, isIos, promptInstall } = usePwaInstall();

  const [syncing, setSyncing] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);

  const detectedLanguageName =
    detectedLocale === "fr" ? t.settings.detectedFr : t.settings.detectedEn;

  const startTabOptions = useMemo(
    () => [
      { value: "today", label: t.nav.today },
      { value: "biology", label: t.nav.biology },
      { value: "strain", label: t.nav.strain },
      { value: "training", label: t.nav.training },
    ],
    [t.nav.biology, t.nav.strain, t.nav.today, t.nav.training],
  );

  const historyRangeOptions = useMemo(
    () => [
      { value: "14" as const, label: t.shell.historyRanges["14"] },
      { value: "30" as const, label: t.shell.historyRanges["30"] },
      { value: "90" as const, label: t.shell.historyRanges["90"] },
      { value: "180" as const, label: t.shell.historyRanges["180"] },
      { value: "365" as const, label: t.shell.historyRanges["365"] },
    ],
    [t.shell.historyRanges],
  );

  const expiryLabel = authStatus.expiresAtEpoch
    ? new Date(authStatus.expiresAtEpoch * 1000).toLocaleString(intlLocale)
    : "—";

  function handleLanguagePreference(next: LocalePreference) {
    setLocalePreference(next);
    onLocaleChange(next === "auto" ? detectedLocale : next);
  }

  async function handleSyncClick() {
    setSyncing(true);
    try {
      await onSync();
    } catch {
      toast.error(t.shell.toastFetchError);
    } finally {
      setSyncing(false);
    }
  }

  async function handleInstallClick() {
    const installed = await promptInstall();
    if (installed) {
      toast.success(t.settings.toastPwaInstalled);
    }
  }

  async function handleDisconnect() {
    setDisconnecting(true);
    try {
      const res = await fetch("/api/auth/coros/logout", { method: "POST" });
      if (!res.ok) {
        toast.error(t.settings.toastDisconnectError);
        return;
      }
      toast.success(t.settings.toastDisconnected);
      onAuthChanged();
    } catch {
      toast.error(t.settings.toastDisconnectError);
    } finally {
      setDisconnecting(false);
    }
  }

  function handleResetAll() {
    resetPreferences();
    setLocalePreference("auto");
    onLocaleChange(detectedLocale);
    toast.success(t.settings.toastReset);
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold tracking-tight text-white">
            <Settings className="size-5 text-sky-400" />
            {t.settings.title}
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">{t.settings.subtitle}</p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* 1. Language & Units */}
        <section className="carbon-surface flex min-w-0 flex-col justify-between rounded-[26px] p-4 sm:p-5">
          <div>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="flex items-center gap-2 text-base font-bold text-white">
                  <Globe className="size-4 text-sky-400" />
                  {t.settings.languageCardTitle}
                </h3>
                <p className="mt-1 text-xs text-slate-400">
                  {t.settings.languageCardDesc}
                </p>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-sky-500/15 px-2.5 py-1 text-[11px] font-semibold text-sky-200 ring-1 ring-sky-400/30">
                {t.settings.detectedLabel} {detectedLanguageName}
              </span>
            </div>

            <div className="mt-4 space-y-4">
              <div className="carbon-subsurface rounded-2xl p-3.5">
                <div className="text-xs font-semibold text-slate-200">
                  {t.settings.languageLabel}
                </div>
                <div className="mt-2.5">
                  <GlassTabs<LocalePreference>
                    aria-label={t.settings.languageLabel}
                    value={localePreference}
                    onValueChange={handleLanguagePreference}
                    size="md"
                    className="w-full sm:w-auto [&_[role=radio]]:flex-1 [&_[role=radio]]:px-2 sm:[&_[role=radio]]:flex-none sm:[&_[role=radio]]:px-3.5"
                    options={[
                      { value: "auto", label: t.settings.languageAuto },
                      { value: "fr", label: t.settings.languageFr },
                      { value: "en", label: t.settings.languageEn },
                    ]}
                  />
                </div>
                <p className="mt-2.5 text-[11px] leading-relaxed text-slate-400">
                  {t.settings.languageHint}
                </p>
              </div>

              <div className="carbon-subsurface rounded-2xl p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                  <Ruler className="size-3.5 text-emerald-400" />
                  <span>{t.settings.unitsLabel}</span>
                </div>
                <div className="mt-2.5">
                  <GlassTabs<UnitSystem>
                    aria-label={t.settings.unitsLabel}
                    value={preferences.unitSystem}
                    onValueChange={(unitSystem) =>
                      updatePreferences({ unitSystem })
                    }
                    size="md"
                    className="w-full sm:w-auto [&_[role=radio]]:flex-1 [&_[role=radio]]:px-2 [&_[role=radio]]:text-xs sm:[&_[role=radio]]:flex-none sm:[&_[role=radio]]:px-3.5 sm:[&_[role=radio]]:text-[13px]"
                    options={[
                      { value: "metric", label: t.settings.unitsMetric },
                      { value: "imperial", label: t.settings.unitsImperial },
                    ]}
                  />
                </div>
                <div className="mt-2.5 block w-fit max-w-full rounded-xl bg-white/[0.04] px-2.5 py-1 font-mono text-[11px] break-words text-slate-300">
                  {preferences.unitSystem === "metric"
                    ? t.settings.unitsPreviewMetric
                    : t.settings.unitsPreviewImperial}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. Daily Goals */}
        <section className="carbon-surface flex min-w-0 flex-col justify-between rounded-[26px] p-4 sm:p-5">
          <div>
            <h3 className="flex items-center gap-2 text-base font-bold text-white">
              <Target className="size-4 text-emerald-400" />
              {t.settings.goalsCardTitle}
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              {t.settings.goalsCardDesc}
            </p>

            <div className="mt-4 space-y-4">
              {/* Sleep Goal */}
              <div className="carbon-subsurface rounded-2xl p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                      <Moon className="size-3.5 text-sky-400" />
                      <span>{t.settings.sleepGoalLabel}</span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {t.settings.sleepGoalHint}
                    </p>
                  </div>

                  <div className="flex w-full items-center justify-between gap-2.5 sm:w-auto sm:justify-end">
                    <span className="font-mono text-base font-bold text-white tabular-nums">
                      {formatSleepGoal(preferences.sleepGoalMinutes, locale)}
                    </span>
                    <GlassButtonGroup
                      aria-label={t.settings.sleepGoalLabel}
                      size="sm"
                      material="clear"
                    >
                      <GlassButtonGroupItem
                        aria-label={t.settings.decreaseSleepAria}
                        disabled={preferences.sleepGoalMinutes <= 360}
                        onClick={() =>
                          updatePreferences({
                            sleepGoalMinutes: preferences.sleepGoalMinutes - 15,
                          })
                        }
                      >
                        <Minus />
                      </GlassButtonGroupItem>
                      <GlassButtonGroupItem
                        aria-label={t.settings.increaseSleepAria}
                        disabled={preferences.sleepGoalMinutes >= 600}
                        onClick={() =>
                          updatePreferences({
                            sleepGoalMinutes: preferences.sleepGoalMinutes + 15,
                          })
                        }
                      >
                        <Plus />
                      </GlassButtonGroupItem>
                    </GlassButtonGroup>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {SLEEP_PRESETS.map((mins) => {
                    const active = preferences.sleepGoalMinutes === mins;
                    return (
                      <button
                        key={mins}
                        type="button"
                        onClick={() =>
                          updatePreferences({ sleepGoalMinutes: mins })
                        }
                        className={`min-h-8 cursor-pointer rounded-full px-3 py-1.5 font-mono text-xs font-semibold transition-colors ${
                          active
                            ? "bg-sky-500/25 text-sky-200 ring-1 ring-sky-400/50"
                            : "bg-white/[0.05] text-slate-400 hover:bg-white/[0.1] hover:text-slate-200"
                        }`}
                      >
                        {formatPresetHours(mins)}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Steps Goal */}
              <div className="carbon-subsurface rounded-2xl p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                      <Footprints className="size-3.5 text-amber-400" />
                      <span>{t.settings.stepsGoalLabel}</span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {t.settings.stepsGoalHint}
                    </p>
                  </div>

                  <div className="flex w-full items-center justify-between gap-2.5 sm:w-auto sm:justify-end">
                    <span className="font-mono text-base font-bold text-white tabular-nums">
                      {preferences.stepsGoal.toLocaleString(intlLocale)}{" "}
                      <span className="text-[11px] font-normal text-slate-400">
                        {t.settings.stepsUnit}
                      </span>
                    </span>
                    <GlassButtonGroup
                      aria-label={t.settings.stepsGoalLabel}
                      size="sm"
                      material="clear"
                    >
                      <GlassButtonGroupItem
                        aria-label={t.settings.decreaseStepsAria}
                        disabled={preferences.stepsGoal <= 4000}
                        onClick={() =>
                          updatePreferences({
                            stepsGoal: preferences.stepsGoal - 1000,
                          })
                        }
                      >
                        <Minus />
                      </GlassButtonGroupItem>
                      <GlassButtonGroupItem
                        aria-label={t.settings.increaseStepsAria}
                        disabled={preferences.stepsGoal >= 20000}
                        onClick={() =>
                          updatePreferences({
                            stepsGoal: preferences.stepsGoal + 1000,
                          })
                        }
                      >
                        <Plus />
                      </GlassButtonGroupItem>
                    </GlassButtonGroup>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {STEP_PRESETS.map((steps) => {
                    const active = preferences.stepsGoal === steps;
                    return (
                      <button
                        key={steps}
                        type="button"
                        onClick={() => updatePreferences({ stepsGoal: steps })}
                        className={`min-h-8 cursor-pointer rounded-full px-3 py-1.5 font-mono text-xs font-semibold transition-colors ${
                          active
                            ? "bg-amber-500/25 text-amber-200 ring-1 ring-amber-400/50"
                            : "bg-white/[0.05] text-slate-400 hover:bg-white/[0.1] hover:text-slate-200"
                        }`}
                      >
                        {steps / 1000}k
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Appearance & Navigation */}
        <section className="carbon-surface min-w-0 rounded-[26px] p-4 sm:p-5">
          <h3 className="flex items-center gap-2 text-base font-bold text-white">
            <Palette className="size-4 text-violet-400" />
            {t.settings.interfaceCardTitle}
          </h3>
          <p className="mt-1 text-xs text-slate-400">
            {t.settings.interfaceCardDesc}
          </p>

          <div className="mt-4 space-y-3.5">
            <div className="carbon-subsurface flex flex-wrap items-center justify-between gap-3 rounded-2xl p-3.5">
              <div className="min-w-[180px] flex-1">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                  <Sparkles className="size-3.5 text-teal-400" />
                  <span>{t.settings.ambientAuraLabel}</span>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  {t.settings.ambientAuraDesc}
                </p>
              </div>
              <GlassTabs<"on" | "off">
                aria-label={t.settings.ambientAuraLabel}
                value={preferences.ambientAura ? "on" : "off"}
                onValueChange={(val) =>
                  updatePreferences({ ambientAura: val === "on" })
                }
                size="sm"
                className="w-full sm:w-auto [&_[role=radio]]:flex-1 sm:[&_[role=radio]]:flex-none"
                options={[
                  { value: "on", label: t.settings.enabled },
                  { value: "off", label: t.settings.disabled },
                ]}
              />
            </div>

            <div className="carbon-subsurface flex flex-wrap items-center justify-between gap-3 rounded-2xl p-3.5">
              <div className="min-w-[180px] flex-1">
                <div className="text-xs font-semibold text-slate-200">
                  {t.settings.glassTempoLabel}
                </div>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  {t.settings.glassTempoDesc}
                </p>
              </div>
              <GlassTabs<GlassTempoPref>
                aria-label={t.settings.glassTempoLabel}
                value={preferences.glassTempo}
                onValueChange={(glassTempo) => updatePreferences({ glassTempo })}
                size="sm"
                className="w-full sm:w-auto [&_[role=radio]]:flex-1 sm:[&_[role=radio]]:flex-none"
                options={[
                  { value: "quick", label: t.settings.tempoQuick },
                  { value: "default", label: t.settings.tempoDefault },
                ]}
              />
            </div>

            <div className="carbon-subsurface rounded-2xl p-3.5">
              <GlassSelect
                label={
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                    <Compass className="size-3.5 text-sky-400" />
                    <span>{t.settings.defaultTabLabel}</span>
                  </span>
                }
                value={preferences.defaultTab}
                onValueChange={(val) => {
                  if (val) updatePreferences({ defaultTab: val as StartTab });
                }}
                options={startTabOptions}
                className="!w-full"
              />
              <p className="mt-2 text-[11px] text-slate-400">
                {t.settings.defaultTabDesc}
              </p>
            </div>

            {authStatus.archiveEnabled ? (
              <div className="carbon-subsurface rounded-2xl p-3.5">
                <div className="text-xs font-semibold text-slate-200">
                  {t.settings.defaultHistoryLabel}
                </div>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  {t.settings.defaultHistoryDesc}
                </p>
                <div className="mt-2.5 max-w-full overflow-x-auto pb-0.5">
                  <GlassTabs<`${HistoryRangePref}`>
                    aria-label={t.settings.defaultHistoryLabel}
                    value={`${preferences.defaultHistoryDays}`}
                    onValueChange={(val) => {
                      const days = Number(val) as HistoryRangePref;
                      updatePreferences({ defaultHistoryDays: days });
                      onHistoryDaysChange(days);
                    }}
                    size="sm"
                    className="min-w-max [&_[role=radio]]:px-2.5 sm:[&_[role=radio]]:px-3"
                    options={historyRangeOptions}
                  />
                </div>
              </div>
            ) : null}
          </div>
        </section>

        {/* 4. COROS Account & App */}
        <section className="carbon-surface flex min-w-0 flex-col justify-between rounded-[26px] p-4 sm:p-5">
          <div>
            <h3 className="flex items-center gap-2 text-base font-bold text-white">
              <Watch className="size-4 text-orange-400" />
              {t.settings.appCardTitle}
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              {t.settings.appCardDesc}
            </p>

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <div className="carbon-subsurface min-w-0 rounded-2xl p-3">
                <div className="text-[11px] text-slate-400">
                  {t.settings.connectionStatusLabel}
                </div>
                <div className="mt-1.5 flex items-center gap-1.5">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold tracking-wider uppercase ${
                      authStatus.connected && dataSource === "coros"
                        ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/35"
                        : "bg-sky-500/20 text-sky-300 ring-1 ring-sky-400/35"
                    }`}
                  >
                    {authStatus.connected && dataSource === "coros" ? (
                      <>
                        <CheckCircle2 className="size-3" />
                        {t.common.live}
                      </>
                    ) : (
                      t.common.demo
                    )}
                  </span>
                </div>
              </div>

              <div className="carbon-subsurface min-w-0 rounded-2xl p-3">
                <div className="flex items-center gap-1 text-[11px] text-slate-400">
                  <Smartphone className="size-3 shrink-0" />
                  <span className="truncate">{t.settings.pwaStatusLabel}</span>
                </div>
                <div className="mt-1.5 truncate text-xs font-semibold text-white">
                  {isStandalone ? t.settings.pwaInstalled : t.settings.pwaBrowser}
                </div>
              </div>

              {authStatus.connected ? (
                <>
                  <div className="carbon-subsurface min-w-0 rounded-2xl p-3">
                    <div className="text-[11px] text-slate-400">
                      {t.settings.connectedRegionLabel}
                    </div>
                    <div className="mt-1 truncate text-xs font-semibold text-slate-200">
                      {authStatus.region
                        ? t.connect.regions[authStatus.region]
                        : "—"}
                    </div>
                  </div>
                  <div className="carbon-subsurface min-w-0 rounded-2xl p-3">
                    <div className="text-[11px] text-slate-400">
                      {t.settings.sessionExpiryLabel}
                    </div>
                    <div className="mt-1 truncate font-mono text-[11px] font-semibold text-slate-200">
                      {expiryLabel}
                    </div>
                  </div>
                </>
              ) : null}
            </div>

            {isIos && !isStandalone ? (
              <p className="mt-3 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-[11px] text-slate-300">
                {t.settings.pwaIosHint}
              </p>
            ) : null}

            <div className="mt-4 grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
              <GlassButton
                size="md"
                material="clear"
                icon={<Link2 />}
                iconPosition="start"
                onClick={onNavigateConnect}
                className="w-full sm:w-auto"
              >
                {t.settings.manageCorosBtn}
              </GlassButton>

              <GlassButton
                size="md"
                material="tinted"
                className="w-full bg-sky-500 text-white sm:w-auto"
                icon={<RefreshCw className={syncing ? "animate-spin" : ""} />}
                iconPosition="start"
                disabled={syncing}
                onClick={handleSyncClick}
              >
                {t.settings.syncNowBtn}
              </GlassButton>

              {canInstall && !isStandalone ? (
                <GlassButton
                  size="md"
                  material="clear"
                  icon={<Download />}
                  iconPosition="start"
                  onClick={handleInstallClick}
                  className="w-full sm:w-auto"
                >
                  {t.settings.installPwaBtn}
                </GlassButton>
              ) : null}

              {authStatus.connected ? (
                <GlassButton
                  size="md"
                  material="tinted"
                  className="w-full bg-rose-500/80 text-white sm:w-auto"
                  icon={<LogOut />}
                  iconPosition="start"
                  disabled={disconnecting}
                  onClick={handleDisconnect}
                >
                  {t.settings.disconnectBtn}
                </GlassButton>
              ) : null}
            </div>
          </div>

          <div className="mt-5 flex flex-col items-stretch gap-3 border-t border-white/[0.07] pt-4 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-[11px] text-slate-400">
              {t.settings.appInfoLabel}
            </span>
            <GlassButton
              size="sm"
              material="clear"
              icon={<RotateCcw />}
              iconPosition="start"
              onClick={handleResetAll}
              className="w-full sm:w-auto"
            >
              {t.settings.resetBtn}
            </GlassButton>
          </div>
        </section>
      </div>
    </div>
  );
}
