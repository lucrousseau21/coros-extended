import "server-only";
import { neon, type NeonQueryFunction } from "@neondatabase/serverless";

let cachedUrl: string | null = null;
let cachedSql: NeonQueryFunction<false, false> | null = null;
let schemaReadyUrl: string | null = null;
let schemaReadyPromise: Promise<void> | null = null;

export function getNeonDatabaseUrl(): string | null {
  return (
    process.env.DATABASE_URL?.trim() ||
    process.env.POSTGRES_URL?.trim() ||
    null
  );
}

export function getSql(): NeonQueryFunction<false, false> {
  const url = getNeonDatabaseUrl();
  if (!url) {
    throw new Error(
      "Variable DATABASE_URL (ou POSTGRES_URL) manquante pour Neon PostgreSQL.",
    );
  }
  if (!cachedSql || cachedUrl !== url) {
    cachedUrl = url;
    cachedSql = neon(url);
    schemaReadyUrl = null;
    schemaReadyPromise = null;
  }
  return cachedSql;
}

export async function ensureArchiveSchema(): Promise<void> {
  const url = getNeonDatabaseUrl();
  if (!url) {
    throw new Error(
      "Variable DATABASE_URL (ou POSTGRES_URL) manquante pour Neon PostgreSQL.",
    );
  }

  if (schemaReadyPromise && schemaReadyUrl === url) {
    return schemaReadyPromise;
  }

  const sql = getSql();
  schemaReadyUrl = url;
  schemaReadyPromise = sql
    .transaction((txn) => [
      txn`
        CREATE TABLE IF NOT EXISTS coros_daily_records (
          owner_hash TEXT NOT NULL,
          record_date TEXT NOT NULL,
          payload_enc TEXT NOT NULL,
          has_sleep BOOLEAN NOT NULL DEFAULT FALSE,
          has_hrv BOOLEAN NOT NULL DEFAULT FALSE,
          has_hr BOOLEAN NOT NULL DEFAULT FALSE,
          has_stress BOOLEAN NOT NULL DEFAULT FALSE,
          has_load BOOLEAN NOT NULL DEFAULT FALSE,
          has_daily_health BOOLEAN NOT NULL DEFAULT FALSE,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          PRIMARY KEY (owner_hash, record_date)
        )
      `,
      txn`
        CREATE INDEX IF NOT EXISTS idx_coros_daily_records_owner_date
          ON coros_daily_records (owner_hash, record_date DESC)
      `,
      txn`
        CREATE TABLE IF NOT EXISTS coros_activities (
          owner_hash TEXT NOT NULL,
          label_id TEXT NOT NULL,
          activity_date TEXT NOT NULL,
          sport_type INTEGER NOT NULL,
          payload_enc TEXT NOT NULL,
          detail_enc TEXT,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          PRIMARY KEY (owner_hash, label_id)
        )
      `,
      txn`
        CREATE INDEX IF NOT EXISTS idx_coros_activities_owner_date
          ON coros_activities (owner_hash, activity_date DESC)
      `,
      txn`
        CREATE TABLE IF NOT EXISTS coros_snapshots (
          owner_hash TEXT NOT NULL,
          snapshot_type TEXT NOT NULL,
          snapshot_date TEXT NOT NULL,
          payload_enc TEXT NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          PRIMARY KEY (owner_hash, snapshot_type, snapshot_date)
        )
      `,
      txn`
        CREATE INDEX IF NOT EXISTS idx_coros_snapshots_owner_type_date
          ON coros_snapshots (owner_hash, snapshot_type, snapshot_date DESC)
      `,
      txn`
        CREATE TABLE IF NOT EXISTS coros_sync_runs (
          owner_hash TEXT PRIMARY KEY,
          last_synced_at TIMESTAMPTZ,
          oldest_backfilled_date TEXT,
          newest_synced_date TEXT,
          total_sync_chunks INTEGER NOT NULL DEFAULT 0,
          last_error TEXT
        )
      `,
    ])
    .then(() => undefined)
    .catch((err) => {
      schemaReadyPromise = null;
      throw err;
    });

  return schemaReadyPromise;
}
