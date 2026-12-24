# ChangeLens | Phase 7A independent engineering review

> Historical review. The deployment status and access recommendations below describe the reviewed revision. The [deployed release verification](TESTING_REPORT.md#deployed-release-verification) records the current public demo.

23 December 2026 · Local working tree on `main` · Provisional assessment

**Phase 8 verdict — HOLD deployment.** Preparation can proceed. A change can regain approval eligibility using evidence recorded before its type and graph revision changed. The reviewed source also needs a reproducible release commit and current QA evidence. Keep any assessment deployment access-restricted and use fictional data.

## Evidence and scope

I reviewed the working tree, including untracked files, against the supplied rubric and the assessment blueprint in `docs/PROJECT_REQUIREMENTS.md`. The blueprint is a draft. Differences below are compliance questions unless they violate current behavior or an explicit invariant. I used `README.md`, `docs/ARCHITECTURE.md`, `docs/CORE_LOGIC.md`, `docs/IMPLEMENTATION_PLAN.md`, `docs/TEST_PLAN.md` and `docs/CODE0_EXPERIENCE.md` to distinguish intent from evidence.

- `PHASE3A_REVIEW.md` covers references, API validation and graph integrity. `docs/PHASE4A_REVIEW.md` supports progression to frontend work. Their earlier readiness decisions do not establish concurrent write safety.
- `docs/INTEGRATION_REPORT.md` records cross-project and silent-refresh work and leaves browser evidence and persistent development storage open at that stage. `docs/PHASE6A_REVIEW.md` records subsequent regression coverage.
- **Phase 7 evidence unavailable.** The requested `docs/TESTING_REPORT.md` was absent from the checkout, including a case-insensitive filename search. No indexed copy was available. This does not establish whether QA ran elsewhere. I could not verify its results, browser coverage, environment or revision.
- I inspected source and assertions and ran two isolated Node service probes. I did not run Vitest, lint, build, a browser, a live server or MongoDB. Only this report was added. No hosted deployment or GitHub state was inferred from local configuration.

## Prioritized findings

No Critical finding was established. High findings affect approval integrity or deployment. Medium findings affect assessment evidence, contract alignment or operation. Low findings concern maintenance.

### High · H1 · Old validation can qualify a changed request

**Reproduced at service level.** In `server/src/services/changeRequest.service.js`, `updateChange` clears checks on retargeting, but its change-type branch (lines 158–170) clears only the snapshot and returns the request to draft. The PATCH validator accepts `changeType` and the service permits edits to an in-review request. The list UI restricts editing to drafts, so exercise this via the API.

`analyzeChange` (lines 228–249) treats a missing snapshot as first analysis. Consequently `revisionChanged` is false even if the project revision advanced. In `validationChecklist.service.js`, `buildGenerationKey` depends on service ID and service type. `reconcileValidationChecks` retains matching passed checks and notes. The new snapshot then looks current to `calculateReadiness`.

**Probe.** I imported the real service functions into Node, replacing model reads and saves in process with memory-backed stand-ins. I analyzed one backend service at revision 1, set its generated check to passed with “Old API verification”, changed `api_modification` to `configuration_change`, and reanalyzed. I repeated with the project revision advanced to 2 before reanalysis and the same affected set. Both runs returned draft/null snapshot/passed immediately after editing, then one required check, zero resets and `readyForApproval = true`. The second snapshot reported revision 2. This demonstrates eligibility, not a persisted approval or an HTTP test.

**Close when** changing type invalidates previous verification outcomes, including retained manual results, while preserving useful check definitions. Add a Supertest regression at both revisions. Verify pending checks, cleared evidence and timestamps, 409 on approval until fresh verification, and successful approval afterward. Preserve idempotence for a genuine same-input rerun.

### High · H2 · Approval and competing writes have different guards

**Source-derived concurrency risk, not reproduced.** `approveChange` reads Project and then conditionally updates ChangeRequest (lines 351–395). The predicate compares the embedded revision to the previously read number. A project increment between those operations does not change the request's `updatedAt`. Also, a check update can pass `assertNotApproved` before approval and call `save()` afterward. `models/ChangeRequest.js` disables the version key. The approval predicate protects against an earlier change to the request, but does not constrain a later stale writer.

`dependency.service.js` writes an edge and increments Project separately. A failed increment after the edge write can also leave freshness detection behind. For shared use, coordinate topology and revision writes, serialize approval against project revision changes using a shared write guard, and condition competing request writes on expected version and editable status. Test both orders with controlled interleaving. A fresh read alone still leaves a race.

### High · H3 · Release contents and public access

- `git log` showed only `553cca1` (initial architecture). `git status`, `git diff HEAD` and `git ls-files` showed extensive local changes including untracked services, models, workflow tests and pages. A clean checkout of that commit cannot reproduce this review. No remote was configured locally. The local `.github/workflows/` directory was empty despite the CI requirement. This says nothing conclusive about a separately hosted repository. Verify the complete intended commit from a clean checkout, excluding secrets, and attach CI results to its SHA.
- The README explicitly limits this prototype to fictional data. `server/src/app.js#createApp` applies Helmet, CORS and body limits and mounts the API without user authentication. Approval records a decision but does not authenticate a reviewer. CORS is not access control. Restrict both API and UI to authorized evaluators. Full role management is outside the stated MVP.

### Medium · M1 · Requirements and implemented contracts diverge

| Blueprint | Working-tree evidence | Assessment consequence |
|---|---|---|
| FR-D8, G7 and H3 | `server/src/utils/constants.js` defines draft, in_review and approved. `routes/changeRequest.routes.js` exposes approval but no explicit block action. | Computed blocking reasons do not persist a reviewer’s block reason. Cancellation and blocked-change navigation in the blueprint need scope reconciliation. |
| FR-E4 and E7 | `analyzeDependencyImpact` labels depth as direct/indirect. `analyzeChange` stores IDs, depths, paths, cycle flag, timestamp and revision. The response carries target details and counts. | Depth is distinct from a criticality-weighted rating. The persisted snapshot is narrower than the target metadata and count snapshot described in the draft. |
| FR-F1 and F5 | `buildGeneratedChecks` selects a service-type template plus role. Generated checks are protected against deletion or weakening. | Change type does not tailor the template. Clarify the approved contract and retain generated-check safeguards. |

Reconcile the draft with `docs/CORE_LOGIC.md` and the assessment owner before claiming full compliance. Do not add speculative states or weaken safeguards solely to match older prose.

### Medium · M2 · Evidence and test isolation

The Phase 7 report and completed AI usage log are missing from the reviewed evidence. All five activity sections in `docs/CODE0_EXPERIENCE.md` still say pending. Preserve three to five real interactions, decisions accepted or rejected, independent verification and supporting references. Do not reconstruct invented prompts.

`server/tests/setup/testDb.js#assertSafeTestDatabase` accepts any name containing “test”, including “contest”. Cleanup calls `deleteMany({})` across collections. This is a conditional data-loss risk if an external URI is misconfigured. Keep the default isolated memory database or require an explicitly designated disposable database and restricted credentials. Test the misleading-name case before external use. No data loss was observed.

### Low · L1 · Maintenance and request volume

`ProjectsPage.jsx` fetches detail per project for counts. `ChangeRequestsPage.jsx` fetches readiness per new or changed row and reloads service options with filters. Version-based reuse reduces repeat calls. Measure before introducing a batch endpoint. Both list pages duplicate first-load and abort handling, though they share `useDebouncedValue`. Keep behavior consistent when editing either.

`client/src/services/changeRequestsApi.js#listChecks` appears only as an export and test mock in the inspected client. Details already load embedded checks. Verify intended use before removing the wrapper. The 404 test at `server/tests/api.test.js:63` still describes unimplemented routes, while it asserts `CHANGE_REQUEST_NOT_FOUND`. Rename the test when next touched. README phase numbering and the API paths in the older architecture blueprint also lag implementation.

## Architecture, compliance and lifecycle

**Practical fit.** A developer models consumers and providers, QA records expected and actual manual results, and a reviewer sees affected paths and release blockers. This addresses the blast radius of a change using an explicitly maintained topology. An omitted dependency can hide real impact. The analysis disclaimer correctly limits the output to potential impact. Roles describe workflows in a shared workspace.

**MERN implementation.** React and Vite provide routed pages in `client/src/App.jsx`, a shared shell, project context, reusable form and modal components, and React Flow rendering in `components/graph/DependencyGraph.jsx`. Axios in `services/apiClient.js` centralizes base URL, timeout, cancellation recognition and field errors. Node starts Express in `server/server.js`, requiring MongoDB connectivity in production. `server/src/app.js` separates application construction from listening, supporting Supertest. Mongoose models for Project, Service, Dependency and ChangeRequest persist the domain. Embedded checks, snapshot and activity simplify a detail read and keep the approval event with its state transition. Growing history and repeated full paths increase document size.

**Request flow.** Paths below are relative to `/api`. Server service names refer to `server/src/services/`.

1. **Model the project.** Projects, Service Catalog and Dependency Graph pages call project-scoped APIs. Service and dependency services enforce membership and reference checks. Compound uniqueness prevents duplicate edges. A → B means A consumes B. Dependency creation/deletion and service creation/deletion advance `Project.graphRevision`. `updateService` advances it on actual name/type changes, sparing description and criticality edits. A project-wide counter makes freshness cheap at the cost of invalidating unrelated changes.
2. **Create and edit.** `ChangeRequestsPage` calls `changeRequestsApi.createChange` → POST `/projects/:projectId/changes` → `project.routes.js` → `changeRequest.controller.js#createChange` → `changeRequest.service.js#createChange`. The server validates the target, creates a draft and records activity. Draft deletion is allowed. Retargeting clears old checks and analysis. Type changes have the H1 exception.
3. **Analyze.** `ChangeRequestDetailsPage.handleAnalyze` posts to `/changes/:changeId/analyze`. `analyzeChange` loads project services and dependencies, runs the pure impact algorithm, reconciles checks, stores the revisioned snapshot, logs activity and sets `in_review`. A guarded refresh retrieves change, readiness, services and dependencies. Route identity checks and abort signals prevent a late details response replacing the selected change.
4. **Collect evidence.** `ValidationChecklist.CheckItem` saves to PATCH `/changes/:changeId/checks/:checkId`. `updateValidationCheck` protects generated requirements. The embedded schema in `models/ChangeRequest.js` requires a note for passed or failed outcomes. Custom checks can be optional. Stable row IDs and explicit dirty tracking let a silent refresh update clean rows while retaining sibling drafts.
5. **Decide.** GET `/changes/:changeId/readiness` and `dashboard.service.js#getProjectDashboard` use `calculateReadiness`. The list caches server results using update time, status, staleness and snapshot revision. POST `/changes/:changeId/approve` accepts an empty body and recomputes eligibility. Blocked requests return 409. A conditional write records approval time and activity. Subsequent ordinary edits, reanalysis, deletion and duplicate approval are rejected. H2 concerns overlapping operations.
6. **Handle failures.** Strict Zod schemas and `middleware/validate.js` check input before controller dispatch. `middleware/errorHandler.js` maps malformed JSON and validation failures to 400, duplicate keys to 409 and recognized database connectivity errors to 503. Client field helpers, toasts and retry paths expose errors. The layered design is readable. The main concentration of policy is in `changeRequest.service.js`, where invalidation and reconciliation must agree across separate functions.

### Why the algorithms work

- `impactAnalysis.service.js#analyzeDependencyImpact` indexes services and reverses each valid edge, suppressing duplicates. For UI → API → DB, changing DB reaches API at depth one and UI at depth two. A head-index queue and marking visited on enqueue ensure shortest hop counts and one result per service. Starting with DB visited avoids reporting it in a cycle. Sorted neighbors choose one reproducible shortest path among ties. `reconstructPath` follows parents from consumer back to target.
- `detectCycle` uses an iterative three-color DFS across **all** project components. An edge to an active node signals a cycle. A diamond that revisits a completed node is safe. Reversing edges preserves directed cycles. A disconnected cycle can therefore set the project flag without adding impacted services.
- Traversal alone costs O(V + E). Sorting adjacency lists and results adds comparison costs. Materializing all paths costs their total length, quadratic for a long chain. Storing paths makes the review explainable at the expected assessment scale.
- `validationChecklist.service.js` generates one required pending check per target or affected service. Repeating the same analysis preserves evidence and avoids duplicate keys. A detected revision change drops out-of-scope checks, resets retained outcomes and adds newly required checks. H1 demonstrates why preserving the prior revision matters.
- `readiness.service.js#calculateReadiness` rounds 100 × passed required / total required and returns zero for no required checks. Optional results are excluded. Approval needs `in_review`, analysis present, current revision, at least one required check, target coverage, complete affected coverage and every required check passed. A displayed 100% can still lack coverage or be stale.

## Testing and reliability

**Last attributable run.** The user-reported Mac run recorded in Phase 6A passed 48 backend tests in five files and 15 frontend tests in two files, ESLint without errors and a 1.22-second production build. The earlier listener `EPERM` prevented environment setup. A MongoMemoryServer version mismatch and localStorage path warning were non-blocking on that Mac run. The bundle warning above 500 KB concerns payload size. None explains H1. The current seven test files contain the same 63 declarations, which does not certify a subsequent run.

| Assertions inspected | What they establish |
|---|---|
| `server/tests/coreLogic.test.js` (11) | Direction, shortest paths, cycles, ordering, checklist merging, zero checks, optional checks, stale 100% and missing coverage at 100%. |
| `server/tests/workflow.test.js` (3) | TalentHub yields two direct and two indirect dependents and five requirements. Reanalysis adds zero duplicates. Pending approval returns 409, forged status returns 400, valid approval records a timestamp, subsequent writes fail. Graph edits trigger stale rejection and resets. |
| `server/tests/models.test.js` (17), `api.test.js` (11), `health.test.js` (6) | Indexes, embedded validation, seed repeatability, input errors, cross-project relationships, deletion guards, dashboard and health/error behavior. The DB harness supports isolated MongoDB and synchronizes indexes. |
| `client/src/tests/App.test.jsx` (4), `workflows.test.jsx` (11) | Form submission, retry, navigation, disabled approval, delayed refresh, 300 ms search and readiness reuse. A changed row goes from 50% to 100% with a second GET while its neighbor stays at one GET. A refresh to 33% proves completion before checking saved, dirty and untouched rows. API mocks cannot establish deployed connectivity. |

**Priority gaps.** First add H1 and H2 regressions with database assertions after each competing write. Then exercise graph-write failure before revision increment, a failed readiness refetch, and Service Catalog search while a response is deliberately pending. Existing change-list mocks resolve immediately. For Phase 8, verify production origin configuration, a refreshed deep link, persisted data after reconnect, graph rendering and the blocked-to-approved workflow through a real browser and isolated database. Record the SHA, commands, exit results and any warnings in the QA report.

## Provisional assessment

Points are already weighted. These are evidence-based review estimates, not an official grade. Missing evidence reduces demonstrable credit without implying work was never performed.

| Criterion | Weight | Points | Basis |
|---|---:|---:|---|
| Technical implementation | 25 | 20 | Functional MERN layers, revisioned graph and gates. H1, H2 and draft contract differences limit confidence. |
| Code quality and maintainability | 20 | 16 | Small pure services, shared UI, structured validation. Invalidation policy spans functions and list loading is duplicated. |
| Problem-solving abilities | 15 | 13 | Correct traversal direction, cycle distinction, deterministic paths and coverage gates. Evidence lifecycle edge case remains. |
| AI tool usage | 15 | 4 | Review artifacts and documented regressions support limited credit. The dedicated five-activity log remains a template. |
| Application functionality and testing | 10 | 7 | Substantial integration and UI assertions plus earlier local results. Phase 7 and deployment evidence remain unverified. |
| GitHub repository and documentation | 10 | 4 | Useful API, architecture, test and review material. Untracked implementation, empty local workflow directory and stale blueprint reduce reproducibility. |
| Independent understanding | 5 | 3 | Algorithm explanations and tests support partial credit. Individual understanding needs live explanation. This review is not evidence of the candidate’s authorship. |
| **Total** | **100** | **67** | **Provisional. Deployment depends on release gates, not the numerical score.** |

## Ten technical interview questions

1. How does `analyzeDependencyImpact` turn UI → API → DB into a path explaining a DB change?
2. Why does `detectCycle` need active and completed nodes when BFS already tracks visits?
3. How do sorting and path reconstruction affect the complexity of a chain versus a diamond?
4. Which service edits advance `graphRevision`, and why can an unrelated edge invalidate a snapshot?
5. What happens to `revisionChanged` after a type edit clears the snapshot, and how would you preserve same-input idempotence?
6. How can the percentage reach 100% while `readyForApproval` is false? Give two tested examples.
7. Which competing writes does the `updatedAt` predicate protect against, and which can still succeed?
8. How do the readiness cache keys distinguish an unchanged row from a changed row with the same ID?
9. Why does the checklist regression wait for 33% before checking the sibling draft and Save buttons?
10. What can Supertest with MongoMemoryServer establish that mocked React tests cannot, and what still needs a deployed browser check?

## Phase 8 decision

**Hold release.** Fix and regression-test H1, demonstrate that H2 cannot invalidate an approval under the intended concurrency model, and prepare the complete release commit. Verify it in isolation with both suites, lint and production build. Reconcile the missing Phase 7 evidence and draft scope differences. Proceed first to an access-restricted assessment environment and capture the smoke checks above. Public, unrestricted deployment remains inappropriate for this workspace model.
