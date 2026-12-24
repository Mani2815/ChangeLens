# ChangeLens — Production Configuration & Restricted Demo Deployment Guide

**Date:** 2026-12-24  
**Status:** Live production deployment active on Vercel, Railway, and MongoDB Atlas. Public landing page (`/`) and synthetic read-only demo preview (`/demo`) are open; persistent workspace (`/projects`) and all non-health `/api/*` routes are protected by `DEMO_ACCESS_KEY`.

| Target | Live URL |
| --- | --- |
| Frontend (Vercel) | https://change-lens-nine.vercel.app |
| Public Read-Only Demo | https://change-lens-nine.vercel.app/demo |
| Protected Workspace | https://change-lens-nine.vercel.app/projects |
| Backend API (Railway) | https://changelens-production-00ecb394.up.railway.app |
| Health Probe | https://changelens-production-00ecb394.up.railway.app/api/health |
| GitHub Repository | https://github.com/Mani2815/ChangeLens |

> **Security Posture:** Do **not** deploy ChangeLens as an unrestricted public writable app. In `NODE_ENV=production`, the server enforces `DEMO_ACCESS_KEY` (minimum 16 characters), explicit HTTPS `CLIENT_ORIGIN`, and a replica-set `MONGODB_URI` — refusing to boot if any requirement is missing.

---

## 1. Deployment Architecture

```mermaid
flowchart LR
    Evaluator["Authorized Evaluator\n(Browser)"] -->|HTTPS + Runtime Access Key| Vercel["Vercel\nReact + Vite Static SPA\n(client/vercel.json)"]
    Evaluator -->|HTTPS JSON + x-demo-access-key| Railway["Railway\nNode.js + Express API\n(server/railway.json)"]
    Railway -->|TLS / Snapshot Transactions| Atlas[("MongoDB Atlas\nDedicated Demo Database\n(changelens_demo)")]
```

- **Frontend:** Vercel serving `client/dist` (`client/vercel.json` handles SPA deep-link rewrites and security headers).
- **Backend:** Railway running `server/` (`npm start`, health check on `/api/health`, graceful `SIGTERM`/`SIGINT` shutdown).
- **Database:** MongoDB Atlas M0/replica-set cluster with a dedicated `changelens_demo` database and synthetic **TalentHub** demonstration data only. *(ChangeLens strictly verifies replica-set support at startup because approval/topology writes use MongoDB snapshot transactions.)*

---

## 2. Environment Variable Reference (No Secrets Committed)

### Backend (`server/` — configure in Railway Variables)

| Variable | Required in Production | Example / Format | Purpose |
|---|---|---|---|
| `NODE_ENV` | Yes | `production` | Enables strict env checks, `trust proxy`, and fail-fast startup |
| `PORT` | Managed by Railway | `5001` (local default) | HTTP listen port (Railway injects `PORT` automatically) |
| `MONGODB_URI` | Yes | Connect string from the dedicated Atlas database | Dedicated demo replica-set URI (never exposed to frontend) |
| `CLIENT_ORIGIN` | Yes | `https://<your-vercel-domain>.vercel.app` | Comma-separated explicit **HTTPS** origin allowlist (no `*`, no paths) |
| `DEMO_ACCESS_KEY` | Yes (≥ 16 chars) | `<random-secret-string>` | Shared passkey protecting every `/api/*` route except `/api/health` |
| `ALLOW_PRODUCTION_SEED` | One-time only | `true` (remove after seeding) | Explicit opt-in required for `npm run seed` when `NODE_ENV=production` |

Generate a strong `DEMO_ACCESS_KEY` locally:
```bash
node -e "console.log(require('node:crypto').randomBytes(24).toString('base64url'))"
```

### Frontend (`client/` — configure in Vercel Environment Variables)

| Variable | Required in Production | Example / Format | Purpose |
|---|---|---|---|
| `VITE_API_BASE_URL` | Yes | `https://<your-railway-service>.up.railway.app/api` | Public API base URL (never put secrets or `DEMO_ACCESS_KEY` in `VITE_*`!) |

---

## 3. Restricted Demo Access Mechanism

Recommended minimal protection from `PHASE7C_REVIEW.md` without introducing complex user/RBAC databases:

1. **Backend Enforcement ([demoAccess.js](../server/src/middleware/demoAccess.js)):**
   - Mounted in `server/src/routes/index.js` **after** `GET /api/health` and **before** `/projects`, `/services`, `/dependencies`, and `/changes`.
   - Accepts `x-demo-access-key: <key>` or `Authorization: Bearer <key>`.
   - Uses SHA-256 + `crypto.timingSafeEqual` to avoid length/timing leaks.
   - Missing or invalid keys return **`401 DEMO_ACCESS_REQUIRED`** — **even when `Origin` is omitted** (direct `curl`/Postman requests cannot bypass protection).
   - `GET /api/health` remains accessible for Railway probes and exposes only boolean `accessProtected: true|false` (never the key).
2. **Frontend Gate ([DemoAccessGate.jsx](../client/src/components/auth/DemoAccessGate.jsx)):**
   - On load, checks `GET /api/health`.
   - If `accessProtected === false` (local dev without `DEMO_ACCESS_KEY`), opens directly with zero friction.
   - If `accessProtected === true`, prompts evaluators to enter the passkey, verifies it directly against `GET /api/projects`, stores it only in `sessionStorage` for that tab, and attaches `x-demo-access-key` on every Axios request.
   - Any `401 DEMO_ACCESS_REQUIRED` response automatically clears `sessionStorage` and re-locks the UI.
   - Includes a **Lock** button in the sidebar footer when protection is active.

**Limitation:** Shared demo passkey restricts who can enter the workspace, but does not provide individual user accounts, approval attribution, or RBAC.

---

## 4. Release Preparation Checklist (Before Pushing)

Right now, many Phase 4–8 files are uncommitted in the local checkout and no Git remote is configured. Before deploying:

1. Confirm `git status` contains **zero** real `.env` files, private keys, `node_modules/`, or `client/dist/`.
2. Commit the complete working tree (including all new files under `client/src/`, `server/src/`, `server/tests/`, `server/scripts/seed.js`, `client/vercel.json`, `server/railway.json`, `docs/`, and the intended deletion of `client/src/pages/InitializationPage.jsx`).
3. Create/connect your GitHub repository remote and push `main` (with your authorization).
4. Verify a clean CI/fresh-checkout run (`npm ci` in root/server/client, `npm test`, `npm run lint`, `npm run build`).

---

## 5. Step-by-Step Deployment Instructions

### Step A — MongoDB Atlas Demo Database
1. Create a free M0 cluster in MongoDB Atlas (runs as a replica set — supports ChangeLens snapshot transactions).
2. Create a database user scoped **only** to `changelens_demo` with `readWrite` privileges.
3. Configure Network Access to allow Railway outbound connections.
4. Copy the SRV URI into Railway's `MONGODB_URI` variable (never commit it).

### Step B — Railway Backend (`server/`)
1. Create a new Railway project from the GitHub repository.
2. Set **Root Directory** to `server`. Railway automatically reads [server/railway.json](../server/railway.json) (`startCommand: "npm start"`, `healthcheckPath: "/api/health"`).
3. Add environment variables: `NODE_ENV=production`, `MONGODB_URI`, `CLIENT_ORIGIN` (set to your Vercel HTTPS URL once created), and `DEMO_ACCESS_KEY`.
4. Confirm Railway logs print:
   - `[Database] Connected to MongoDB.` *(confirms replica-set verification + model/index initialization)*
   - `[Server] ChangeLens API listening on port ... (production, accessProtected=true)`
5. **One-time seed (synthetic TalentHub demo data only).** Run from the repository root with the Railway CLI linked to the backend service.
   ```bash
   railway run -- env ALLOW_PRODUCTION_SEED=true npm --prefix server run seed
   ```
   Remove `ALLOW_PRODUCTION_SEED` afterward if set as a persistent variable. The seed script is idempotent and creates 1 project, 6 services, 7 dependencies, and 1 draft change request with zero fake validation/analysis results.

### Step C — Vercel Frontend (`client/`)
1. Import the same GitHub repository in Vercel.
2. Set **Root Directory** to `client` (Framework Preset: `Vite`, Build Command: `npm run build`, Output Directory: `dist`). Vercel automatically picks up [client/vercel.json](../client/vercel.json).
3. Add environment variable:
   - `VITE_API_BASE_URL=https://<your-railway-service>.up.railway.app/api`
4. Deploy and copy the exact `https://<your-app>.vercel.app` origin into Railway's `CLIENT_ORIGIN` (redeploy Railway if changed).

---

## 6. Post-Deployment Smoke Checks (Required Before Sharing)

- [ ] `GET https://<railway>/api/health` → `200`, `status: "healthy"`, `database: "connected"`, `accessProtected: true`.
- [ ] `GET https://<railway>/api/projects` (no key) → `401 DEMO_ACCESS_REQUIRED`.
- [ ] `GET https://<railway>/api/projects` (wrong key) → `401 DEMO_ACCESS_REQUIRED`.
- [ ] Open `https://<vercel>/` → Demo Access Gate appears; wrong key rejected; valid key unlocks TalentHub.
- [ ] Refresh directly on deep route `/projects/<id>/changes/<changeId>` → SPA loads cleanly (no Vercel `404`).
- [ ] Complete full TalentHub workflow: analyze → pending blocked → fail blocked → pass 5/5 → approve → immutable read-only → verify persistence after reload.
- [ ] Verify browser console has zero CORS/network/React errors and check desktop + mobile layouts.

---

## 7. Actual Verification Results (2026-12-24)

| Check | Status | Details |
|---|---|---|
| Backend tests (`npm --prefix server test`) | **Passed** | 6 files, **63/63 passed** (includes `approvalIntegrity.test.js`, `DEMO_ACCESS_KEY` tests, and idempotent `seedDemoProjects` for TalentHub + ShopFlow) |
| Frontend tests (`npm --prefix client test`) | **Passed** | 4 files, **21/21 passed** (`App.test.jsx`: 4, `workflows.test.jsx`: 13, `demoAccess.test.jsx`: 2, `landingAndDemo.test.jsx`: 2) |
| Lint (`npm run lint`) | **Passed** | 0 errors, 0 warnings |
| Format (`npm run format:check`) | **Passed** | All matched files formatted |
| Production build (`npm run build`) | **Passed** | `vite v6.4.6`, built in `1.16s` (`dist/assets/index-BQ36CH7m.js` 660.04 kB / 209.70 kB gzip) |
| Client bundle secret scan | **Passed** | Zero `MONGODB_URI`, `DEMO_ACCESS_KEY`, or token strings in `client/dist/` |
| Live Railway health probe | **Passed** | `GET /api/health` → `200`, `status: "healthy"`, `database: "connected"`, `accessProtected: true` |
| Live unauthorized API check | **Passed** | `GET /api/projects` (no key & wrong key) → `401 DEMO_ACCESS_REQUIRED` |
| Live Vercel frontend root | **Passed** | `GET https://change-lens-nine.vercel.app` → `HTTP/2 200` |
| Redeploy & ShopFlow demo seed | **Pending push** | Push `main` to trigger Vercel/Railway redeploy; run `ALLOW_PRODUCTION_SEED=true npm --prefix server run seed` against the dedicated demo database |

---

## 8. Known Deployment Limitations

- **Shared demo passkey:** Evaluators share one `DEMO_ACCESS_KEY` (no per-user attribution or RBAC).
- **In-tab session storage:** Closing the tab clears the access key and prompts re-entry (intentional hygiene for shared demos).
- **Replica set required:** Standalone MongoDB without replica set is rejected at startup by `server/src/config/db.js`.
- **Single-workspace concurrency:** Heavy simultaneous edits across multiple evaluators may trigger `409 WRITE_CONFLICT` (intended safety guard).
