# Public demo deployment

| Surface | URL |
| --- | --- |
| Landing page | [ChangeLens](https://change-lens-nine.vercel.app/) |
| Live workspace | [Projects](https://change-lens-nine.vercel.app/projects) |
| Backend | [Railway API health](https://changelens-production-00ecb394.up.railway.app/api/health) |
| Source | [Mani2815/ChangeLens](https://github.com/Mani2815/ChangeLens) |

The Vercel landing page links directly to the live workspace. `/demo` redirects to `/projects`. Railway serves the Express API using a dedicated MongoDB Atlas demo database. The public workspace accepts changes, so all data entered or seeded must be fictional. Anyone with network access can call mutation endpoints subject to the application’s validation and approval rules. CORS is a browser policy. [Architecture](ARCHITECTURE.md)

## Deployment settings

1. **Atlas** — Use a dedicated demo database on a transaction-capable cluster and a database user scoped to that database. Keep the URI server-side and configure networking for the API service.
2. **Railway** — Set the project root to `server/`. The repository configuration starts the API with `npm start` and checks `/api/health`. Set `NODE_ENV=production`, server-side `MONGODB_URI`, and `CLIENT_ORIGIN=https://change-lens-nine.vercel.app`. Use Railway’s injected `PORT`. Production startup requires MongoDB connectivity and explicit HTTPS origins. [Railway configuration](../server/railway.json)
3. **Vercel** — Set the project root to `client/`, build with `npm run build` and serve `dist/`. Set `VITE_API_BASE_URL=https://changelens-production-00ecb394.up.railway.app/api`. This variable is visible in the client build. The repository’s SPA rewrite serves the app on deep links. [Vercel configuration](../client/vercel.json)

To seed a new demo environment, run from the repository root with the Railway CLI linked to the backend service.

```bash
railway run -- env ALLOW_PRODUCTION_SEED=true npm --prefix server run seed
```

The one-time seed opt-in permits writes when `NODE_ENV=production`. The seed can be rerun. It adds missing fictional TalentHub and ShopFlow records and starts new requests as drafts.

## Smoke checks

Open the landing page, use **Launch Demo**, and confirm both projects appear. Check that the API health response reports `status: "healthy"` and `database: "connected"`. Inspect the catalog, dependency graph and change details and reload a deep link. Exercise write and approval scenarios on a disposable local replica set to keep shared demo records available for evaluators. [Latest verification](TESTING_REPORT.md#deployed-release-verification)
