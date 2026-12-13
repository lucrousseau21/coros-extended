"use client";

import type { RecoveryTier } from "@/lib/coros/types";

interface AmbientAuraProps {
  recoveryTier: RecoveryTier;
  activeTab: string;
}

const RECOVERY_GLOW: Record<RecoveryTier, string> = {
  green: "rgba(34, 211, 138, 0.20)",
  amber: "rgba(245, 158, 11, 0.22)",
  red: "rgba(244, 63, 94, 0.22)",
};

export function AmbientAura({ recoveryTier, activeTab }: AmbientAuraProps) {
  const recoveryColor = RECOVERY_GLOW[recoveryTier];
  const isBiology = activeTab === "biology";
  const isStrain = activeTab === "strain";
  const isTraining = activeTab === "training";

  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#080A0E]"
    >
      {/* Top-left Sleep Cyan aura */}
      <div
        className="absolute -top-36 -left-24 h-[460px] w-[460px] rounded-full blur-[110px] transition-all duration-700"
        style={{
          background: `radial-gradient(circle, rgba(56, 189, 248, ${isBiology ? "0.28" : "0.20"}) 0%, rgba(2, 132, 199, 0.05) 55%, transparent 75%)`,
        }}
      />

      {/* Top-center/right Recovery state aura */}
      <div
        className="absolute -top-28 right-[-8%] h-[480px] w-[480px] rounded-full blur-[120px] transition-all duration-700"
        style={{
          background: `radial-gradient(circle, ${recoveryColor} 0%, rgba(16, 185, 129, 0.04) 55%, transparent 75%)`,
        }}
      />

      {/* Mid-page Strain Amber aura */}
      <div
        className="absolute top-[22%] left-1/2 h-[380px] w-[520px] -translate-x-1/2 rounded-full blur-[130px] transition-all duration-700"
        style={{
          background: `radial-gradient(circle, rgba(249, 115, 22, ${isStrain || isTraining ? "0.22" : "0.14"}) 0%, rgba(251, 146, 60, 0.03) 55%, transparent 78%)`,
        }}
      />

      {/* Bottom dock refraction aura so floating Liquid Glass tabs have color to bend */}
      <div
        className="absolute -bottom-24 left-1/2 h-[220px] w-[640px] -translate-x-1/2 rounded-full blur-[90px]"
        style={{
          background:
            "radial-gradient(ellipse at center, rgba(56, 189, 248, 0.16) 0%, rgba(34, 211, 138, 0.12) 48%, rgba(249, 115, 22, 0.10) 75%, transparent 100%)",
        }}
      />
    </div>
  );
}
