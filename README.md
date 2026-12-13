# COROS Extended

Tableau de bord biométrique et d'entraînement inspiré de **Whoop** et **Bevel**, conçu en **Next.js 16**, **Tailwind CSS v4**, **shadcn/ui** et **Liquid Glass UI** (`liquidglass.onemorethink.dev`), propulsé par le serveur **MCP officiel COROS** (`coroslab/COROS-MCP`).

Accessible sur navigateur web et installable en **PWA plein écran sur smartphone** (iOS Safari et Android Chrome).

---

## Fonctionnalités

- **3 Anneaux principaux** : **Sommeil** (0–100%), **Récupération** (0–100% avec VFC & FC repos) et **Effort / Strain** (0.0–21.0 + zone cible recommandée).
- **Biologie & Santé** : architecture du sommeil (Profond, REM, Léger, Éveillé, siestes), tendance VFC nocturne avec plage normale COROS, courbe VFC intra-nuit, FC repos / FC moyenne, chronologie du stress 24h et bilan bien-être (`SpO2`, respiration, FC, VFC, stress).
- **Effort & Fitness Lab** : Charge d'entraînement (CTL / Base Fitness, ATL / Load Impact, tendance d'intensité), VO2max, allure et FC seuil, puissance de course et prédictions (5 km, 10 km, Semi, Marathon).
- **Détail d'activité complet** : tours & splits (`queryActivityLapData`), dynamique de course (temps de contact au sol, longueur de foulée, puissance), analyse de segment temporel personnalisé (`queryCustomActivityLapData`) et lien de téléchargement `.FIT`.
- **Entraînement & GPX** : calendrier COROS (`queryTrainingSchedule`), plans multi-semaines (`queryTrainingPlanLibrary` / `Details`), bibliothèque de séances, planification rapide avec molette `GlassDateReel` et import direct de tracés `.gpx` / `.kml` vers votre montre (`uploadRouteFile`).
- **Explorateur MCP intégré** : découverte et appel direct de l'ensemble des outils officiels COROS MCP.

---

## Démarrage local

```bash
npm install
npm run dev
```

Ouvrez ensuite [http://localhost:3000](http://localhost:3000). Un **Mode Démo** réaliste est actif immédiatement avant la connexion à votre compte COROS.

### Tests & Build

```bash
npm test
npm run lint
npm run build
```

---

## Comment relier votre compte COROS

L'application utilise le **protocole OAuth 2.1 + PKCE avec enregistrement dynamique de client** sur le serveur officiel COROS (`https://mcpeu.coros.com/mcp`, `https://mcpus.coros.com/mcp`, `https://mcpcn.coros.com/mcp` ou `https://mcp.coros.com/mcp`). Aucun mot de passe COROS n'est stocké par l'application : vos jetons sont chiffrés en AES-256-GCM dans un cookie `HttpOnly` et renouvelés automatiquement (refresh token valide 180 jours, renouvelé à chaque rafraîchissement).

Dans l'onglet **COROS** de l'application :

1. **Choisissez votre région** (par défaut **Europe `mcpeu.coros.com`** pour les comptes européens).
2. **Option A — Connexion Web 1-clic** : cliquez sur *Connexion Web 1-clic*, autorisez l'accès sur la page officielle COROS, vous êtes automatiquement redirigé vers votre tableau de bord.
3. **Option B — Connexion PWA Smartphone (Lien externe)** : idéale lorsque l'application est installée sur l'écran d'accueil iOS/Android. Cliquez sur *Connexion PWA (Lien externe)*, ouvrez le lien COROS dans Safari/Chrome pour valider l'autorisation, puis revenez dans la PWA.
4. **Option C — Session CLI locale (développement)** : si vous utilisez déjà `npx @coros_open/coros-mcp-login login`, cliquez sur *Importer* dans l'onglet COROS pour réutiliser votre cache local `~/.coros-mcp-skill-gateway/`.

---

## Déploiement & Installation PWA Smartphone

Pour installer **COROS Extended** sur iPhone ou Android, l'application doit être servie en **HTTPS** (par exemple sur **Vercel**, Railway ou un reverse-proxy HTTPS).

### Variables d'environnement recommandées en production

```env
COROS_SESSION_SECRET=<clé-aléatoire-de-32-octets-ou-plus>
NEXT_PUBLIC_APP_URL=https://votre-domaine.vercel.app

# Archive privée Neon PostgreSQL (propriétaire uniquement)
DATABASE_URL=postgresql://user:pass@ep-xxx.eu-central-1.aws.neon.tech/neondb?sslmode=require
COROS_OWNER_ID=<identifiant-affiché-dans-l-onglet-COROS-au-premier-branchement>
COROS_DATA_ENCRYPTION_KEY=<clé-aléatoire-de-32-octets-ou-plus>
```

*(Générez vos secrets avec `openssl rand -hex 32`.)*

---

## Archive privée Neon PostgreSQL (Propriétaire uniquement)

Lorsque d'autres utilisateurs se connectent à votre déploiement Vercel, ils restent **100 % stateless** via le serveur MCP officiel COROS (aucune donnée n'est écrite en base pour eux).

Dès que **`COROS_OWNER_ID`** correspond au compte connecté (vérification cryptographique côté serveur en temps constant) :
- **Stockage chiffré AES-256-GCM** : chaque journée biométrique (`coros_daily_records`), activité (`coros_activities`) et évaluation (`coros_snapshots`) est chiffrée côté application avant d'être écrite dans Neon (`owner_hash` dérivé par HMAC-SHA256).
- **Compatible Vercel & sans pause hebdomadaire** : utilise `@neondatabase/serverless` sur HTTP (réveil automatique en ~300 ms, zéro pool TCP) et un backfill piloté depuis l'onglet **COROS** par tranches de 30 jours maximum.
- **Plages multi-horizons** : les pilules `14j · 30j · 90j · 1 an` apparaissent dans la barre supérieure pour explorer l'historique et exporter une sauvegarde JSON complète (`/api/coros/archive/export`).
- **Schéma SQL** : les tables sont créées automatiquement au premier accès, ou peuvent être appliquées manuellement depuis [`db/neon-schema.sql`](db/neon-schema.sql).

### Installer sur téléphone

- **iPhone / iPad (Safari)** : ouvrez l'URL HTTPS dans Safari → touchez l'icône **Partager** → **Sur l'écran d'accueil**.
- **Android (Chrome)** : ouvrez l'URL HTTPS → menu **⋮** → **Installer l'application** (ou via le bouton **Installer** dans l'onglet **COROS**).
