"use client";

import { useEffect, useId, useState, type ReactNode } from "react";
import { Flame, HeartPulse, Moon } from "lucide-react";
import { GlassCounter } from "@/components/liquid-glass";
import type { BiometricHeroSummary } from "@/lib/coros/types";

export type FocusRingKey = "sleep" | "recovery" | "strain";

interface BiometricRingsProps {
  hero: BiometricHeroSummary;
  selectedRing?: FocusRingKey;
  onSelectRing?: (ring: FocusRingKey) => void;
}

function formatHoursMinutes(minutes: number): string {
  if (!minutes || minutes <= 0) return "—";
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return `${h}h${String(m).padStart(2, "0")}`;
}

interface SingleRingProps {
  label: ReactNode;
  progress: number;
  displayValue: number;
  isDecimal?: boolean;
  suffix: string;
  subtitle: string;
  detailLine: string;
  colorFrom: string;
  colorTo: string;
  trackColor: string;
  glowColor: string;
  icon: ReactNode;
  active?: boolean;
  onClick?: () => void;
}

function SingleRing({
  label,
  progress,
  displayValue,
  isDecimal = false,
  suffix,
  subtitle,
  detailLine,
  colorFrom,
  colorTo,
  trackColor,
  glowColor,
  icon,
  active,
  onClick,
}: SingleRingProps) {
  const gradId = useId().replace(/:/g, "");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const t = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(t);
  }, []);

  const viewSize = 116;
  const strokeWidth = 9.5;
  const center = viewSize / 2;
  const radius = center - strokeWidth - 5;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0.02, Math.min(1, progress));
  const dashOffset = mounted ? circumference * (1 - clamped) : circumference;

  return (
    <button
      type="button"
      onClick={onClick}
      className={`group relative flex min-w-0 flex-col items-center rounded-[22px] px-2 py-3 text-center transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 sm:rounded-[26px] sm:px-4 sm:py-4 ${
        active
          ? "bg-white/[0.07] shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]"
          : "bg-white/[0.025] hover:bg-white/[0.05]"
      }`}
      style={{
        border: active
          ? "1px solid rgba(255,255,255,0.16)"
          : "1px solid rgba(255,255,255,0.06)",
      }}
    >
      {/* Top pill label */}
      <div className="mb-1.5 flex max-w-full items-center justify-center gap-1 text-[10px] font-semibold tracking-[0.08em] text-slate-300 uppercase sm:mb-2 sm:gap-1.5 sm:text-[11px] sm:tracking-[0.12em]">
        <span className="shrink-0">{icon}</span>
        <span className="truncate">{label}</span>
      </div>

      {/* Responsive Ring SVG */}
      <div className="relative flex size-[86px] items-center justify-center sm:size-[118px]">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-3 rounded-full opacity-55 blur-xl transition-opacity duration-500 group-hover:opacity-80"
          style={{ background: glowColor }}
        />

        <svg
          viewBox={`0 0 ${viewSize} ${viewSize}`}
          className="size-full -rotate-90 overflow-visible"
        >
          <defs>
            <linearGradient id={`grad-${gradId}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={colorFrom} />
              <stop offset="100%" stopColor={colorTo} />
            </linearGradient>
          </defs>

          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke={trackColor}
            strokeWidth={strokeWidth}
          />

          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke={`url(#grad-${gradId})`}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            style={{
              transition: "stroke-dashoffset 950ms cubic-bezier(0.22, 1, 0.36, 1)",
            }}
          />
        </svg>

        {/* Center Value */}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <div className="flex items-baseline gap-0.5 font-mono text-[20px] font-bold tracking-tight text-white tabular-nums sm:text-[30px]">
            <GlassCounter
              value={displayValue}
              locales="fr-FR"
              format={
                isDecimal
                  ? { minimumFractionDigits: 1, maximumFractionDigits: 1 }
                  : { maximumFractionDigits: 0 }
              }
            />
            {suffix ? (
              <span className="text-[11px] font-semibold text-slate-300 sm:text-sm">
                {suffix}
              </span>
            ) : null}
          </div>
          <span className="mt-0.5 text-[10px] font-medium text-slate-300 sm:text-[11px]">
            {subtitle}
          </span>
        </div>
      </div>

      {/* Bottom meta caption */}
      <span className="mt-2 max-w-full truncate text-[11px] font-medium text-slate-400 tabular-nums sm:mt-2.5 sm:text-xs">
        {detailLine}
      </span>
    </button>
  );
}

export function BiometricRings({
  hero,
  selectedRing = "recovery",
  onSelectRing,
}: BiometricRingsProps) {
  const recoveryColors =
    hero.recoveryTier === "green"
      ? {
          from: "#22D38A",
          to: "#10B981",
          track: "rgba(34, 211, 138, 0.14)",
          glow: "rgba(34, 211, 138, 0.25)",
          text: "Optimale",
        }
      : hero.recoveryTier === "amber"
        ? {
            from: "#FBBF24",
            to: "#F59E0B",
            track: "rgba(245, 158, 11, 0.14)",
            glow: "rgba(245, 158, 11, 0.25)",
            text: "Modérée",
          }
        : {
            from: "#FB7185",
            to: "#F43F5E",
            track: "rgba(244, 63, 94, 0.16)",
            glow: "rgba(244, 63, 94, 0.25)",
            text: "Basse",
          };

  return (
    <div className="w-full">
      <div className="grid grid-cols-3 gap-2 sm:gap-4">
        <SingleRing
          label="Sommeil"
          progress={(hero.sleepScore || 0) / 100}
          displayValue={hero.sleepScore || 0}
          suffix="%"
          subtitle={formatHoursMinutes(hero.sleepDurationMinutes)}
          detailLine={`Cible ${formatHoursMinutes(hero.sleepTargetMinutes)}`}
          colorFrom="#38BDF8"
          colorTo="#2DD4BF"
          trackColor="rgba(56, 189, 248, 0.14)"
          glowColor="rgba(56, 189, 248, 0.26)"
          icon={<Moon className="size-3 sm:size-3.5 text-sky-400" />}
          active={selectedRing === "sleep"}
          onClick={() => onSelectRing?.("sleep")}
        />

        <SingleRing
          label={
            <>
              <span className="sm:hidden">Récup.</span>
              <span className="hidden sm:inline">Récupération</span>
            </>
          }
          progress={(hero.recoveryScore || 0) / 100}
          displayValue={hero.recoveryScore || 0}
          suffix="%"
          subtitle={recoveryColors.text}
          detailLine={`VFC ${hero.hrvMs || "—"} ms`}
          colorFrom={recoveryColors.from}
          colorTo={recoveryColors.to}
          trackColor={recoveryColors.track}
          glowColor={recoveryColors.glow}
          icon={<HeartPulse className="size-3 sm:size-3.5 text-emerald-400" />}
          active={selectedRing === "recovery"}
          onClick={() => onSelectRing?.("recovery")}
        />

        <SingleRing
          label="Effort"
          progress={(hero.strainScore || 0) / 21}
          displayValue={hero.strainScore || 0}
          isDecimal
          suffix=""
          subtitle="sur 21"
          detailLine={`Cible ${hero.optimalStrainMin.toFixed(0)}–${hero.optimalStrainMax.toFixed(0)}`}
          colorFrom="#FB923C"
          colorTo="#F97316"
          trackColor="rgba(249, 115, 22, 0.15)"
          glowColor="rgba(249, 115, 22, 0.25)"
          icon={<Flame className="size-3 sm:size-3.5 text-orange-400" />}
          active={selectedRing === "strain"}
          onClick={() => onSelectRing?.("strain")}
        />
      </div>
    </div>
  );
}
