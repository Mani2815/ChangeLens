# ChangeLens — Full-Stack Integration & Verification Report (Phase 6)

> Historical integration report. The [deployed release verification](TESTING_REPORT.md#deployed-release-verification) supersedes its environment status and local smoke results.

**Date:** 2026-12-23  
**Scope:** End-to-end API contract audit, integration defect fixes, regression testing, live HTTP workflow verification against real MongoDB (`MongoMemoryServer` / `mongod v7.0.29`), and environment audit.

---

## 1. Environment & Database Connectivity Status

| Item | Status | Observed Result |
|---|---|---|
| Frontend dev port | Configured | `5173` (`client/.env` sets `VITE_API_BASE_URL=http://localhost:5001/api`) |
| Backend dev port | Running (existing PID `10621`) | `5001` (`GET /api/health` returned `200`, `api: "available"`, `status: "degraded"`, `database: "not_configured"`) |
| Persistent dev `MONGODB_URI` | **Pending user setup** | `server/.env` `MONGODB_URI` is currently empty — honestly reported as `not_configured` |
| Isolated test / verify DB | **Connected & Verified** | `MongoMemoryServer` using system `/opt/homebrew/bin/mongod` (`v7.0.29`); live HTTP smoke server returned `status: "healthy"`, `database: "connected"` |
| CORS allowlist | **Verified** | `Origin: http://localhost:5173` returned `Access-Control-Allow-Origin: http://localhost:5173` |
| Chrome DevTools / Playwright | **Unavailable** | `DevToolsActivePort` not found and no global Playwright installed — live browser automation and screenshot captures are **blocked/pending** |

The current development setup requires a transaction-capable replica set. Follow the [README setup](../README.md#run-locally) for the current commands.

---

## 2. Frontend–Backend API Contract Audit

Cross-checked all 26 backend routes in `server/src/routes/*.js` against all 6 client API modules in `client/src/services/*.js`:

- **Endpoint paths & HTTP methods:** 100% matched (`/health`, `/projects`, `/projects/:projectId/services`, `/services/:serviceId`, `/projects/:projectId/dependencies`, `/dependencies/:dependencyId`, `/projects/:projectId/changes`, `/changes/:changeId`, `/changes/:changeId/checks`, `/changes/:changeId/checks/:checkId`, `/changes/:changeId/analyze`, `/changes/:changeId/readiness`, `/changes/:changeId/approve`, `/projects/:projectId/dashboard`).
- **Response envelope:** Every service unwraps `response.data.data` consistently; error handling reads `error.response.data.error.message` and field `details`.
- **Protected fields check:** Confirmed via repository grep that the frontend **never** submits `impactSnapshot`, `approvedAt`, `activityHistory`, `graphRevision`, or change-request `status`.
- **Edge direction check:** Both `DependencyGraphPage` and `DependencyGraph` preserve `A -> B` (`sourceServiceId -> targetServiceId`) meaning **`A` depends on `B`**, matching backend BFS semantics.
- **API contract mismatches found:** **0** path/method/payload/enum mismatches.

---

## 3. Defects Discovered, Root Causes & Fixes Applied

| # | Defect | Root Cause | Fix & File |
|---|---|---|---|
| 1 | **Full-page unmount flash on validation check save** | `ChangeRequestDetailsPage` passed `loadAll` directly to `ValidationChecklist.onMutated`, flipping `loading: true` and unmounting the graph + sibling check inputs on every save. | Added `{ silent = false }` mode to `loadAll` and a memoized `refreshSilently()` callback in [ChangeRequestDetailsPage.jsx](../client/src/pages/ChangeRequestDetailsPage.jsx). |
| 2 | **Stale `approveError` lingering across dialog reopens / route switches** | `approveError` was only reset inside `handleApprove`, not on `changeId` change or when opening the approval modal. | Cleared `approveError` on `changeId` change and added `onClearApproveError` callback wired in [ReadinessPanel.jsx](../client/src/components/changes/ReadinessPanel.jsx). |
| 3 | **Dangling `activeProjectId` after deleting active project** | `ProjectsPage.handleDelete` refreshed the list without clearing `activeProjectId` when the deleted project was selected. | Cleared `activeProjectId` in [ProjectsPage.jsx](../client/src/pages/ProjectsPage.jsx) when deleting the active project. |
| 4 | **No UI recovery action on `HealthPill`** | Top-bar health indicator fetched `/api/health` only once on mount. | Converted `HealthPill` in [AppShell.jsx](../client/src/layouts/AppShell.jsx) into an accessible clickable retry button so users can re-check API/DB status without reloading the tab. |
| 5 | **Brief cross-project list flash during project switch** | `ServiceCatalogPage` and `ChangeRequestsPage` kept prior project rows in state while fetching the new project. | Cleared lists immediately on `projectId` change alongside existing `AbortController` cleanup in [ServiceCatalogPage.jsx](../client/src/pages/ServiceCatalogPage.jsx) and [ChangeRequestsPage.jsx](../client/src/pages/ChangeRequestsPage.jsx). |

*(Also noted minor non-blocking performance observation: `ProjectsPage` fetches `GET /projects/:id` per project to display service/change counts (`N+1` reads). Acceptable for small single-workspace project counts; could be folded into a list aggregation endpoint if needed later.)*

---

## 4. Live HTTP End-to-End Scenario Results (Real MongoDB via `MongoMemoryServer`)

Executed directly against a live `node server/server.js` process (`:5002`, `CORS: http://localhost:5173`, isolated `changelens_phase6_verify` DB):

| Step | Expected | Observed | Verdict |
|---|---|---|---|
| `GET /api/health` | `200`, `healthy`, `database: "connected"`, CORS header | `200`, `http://localhost:5173`, `healthy`, `connected` | PASS |
| Project create + case-insensitive duplicate | `201`, dup `409 DUPLICATE_RESOURCE` | `TalentHub` created, dup `409 DUPLICATE_RESOURCE` | PASS |
| 6 TalentHub services + 7 edges + cross-project + self-dep | Cross `400`, self `400` | `cross=400 self=400` | PASS |
| `POST /analyze` (`User Database`) | 2 direct (`Auth API`, `Hiring API`), 2 indirect (`Admin Dashboard`, `Candidate Portal`), 5 checks, `hasCycle: false` | Exact match | PASS |
| Pending approve + delete generated check | Both `409` | `pendingStatus: 409`, `delGenStatus: 409` | PASS |
| Fail 1 check → readiness | `200`, `readyForApproval: false` | `failStatus: 200`, `failedReady: false` | PASS |
| Pass all 5 checks → approve → edit approved | `100%`, `readyForApproval: true`, approve `200`, edit `409` | Exact match | PASS |
| Stale snapshot after adding `Audit Worker -> User Database` | `analysisStale: true`, approve `409`, reanalyze → 3 direct / 6 checks | Exact match | PASS |
| `GET /api/projects/:id/dashboard` | Live totals, status counts, validation progress, readiness counts, recent activity | `services: 7, deps: 8, changes: 2, in_review: 1, approved: 1, validationProgress: 45% (5/11), blocked: 1, recentActivity: 15` | PASS |

---

## 5. Regression Tests Added

- [App.test.jsx](../client/src/tests/App.test.jsx): Health pill retry recovery (`API Unreachable` → click → `DB Connected`).
- [workflows.test.jsx](../client/src/tests/workflows.test.jsx):
  - Cross-project change-request URL mismatch guard (blocks rendering foreign change data).
  - Silent refresh after saving one validation check (unsaved edits typed in sibling check rows survive without unmounting the page).

---

## 6. Pending Items & Known Limitations

- **Live browser automation & screenshots (`docs/screenshots/`):** Not executed because Chrome remote debugging (`chrome://inspect/#remote-debugging`) is not enabled on this machine and Playwright is not installed. Zero fabricated screenshots were created.
- **Persistent development MongoDB URI:** `server/.env` `MONGODB_URI` remains blank; real dev persistence awaits user credentials/local `mongod` URI.
- **No real-time multi-tab push:** Concurrent graph mutations in another tab are surfaced upon refresh or rejected server-side during approval (`409 APPROVAL_BLOCKED` / `409 APPROVAL_CONFLICT`).
- **Existing Code0 evidence:** [CODE0_EXPERIENCE.md](CODE0_EXPERIENCE.md), [PHASE3A_REVIEW.md](../PHASE3A_REVIEW.md), and [PHASE4A_REVIEW.md](PHASE4A_REVIEW.md) were preserved unchanged. No new Code0 record was fabricated.
