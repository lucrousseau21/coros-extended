import { Suspense } from "react";
import { AppShell } from "@/components/app-shell";

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-[#080A0E] text-sm text-slate-400">
          Chargement de COROS Extended...
        </div>
      }
    >
      <AppShell />
    </Suspense>
  );
}
