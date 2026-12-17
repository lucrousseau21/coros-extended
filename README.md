# COROS Extended

A **Whoop** & **Bevel**-inspired biometric and training dashboard for COROS watches, built with **Next.js 16**, **React 19**, **Tailwind CSS v4**, **shadcn/ui**, and **Liquid Glass UI**, powered by the **official COROS MCP** (`coroslab/COROS-MCP`).

Available in the browser and installable as a **full-screen PWA** on iOS Safari, Android Chrome, and Desktop.

---

## Features

- **3 Core Biometric Rings**:
  - **Sleep (0–100%)** — duration vs. target, sleep stages, and sleep score.
  - **Recovery (0–100%)** — weighted blend of native COROS Recovery %, nocturnal HRV vs. baseline, Resting Heart Rate delta, and Sleep score.
  - **Strain (0.0–21.0)** — daily cardiovascular load with recommended optimal strain window.
- **Biology & Health**:
  - **Sleep**: architecture breakdown (Deep, REM, Light, Awake, naps) and clickable daily night bubbles.
  - **Recovery**: clickable daily recovery bubbles, nocturnal HRV trend with COROS normal baseline band, and Resting HR tracking.
  - **Stress & Vitals**: daily stress summary adapted to the selected history window (`14d / 30d / 90d / 6m / 1y`), nocturnal HRV, SpO2, and respiratory rate.
- **Strain & Fitness Lab**: Training Load (Base Fitness / CTL, Load Impact / ATL, Load Ratio), VO2max, threshold pace & HR, running power, and race predictions (5K, 10K, Half, Marathon).
- **Full Activity Details**: Laps & splits (`queryActivityLapData`), running dynamics (ground contact time, stride length, power), custom time-segment analysis (`queryCustomActivityLapData`), and `.FIT` file download.
- **Training Plans & GPX**: COROS training schedule, multi-week plans, workout library, quick scheduling with `GlassDateReel`, and direct `.gpx` / `.kml` route upload to your watch (`uploadRouteFile`).
- **Built-in MCP Explorer**: Inspect and invoke all 34 official COROS MCP tools directly.
- **Optional Owner-Only Encrypted Archive (Neon PostgreSQL)**: Long-term encrypted (`AES-256-GCM`) history (`30d / 90d / 6m / 1y / All`) strictly gated to `COROS_OWNER_ID` — all other users stay 100% stateless on live COROS MCP data.

---

## Privacy, Security & Multi-User Model

- **Anonymous visitors** only see a realistic **Demo Mode**.
- **Any COROS user** can connect their own account via **OAuth 2.1 + PKCE** (dynamic client registration on `mcpeu.coros.com`, `mcpus.coros.com`, `mcpcn.coros.com`, or `mcp.coros.com`).
  - No COROS password is ever stored.
  - OAuth tokens are encrypted with **AES-256-GCM** inside `HttpOnly`, `Secure` (in production), `SameSite=Lax` cookies and refreshed automatically.
  - Standard users are **100% stateless** and only access their own live COROS MCP data.
- **Owner-only Neon archive**:
  - Archive endpoints (`/api/coros/archive/*`) fail closed with `401`/`403` for anyone other than `COROS_OWNER_ID` (constant-time SHA-256 comparison).
  - Setup helpers and local CLI token imports are disabled when `NODE_ENV === "production"`.

---

## Getting Started (Local)

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). **Demo Mode** is active immediately before connecting a COROS account.

### Verification

```bash
npm test
npx tsc --noEmit
npm run lint
npm run build
```

---

## Environment Variables & Vercel Deployment

Copy `.env.example` to `.env.local` for local development, or configure these variables in **Vercel → Settings → Environment Variables**:

| Variable | Required | Description |
| --- | --- | --- |
| `COROS_SESSION_SECRET` | **Yes (prod)** | Random secret (≥ 32 chars, e.g. `openssl rand -hex 32`) used to encrypt OAuth session cookies (`AES-256-GCM`). |
| `NEXT_PUBLIC_APP_URL` | **Yes (prod)** | Public origin URL without trailing slash (e.g. `https://coros-extended.vercel.app`) for OAuth callbacks. |
| `DATABASE_URL` | Optional | Neon PostgreSQL connection string (`postgresql://...?sslmode=require`) for the owner-only archive. |
| `COROS_OWNER_ID` | Optional | Comma-separated COROS user ID(s) allowed to read/write the Neon archive. |
| `COROS_DATA_ENCRYPTION_KEY` | Optional | Dedicated `AES-256-GCM` key (`openssl rand -hex 32`) for encrypting archived Neon payloads. |

> **Tip:** [vercel.json](./vercel.json) restricts automatic Vercel deployments to `main` (`"*": false, "main": true`) to avoid burning build quota on feature branches.

---

## Connecting Your COROS Account

In the **COROS** tab of the app:

1. **Select your region** (`mcpeu.coros.com` for Europe, `mcpus.coros.com` for US, `mcpcn.coros.com` for China, or `mcp.coros.com`).
2. **Option A — 1-Click Web Login**: Click *Connexion Web 1-clic*, authorize on the official COROS page, and you are redirected back to your dashboard.
3. **Option B — Smartphone PWA (External Link)**: Best when installed on iOS/Android home screen. Click *Connexion PWA (Lien externe)*, approve in Safari/Chrome, then return to the PWA.
4. **Option C — Local CLI Session (dev only)**: In local development, if you already authenticated via `npx @coros_open/coros-mcp-login login`, click *Importer* to reuse `~/.coros-mcp-skill-gateway/`.
