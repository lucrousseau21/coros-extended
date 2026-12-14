import { cookies, headers } from "next/headers";
import type { NextRequest } from "next/server";
import {
  LOCALE_COOKIE_NAME,
  resolveRequestLocale,
  type Locale,
} from "./locale";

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

export async function getServerLocale(): Promise<Locale> {
  const [cookieStore, headerList] = await Promise.all([cookies(), headers()]);
  const cookieLocale = cookieStore.get(LOCALE_COOKIE_NAME)?.value;
  const acceptLanguage = headerList.get("accept-language");
  const countryCode =
    headerList.get("x-vercel-ip-country") ?? headerList.get("cf-ipcountry");

  return resolveRequestLocale({
    cookieLocale,
    acceptLanguage,
    countryCode,
  });
}
