# ChangeLens — Public Demo Deployment Guide

**Date:** 2026-12-24  
**Status:** Public passwordless assessment demo deployed on Vercel (frontend), Railway (API), and MongoDB Atlas (dedicated fictional `changelens_demo` database). All demo access authentication middleware and key requirements have been removed from the codebase.

| Target | Live URL |
| --- | --- |
| Landing Page (Vercel) | https://change-lens-nine.vercel.app |
| Live Workspace (`/demo` redirects here) | https://change-lens-nine.vercel.app/projects |
| Backend API (Railway) | https://changelens-production-00ecb394.up.railway.app |
| Health Probe | https://changelens-production-00ecb394.up.railway.app/api/health |
| GitHub Repository | https://github.com/Mani2815/ChangeLens |

> **Scope & Safety:** ChangeLens runs exclusively against synthetic fictional data (`TalentHub` and `ShopFlow`) in the dedicated `changelens_demo` database. Do not store real or sensitive data in the public demo. CORS (`CLIENT_ORIGIN` HTTPS allowlist), Helmet headers, Zod request validation, MongoDB replica-set transactions, and approval safeguards remain active.

---

## 1. Deployment Architecture

```mermaid
flowchart LR
    Evaluator["Evaluator (Browser)"] -->|HTTPS| Vercel["Vercel\nReact + Vite Static SPA\n(client/vercel.json)"]
    Evaluator -->|HTTPS JSON| Railway["Railway\nNode.js + Express API\n(server/railway.json)"]
    Railway -->|TLS / Snapshot Transactions| Atlas[("MongoDB Atlas\nDedicated Demo Database\n(changelens_demo)")]
```

- **Frontend:** Vercel serving `client/dist` (`client/vercel.json` handles SPA deep-link rewrites and security headers).
- **Backend:** Railway running `server/` (`npm start`, health check on `/api/health`, graceful `SIGTERM`/`SIGINT` shutdown).
- **Database:** MongoDB Atlas M0/replica-set cluster with a dedicated `changelens_demo` database containing synthetic demo data only. ChangeLens verifies replica-set support at startup because approval and topology writes use MongoDB snapshot transactions.

---

## 2. Environment Variable Reference

### Backend (`server/` — Railway Variables)

| Variable | Required in Production | Example / Format | Purpose |
| --- | --- | --- | --- |
| `NODE_ENV` | Yes | `production` | Enables strict env checks, `trust proxy`, and fail-fast startup |
| `PORT` | Managed by Railway | `5001` (local default) | HTTP listen port (Railway injects `PORT` automatically) |
| `MONGODB_URI` | Yes | Atlas SRV URI | Dedicated `changelens_demo` replica-set URI (server-side only) |
| `CLIENT_ORIGIN` | Yes | `https://change-lens-nine.vercel.app` | Comma-separated explicit **HTTPS** origin allowlist (no `*`, no paths) |
| `ALLOW_PRODUCTION_SEED` | One-time only | `true` (remove after seeding) | Explicit opt-in required for `npm run seed` when `NODE_ENV=production` |

> After deploying this commit to Railway, remove the obsolete `DEMO_ACCESS_KEY` and `PUBLIC_DEMO_MODE` environment variables from Railway Variables.

### Frontend (`client/` — Vercel Environment Variables)

| Variable | Required in Production | Example / Format | Purpose |
| --- | --- | --- | --- |
| `VITE_API_BASE_URL` | Yes | `https://changelens-production-00ecb394.up.railway.app/api` | Public API base URL |

---

## 3. Idempotent Demo Seed

From a shell linked to the Railway backend service:

```bash
railway run -- env ALLOW_PRODUCTION_SEED=true npm --prefix server run seed
```

Safe to rerun — populates **TalentHub** (6 services, 7 dependencies, 2 draft requests) and **ShopFlow** (6 services, 6 dependencies, 1 draft request) without duplicating existing records or creating fake completed test evidence.

---

## 4. Production Smoke Checks

- [ ] `GET https://changelens-production-00ecb394.up.railway.app/api/health` → `200`, `status: "healthy"`, `database: "connected"` (no auth fields).
- [ ] `GET https://changelens-production-00ecb394.up.railway.app/api/projects` → `200` with no authentication headers.
- [ ] Open `https://change-lens-nine.vercel.app/` in an incognito browser → landing page loads.
- [ ] Click **Launch Demo** or visit `/demo` → opens `/projects` directly with zero password prompt or Lock button.
- [ ] Refresh directly on deep routes (`/projects/<id>/overview`, `/projects/<id>/changes/<changeId>`).
- [ ] Verify CRUD, BFS impact analysis, checklist updates, and transaction-backed approval persist after reload.

---

## 5. Known Limitations

- **Public access without user accounts:** Any visitor can create, edit, or delete fictional records inside `changelens_demo` (no RBAC or per-user attribution).
- **Replica set required:** Standalone MongoDB without replica-set transaction support is rejected at startup.
- **Single-workspace concurrency:** Simultaneous conflicting writes may return `409 WRITE_CONFLICT` (intended safety guard).
