# ChangeLens — Implementation Plan & 72-Hour Schedule

**Document Version:** 1.0 (Phase 0 Blueprint)

This schedule preserves the original plan, including its proposed hosting providers. The deployed app uses Vercel, Railway, and Atlas. See the [deployment guide](DEPLOYMENT.md) and [assessment checklist](ASSESSMENT_CHECKLIST.md).

**Assessment Window:** 72 Hours total (including planning, coding, testing, deployment, Code0 documentation, and submission audit).  
**Contingency Buffer:** 6 hours reserved at the end (Hours 66–72).

---

## 1. Phase-Wise Roadmap

### Phase 0 — Requirements, Scope & Blueprint (Hours 0–3)
- **Deliverables:**
  - `docs/PROJECT_REQUIREMENTS.md`
  - `docs/ARCHITECTURE.md`
  - `docs/IMPLEMENTATION_PLAN.md`
  - `docs/TEST_PLAN.md`
  - `docs/CODE0_USAGE.md`
  - `docs/UI_BLUEPRINT.md`
- **Dependencies:** None.
- **Acceptance Criteria:** All 6 planning documents created, internally consistent, covering every assessment requirement with zero application code written.

---

### Phase 1 — Monorepo Scaffold, Tooling & Database Connectivity (Hours 3–8)
- **Tasks:**
  1. Initialize root `package.json`, `.gitignore`, `.prettierrc`, ESLint flat config, and `server/` + `client/` workspaces/packages.
  2. Configure `server/` with Express (ESM), Mongoose, Zod, dotenv, cors, Vitest, Supertest.
  3. Configure `client/` with Vite + React, Tailwind CSS, React Router, React Flow (`@xyflow/react`), Axios, Vitest, React Testing Library.
  4. Provision MongoDB Atlas databases (`changelens_dev`, `changelens_test`) and populate `.env.example` files.
  5. Implement `GET /api/health`, `env.js`, `db.js`, `AppError.js`, `response.js`, `validate.js`, `errorHandler.js`, `notFound.js`.
  6. Build minimal frontend `AppShell` (Sidebar, TopBar, routes placeholder) and wire API health check indicator.
  7. Add `.github/workflows/ci.yml` skeleton (lint + build + tests).
  8. **Code0 Activity 1:** Architecture & codebase exploration review.
- **Dependencies:** Phase 0 complete.
- **Acceptance Criteria:**
  - `server` connects to MongoDB Atlas and returns `200` on `GET /api/health`.
  - `client` dev server loads clean Tailwind-styled shell without console errors.
  - ESLint and Prettier pass cleanly.

---

### Phase 2 — Core Data Models & CRUD APIs (Hours 8–20)
- **Tasks:**
  1. Implement Mongoose models + indexes: `Project`, `Service`, `Dependency`, `ChangeRequest`.
  2. Implement Zod validators for params, query filters, and request bodies.
  3. Implement services, controllers, and routes for:
     - Projects (`GET`, `POST`, `PATCH`, `DELETE`, safe delete).
     - Services (`GET`, `POST`, `PATCH`, `DELETE`, same-project & safe-delete checks).
     - Dependencies (`GET`, `GET /graph`, `POST`, `DELETE`, self-dep, duplicate, same-project guards, `graphUpdatedAt` bump).
     - Change Requests (`GET`, `POST`, `GET /:id`, `PATCH`, `PATCH /status`, safe `DELETE`, initial activity log).
  4. Implement `dashboard.service.js` (`GET /projects/:projectId/dashboard`).
  5. Write API + isolated DB integration tests for Projects, Services, Dependencies, Change Requests.
  6. **Code0 Activity 2:** API and database integration review.
- **Dependencies:** Phase 1 complete.
- **Acceptance Criteria:**
  - All CRUD endpoints return proper envelopes and status codes (`200`, `201`, `400`, `404`, `409`).
  - Unique constraints and cross-project guards verified by automated tests against `changelens_test`.

---

### Phase 3 — Core Engineering Logic (Hours 20–32)
- **Tasks:**
  1. Implement pure `impactAnalysis.service.js`:
     - Reverse-dependency adjacency map (`A -> B` means `A depends on B`).
     - 3-color DFS cycle detection (`hasCycle`).
     - BFS traversal with `visited` Set, shortest hop distances, `parentMap` path reconstruction, deterministic impact-level matrix, sorting, and disclaimer.
  2. Implement pure `validationGenerator.service.js` with tailored manual check templates by `changeType` and `service.type` + idempotent merge helper.
  3. Implement pure `releaseReadiness.service.js`:
     - Exact readiness percentage formula.
     - All 6 approval gates (including stale snapshot detection and empty-checklist rejection).
     - Per-service coverage breakdown.
  4. Wire endpoints:
     - `POST /analyze`, `GET /impact`
     - `POST /validation-checks/generate`, `POST /validation-checks`, `PATCH /validation-checks/:checkId`, `DELETE /validation-checks/:checkId`
     - `GET /readiness`, `POST /approve`, `POST /block`, `GET /activity`
  5. Enforce strict status transition state machine and read-only lock on `Approved`/`Cancelled`.
  6. Create demo seed script (`server/src/scripts/seed.js`) modeling a realistic microservice + cyclic example topology.
  7. Write thorough Vitest unit + API integration tests covering linear chains, diamonds, cycles, disconnected graphs, empty checklists, partial coverage, stale snapshots, and invalid approvals.
  8. **Code0 Activity 3:** Dependency algorithm and edge-case analysis.
- **Dependencies:** Phase 2 complete.
- **Acceptance Criteria:**
  - 100% of graph, validation generator, and readiness gate unit tests pass.
  - Backend strictly rejects approval when any of the 6 gates fail (tested via Supertest).

---

### Phase 4 — Frontend Screens & User Workflows (Hours 32–50)
- **Tasks:**
  1. Build API client modules (`httpClient.js`, `projectsApi.js`, `servicesApi.js`, `dependenciesApi.js`, `changeRequestsApi.js`), `ProjectContext`, `ToastContext`.
  2. Build shared UI primitives (`Button`, `Card`, `Badge`, `Modal`, `ConfirmDialog`, `EmptyState`, `ErrorBanner`, `SkeletonTable`, `Input`, `Select`, `Textarea`).
  3. Implement screens in workflow order:
     - **Projects** (list, create, edit, archive, safe delete error handling) — Hours 34–36
     - **Service Catalog** (table, filters, create/edit modal, safe delete feedback) — Hours 36–39
     - **Dependency Graph** (React Flow custom `ServiceNode`, `graphLayout.js`, legend, cycle banner, Add/Delete edge side panel) — Hours 39–43
     - **Change Requests** (list, filters, create modal) — Hours 43–45
     - **Change Details & Impact Analysis** (persistent layout header, stale banner, run analysis, summary cards, mini impact graph, affected services table, activity timeline) — Hours 45–47
     - **Validation Checklist** (manual disclaimer, generate checks, custom check modal, outcome updates, grouped cards) — Hours 47–48.5
     - **Release Readiness & Dashboard** (readiness score/formula, 6-gate table, service coverage, approve/block/cancel actions, dashboard KPIs + recent activity) — Hours 48.5–50
  4. Ensure loading, empty, error, validation, and locked states on every screen.
  5. Write React Testing Library tests for key forms, error states, and checklist/readiness rendering.
  6. **Code0 Activity 4:** Full-stack debugging and refactoring.
- **Dependencies:** Phase 3 API contract frozen and passing tests.
- **Acceptance Criteria:**
  - Complete end-to-end user journey works smoothly via UI against live backend.
  - Responsive layout checked at desktop (`1440px`), laptop (`1280px`), tablet (`768px`), and mobile (`375px`).

---

### Phase 5 — Verification, QA Hardening & Code0 Review (Hours 50–58)
- **Tasks:**
  1. Run full automated suite (`lint`, server unit + integration tests, client tests, production Vite build).
  2. Manually execute the end-to-end scenarios defined in `docs/TEST_PLAN.md` (including circular graph, stale snapshot, safe delete, empty checklist rejection).
  3. Export and verify Postman collection (`docs/postman/changelens.postman_collection.json`).
  4. Fix any UI bugs, edge cases, or accessibility issues discovered during QA.
  5. **Code0 Activity 5:** Test coverage and implementation review.
  6. Update `docs/CODE0_USAGE.md` with **only actual** verified interactions, outcomes, and commit references.
- **Dependencies:** Phase 4 complete.
- **Acceptance Criteria:**
  - Zero failing tests, zero ESLint errors, clean console in browser.
  - All 5 Code0 evidence templates genuinely completed.

---

### Phase 6 — Deployment, Documentation & Final Packaging (Hours 58–66)
- **Tasks:**
  1. Deploy backend to **Render** (configure env vars: `MONGODB_URI`, `CLIENT_URL`, `NODE_ENV=production`).
  2. Deploy frontend to **Vercel** (configure `VITE_API_BASE_URL` pointing to Render API + SPA rewrite rule `vercel.json`).
  3. Seed realistic demo project in production Atlas database (optional clean sample data so reviewers immediately see an informative dashboard & graph).
  4. Smoke-test deployed live application end-to-end (CORS, refresh on deep routes, graph rendering, impact analysis, approval gate).
  5. Capture real screenshots of key screens into `docs/screenshots/`.
  6. Write comprehensive root `README.md` (problem statement, features, architecture, setup, env vars, API overview, screenshots, live links, test commands, limitations, Code0 summary).
  7. Verify GitHub Actions CI passes on `main`.
- **Dependencies:** Phase 5 complete.
- **Acceptance Criteria:**
  - Public GitHub repository accessible, CI green.
  - Live Vercel + Render + Atlas URLs responsive and verified.
  - README complete with zero broken links or placeholder screenshots.

---

### Contingency Buffer (Hours 66–72)
- Dedicated 6-hour reserve for:
  - Render cold-start/build troubleshooting or CORS misconfiguration.
  - Vercel SPA routing or React Flow CSS quirks in production builds.
  - Minor UX polish, typo fixes, screenshot retakes, and final self-audit against the assessment checklist.
- **No new features** started during this buffer.

---

## 2. Visual 72-Hour Timeline

```mermaid
flowchart LR
    P0["Phase 0: Planning\n(H0–H3)"] --> P1["Phase 1: Scaffold & DB\n(H3–H8)"]
    P1 --> P2["Phase 2: Core CRUD APIs\n(H8–H20)"]
    P2 --> P3["Phase 3: Impact & Readiness Engine\n(H20–H32)"]
    P3 --> P4["Phase 4: React Frontend & Graph\n(H32–H50)"]
    P4 --> P5["Phase 5: QA, Postman & Code0 Review\n(H50–H58)"]
    P5 --> P6["Phase 6: Deploy & README\n(H58–H66)"]
    P6 --> BUF["Contingency Buffer\n(H66–H72)"]
```

---

## 3. Task Dependencies & Critical Path

**Critical Path:**
`Phase 0 → Repo/Atlas Setup → Models & Core CRUD → BFS Impact & Readiness Engine → Graph & Change Request UI → E2E Verification → Render/Vercel Deploy → README & Submission`

**Parallelizable Tasks (if moving quickly):**
- While writing `server` unit tests in Phase 3, prepare `client` UI primitive components (`Button`, `Modal`, `Badge`).
- Update Postman collection incrementally as each backend module completes in Phases 2–3.
- Log each Code0 evidence entry immediately after finishing the corresponding development activity rather than reconstructing from memory at Hour 55.

---

## 4. Risk Register & Mitigation

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| **React Flow layout overlap or rendering issues** | Medium | Medium | Implement simple deterministic layered layout (`graphLayout.js`) grouped by service type; verify early at Hour 39 with 8–10 nodes including cycles. |
| **MongoDB Atlas / Render CORS or IP whitelist failures** | Medium | High | Configure Atlas network access and Render env vars cleanly; test deployed API early before final polish; preserve 6-hour buffer. |
| **Scope creep (auth, dark mode, export)** | High | High | Freeze MVP strictly at the 9 modules in `PROJECT_REQUIREMENTS.md`. Defer all optional features until Phase 6 passes. |
| **Flaky DB integration tests due to shared state** | Medium | Medium | Use dedicated `changelens_test` DB with explicit `deleteMany({})` reset in `beforeEach` and run integration test files sequentially if needed (`singleFork`). |
| **Incorrect cycle vs. diamond DAG handling** | Medium | High | Separate BFS reachability (`visited` Set) from 3-color DFS cycle detection; write explicit unit tests for both topologies. |
| **Forgetting Code0 evidence until deadline** | Medium | Medium | Embed one Code0 checkpoint inside Phases 1, 2, 3, 4, and 5; capture real screenshots and commit SHAs immediately. |
| **Time lost on UI polish over engineering rigor** | Low | Medium | Use clean Tailwind utility classes + minimal slate/indigo tokens from `UI_BLUEPRINT.md`; avoid custom CSS animations. |

---

## 5. Stop Condition for Optional Enhancements

Optional items (**authentication, dark mode, advanced filtering, data export**) may **only** be considered if **all** of the following are true before Hour 60:
1. All mandatory MVP modules A–I are complete and manually verified.
2. All unit, API integration, and frontend tests pass in CI.
3. Both Vercel and Render deployments are live and smoke-tested.
4. All 5 Code0 evidence entries are documented.
