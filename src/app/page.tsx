import type { Metadata } from "next";
import { Suspense } from "react";
import { AppShell } from "@/components/app-shell";
import { I18nProvider } from "@/lib/i18n/context";
import { getMessages } from "@/lib/i18n/messages";
import { getServerLocale, getServerLocaleInfo } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getServerLocale();
  const meta = getMessages(locale).meta;
  return {
    title: meta.title,
    description: meta.description,
  };
}

async function LocalizedHome() {
  const { locale, detectedLocale, preference } = await getServerLocaleInfo();
  return (
    <I18nProvider
      initialLocale={locale}
      detectedLocale={detectedLocale}
      initialPreference={preference}
    >
      <AppShell />
    </I18nProvider>
  );
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-[#080A0E] text-sm text-slate-400">
          COROS Extended...
        </div>
      }
    >
      <LocalizedHome />
    </Suspense>
  );
}
