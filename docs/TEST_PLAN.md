# ChangeLens — Testing Strategy & Test Plan

**Document Version:** 1.0 (Phase 0 Blueprint)

This plan describes intended coverage. See the [testing report](TESTING_REPORT.md) for executed results.

**Test Tooling:** Vitest (unit & integration runner), Supertest (HTTP API testing), React Testing Library (frontend component/workflow tests), Postman (manual/exploratory API verification), GitHub Actions (automated CI).

---

## 1. Test Environment & Isolation Policy

- **Never run automated tests against development or production data.**
- Backend model and integration tests (`server/tests/setup/testDb.js`) use an isolated test database via two supported modes:
  1. **External isolated database (`TEST_MONGODB_URI`):** When configured, `assertSafeTestDatabase()` enforces that the database name is exactly `changelens_test` and refuses to run destructive operations otherwise.
  2. **Disposable `MongoMemoryReplSet` (default when `TEST_MONGODB_URI` is unset):** Uses the system `mongod` binary when available (e.g., `/opt/homebrew/bin/mongod` v7.0.29) with database name `changelens_test`, isolating tests completely without touching external databases.
- Schema indexes (including unique compound indexes) are synced via `syncIndexes()` in `beforeAll` so duplicate-key (`E11000`) constraints are genuinely exercised.
- Between test cases, collections are reset with `deleteMany({})`.
- `server/vitest.config.js` sets `fileParallelism: false` to prevent cross-file race conditions against the isolated database.
- Frontend tests mock the Axios API layer cleanly so tests remain fast, deterministic, and independent of external network calls.

---

## 2. Unit Test Specifications

The current core logic cases are in [coreLogic.test.js](../server/tests/coreLogic.test.js).

Pure domain logic tests requiring **no database connection**.

### 2.1 Impact Analysis Algorithm (`impactAnalysis.service.test.js`)
*(Edge convention: `A -> B` means `A` depends on `B`. Changing `B` impacts `A`.)*

| ID | Test Case | Graph Topology | Expected Outcome |
|---|---|---|---|
| UA-01 | Direct dependents only | `A -> Target`, `B -> Target` | `directDependentCount = 2`, `indirectDependentCount = 0`, distances = `1`, `hasCycle = false`, target NOT included in affected list. |
| UA-02 | Multi-hop indirect chain | `D -> C -> B -> A` (change `A`) | `B` (Direct, dist 1), `C` (Indirect, dist 2), `D` (Indirect, dist 3). Path for `D`: `[D, C, B, A]`. |
| UA-03 | Reverse direction NOT traversed | `Target -> Dep` (change `Target`) | `totalAffectedCount = 0`. Changing a consumer must **not** mark its provider as a dependent! |
| UA-04 | Diamond DAG (duplicate paths, no cycle) | `D -> B`, `D -> C`, `B -> A`, `C -> A` (change `A`) | `B` (dist 1), `C` (dist 1), `D` (dist 2, appears **once** — zero duplicates), `hasCycle = false`. |
| UA-05 | Shortcut vs. longer path | `C -> B -> A` AND `C -> A` (change `A`) | `C` appears once with shortest distance `1` (`Direct`) and path `[C, A]`. |
| UA-06 | Simple 2-node cycle | `A -> B`, `B -> A` (change `A`) | Terminates safely; `B` returned once (Direct, dist 1); `A` excluded from affected list; `hasCycle = true`. |
| UA-07 | Multi-node cycle with tail | `D -> C -> B -> A -> C` (change `A`) | Terminates safely; `B`, `C`, `D` each appear once; `hasCycle = true`. |
| UA-08 | Disconnected cycle in same project | `A -> B` (change `B`), unrelated `X -> Y -> X` | `A` affected (dist 1); `X`, `Y` NOT in affected list; `hasCycle = true` (flagged clearly on project graph). |
| UA-09 | Disconnected / isolated target service | `Target` with 0 edges; other unrelated services exist | `directDependentCount = 0`, `indirectDependentCount = 0`, `totalAffectedCount = 0`, `affectedServices = []`. |
| UA-10 | Defensive self-loop handling | `Target -> Target` injected directly into unit test input | Terminates safely; `Target` excluded from affected list; `hasCycle = true`. |
| UA-11 | Deterministic impact level matrix | Critical/High/Medium/Low services at distances 1, 2, 3 | Matches exact matrix in `docs/ARCHITECTURE.md` section 4.3. |
| UA-12 | Deterministic sorting & disclaimer | Mixed distances, criticalities, names | Sorted by `(distance ASC, criticality DESC, name ASC)`; includes non-failure disclaimer text. |
| UA-13 | Missing target service ID | Target ID absent from `services` array | Throws explicit `AppError` / validation error. |

### 2.2 Validation Checklist Generator (`validationGenerator.service.test.js`)

| ID | Test Case | Expected Outcome |
|---|---|---|
| UV-01 | Generates checks for target + all affected services | Target service receives checks matching `changeType`; each affected service receives checks matching `service.type`. |
| UV-02 | Marks generated checks as `Suggested` & `Pending` | All generated checks have `checkType: "Suggested"`, `status: "Pending"`, `actualOutcome: ""`, `isRequired: true`. |
| UV-03 | Idempotent re-generation | Running generator twice with identical impact snapshot adds `0` duplicate checks and preserves existing `Passed`/`Failed` edits. |
| UV-04 | Incremental generation after re-analysis | When a new service `E` becomes affected, re-running generator adds checks only for `E` without touching existing checks. |
| UV-05 | Zero affected services | Generates target-service checks only (still satisfies minimum validation requirement for standalone change). |

### 2.3 Release Readiness Engine (`releaseReadiness.service.test.js`)

| ID | Test Case | Expected Outcome |
|---|---|---|
| UR-01 | Impact analysis not completed | `impactAnalysisCompleted = false`, `canApprove = false`, `readinessPercentage = 0`. |
| UR-02 | Stale impact snapshot (`graphUpdatedAt > analyzedAt`) | `impactSnapshotFresh = false`, `canApprove = false`, includes stale blocker message. |
| UR-03 | Empty validation checklist | `hasRequiredChecks = false`, `readinessPercentage = 0`, `canApprove = false` (**never** permits approval). |
| UR-04 | Only optional checks present (`isRequired: false`) | `hasRequiredChecks = false`, `readinessPercentage = 0`, `canApprove = false`. |
| UR-05 | Partial pass calculation | 3 of 4 required checks `Passed`, 1 `Pending` → `readinessPercentage = 75`, `allRequiredChecksPassed = false`, `canApprove = false`. |
| UR-06 | Any required check `Failed` | `readinessPercentage < 100`, `allRequiredChecksPassed = false`, `canApprove = false`. |
| UR-07 | Optional check `Failed`, all required `Passed` | `readinessPercentage = 100`, `allRequiredChecksPassed = true`, `canApprove = true` (optional check does not block). |
| UR-08 | Target service missing required check | `targetServiceCovered = false`, `canApprove = false`. |
| UR-09 | One affected service missing required check (all other checks passed) | `allAffectedServicesCovered = false`, `canApprove = false`, reports exact uncovered service name/ID. |
| UR-10 | All 6 gates pass & status is `In Validation` | `readinessPercentage = 100`, `canApprove = true`, `blockers = []`. |
| UR-11 | Status not `In Validation` (e.g., `Draft` or `Blocked`) | `canApprove = false` even if checks pass. |

### 2.4 Status Transition Validator
| ID | Test Case | Expected Outcome |
|---|---|---|
| US-01 | Valid transitions (`Draft -> Impact Analyzed -> In Validation -> Approved`) | Accepted. |
| US-02 | Invalid jump (`Draft -> Approved`, `Draft -> In Validation`, `Approved -> In Validation`) | Rejected with `409 Conflict`. |
| US-03 | Terminal states (`Approved`, `Cancelled`) | Reject all further transitions and mutations. |

---

## 3. API & Database Integration Tests (`server/tests/integration/`)

Using **Supertest** against Express `app.js` + isolated `changelens_test` MongoDB database.

| ID | Suite | Scenario | Expected Status & Assertions |
|---|---|---|---|
| IA-01 | Health | `GET /api/health` | `200`, `data.status === "healthy"`, `data.database === "connected"`. |
| IA-02 | Projects | Create → list → get → update → duplicate name check | `201` on create, `409` on case-insensitive duplicate name (`"payments"` vs `"Payments"`). |
| IA-03 | Projects | Delete project containing a service | `409 Conflict` with service count; project remains intact. |
| IA-04 | Projects | Delete empty project | `200`, removed from DB. |
| IA-05 | Services | Create across valid types; same name allowed in different project, blocked in same project | `201` cross-project, `409` same-project duplicate. |
| IA-06 | Services | Invalid enum (`type: "Microservice"`) or malformed `projectId` | `400 Bad Request` with Zod `error.details`. |
| IA-07 | Services | Safe delete blocked by dependency or change request | `409 Conflict` reporting blocking dependency/change request counts. |
| IA-08 | Dependencies | Create valid `A -> B`; reject duplicate `A -> B` | `201` first, `409` duplicate (enforced by MongoDB unique index `E11000`). |
| IA-09 | Dependencies | Reject self-dependency (`A -> A`) | `400 Bad Request`. |
| IA-10 | Dependencies | Reject cross-project dependency (`A` in Project 1, `B` in Project 2) | `400 Bad Request`. |
| IA-11 | Dependencies | Creating/deleting edge updates `project.graphUpdatedAt` | Timestamp strictly advances. |
| IA-12 | Change Requests | Full lifecycle CRUD + cross-project `targetServiceId` rejected | `400` on cross-project target; `Draft` status set on creation; `CHANGE_CREATED` logged. |
| IA-13 | Change Requests | Delete analyzed/approved change request blocked | `409 Conflict`. Deleting `Draft` or `Cancelled` returns `200`. |
| IA-14 | Impact API | `POST /analyze` persists snapshot & moves `Draft -> Impact Analyzed` | Returns direct/indirect dependents, paths, disclaimer; logs `IMPACT_ANALYZED`. |
| IA-15 | Impact API | Add dependency after analysis → `isImpactStale === true` | `GET /readiness` returns `impactSnapshotFresh: false`; `POST /approve` returns `409`. |
| IA-16 | Validation API | Generate → add custom check → update outcome → delete check | Checks persisted in DB; duplicate generation is idempotent; status becomes `In Validation`. |
| IA-17 | Validation API | Adding check for unrelated service (neither target nor affected) | Rejected (`400 Bad Request`) or clearly validated per spec. |
| IA-18 | Readiness API | Attempt `POST /approve` with empty checklist, pending check, failed check, or missing affected coverage | All return `409 Conflict` with explicit `blockers` array; status unchanged. |
| IA-19 | Readiness API | Pass all required checks → `POST /approve` | `200`, `status === "Approved"`, `approvedAt` populated, `APPROVED` logged. Subsequent edits return `409`. |
| IA-20 | Readiness API | `POST /block` with/without reason | `400` without reason; `200` with reason, `status === "Blocked"`, `BLOCKED` logged. |
| IA-21 | Dashboard API | `GET /projects/:projectId/dashboard` | Accurate live counts matching seeded records + sorted recent activity. |
| IA-22 | Error Handling | Unknown route `/api/does-not-exist` | `404` standard JSON error envelope (no HTML error page). |

---

## 4. Frontend Testing Specifications (`client/src/__tests__/`)

Using **Vitest + React Testing Library** (with mocked API services):

| ID | Component / Screen | Scenario | Expected Behavior |
|---|---|---|---|
| FE-01 | `ServiceFormModal` | Submit empty name; submit valid service | Inline validation prevents request when invalid; calls API and closes modal on success. |
| FE-02 | `ServiceFormModal` | API returns `409 Conflict` duplicate service | Displays server error message visibly without crashing or clearing user inputs. |
| FE-03 | `DependencySidePanel` | Select same source & target service | Shows inline self-dependency validation error; blocks submission. |
| FE-04 | `ChangeImpactPage` | Impact snapshot present + `isImpactStale: true` | Renders stale warning banner, potential-impact disclaimer, direct/indirect counts, and dependency paths. |
| FE-05 | `ChangeImpactPage` | Cycle detected (`hasCycle: true`) | Renders circular-dependency info/warning banner cleanly. |
| FE-06 | `ValidationChecklistPage` | Update check status `Pending -> Passed` with actual outcome | Calls PATCH API, shows updated status badge and manual-check disclaimer. |
| FE-07 | `ValidationChecklistPage` | Locked (`Approved`) change request | Disables generate/add/edit/delete controls and displays read-only notice. |
| FE-08 | `ReleaseReadinessPage` | Incomplete checklist (e.g., 50%, uncovered service) | Renders `50%`, failed gate rows, blocker reasons, and **disabled** Approve button. |
| FE-09 | `ReleaseReadinessPage` | Ready state (100%, all 6 gates pass) | Enables Approve button; clicking triggers approve API and shows `Approved` state. |
| FE-10 | `DashboardPage` | API error / empty project states | Renders `ErrorBanner` with Retry button on failure; onboarding empty state when 0 services exist. |

---

## 5. End-to-End Scenarios (Manual + Postman Verification)

Use these scenarios for local and hosted smoke checks. See the [testing report](TESTING_REPORT.md#deployed-release-verification) for the latest local and hosted checks.

1. **E2E-1 — Happy Path Release Workflow:**
   Create project → register 5 services (`Web Checkout`, `Orders API`, `Payments API`, `Billing DB`, `Stripe Gateway`) → map 4 dependencies → create `Database schema change` on `Payments API` → run impact analysis (expect `Orders API` direct, `Web Checkout` indirect) → generate checklist → verify empty approval is blocked → pass all required checks → verify 100% readiness → approve change → verify controls lock → inspect Dashboard KPIs & Activity timeline.
2. **E2E-2 — Circular Dependency Safety:**
   Add `Auth API -> User API` and `User API -> Auth API` → inspect the React Flow graph → run impact analysis on `User API` → verify completion, zero duplicates, `Auth API` marked Direct, and the circular dependency warning.
3. **E2E-3 — Stale Snapshot & Re-analysis Gate:**
   After analysis on `Payments API`, add `Admin Portal -> Payments API` → confirm stale banner appears → confirm approval is rejected even if old checks pass → re-run analysis → confirm `Admin Portal` appears → generate/pass checks for `Admin Portal` → approve succeeds.
4. **E2E-4 — Blocking & Recovery:**
   Mark a required check `Failed` with actual outcome → verify the readiness panel shows the blocking reason → fix the check to `Passed` → verify readiness updates and approval is enabled when all gates pass.
5. **E2E-5 — Safe Delete & Integrity Protection:**
   Attempt deleting a service with dependencies (blocked with counts); remove dependencies; attempt deleting service referenced by a change request (still blocked). Confirm cross-project API requests fail cleanly via Postman.
6. **E2E-6 — Production Deployment & Deep-Link Refresh:**
   Open live Vercel URL → refresh browser directly on `/projects/:projectId/changes/:changeId` → confirm that the SPA loads and its API calls reach the hosted backend.

---

## 6. Exit Criteria (Definition of "Tested & Ready")

- All unit, API integration, and frontend RTL suites execute via `npm test` with **0 failures**.
- ESLint passes across `client/` and `server/` with **0 errors**.
- GitHub Actions CI workflow is green on the main branch.
- Postman collection covers all API modules including negative/validation cases.
- All 6 E2E scenarios verified manually with zero critical bugs.
