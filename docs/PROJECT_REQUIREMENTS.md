# ChangeLens — Project Requirements

**Document Version:** 1.0 (Phase 0 Blueprint)  
**Status:** Historical Phase 0 scope. Use the [assessment checklist](ASSESSMENT_CHECKLIST.md) for recruitment requirements and current evidence. The [deployed architecture](ARCHITECTURE.md) supersedes the early hosting and implementation proposals below.

**Project Name:** ChangeLens — Dependency-Aware Software Change Impact & Validation Platform  
**Assessment Context:** Frigga Cloud Labs — Software Developer Intern Technical Assessment (72-hour window)

---

## 1. Problem Statement

When software engineering teams modify a service, API endpoint, database schema, or infrastructure component, the blast radius is often invisible until something breaks in staging or production. Small teams frequently rely on informal tribal knowledge, outdated wiki diagrams, or ad-hoc chat messages to answer three critical release questions:

1. **What else depends on the component we are changing?**
2. **Which manual or functional validations must be performed before shipping?**
3. **Is this change actually ready to approve for release, based on completed evidence?**

Existing enterprise tools either require heavy automated code-indexing pipelines, paid cloud observability subscriptions, or complex Git integrations. **ChangeLens** solves this problem as a lightweight, standalone MERN-stack engineering tool where teams explicitly model their service topology, execute deterministic dependency-aware impact analysis, manage manual validation checklists, and enforce evidence-backed release readiness gates.

> **Important Distinction:** ChangeLens is an original standalone product focused on change impact modeling and release validation. It does **not** recreate Frigga Cloud Labs' Code0 product, does **not** claim to automatically execute software tests, and clearly frames graph traversal output as **potential impact**, never confirmed failure.

---

## 2. Project Objectives

1. **Model Software Topology Clearly:** Provide a structured catalog of projects, services, and directed dependencies (`A -> B` means service `A` depends on service `B`).
2. **Compute Deterministic Impact Snapshots:** Implement a Breadth-First Search (BFS) reverse-dependency traversal algorithm (`O(V + E)` graph traversal) that finds direct and indirect dependents, records dependency paths, prevents duplicates, and handles circular dependencies safely.
3. **Bridge Impact Analysis to Validation:** Generate context-aware **manual** validation checklist templates for the target service and every potentially affected service, while supporting custom checks with expected/actual outcomes.
4. **Enforce Release Readiness Rigor:** Implement a backend-enforced release readiness engine with explicit coverage checks, mandatory pass rules, empty-checklist rejection, and a strict change-request status state machine.
5. **Maintain Lightweight Auditability:** Persist timestamped activity history and immutable-feeling impact snapshots inside change requests so decisions remain explainable.
6. **Demonstrate Production-Grade Engineering:** Deliver clean modular architecture, Zod validation, centralized error handling, automated tests across unit/API/frontend layers, CI checks, live deployment, and transparent documentation.

---

## 3. Target Users & Primary Persona

- **Software Developer / Engineer:** Registers services, maintains dependencies, creates change requests, runs impact analysis, records validation check outcomes.
- **Tech Lead / Release Reviewer:** Reviews affected service graphs, verifies validation coverage and test evidence, approves or blocks change requests based on readiness metrics.
- **QA / Manual Tester:** Works through generated and custom validation checklists, logs expected vs. actual outcomes, marks items as `Pending`, `Passed`, or `Failed`.

*(Note: Full role-based authentication is out of MVP scope; the single-workspace collaboration model keeps the 72-hour build focused on core domain logic.)*

---

## 4. Functional Requirements

### Module A — Project Management
| ID | Requirement | Priority |
|---|---|---|
| FR-A1 | Create a project with name, description, and status (`Active` / `Archived`). | Must |
| FR-A2 | List all projects with summary counts (services, dependencies, active change requests). | Must |
| FR-A3 | View detailed project overview including project-level statistics. | Must |
| FR-A4 | Update project name, description, and status. | Must |
| FR-A5 | Prevent duplicate project names (case-insensitive normalization). | Must |
| FR-A6 | Safely delete a project only when it contains no services (otherwise return `409 Conflict`). | Must |

### Module B — Service Catalog
| ID | Requirement | Priority |
|---|---|---|
| FR-B1 | Register a service associated with a project, including `name`, `description`, `type`, and `criticality`. | Must |
| FR-B2 | Support exact service types: `Frontend`, `Backend/API`, `Database`, `External Service`, `Infrastructure`. | Must |
| FR-B3 | Support criticality levels: `Low`, `Medium`, `High`, `Critical`. | Must |
| FR-B4 | List services within a project with basic filtering by type and criticality (search by name). | Must |
| FR-B5 | Edit existing service metadata. | Must |
| FR-B6 | Prevent duplicate service names within the same project (allow same name across different projects). | Must |
| FR-B7 | Enforce safe deletion: block deleting a service referenced by dependencies or change requests (`409 Conflict`) and report blocking references. | Must |

### Module C — Dependency Mapping
| ID | Requirement | Priority |
|---|---|---|
| FR-C1 | Create directed dependencies `A -> B`, explicitly meaning **service A depends on service B**. | Must |
| FR-C2 | Render interactive directed dependency graph per project using React Flow (zoom, pan, node selection, clear direction arrows and legend). | Must |
| FR-C3 | Prevent duplicate `(projectId, sourceServiceId, targetServiceId)` dependencies (API + MongoDB unique index). | Must |
| FR-C4 | Prevent self-dependencies (`sourceServiceId === targetServiceId`). | Must |
| FR-C5 | Enforce same-project membership: both services must exist and belong to the target project. | Must |
| FR-C6 | Support deleting a dependency edge. | Must |
| FR-C7 | Allow circular dependencies to be stored (real-world systems contain cycles), detect them during graph analysis, and traverse them safely without infinite loops. | Must |

### Module D — Change Request Management
| ID | Requirement | Priority |
|---|---|---|
| FR-D1 | Create a change request linked to a project and a valid target service within that project. | Must |
| FR-D2 | Store `title`, `description`, `targetServiceId`, `changeType`, `priority`, `status`, and `createdAt`/`updatedAt`. | Must |
| FR-D3 | Support exact change types: `API modification`, `Database schema change`, `Feature enhancement`, `Bug fix`, `Configuration change`. | Must |
| FR-D4 | Support priorities: `Low`, `Medium`, `High`, `Critical`. | Must |
| FR-D5 | List change requests for a project with status/priority indicators and filter controls. | Must |
| FR-D6 | View change request detail with target service metadata, impact snapshot, validation checklist, readiness summary, and activity timeline. | Must |
| FR-D7 | Enforce valid status transitions server-side (detailed in `docs/ARCHITECTURE.md`). | Must |
| FR-D8 | Lock edits to impact/validation once a change request is `Approved` or `Cancelled` to preserve decision integrity. | Must |

### Module E — Impact Analysis Engine
| ID | Requirement | Priority |
|---|---|---|
| FR-E1 | Traverse the **reverse-dependency graph** starting from `targetServiceId` using Breadth-First Search (BFS). | Must |
| FR-E2 | Identify **direct dependents** (shortest distance = 1) and **indirect dependents** (shortest distance >= 2). | Must |
| FR-E3 | Compute and return dependency path (ordered list of services from affected dependent to target, or target to dependent — standardized as `[Target -> ... -> Affected]` or `[Affected -> ... -> Target]`; standardized explicitly as `[Affected, ..., Target]` matching `A depends on B` edge reading). | Must |
| FR-E4 | Assign a deterministic `impactLevel` (`Low`, `Medium`, `High`, `Critical`) based on distance and service criticality. | Must |
| FR-E5 | Guarantee zero duplicate affected services using a `visited` Set. | Must |
| FR-E6 | Detect and flag circular dependencies safely without infinite traversal (`hasCycle` flag using 3-color DFS on the project graph, distinguishing cycles from diamond DAGs). | Must |
| FR-E7 | Persist an impact analysis snapshot on the change request (`analyzedAt`, counts, affected service snapshots, target snapshot). | Must |
| FR-E8 | Detect stale snapshots when dependencies change after the last analysis (`graphUpdatedAt > analyzedAt`). | Must |
| FR-E9 | Display an explicit UI/API disclaimer clarifying that results indicate **potential impact**, not confirmed failures. | Must |
| FR-E10 | Maintain `O(V + E)` graph traversal time complexity (see complexity note on path materialization in `docs/ARCHITECTURE.md`). | Must |

### Module F — Validation Checklist
| ID | Requirement | Priority |
|---|---|---|
| FR-F1 | Generate suggested **manual** validation checks tailored by `changeType` and `serviceType` for the target service and all potentially affected services. | Must |
| FR-F2 | Prevent duplicating identical suggested checks if generation is triggered multiple times (idempotent merge). | Must |
| FR-F3 | Allow users to add custom validation checks linked to the target service or an affected service (marked `isRequired` true/false). | Must |
| FR-F4 | Allow users to record and update `expectedOutcome`, `actualOutcome`, and `status` (`Pending`, `Passed`, `Failed`). | Must |
| FR-F5 | Allow deleting checks (while change request is not `Approved` or `Cancelled`). | Must |
| FR-F6 | Explicitly label checks as **manual validation checks**, never automated executed tests. | Must |

### Module G — Release Readiness Engine
| ID | Requirement | Priority |
|---|---|---|
| FR-G1 | Calculate readiness strictly as: `(Required checks passed / Total required checks) × 100` (returns `0` when total required checks = `0`). | Must |
| FR-G2 | Evaluate and return structured gate checks: `impactAnalysisCompleted`, `impactSnapshotFresh`, `hasRequiredChecks`, `targetServiceCovered`, `allAffectedServicesCovered`, `allRequiredChecksPassed`. | Must |
| FR-G3 | Permit backend approval (`POST /approve`) **only** when every gate passes. Return `409 Conflict` / `422 Unprocessable Entity` with exact blocking reasons otherwise. | Must |
| FR-G4 | Reject approval when the validation checklist is empty or contains zero required checks. | Must |
| FR-G5 | Reject approval if the target service or any affected service lacks at least one required check. | Must |
| FR-G6 | Reject approval if any required check is `Pending` or `Failed`. | Must |
| FR-G7 | Support explicitly blocking a change request with a reason (`POST /block`). | Must |

### Module H — Dashboard
| ID | Requirement | Priority |
|---|---|---|
| FR-H1 | Display project-level KPI metrics: total services, total dependencies, active change requests, potentially impacted services (unique across active change requests), validation progress (%), approved changes, blocked changes. | Must |
| FR-H2 | Display recent timestamped activity across the selected project's change requests. | Must |
| FR-H3 | Provide quick navigation links to key workflows (Create Change Request, View Graph, Review Blocked Changes). | Must |

### Module I — Activity History
| ID | Requirement | Priority |
|---|---|---|
| FR-I1 | Record timestamped entries for: change request creation, metadata updates, impact analysis runs, validation check generation/creation/updates/deletion, approval decisions, blocking decisions, and status transitions. | Must |
| FR-I2 | Display activity entries chronologically (newest first) on the Change Request detail view and aggregated in the Dashboard recent activity feed. | Must |

---

## 5. Non-Functional Requirements

| Category | Requirement |
|---|---|
| **Performance** | BFS reverse-dependency traversal executes in `O(V + E)` time; typical project graphs (< 200 services, < 500 edges) analyze in < 100 ms server-side. |
| **Reliability & Integrity** | Unique MongoDB indexes enforce project/service name uniqueness and prevent duplicate dependencies at the database layer. Same-project checks prevent cross-project data corruption. |
| **Security & Input Hygiene** | Zod validates all request bodies, params, and query strings. MongoDB ObjectId format is validated prior to querying. CORS restricts origins to configured frontend URL(s). Secrets stay in environment variables (`.env`, never committed). |
| **Maintainability** | Clear separation of concerns: Routes → Controllers → Services → Models; Frontend Pages → Components → Hooks → API Services. Zero business logic inside Express route handlers or React JSX. |
| **Usability & Accessibility** | Minimal, high-contrast developer-tool palette (white, slate, indigo). Clear form labels, inline validation errors, keyboard-navigable controls, ARIA attributes on modals/status badges, responsive desktop/tablet/mobile layouts. |
| **Observability** | Consistent JSON error envelope, structured server error logging middleware, and `GET /api/health` readiness endpoint (checks DB connection state). |
| **Testability** | Pure business logic modules (`impactAnalysisService`, `releaseReadinessService`, `validationGeneratorService`) are decoupled from HTTP/DB concerns for fast unit testing. |
| **Portability** | Clean monorepo setup runnable locally with Node.js + `.env.example` and deployable on Vercel, Render, and MongoDB Atlas free tiers. |

---

## 6. Core User Workflows

### Workflow 1 — Set Up a Project Topology
1. User creates a new project (e.g., *Payments Platform*).
2. User registers services across layers (`Web Checkout` [Frontend], `Orders API` [Backend/API], `Payments API` [Backend/API], `Billing DB` [Database], `Stripe Gateway` [External Service]).
3. User defines directed dependencies (`Web Checkout -> Orders API`, `Orders API -> Payments API`, `Payments API -> Billing DB`, `Payments API -> Stripe Gateway`).
4. User inspects the interactive React Flow dependency graph to confirm directionality and verify there are no missing or erroneous edges.

### Workflow 2 — Create Change Request & Analyze Blast Radius
1. User creates a change request targeting `Payments API` (`Database schema change` or `API modification`, priority `High`).
2. Status starts as `Draft`.
3. User clicks **Run Impact Analysis**.
4. Backend runs BFS on the reverse-dependency graph starting from `Payments API`:
   - `Orders API` is identified as a **Direct Dependent** (distance 1, path: `Orders API -> Payments API`).
   - `Web Checkout` is identified as an **Indirect Dependent** (distance 2, path: `Web Checkout -> Orders API -> Payments API`).
5. System persists the snapshot, records an `IMPACT_ANALYZED` activity event, transitions status to `Impact Analyzed`, and displays the disclaimer that impact is **potential**.

### Workflow 3 — Validate & Decide Release Readiness
1. User clicks **Generate Validation Checklist**.
2. Backend populates tailored manual checks for `Payments API` (Target), `Orders API` (Direct Dependent), and `Web Checkout` (Indirect Dependent). Status transitions to `In Validation`.
3. User adds an optional custom check if needed.
4. User/QA updates each check with expected/actual outcomes and marks them `Passed` or `Failed`.
5. Release Readiness panel live-updates the percentage and gate statuses:
   - If a required check is `Pending` or `Failed` (or if an affected service lacks a required check), **Approve** stays disabled server-side and client-side with clear blocking reasons.
   - If a user marks a check `Failed`, they may click **Block Change** with a reason.
   - Once all gates pass (100% required checks passed, fresh impact snapshot, full coverage), the reviewer clicks **Approve Release**. Status transitions to `Approved` and locks further edits.

### Workflow 4 — Graph Change After Analysis (Stale Snapshot Guard)
1. After running impact analysis on a change request, someone adds a new dependency (`Admin Dashboard -> Payments API`).
2. `project.graphUpdatedAt` advances past `changeRequest.impactAnalysis.analyzedAt`.
3. UI surfaces a stale-snapshot warning banner on the change request and readiness panel.
4. Backend blocks approval until the user re-runs impact analysis, generates/adds required checks for `Admin Dashboard`, and passes them.

---

## 7. Scope Control

### Mandatory MVP (Must Ship in 72 Hours)
- Project Management (CRUD + stats)
- Service Catalog (CRUD + safe delete + filters)
- Dependency Mapping (CRUD + React Flow graph + integrity checks + cycle handling)
- Change Request Management (CRUD + status state machine)
- BFS Reverse-Dependency Impact Analysis (`O(V + E)` traversal + snapshots + stale detection)
- Validation Checklist (suggested generator + custom checks + manual outcomes)
- Release Readiness Engine (exact formula + coverage gates + backend approval enforcement)
- Dashboard (KPI metrics + recent activity)
- Activity History (timestamped log per change request + project rollup)
- Zod validation, centralized error handling, automated tests, CI, deployment, README, and Code0 log

### Optional Enhancements (Only If Time Permits After MVP Is Tested & Deployed)
- Lightweight JWT authentication / basic user attribution
- Dark mode toggle
- Advanced multi-facet filtering & sorting on tables
- JSON / CSV export of impact analysis report and checklist

### Explicitly Excluded (Out of Scope)
- Automatic source code indexing or AST parsing
- Real-time cloud infrastructure monitoring / APM integrations
- GitHub repository webhooks or PR synchronization
- Enterprise multi-tenancy or RBAC permission matrices
- Paid LLM / AI APIs for generating checklists or summaries
- Complex infrastructure orchestration (Kubernetes/Terraform control)
- Recreating Frigga Cloud Labs' Code0 product

---

## 8. Assessment Requirement Mapping

| Assessment Requirement | Weight | Planned response |
|---|---|---|
| Technical implementation (MERN, REST, MongoDB, validation, error handling) | 25% | Full MERN monorepo, RESTful `/api` endpoints, Mongoose schemas + unique indexes, Zod validation, centralized error handler, BFS graph algorithm, readiness gate engine. |
| Code quality & maintainability | 20% | Layered architecture (routes/controllers/services/models), pure domain services, reusable React components, ESLint and Prettier as planned quality checks. |
| Problem-solving abilities | 15% | Reverse-dependency BFS, 3-color DFS cycle detection vs. diamond DAG distinction, stale-snapshot detection, idempotent checklist generation, deterministic release readiness gates. |
| AI tool usage (Code0 across 3–5 activities) | 15% | Five activities and their verification scope are recorded in the [Code0 evidence log](CODE0_USAGE.md). |
| Functionality & testing | 10% | Vitest unit tests, Supertest API + isolated test DB integration tests, React Testing Library component/form tests, Postman collection, GitHub Actions CI. |
| GitHub repository & documentation | 10% | Public monorepo, clean commit history, comprehensive README with architecture/setup/screenshots/links, complete `docs/` planning suite. |
| Independent understanding | 5% | All AI-assisted code reviewed, verified against edge cases, explained clearly in docs and code comments (including trade-offs & limitations). |

---

## 9. Assumptions & Known Limitations (Planned)

### Key Assumptions
1. Single collaborative engineering team per ChangeLens deployment (no multi-tenant isolation required in MVP).
2. Dependency topology is maintained manually by engineers (accuracy of impact analysis depends on accuracy of registered dependencies).
3. Validation checks are human-executed manual verifications, not automated CI test runners.
4. MongoDB Atlas free tier (M0) provides adequate throughput and storage for assessment datasets.
5. `changelens_test` (separate Atlas database) or a dedicated local MongoDB instance is available for isolated test execution.

### Known Limitations to Document in Final README
1. **No Authentication / Attribution:** Without optional auth, actions are unauthenticated and cannot enforce reviewer separation of duties.
2. **Manual Topology Entry:** Undocumented runtime dependencies (e.g., hidden environment variables or dynamic queues) will not appear in impact snapshots unless explicitly registered.
3. **Embedded Document Growth:** Embedding `validationChecks` and `activityHistory` in `ChangeRequest` keeps writes atomic and queries simple, but very long-lived change requests would eventually need sub-collection pagination to stay well below MongoDB's 16 MB BSON limit.
4. **No Automated Test Execution:** Checklist pass/fail results rely on honest user reporting.
5. **No Optimistic Concurrency Control (in MVP):** Simultaneous edits by two browser tabs to the same change request use last-write-wins semantics (mitigable later with Mongoose `__v` version checks).
6. **Worst-Case Path Array Size:** While BFS traversal is `O(V + E)`, storing full `dependencyPath` arrays for every affected node can reach `O(V × D)` space in deep dense graphs.
