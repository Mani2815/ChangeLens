# ChangeLens

**[Open the live ChangeLens demo](https://change-lens-nine.vercel.app/)** · [Open workspace](https://change-lens-nine.vercel.app/projects) · [API health](https://changelens-production-00ecb394.up.railway.app/api/health)

ChangeLens helps engineering teams see which services may be affected by a change, record manual verification, and decide whether the change is ready for release. It is a MERN application built for the Frigga Cloud Private Limited software developer intern assessment.

The orange, white, and black landing page previews a fictional ShopFlow change. **Launch Demo** opens the shared workspace, where **TalentHub** and **ShopFlow** are available without credentials.

When an API contract or database schema changes, the team may know the immediate consumer and still miss a service several hops away. ChangeLens turns a project’s dependency map into an impact report, links each potentially affected service to a checklist, and records the release decision with its evidence.

## Workflow

1. **Model the system.** Create a project, register services in the catalog, and connect consumers to their dependencies in the interactive graph.
2. **Analyze a change.** Open a change request for a target service. Run impact analysis to see direct and indirect dependents and a shortest dependency path for each.
3. **Record verification.** Work through the required checks generated for the target and affected services. Add custom required or optional checks and record results.
4. **Review and approve.** Inspect readiness gates, blocking reasons, and activity history. The server checks the current evidence before approving and locking the request.

The project dashboard summarizes services, dependencies, change requests, validation progress, and recent activity.

![Deployed ChangeLens landing page with the ShopFlow graph preview](docs/screenshots/landing.png)

![Deployed TalentHub change details showing impact paths and readiness gates](docs/screenshots/change-details.png)

[See all nine deployed screenshots](docs/screenshots/README.md) · [Projects](docs/screenshots/projects.png) · [Dashboard](docs/screenshots/dashboard.png) · [Dependency graph](docs/screenshots/dependency-graph.png)

## Stack and architecture

| Layer | Tools |
| --- | --- |
| Web client | React, React Router, Vite, Tailwind CSS, React Flow, Axios |
| API | Node.js, Express, Zod, Helmet, CORS |
| Persistence | MongoDB, Mongoose, snapshot transactions |
| Verification | Vitest, Supertest, React Testing Library, isolated MongoDB, ESLint, Prettier |

```mermaid
flowchart LR
    Vercel["Vercel · React and Vite"] --> Browser["Landing page and live workspace"]
    Browser -->|Axios over HTTPS| API["Railway · Express /api"]
    API --> Validation["Zod request validation"]
    Validation --> Services["Controllers and domain services"]
    Services --> Logic["Impact analysis, checklist and readiness"]
    Services -->|Mongoose transactions| DB[("Atlas · demo replica set")]
```

Projects, services, and dependency edges have separate collections. A change request embeds its impact snapshot, checklist, and timeline. Topology changes and graph revision increments commit together. Approval uses a transaction that coordinates with graph and change request writes. [Architecture](docs/ARCHITECTURE.md) · [API reference](docs/API.md) · [Core logic](docs/CORE_LOGIC.md)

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
  scripts/        Fictional TalentHub and ShopFlow seed
  tests/          Unit, API, model, workflow and concurrency tests
  railway.json    Backend start and health check configuration
docs/             API reference, QA, review records, assessment evidence and screenshots
```

## Demonstration projects

| Project | Topology | Seeded change requests |
| --- | --- | --- |
| **TalentHub**, recruitment platform | 6 services, 7 dependencies | User Database schema change and Hiring API payload contract change |
| **ShopFlow**, e-commerce platform | 6 services, 6 dependencies | Inventory Database schema change for warehouse reservations |

The seed starts requests as drafts. Try **Run Impact Analysis** on a local copy to generate the checklist, record verification outcomes, and exercise approval. The [live workspace](https://change-lens-nine.vercel.app/projects) is shared with other visitors.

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
| Test process environment | `TEST_MONGODB_URI` | Leave unset for the disposable local replica set. An external test URI must point to a dedicated, erasable database named exactly `changelens_test`. |
| `client/.env` | `VITE_API_BASE_URL` | Defaults to `http://localhost:5001/api`. This is public browser configuration. |

```bash
npm run seed
npm run dev
```

Open the [local landing page](http://localhost:5173) and select **Launch Demo**, or check [local API health](http://localhost:5001/api/health). The seed adds missing records for both projects.

Use `npm run dev:server` and `npm run dev:client` to start the processes separately. If port 5001 is occupied, choose another `PORT` in `server/.env` and update `VITE_API_BASE_URL` in `client/.env`.

## Quality checks

```bash
npm test
npm run lint
npm run format:check
npm run build
```

`npm run test:server` and `npm run test:client` run the suites separately. The default backend test harness starts an isolated MongoDB replica set and needs loopback socket access and a supported MongoDB binary. The frontend production output is `client/dist/`. The latest local verification passed **63 backend tests (6 files)** and **19 frontend tests (3 files)**, lint, formatting, and the build. [Deployed release verification](docs/TESTING_REPORT.md#deployed-release-verification)

## Deployment

The frontend runs on Vercel, the API runs on Railway, and the demo database runs on MongoDB Atlas. Both the workspace and API are public and writable. Use fictional records only. [Deployment guide](docs/DEPLOYMENT.md)

<a name="ai-development-experience"></a>

## Code0 Development Experience

- **Architecture and codebase exploration.** I used Code0 to trace the initial health-check scaffold and identify missing domain models, CRUD routes, and database tests. I confirmed that the health-check scaffold gained domain models, API routes, and a replica-set test harness.
- **REST API and database integrity review.** Code0 traced request validation, cross-project guards, and MongoDB indexes. My later run passed all 29 API and model tests, including cross-project and duplicate checks.
- **BFS impact analysis and readiness logic.** Code0 reviewed reverse BFS, cycle detection, and readiness gates, reporting 48 passing backend tests. My focused rerun passed all 14 core logic and workflow tests, including shortest paths and approval gates.
- **Frontend debugging and regression testing.** Code0 traced stale responses, search traffic, and checklist refresh issues, informing route guards, debounced search, and draft preservation. My Mac run passed 48 backend and 15 frontend tests, lint, and the production build.
- **Approval integrity and engineering reliability.** Code0 reproduced stale evidence reuse and flagged write races. After the fixes, my run passed all 13 approval-integrity tests covering evidence reset, write conflicts, and rollback.

[Code0 evidence log and personal verification](docs/CODE0_USAGE.md) · [Assessment checklist](docs/ASSESSMENT_CHECKLIST.md)

## Known limitations

- Potential impact depends on the manually registered topology. Validation outcomes are entered by people. Approval records a decision in ChangeLens.
- The public demo has no accounts or reviewer attribution. Visitors share editable records, so demo data can change between visits. Keep personal and production data out of the workspace.
- The lifecycle is Draft, In Review, and Approved. Readiness computes blockers. There is no separate block or cancel action.
- Large graphs and long-lived change requests can make saved paths and embedded history expensive. A project-wide graph revision can invalidate otherwise unrelated open reviews.
