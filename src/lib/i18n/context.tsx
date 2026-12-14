"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  getIntlLocale,
  LOCALE_COOKIE_NAME,
  type Locale,
  type LocalePreference,
} from "./locale";
import { getMessages, type Messages } from "./messages";

interface I18nContextValue {
  locale: Locale;
  detectedLocale: Locale;
  localePreference: LocalePreference;
  intlLocale: "fr-FR" | "en-US";
  t: Messages;
  setLocale: (next: Locale) => void;
  setLocalePreference: (next: LocalePreference) => void;
}

const I18nContext = createContext<I18nContextValue>({
  locale: "en",
  detectedLocale: "en",
  localePreference: "auto",
  intlLocale: "en-US",
  t: getMessages("en"),
  setLocale: () => {},
  setLocalePreference: () => {},
});

export function I18nProvider({
  initialLocale,
  detectedLocale,
  initialPreference = "auto",
  children,
}: {
  initialLocale: Locale;
  detectedLocale?: Locale;
  initialPreference?: LocalePreference;
  children: ReactNode;
}) {
  const fallbackDetected = detectedLocale ?? initialLocale;
  const [localePreference, setLocalePreferenceState] =
    useState<LocalePreference>(initialPreference);
  const [locale, setLocaleState] = useState<Locale>(initialLocale);
  const t = useMemo(() => getMessages(locale), [locale]);
  const intlLocale = useMemo(() => getIntlLocale(locale), [locale]);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = t.meta.title;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
      metaDesc.setAttribute("content", t.meta.description);
    }
  }, [locale, t]);

  const setLocalePreference = useCallback(
    (next: LocalePreference) => {
      setLocalePreferenceState(next);
      if (next === "auto") {
        document.cookie = `${LOCALE_COOKIE_NAME}=; path=/; max-age=0; samesite=lax`;
        setLocaleState(fallbackDetected);
      } else {
        document.cookie = `${LOCALE_COOKIE_NAME}=${next}; path=/; max-age=31536000; samesite=lax`;
        setLocaleState(next);
      }
    },
    [fallbackDetected],
  );

  const setLocale = useCallback(
    (next: Locale) => {
      setLocalePreference(next);
    },
    [setLocalePreference],
  );

  const value = useMemo(
    () => ({
      locale,
      detectedLocale: fallbackDetected,
      localePreference,
      intlLocale,
      t,
      setLocale,
      setLocalePreference,
    }),
    [
      locale,
      fallbackDetected,
      localePreference,
      intlLocale,
      t,
      setLocale,
      setLocalePreference,
    ],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
