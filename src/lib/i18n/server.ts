import { cookies, headers } from "next/headers";
import type { NextRequest } from "next/server";
import {
  LOCALE_COOKIE_NAME,
  normalizeLocale,
  resolveRequestLocale,
  type Locale,
  type LocalePreference,
} from "./locale";

export type { LocalePreference };

export function resolveLocaleFromNextRequest(request: NextRequest): Locale {
  const cookieLocale = request.cookies.get(LOCALE_COOKIE_NAME)?.value;
  const acceptLanguage = request.headers.get("accept-language");
  const countryCode =
    request.headers.get("x-vercel-ip-country") ??
    request.headers.get("cf-ipcountry");

  return resolveRequestLocale({
    cookieLocale,
    acceptLanguage,
    countryCode,
  });
}

export async function getServerLocaleInfo(): Promise<{
  locale: Locale;
  detectedLocale: Locale;
  preference: LocalePreference;
}> {
  const [cookieStore, headerList] = await Promise.all([cookies(), headers()]);
  const cookieLocale = normalizeLocale(
    cookieStore.get(LOCALE_COOKIE_NAME)?.value,
  );
  const acceptLanguage = headerList.get("accept-language");
  const countryCode =
    headerList.get("x-vercel-ip-country") ?? headerList.get("cf-ipcountry");

  const detectedLocale = resolveRequestLocale({
    acceptLanguage,
    countryCode,
  });

  return {
    locale: cookieLocale ?? detectedLocale,
    detectedLocale,
    preference: cookieLocale ?? "auto",
  };
}

export async function getServerLocale(): Promise<Locale> {
  return (await getServerLocaleInfo()).locale;
}
