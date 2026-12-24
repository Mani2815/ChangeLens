# ChangeLens

**Live Demo:** [change-lens-nine.vercel.app](https://change-lens-nine.vercel.app) · **Workspace:** [change-lens-nine.vercel.app/projects](https://change-lens-nine.vercel.app/projects) · **API Health:** [changelens-production-00ecb394.up.railway.app/api/health](https://changelens-production-00ecb394.up.railway.app/api/health) · **Source:** [github.com/Mani2815/ChangeLens](https://github.com/Mani2815/ChangeLens)

ChangeLens helps engineering teams see which services may be affected by a change, record manual verification, and decide whether the change is ready for release. It is a MERN application built for the Frigga Cloud Private Limited software developer intern assessment.

The public demo uses intentional passwordless access (`PUBLIC_DEMO_MODE=true`) backed exclusively by a dedicated fictional MongoDB Atlas demo database (`changelens_demo`) preloaded with **TalentHub** and **ShopFlow**. Non-demo production deployments still require `DEMO_ACCESS_KEY` (minimum 16 characters). `/demo` redirects directly into `/projects`.

When an API contract or database schema changes, the team may know the immediate consumer and still miss a service several hops away. ChangeLens turns a project’s dependency map into an impact report, links each potentially affected service to a checklist, and records the release decision with its evidence.

## Workflow

1. **Model the system.** Create a project, register services in the catalog, and connect consumers to their dependencies in the interactive graph.
2. **Analyze a change.** Open a change request for a target service. Run impact analysis to see direct and indirect dependents and a shortest dependency path for each.
3. **Record verification.** Work through the required checks generated for the target and affected services. Add custom required or optional checks and record results.
4. **Review and approve.** Inspect readiness gates, blocking reasons, and activity history. The server checks the current evidence before approving and locking the request.

The project dashboard summarizes services, dependencies, change requests, validation progress, and recent activity.

![TalentHub project dashboard with topology metrics and release activity](docs/screenshots/dashboard.png)

![Interactive dependency graph for the six fictional TalentHub services](docs/screenshots/dependency-graph.png)

[Full screenshot gallery and local demo walkthrough](docs/screenshots/README.md) · [Change impact and readiness view](docs/screenshots/change-details.png) · [Validation checklist](docs/screenshots/validation-checklist.png)

## Stack and architecture

| Layer | Tools |
| --- | --- |
| Web client | React, React Router, Vite, Tailwind CSS, React Flow, Axios |
| API | Node.js, Express, Zod, Helmet, CORS |
| Persistence | MongoDB, Mongoose, snapshot transactions |
| Verification | Vitest, Supertest, React Testing Library, isolated MongoDB, ESLint, Prettier |

```mermaid
flowchart LR
    UI["React pages and components"] --> HTTP["Axios client"]
    HTTP --> API["Express /api"]
    API --> Guard["Demo access gate and Zod validation"]
    Guard --> Controllers["Controllers"]
    Controllers --> Services["Domain services"]
    Services --> Logic["Impact analysis, checklist and readiness"]
    Services --> Models["Mongoose models"]
    Models --> DB[("MongoDB replica set")]
```

Projects, services, and dependency edges have separate collections. A change request embeds its impact snapshot, checklist, and timeline. Topology changes and graph revision increments commit together. Approval uses a transaction that coordinates with graph and change request writes. [API reference](docs/API.md) · [Core logic](docs/CORE_LOGIC.md)

### Reverse-dependency impact analysis

An edge `A → B` means A depends on B. If B changes, the analysis follows a reverse adjacency map from B to its consumers. Breadth-first search visits each reachable consumer once and gives the shortest hop count. One hop is direct and two or more are indirect. Parent pointers reconstruct a path in dependency order, such as `Web → API → Database`. A separate iterative three-color DFS flags directed cycles and distinguishes them from converging paths. The graph traversals take O(V + E). Sorting for deterministic results and storing complete paths add work, with quadratic path output possible on a long chain. [Algorithm source](server/src/services/impactAnalysis.service.js)

### Checklist and release readiness

Analysis generates one protected, required manual check for the target and every affected service from service-type templates. Passed and failed results require a verification note. Rerunning unchanged analysis preserves current outcomes. Material request edits and stale graph snapshots require fresh analysis and evidence.

Readiness is the rounded percentage of required checks passed, or zero when there are no required checks. Optional checks do not affect it. Approval requires an in-review request, a current snapshot, at least one required check, required coverage for the target and every affected service, and every required check passed. A rounded 100% score alone cannot authorize approval. [Checklist source](server/src/services/validationChecklist.service.js) · [Readiness source](server/src/services/readiness.service.js)

## Repository layout

```text
client/           React UI, API adapters, frontend tests, Vercel configuration
server/
  src/            Express routes, controllers, services, models, validators
  scripts/        Fictional TalentHub seed
  tests/          Unit, API, model, workflow and concurrency tests
  railway.json    Backend start and health check configuration
docs/             API reference, QA, review records, assessment evidence and screenshots
```

## Run locally

**Prerequisites** — Node.js 20.19 or newer, npm, and a transaction-capable MongoDB deployment for the app. Use a development Atlas replica set, or start a local `mongod` with `--replSet rs0 --bind_ip localhost` and a development data directory. Run `rs.initiate()` once in `mongosh` and wait for the node to become primary. Use a dedicated database for fictional data. Standalone MongoDB cannot run the write workflow.

Run from the repository root.

```bash
npm ci
npm --prefix server ci
npm --prefix client ci
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Configure the replica set and set `MONGODB_URI` in `server/.env`. For a local replica set initialized as `rs0` on the default port, the credential-free development example is `mongodb://localhost:27017/changelens_dev?replicaSet=rs0`. The API initializes the application collections and indexes on connection.

| File | Variable | Local configuration |
| --- | --- | --- |
| `server/.env` | `MONGODB_URI` | Connection URI for the application replica set database. Keep credentials server-side. |
| `server/.env` | `PORT`, `NODE_ENV` | Defaults are `5001`, `development`. |
| `server/.env` | `CLIENT_ORIGIN` | Defaults to `http://localhost:5173`. Supports a comma-separated list. |
| `server/.env` | `PUBLIC_DEMO_MODE` | Defaults to `false`. Set to `true` only for an intentional passwordless public demo backed by a dedicated fictional database (`changelens_demo`). |
| `server/.env` | `DEMO_ACCESS_KEY` | Leave blank for local dev or when `PUBLIC_DEMO_MODE=true`. Required (≥16 chars) in production when `PUBLIC_DEMO_MODE=false`. |
| Test process environment | `TEST_MONGODB_URI` | Leave unset for the disposable local replica set. An external test URI must point to a dedicated, erasable database named exactly `changelens_test`. |
| `client/.env` | `VITE_API_BASE_URL` | Defaults to `http://localhost:5001/api`. This is public browser configuration. |

```bash
npm run seed
npm run dev
```

Open [the local workspace](http://localhost:5173) or check [API health](http://localhost:5001/api/health). The seed is safe to rerun and populates two fictional demo projects on an empty database:

- **TalentHub** (Recruitment Management Platform) — six services, seven dependencies, and two draft change requests (`User Database` schema change and `Hiring API` contract change).
- **ShopFlow** (E-commerce Platform) — six services, six dependencies, and one draft change request (`Inventory Database` schema change demonstrating direct and indirect blast radius).

All seeded requests start as drafts with zero fabricated analysis snapshots or completed validation evidence. Run analysis and record outcomes through the UI. Use `npm run dev:server` and `npm run dev:client` to start the processes separately. If port 5001 is occupied, set a free `PORT` in `server/.env` and update `VITE_API_BASE_URL` in `client/.env` to match.

## Quality checks

```bash
npm test
npm run lint
npm run format:check
npm run build
```

`npm run test:server` and `npm run test:client` run the suites separately. The default backend test harness starts an isolated MongoDB replica set and needs loopback socket access and a supported MongoDB binary. The frontend production output is `client/dist/`. The latest local verification passed **64 backend tests (6 files)** and **21 frontend tests (4 files)**, lint, formatting, and the build. [Final submission audit](docs/SUBMISSION_AUDIT.md)

## Deployment

Live deployments are active on Vercel (frontend), Railway (API), and MongoDB Atlas (dedicated fictional demo replica set):

- **Landing page:** [change-lens-nine.vercel.app](https://change-lens-nine.vercel.app)
- **Live demo workspace:** [change-lens-nine.vercel.app/projects](https://change-lens-nine.vercel.app/projects) (`/demo` redirects here)
- **Backend health check:** [changelens-production-00ecb394.up.railway.app/api/health](https://changelens-production-00ecb394.up.railway.app/api/health)

For the public demo deployment, set `PUBLIC_DEMO_MODE=true` on Railway (against `changelens_demo` only) and remove `DEMO_ACCESS_KEY` only after the updated backend is live. For non-demo production deployments, leave `PUBLIC_DEMO_MODE=false` and set a strong `DEMO_ACCESS_KEY` (≥16 characters). [Deployment guide](docs/DEPLOYMENT.md)

## AI development experience

The author used Code0 for architecture exploration, API and data integrity review, graph and approval logic review, frontend debugging, and engineering verification. The author independently ran the Phase 6A tests, lint, and build. The evidence log distinguishes those results from Code0's review runs and Codex's later implementation and QA. [Code0 development evidence](docs/CODE0_USAGE.md) · [Assessment checklist](docs/ASSESSMENT_CHECKLIST.md)

## Known limitations

- Potential impact depends on the manually registered topology. Validation outcomes are entered by people. Approval records a decision in ChangeLens.
- The shared demo key grants workspace access without individual accounts, reviewer roles, or approval attribution.
- The lifecycle is Draft, In Review, and Approved. Readiness computes blockers. There is no separate block or cancel action.
- Large graphs and long-lived change requests can make saved paths and embedded history expensive. A project-wide graph revision can invalidate otherwise unrelated open reviews.
