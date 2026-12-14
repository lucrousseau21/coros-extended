"use client";

import { useSyncExternalStore } from "react";
import {
  DEFAULT_APP_PREFERENCES,
  sanitizePreferences,
  type AppPreferences,
} from "./units";

export const PREFERENCES_STORAGE_KEY = "coros_extended_prefs_v1";

const listeners = new Set<() => void>();

let cachedRaw: string | null | undefined = undefined;
let cachedPrefs: AppPreferences = DEFAULT_APP_PREFERENCES;

function notifyListeners() {
  for (const listener of listeners) {
    listener();
  }
}

function getSnapshot(): AppPreferences {
  if (typeof window === "undefined") {
    return DEFAULT_APP_PREFERENCES;
  }

  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(PREFERENCES_STORAGE_KEY);
  } catch {
    return cachedPrefs;
  }

  if (raw === cachedRaw) {
    return cachedPrefs;
  }

  cachedRaw = raw;
  if (!raw) {
    cachedPrefs = DEFAULT_APP_PREFERENCES;
    return cachedPrefs;
  }

  try {
    cachedPrefs = sanitizePreferences(JSON.parse(raw));
  } catch {
    cachedPrefs = DEFAULT_APP_PREFERENCES;
  }
  return cachedPrefs;
}

function getServerSnapshot(): AppPreferences {
  return DEFAULT_APP_PREFERENCES;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);

  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === PREFERENCES_STORAGE_KEY) {
      cachedRaw = undefined;
      notifyListeners();
    }
  };

  if (typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
  }

  return () => {
    listeners.delete(listener);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
    }
  };
}

function persistPreferences(next: AppPreferences): void {
  const sanitized = sanitizePreferences(next);
  const raw = JSON.stringify(sanitized);
  cachedRaw = raw;
  cachedPrefs = sanitized;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(PREFERENCES_STORAGE_KEY, raw);
    } catch {
      // Ignore storage quota or private browsing errors
    }
  }
  notifyListeners();
}

export const readStoredPreferences = getSnapshot;

export function updatePreferences(patch: Partial<AppPreferences>): void {
  const current = getSnapshot();
  persistPreferences({ ...current, ...patch });
}

export function resetPreferences(): void {
  cachedRaw = null;
  cachedPrefs = DEFAULT_APP_PREFERENCES;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(PREFERENCES_STORAGE_KEY);
    } catch {
      // Ignore storage removal errors
    }
  }
  notifyListeners();
}

export function usePreferences(): {
  preferences: AppPreferences;
  updatePreferences: typeof updatePreferences;
  resetPreferences: typeof resetPreferences;
} {
  const preferences = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );
  return {
    preferences,
    updatePreferences,
    resetPreferences,
  };
}
