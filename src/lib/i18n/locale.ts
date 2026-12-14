export type Locale = "fr" | "en";
export type LocalePreference = "auto" | Locale;

export const LOCALE_COOKIE_NAME = "coros_locale";

export function normalizeLocale(input?: string | null): Locale | null {
  if (!input || typeof input !== "string") return null;
  const normalized = input.trim().toLowerCase();
  if (!normalized) return null;
  if (normalized === "fr" || normalized.startsWith("fr-") || normalized.startsWith("fr_")) {
    return "fr";
  }
  if (normalized === "en" || normalized.startsWith("en-") || normalized.startsWith("en_")) {
    return "en";
  }
  return null;
}

export function detectLocaleFromAcceptLanguage(
  header?: string | null,
): Locale | null {
  if (!header || typeof header !== "string") return null;
  const trimmed = header.trim();
  if (!trimmed) return null;

  const entries: Array<{ primary: string; q: number; index: number }> = [];
  const parts = trimmed.split(",");

  for (let i = 0; i < parts.length; i += 1) {
    const rawPart = parts[i].trim();
    if (!rawPart) continue;

    const segments = rawPart.split(";").map((s) => s.trim());
    const tag = segments[0];
    if (!tag || tag === "*") continue;

    let q = 1;
    let invalidQ = false;
    for (let j = 1; j < segments.length; j += 1) {
      const param = segments[j];
      const match = param.match(/^q\s*=\s*(.+)$/i);
      if (match) {
        const parsed = Number.parseFloat(match[1]);
        if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1) {
          invalidQ = true;
        } else {
          q = parsed;
        }
      }
    }

    if (invalidQ || q <= 0) continue;

    const primary = tag.split(/[-_]/)[0]?.toLowerCase() ?? "";
    if (!primary || primary === "*") continue;

    entries.push({ primary, q, index: i });
  }

  if (entries.length === 0) return null;

  entries.sort((a, b) => {
    if (b.q !== a.q) return b.q - a.q;
    return a.index - b.index;
  });

  return entries[0].primary === "fr" ? "fr" : "en";
}

export function resolveRequestLocale(input: {
  cookieLocale?: string | null;
  acceptLanguage?: string | null;
  countryCode?: string | null;
}): Locale {
  const fromCookie = normalizeLocale(input.cookieLocale);
  if (fromCookie) return fromCookie;

  const fromAccept = detectLocaleFromAcceptLanguage(input.acceptLanguage);
  if (fromAccept) return fromAccept;

  if (input.countryCode?.trim().toUpperCase() === "FR") {
    return "fr";
  }

  return "en";
}

export function getIntlLocale(locale: Locale): "fr-FR" | "en-US" {
  return locale === "fr" ? "fr-FR" : "en-US";
}
