-- COROS Extended — Schéma PostgreSQL Neon (Archive privée propriétaire)
-- Tous les champs `payload_enc` et `detail_enc` sont chiffrés côté application
-- en AES-256-GCM (format `v1:<base64url>`). `owner_hash` est un HMAC-SHA256.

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
);

CREATE INDEX IF NOT EXISTS idx_coros_daily_records_owner_date
  ON coros_daily_records (owner_hash, record_date DESC);

CREATE TABLE IF NOT EXISTS coros_activities (
  owner_hash TEXT NOT NULL,
  label_id TEXT NOT NULL,
  activity_date TEXT NOT NULL,
  sport_type INTEGER NOT NULL,
  payload_enc TEXT NOT NULL,
  detail_enc TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (owner_hash, label_id)
);

CREATE INDEX IF NOT EXISTS idx_coros_activities_owner_date
  ON coros_activities (owner_hash, activity_date DESC);

CREATE TABLE IF NOT EXISTS coros_snapshots (
  owner_hash TEXT NOT NULL,
  snapshot_type TEXT NOT NULL,
  snapshot_date TEXT NOT NULL,
  payload_enc TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (owner_hash, snapshot_type, snapshot_date)
);

CREATE INDEX IF NOT EXISTS idx_coros_snapshots_owner_type_date
  ON coros_snapshots (owner_hash, snapshot_type, snapshot_date DESC);

CREATE TABLE IF NOT EXISTS coros_sync_runs (
  owner_hash TEXT PRIMARY KEY,
  last_synced_at TIMESTAMPTZ,
  oldest_backfilled_date TEXT,
  newest_synced_date TEXT,
  total_sync_chunks INTEGER NOT NULL DEFAULT 0,
  last_error TEXT
);
