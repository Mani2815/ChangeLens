# ChangeLens — Phase 6A Full-Stack Debugging & Refactoring Review

> Historical Code0 review. For current application behavior and QA, see the [architecture](ARCHITECTURE.md) and [testing report](TESTING_REPORT.md#deployed-release-verification).

**Date:** 2026-12-23  
**Scope:** Frontend–backend request tracing, integration defect confirmation, minimal frontend corrections, regression tests, lint, and production build.  
**Source of truth:** Local ChangeLens working tree (includes uncommitted Phase 4–6 work). CodeZero organisation index has no repositories; absence in the index is not evidence of absence here.  
**Constraints:** Preserve UI, API contracts, and backend approval safeguards. No unrelated changes.

---

## 1. Already resolved (Phase 6)

Documented in `docs/INTEGRATION_REPORT.md` — not re-opened:

1. Full-page unmount flash on validation check save → silent `loadAll`
2. Stale `approveError` across dialog/route switches
3. Dangling `activeProjectId` after deleting the active project
4. Health pill with no retry recovery
5. Cross-project list flash during project switch

---

## 2. Frontend–backend request traces

### 2.1 Run impact analysis

| Layer | Location |
|---|---|
| React | `ChangeRequestDetailsPage.handleAnalyze` → `analyzeChange(changeId)` then guarded silent refresh |
| API client | `changeRequestsApi.analyzeChange` → `POST /changes/:changeId/analyze` body `{}` |
| Route | `changeRequest.routes.js` → `changeController.analyzeChange` |
| Controller | `changeRequest.controller.analyzeChange` |
| Service | `changeRequest.service.analyzeChange` → `analyzeDependencyImpact` + `reconcileValidationChecks` |
| Mongoose | `ChangeRequest.findById` → mutate snapshot/checks/status → `save()`; reads `Project`, `Service`, `Dependency` |
| Frontend state | Toast with `directCount`/`indirectCount`; silent refresh reloads change + readiness + services + deps |

### 2.2 Record validation results

| Layer | Location |
|---|---|
| React | `ValidationChecklist.CheckItem.handleSave` → `onSaved` → `handleSaveCheckResult` |
| API client | `updateCheck(changeId, checkId, { status, actualResult })` → `PATCH /changes/:changeId/checks/:checkId` |
| Route / controller | `updateCheck` → `changeRequest.service.updateValidationCheck` |
| Service | Protects generated checks; sets `verifiedAt` on pass/fail; `pushActivity`; `save()` |
| Frontend state | Toast; `onMutated` → guarded silent refresh (change + readiness) so the readiness panel stays in sync |

### 2.3 Update release readiness

| Layer | Location |
|---|---|
| React | No dedicated “update readiness” mutation — readiness is derived server-side and fetched |
| API client | `getReadiness(changeId)` → `GET /changes/:changeId/readiness` |
| Service | `getChangeReadiness` → `calculateReadiness({ changeRequest, projectGraphRevision })` |
| Formula | `percentage = totalRequired === 0 ? 0 : round(passedRequired / totalRequired * 100)`; six gates; `readyForApproval` only when all gates pass |
| Frontend state | Details page stores `readiness` beside `change`; list page stores per-id `readinessMap` from the same endpoint |

### 2.4 Approve a change request

| Layer | Location |
|---|---|
| React | `ReadinessPanel` confirm → `ChangeRequestDetailsPage.handleApprove` → `approveChange` |
| API client | `POST /changes/:changeId/approve` body `{}` |
| Service | `approveChange`: recompute readiness; require `readyForApproval`; atomic `findOneAndUpdate` with `status: in_review`, matching `impactSnapshot.graphRevision`, and `updatedAt` concurrency guard |
| Frontend state | Success/error toast + `approveError`; guarded silent refresh; dialog stays open on failure |

---

## 3. Findings classification

### Defects addressed by the Phase 6A changes

| ID | Defect | Severity |
|---|---|---|
| D1 | Mutation-driven details refresh (`refreshSilently` / analyze / approve) used no AbortController; a late response could overwrite the currently selected change page after navigation | High |
| D2 | Change Requests / Service Catalog bound raw search text into load callbacks with no debounce and called `setLoading(true)`, causing full-page loading flash and request storms while typing | Medium |
| D3 | Change Requests list issued `getReadiness` for every listed id on every filter reload, including redundant repeats for ids already fetched | Medium |
| D4 | `ValidationChecklist` used composite React keys (`_id-status-actualResult-updatedAt`), which remounts rows aggressively; sibling draft survival depended on accidental key stability rather than explicit dirty-aware sync | Low–Medium |

### Potential risks (not changed)

| ID | Risk | Notes |
|---|---|---|
| R1 | Analyze/approve still rely on React `loading` to disable buttons; a theoretical double-click before re-render remains possible | Backend rejects duplicate approve; analyze is idempotent enough |
| R2 | App shell `graphRevision` comes from `ProjectContext` list; service/dependency pages refresh it, but other surfaces may lag until refresh | Display-only; approval uses server revision |
| R3 | No multi-tab realtime invalidation | Server returns `409` on stale/concurrent approve |

### Optional improvements (documented only)

| ID | Improvement |
|---|---|
| O1 | Backend batch/list readiness summary to eliminate N readiness GETs entirely |
| O2 | Shared `useProjectResourceList` hook for abortable list pages |
| O3 | Fold ProjectsPage per-project count N+1 into a list aggregation endpoint |

---

## 4. Root-cause analysis (confirmed defects)

### D1 — Stale async overwrite on change details

- **Source:** `ChangeRequestDetailsPage.loadAll` / `refreshSilently`
- **Reproduction:** Open change A → save a check or run analyze → immediately navigate to change B before the silent refresh settles → A’s payload can `setState` onto B’s page
- **Expected:** Only responses for the currently selected `projectId`/`changeId` apply
- **Actual:** `loadAll(undefined, { silent: true })` passed no signal; no generation/mismatch guard
- **Root cause:** Mutation refresh bypassed the mount `AbortController` used by `useEffect`
- **Minimal correction:** Dedicated refresh AbortController + ignore aborted/mismatched responses before `setState`
- **Regression test:** Navigate during in-flight refresh; assert prior title does not remain

### D2 — Undebounced search + full-page loading flash

- **Source:** `ChangeRequestsPage.loadData`, `ServiceCatalogPage.loadServices`
- **Reproduction:** Type several characters in search; observe table replaced by `LoadingState` and one request per keystroke
- **Expected:** ~300ms debounce; keep prior rows visible during filter fetches
- **Actual:** `filters` in `useCallback` deps; every keystroke rebuilt loaders and set `loading: true`
- **Root cause:** Search text treated as immediate load dependency with hard loading
- **Minimal correction:** Debounced search value (300ms) + soft loading for filter-driven fetches
- **Regression test:** Fake timers; assert list API not called per character

### D3 — Redundant readiness GETs

- **Source:** `ChangeRequestsPage.loadData` readiness `Promise.all` over all rows
- **Reproduction:** Soft-reload the same id set (or re-type search that returns overlapping ids); every id hits `getReadiness` again
- **Expected** — Reuse readiness only for unchanged rows. Fetch new or changed rows from the server and discard removed rows.
- **Actual:** Unconditional fetch for every id on every successful list load
- **Root cause:** No reuse/abort strategy around `readinessMap`
- **Correction** — Abort superseded filter requests and compare each row’s version before reuse. ID alone missed updates to existing changes.
- **Regression** — A newer `updatedAt` changes one row from 50% to 100% after a second GET. The unchanged row stays at 25% with one GET.

### D4 — Checklist sibling drafts

- **Source:** `ValidationChecklist` `CheckItem` key + local state
- **Reproduction:** Edit note on check B without saving; save check A; parent silent-refreshes
- **Expected:** B’s draft survives
- **Actual (pre-fix risk):** Composite keys could remount rows when server fields change; survival was brittle
- **Root cause:** Identity tied to mutable server fields instead of `_id` + dirty-aware sync
- **Minimal correction:** `key={check._id}`; sync from props only when the row is not dirty
- **Regression** — The test waits for refreshed readiness at 33%, then checks that the saved row is clean, the unsaved sibling draft remains editable and the untouched row adopts the server’s failure status and note.

---

## 5. Implementation changes (Phase 6A)

### 5.1 Change details refresh guard (`ChangeRequestDetailsPage.jsx`)

- `routeRef` tracks the live `projectId`/`changeId`
- `refreshAbortRef` AbortController for mutation-driven silent refreshes; aborted on route change / unmount
- `loadAll` ignores aborted signals and responses that no longer match the current route (and mismatched `change._id`)
- `refreshSilently`, `handleAnalyze`, and `handleApprove` capture the request id and bail if the route changed mid-flight

### 5.2 Debounce + soft load + versioned readiness cache

- `client/src/utils/useDebouncedValue.js` — 300ms debounce helper
- `ChangeRequestsPage.jsx` / `ServiceCatalogPage.jsx` — search uses debounced value; filter reloads use soft loading (do not flip full-page `LoadingState` / do not clear rows)
- `ChangeRequestsPage` readiness: stores per-row version fingerprints (`updatedAt | status | analysisStale | impactSnapshot.graphRevision`); prunes entries for removed ids, reuses cached readiness only when the fingerprint matches, and re-fetches `GET /changes/:id/readiness` for new or changed rows (even when the change `_id` stays the same). Failed refetches leave the row uncached (`—`) rather than showing an outdated percentage.

### 5.3 Validation checklist row sync (`ValidationChecklist.jsx`)

- Stable `key={check._id}`
- Explicit `isDirty` flag tracked on user edits (cleared on successful save or manual revert to server props); `useEffect` syncs `status`, `actualResult`, and clears `rowError` from server props (`check.status`, `serverActual`, `check.verifiedAt`) whenever `!isDirty`, keeping dirty sibling drafts preserved while untouched and saved rows stay synchronized.

### 5.4 Tests added/updated (`client/src/tests/workflows.test.jsx`)

- `ignores stale silent refresh responses after navigating to another change` *(fixed pre-existing duplicate button selector and jsdom `createMemoryRouter`/`AbortSignal` incompatibility using `<MemoryRouter>` + `<Link>`)*
- `debounces change-request search, keeps rows visible, and skips redundant readiness fetches`
- `invalidates cached readiness when a row with the same ID changes while reusing unchanged rows` *(new)*
- `syncs saved and untouched rows from server refresh while preserving dirty sibling drafts` *(new)*
- Existing sibling unsaved-edit silent-refresh test retained

---

## 6. Verification results and readiness

**Phase 6A is complete and ready for Phase 7.** Source inspection and the targeted workflow tests support closing D3 and D4. Server-side approval still recomputes readiness.

| Finding | Resolution and regression coverage | Status |
|---|---|---|
| D1 | Details loader checks abort signal, route, and returned change ID. Fixed pre-existing test selector & `MemoryRouter` navigation; passes under Vitest. | ✅ Resolved & verified |
| D2 | Both lists debounce search for 300ms and retain rows on filter reloads. Change-request debounce test passes. | ✅ Resolved & verified |
| D3 | Readiness cache now keys reuse by row fingerprint (`updatedAt \| status \| analysisStale \| impactSnapshot.graphRevision`). Changed rows with the same `_id` invalidate and re-fetch; unchanged rows reuse cached values; backend remains authoritative. | ✅ Resolved & verified |
| D4 | `CheckItem` uses explicit `isDirty` tracking rather than comparing old local state against new server props. Untouched rows adopt server updates, saved rows clear `isDirty` and disable `Save`, and dirty sibling drafts persist through completed silent refreshes. | ✅ Resolved & verified |

### Independent Mac verification (2026-12-23)

The user reported **63/63 tests passed across 7 files** in the local Mac terminal. These results supersede the earlier sandbox run that could not bind to `127.0.0.1` (`EPERM`). The final review inspected the working tree and test assertions without rerunning the commands.

| Check | Result |
|---|---|
| Backend | 48/48 passed across 5 files |
| Frontend | 15/15 passed across 2 files |
| ESLint | Passed without errors |
| Production build | Succeeded in 1.22 seconds |

The Mac run reported three non-blocking warnings about a MongoMemoryServer version mismatch, the localStorage file path and a JavaScript bundle exceeding 500 KB.

---

## 7. Remaining limitations

- The list can still issue one readiness request per new or changed row.
- Updates from other tabs appear on refresh. The server checks readiness again at approval.
- The debounce regression exercises Change Requests. Service Catalog uses the same 300 ms helper and was checked by source inspection.
