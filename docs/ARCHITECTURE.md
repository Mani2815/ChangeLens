# ChangeLens — System Architecture & Technical Specification

**Document Version:** 1.0 (Phase 0 Blueprint)

This planning snapshot preserves the original design. The [README architecture](../README.md#stack-and-architecture), [API reference](API.md), and [Core Logic](CORE_LOGIC.md) describe the current implementation.

**Stack:** MERN (MongoDB Atlas, Express.js, React + Vite, Node.js — JavaScript ESM)

---

## 1. High-Level System Architecture

ChangeLens follows a clean three-tier client–server architecture within a single monorepo (`changelens/`), using strict layered separation on both frontend and backend so core engineering algorithms remain isolated, testable, and free from HTTP/database coupling.

```mermaid
flowchart LR
    subgraph User["User Browser"]
        UI["React 18 + Vite SPA\n(Tailwind CSS, React Router, React Flow)"]
    end

    subgraph Hosting["Deployment Platform"]
        Vercel["Vercel\n(Static Frontend Hosting)"]
        Render["Render\n(Node.js + Express REST API)"]
        Atlas[("MongoDB Atlas\n(Primary & Test Databases)")]
    end

    subgraph ServerLayers["Express Backend Architecture (/api)"]
        MW["Middleware\n(CORS, Zod Validation, Error Handler)"]
        Routes["Routes & Controllers"]
        Services["Domain Services\n(Impact BFS, Cycle Detection,\nChecklist Generator, Readiness Engine)"]
        Models["Mongoose Models\n(Project, Service, Dependency, ChangeRequest)"]
    end

    UI <-->|HTTPS JSON / Axios| Render
    Vercel -. serves .-> UI
    Render --> MW --> Routes --> Services --> Models
    Models <-->|Mongoose ODM / TLS| Atlas
```

### Request Lifecycle (Backend)
1. **HTTP Middleware:** `cors` (allowlist via `CLIENT_URL`), `express.json()` with size limit (`1mb`), lightweight request logger.
2. **Route & Validator:** `validate({ params, query, body })` executes Zod schema; rejects malformed input or invalid ObjectIds with `400 Bad Request` and structured field-level `details`.
3. **Controller:** Thin async wrapper calling the relevant domain service and returning standardized `{ success: true, data, meta? }` envelopes.
4. **Domain Service:** Enforces business invariants (same-project references, safe delete checks, state machine transitions, BFS reverse-dependency analysis, release readiness gates). Throws typed `AppError(statusCode, code, message, details)`.
5. **Model / MongoDB:** Persists documents with schema constraints, unique compound indexes, and timestamps.
6. **Centralized Error Handler:** Maps `AppError`, Mongoose `ValidationError`, duplicate key `E11000` (`409 Conflict`), and `CastError` (`400 Bad Request`) into consistent `{ success: false, error: { code, message, details? } }` responses without leaking stack traces in production.

---

## 2. Planned Monorepo Folder Structure

The root in this diagram is the ChangeLens repository.

```text
changelens/
├── .github/
│   └── workflows/
│       └── ci.yml                       # Lint, server unit/API tests, client tests & build
├── docs/
│   ├── PROJECT_REQUIREMENTS.md
│   ├── ARCHITECTURE.md
│   ├── IMPLEMENTATION_PLAN.md
│   ├── TEST_PLAN.md
│   ├── CODE0_USAGE.md
│   ├── UI_BLUEPRINT.md
│   ├── postman/
│   │   └── changelens.postman_collection.json   # Added in Phase 5
│   └── screenshots/                     # Added in Phase 6 (verified real captures)
├── client/                              # React + Vite + Tailwind CSS
│   ├── public/
│   ├── src/
│   │   ├── api/
│   │   │   ├── httpClient.js            # Axios instance, base URL, error interceptor
│   │   │   ├── projectsApi.js
│   │   │   ├── servicesApi.js
│   │   │   ├── dependenciesApi.js
│   │   │   └── changeRequestsApi.js
│   │   ├── components/
│   │   │   ├── ui/                      # Button, Card, Badge, Modal, ConfirmDialog, Spinner, etc.
│   │   │   ├── graph/                   # DependencyGraphCanvas, ServiceNode, DependencySidePanel
│   │   │   ├── services/                # ServiceTable, ServiceFormModal
│   │   │   ├── changes/                 # ChangeRequestTable, ImpactSummaryCards, AffectedServicesTable
│   │   │   ├── validation/              # ValidationCheckCard, CustomCheckModal
│   │   │   ├── readiness/               # ReadinessGateList, ServiceCoverageTable
│   │   │   └── activity/                # ActivityTimeline
│   │   ├── context/
│   │   │   ├── ProjectContext.jsx       # Active project state & switcher helpers
│   │   │   └── ToastContext.jsx         # Notification toast state
│   │   ├── hooks/
│   │   │   ├── useAsyncAction.js
│   │   │   └── useProjectData.js
│   │   ├── layouts/
│   │   │   ├── AppShell.jsx
│   │   │   └── ChangeRequestLayout.jsx  # Persistent header, stale banner & tabs
│   │   ├── pages/
│   │   │   ├── ProjectsPage.jsx
│   │   │   ├── DashboardPage.jsx
│   │   │   ├── ServiceCatalogPage.jsx
│   │   │   ├── DependencyGraphPage.jsx
│   │   │   ├── ChangeRequestsPage.jsx
│   │   │   ├── ChangeImpactPage.jsx
│   │   │   ├── ValidationChecklistPage.jsx
│   │   │   └── ReleaseReadinessPage.jsx
│   │   ├── utils/
│   │   │   ├── graphLayout.js           # Deterministic layered layout for React Flow
│   │   │   ├── formatters.js            # Dates, percentages, path strings
│   │   │   └── statusConfig.js          # Shared label/color token mappings
│   │   ├── __tests__/                   # React Testing Library specs
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── .env.example
├── server/                              # Node.js + Express + Mongoose + Zod
│   ├── src/
│   │   ├── config/
│   │   │   ├── env.js                   # Zod-validated environment variables
│   │   │   └── db.js                    # MongoDB connection helper
│   │   ├── models/
│   │   │   ├── Project.js
│   │   │   ├── Service.js
│   │   │   ├── Dependency.js
│   │   │   └── ChangeRequest.js         # Embeds impactAnalysis, validationChecks, activityHistory
│   │   ├── validators/
│   │   │   ├── common.validator.js      # ObjectId regex, pagination helpers
│   │   │   ├── project.validator.js
│   │   │   ├── service.validator.js
│   │   │   ├── dependency.validator.js
│   │   │   └── changeRequest.validator.js
│   │   ├── services/
│   │   │   ├── project.service.js
│   │   │   ├── dashboard.service.js
│   │   │   ├── service.service.js
│   │   │   ├── dependency.service.js
│   │   │   ├── changeRequest.service.js
│   │   │   ├── impactAnalysis.service.js      # Pure BFS + 3-color cycle detection
│   │   │   ├── validationGenerator.service.js # Pure manual check templates
│   │   │   └── releaseReadiness.service.js    # Pure formula + gate evaluation
│   │   ├── controllers/
│   │   │   ├── health.controller.js
│   │   │   ├── project.controller.js
│   │   │   ├── service.controller.js
│   │   │   ├── dependency.controller.js
│   │   │   └── changeRequest.controller.js
│   │   ├── routes/
│   │   │   ├── index.js                 # Mounts /api/*
│   │   │   ├── health.routes.js
│   │   │   ├── project.routes.js
│   │   │   ├── service.routes.js
│   │   │   ├── dependency.routes.js
│   │   │   └── changeRequest.routes.js
│   │   ├── middleware/
│   │   │   ├── validate.js              # Generic Zod request validator
│   │   │   ├── errorHandler.js          # Centralized error mapping
│   │   │   └── notFound.js              # 404 handler
│   │   ├── utils/
│   │   │   ├── AppError.js
│   │   │   ├── asyncHandler.js
│   │   │   ├── constants.js             # Enums, transition map, impact matrix
│   │   │   └── response.js              # Standard JSON envelope helpers
│   │   ├── scripts/
│   │   │   └── seed.js                  # Demo topology seed script (Phase 2/5)
│   │   ├── app.js                       # Express app factory (exported for Supertest)
│   │   └── server.js                    # Entry point (connects DB & listens)
│   ├── tests/
│   │   ├── setup/
│   │   │   └── testDb.js                # Isolated test DB connect/clean/teardown
│   │   ├── unit/                        # BFS, cycle detection, generator, readiness
│   │   └── integration/                 # Supertest API + MongoDB tests
│   ├── package.json
│   └── .env.example
├── eslint.config.js                     # Shared or per-package flat ESLint config
├── .prettierrc
├── .gitignore
└── README.md
```

---

## 3. Data Model & Entity Relationship Diagram (Implemented — Phase 2)

ChangeLens uses **4 top-level MongoDB collections** (`projects`, `services`, `dependencies`, `changerequests`). `impactSnapshot`, `validationChecks`, and `activityHistory` are **embedded inside `ChangeRequest`** so reads for a change-request workspace require one query and state updates remain atomic without multi-document transactions.

> **Phase 0 → Phase 2 Harmonization:** Standardized enums to lowercase snake_case (`active | archived`, `frontend | backend | database | external_service | infrastructure`, `low | medium | high | critical`, `api_modification | database_schema_change | feature_enhancement | bug_fix | configuration_change`, `draft | in_review | approved`, `pending | passed | failed`), renamed `graphUpdatedAt` to integer `graphRevision` (monotonically incremented in Phase 3 whenever dependencies change), and added `type` (`API | data | integration | infrastructure`) on `Dependency`. All enum constants live in `server/src/utils/constants.js`.

```mermaid
erDiagram
    PROJECT ||--o{ SERVICE : contains
    PROJECT ||--o{ DEPENDENCY : owns
    PROJECT ||--o{ CHANGE_REQUEST : tracks
    SERVICE ||--o{ DEPENDENCY : "sourceServiceId (depends on)"
    SERVICE ||--o{ DEPENDENCY : "targetServiceId (depended on)"
    SERVICE ||--o{ CHANGE_REQUEST : "targetServiceId (changed)"
    CHANGE_REQUEST ||--o| IMPACT_SNAPSHOT : embeds
    CHANGE_REQUEST ||--o{ VALIDATION_CHECK : embeds
    CHANGE_REQUEST ||--o{ ACTIVITY_EVENT : embeds

    PROJECT {
        ObjectId _id PK
        string name
        string nameNormalized UK "select: false"
        string description
        string status "active | archived"
        number graphRevision "integer >= 0, default 0"
        Date createdAt
        Date updatedAt
    }

    SERVICE {
        ObjectId _id PK
        ObjectId projectId FK
        string name
        string nameNormalized "select: false"
        string description
        string type "frontend | backend | database | external_service | infrastructure"
        string criticality "low | medium | high | critical"
        Date createdAt
        Date updatedAt
    }

    DEPENDENCY {
        ObjectId _id PK
        ObjectId projectId FK
        ObjectId sourceServiceId FK "A in A -> B"
        ObjectId targetServiceId FK "B in A -> B"
        string type "API | data | integration | infrastructure"
        string description
        Date createdAt
        Date updatedAt
    }

    CHANGE_REQUEST {
        ObjectId _id PK
        ObjectId projectId FK
        ObjectId targetServiceId FK
        string title
        string description
        string changeType "api_modification | database_schema_change | feature_enhancement | bug_fix | configuration_change"
        string priority "low | medium | high | critical"
        string status "draft | in_review | approved"
        Date approvedAt
        Date createdAt
        Date updatedAt
    }

    IMPACT_SNAPSHOT {
        Date analyzedAt
        number graphRevision "integer >= 0"
        boolean hasCycle "default false"
        array impactedServices "serviceId, impactLevel (direct|indirect), depth >= 1, dependencyPath[]"
    }

    VALIDATION_CHECK {
        ObjectId _id PK
        ObjectId serviceId FK
        string title
        string expectedResult
        string actualResult
        boolean required "default true"
        string source "manual | generated"
        string generationKey "nullable stable key"
        string status "pending | passed | failed"
        Date createdAt
        Date verifiedAt
    }

    ACTIVITY_EVENT {
        ObjectId _id PK
        string action "centralized ACTIVITY_TYPES enum"
        string description
        Date timestamp
    }
```

### 3.1 Indexes & Unique Constraints (Implemented — Non-Redundant)

| Collection | Index Specification | Purpose |
|---|---|---|
| `projects` | `{ nameNormalized: 1 }` (`unique: true`) | Enforces case-insensitive unique project names at the database layer. |
| `projects` | `{ status: 1, updatedAt: -1 }` | Supports project listing filtered by status and ordered by recent activity. |
| `services` | `{ projectId: 1, nameNormalized: 1 }` (`unique: true`) | Enforces case-insensitive service name uniqueness per project while permitting reuse across projects. |
| `services` | `{ projectId: 1, type: 1 }` | Speeds up catalog filtering by service type and covers `projectId`-only lookups via left-prefix rule. |
| `dependencies` | `{ projectId: 1, sourceServiceId: 1, targetServiceId: 1 }` (`unique: true`) | Atomically prevents duplicate directed edges. By MongoDB's left-prefix rule, it also serves `{ projectId }` and `{ projectId, sourceServiceId }` queries — avoiding a redundant `{ projectId, sourceServiceId }` index. |
| `dependencies` | `{ projectId: 1, targetServiceId: 1 }` | Fast reverse-dependency lookups (BFS impact traversal in Phase 3) and target-side safe-delete checks. |
| `changerequests` | `{ projectId: 1, status: 1 }` | Fast filtered listing and dashboard counts by lifecycle status. |
| `changerequests` | `{ projectId: 1, createdAt: -1 }` | Fast project change-request listing sorted newest-first. |
| `changerequests` | `{ targetServiceId: 1 }` | Safe-delete checks for services targeted by change requests. |
| `changerequests` | `{ "impactSnapshot.impactedServices.serviceId": 1 }` | Safe-delete checks for services captured in persisted impact snapshots. |

### 3.2 Constraint Ownership & Integrity Safeguards

MongoDB `ObjectId` references do **not** enforce foreign-key integrity automatically. Constraints are explicitly partitioned across three layers:

| Layer | Enforced Constraints |
|---|---|
| **MongoDB (Phase 2 — Active)** | Unique normalized project names, unique `(projectId, nameNormalized)` services, unique `(projectId, sourceServiceId, targetServiceId)` directed dependency edges, schema indexes. |
| **Mongoose Schema / Hooks (Phase 2 — Active)** | Required fields, string trimming & min/max lengths, `nameNormalized` sync on `validate` and `findOneAndUpdate`, centralized enums, integer/min checks on `graphRevision` and `depth`, self-dependency rejection (`sourceServiceId !== targetServiceId`), `dependencyPath` length rule (`0` or `>= 2`), `actualResult` required when validation check is `passed` or `failed`, automatic `verifiedAt` management, timestamps. |
| **Application Service Layer (Phase 3 — Planned)** | Cross-project reference validation (`source.projectId === target.projectId === projectId`), entity existence checks, safe deletion of referenced services and non-empty projects, locking approved change requests against unsafe edits, incrementing `project.graphRevision` on dependency mutations, blocking approval with stale `impactSnapshot.graphRevision !== project.graphRevision`, and status transition enforcement. |

---

## 4. Core Domain Algorithms & Specifications

### 4.1 Dependency Edge Direction Convention
```text
A -> B   means   "Service A depends on Service B"
         (sourceServiceId = A, targetServiceId = B)
```
When **Service B** is modified, **Service A** is a **direct dependent** because A consumes or relies on B.

### 4.2 Reverse-Dependency BFS Impact Analysis (`impactAnalysis.service.js`)
**Input:** `{ services, dependencies, targetServiceId }` (pure function — zero DB calls)

**Algorithm Steps:**
1. Build `serviceMap` (`id -> service`) and `reverseAdj` (`targetId -> [sourceId, ...]`) from `dependencies`.
   - For each edge `A -> B`, push `A` onto `reverseAdj[B]`.
2. Detect cycles across the project graph (or reachable subgraph) using a **3-color DFS** (`0 = unvisited`, `1 = visiting`, `2 = visited`). A back-edge to a node in state `1` sets `hasCycle = true`.
   - *Why 3-color DFS instead of BFS `visited` check?* In a diamond DAG (`D -> B`, `D -> C`, `B -> A`, `C -> A`), BFS encounters `D` twice even though there is **no cycle**. 3-color DFS correctly distinguishes harmless diamond paths from true circular dependencies (`A -> B -> A`).
3. Initialize BFS queue with `[{ id: targetServiceId, distance: 0 }]`, `visited = new Set([targetServiceId])`, and `parentMap = new Map()`.
   - Mark nodes visited **when enqueued** (not dequeued) to guarantee each dependent appears at most once with its **shortest hop distance**.
4. While queue is non-empty:
   - Dequeue `{ id: currentId, distance }`.
   - For each `dependentId` in `reverseAdj.get(currentId) || []`:
     - If `!visited.has(dependentId)` and `serviceMap.has(dependentId)`:
       - `visited.add(dependentId)`
       - `parentMap.set(dependentId, currentId)`
       - Enqueue `{ id: dependentId, distance: distance + 1 }`
       - Record affected service snapshot with `dependencyType: distance + 1 === 1 ? "Direct" : "Indirect"`.
5. Reconstruct `dependencyPath` for each affected node by walking `parentMap` back to `targetServiceId`, yielding `[Affected, ..., Target]` (matching `A -> B` reading: *"`Web Checkout -> Orders API -> Payments API`"*).
6. Sort affected services deterministically by `(distance ASC, criticality DESC, name ASC)`.
7. Return snapshot with `disclaimer: "Potential impact based on registered dependency graph; not a confirmed failure."`.

**Complexity Analysis:**
- Reverse adjacency build: `O(V + E)` time, `O(V + E)` space.
- 3-color DFS cycle check: `O(V + E)` time, `O(V)` space.
- BFS traversal: `O(V + E)` time, `O(V)` queue + visited + parent map.
- *Engineering Note on Path Materialization:* Graph traversal itself is strictly **`O(V + E)`**. Materializing a full `dependencyPath` array for every affected node takes `O(∑ distance(v))`, which is `O(V)` for shallow graphs and `O(V²)` worst-case for a single linear chain of length `V`.

### 4.3 Deterministic Impact Level Matrix
| Service Criticality | Distance 1 (`Direct`) | Distance 2 (`Indirect`) | Distance ≥ 3 (`Indirect`) |
|---|---|---|---|
| `Critical` | `Critical` | `Critical` | `High` |
| `High` | `Critical` | `High` | `Medium` |
| `Medium` | `High` | `Medium` | `Low` |
| `Low` | `Medium` | `Low` | `Low` |

*(Simple, transparent, explainable, and 100% deterministic for unit testing.)*

### 4.4 Suggested Manual Validation Generator (`validationGenerator.service.js`)
Generates **manual** check templates (explicitly labeled `checkType: "Suggested"`):
- **Target Service Checks:** Selected by `changeType` (e.g., *API modification* → backward compatibility of request/response schema, HTTP status codes & error responses; *Database schema change* → migration forward/rollback verification, query performance & null-handling; *Configuration change* → env var validation & restart smoke check; etc.).
- **Affected Service Checks:** Selected by `service.type` and `relationship` (`Direct` vs `Indirect`):
  - `Frontend`: Verify UI workflow renders, submits, and handles API errors gracefully.
  - `Backend/API`: Verify downstream integration contract, timeout/error handling, and core endpoint responses.
  - `Database`: Verify read/write integrity, constraints, and migration compatibility.
  - `External Service`: Verify webhook/API integration payloads and auth behavior.
  - `Infrastructure`: Verify health checks, routing, and configuration propagation.
- **Idempotency:** Deduplication key is `(serviceId, normalizedTitle)`. Re-running generator adds missing checks for newly affected services without duplicating or overwriting user-edited outcomes.

### 4.5 Release Readiness Engine (`releaseReadiness.service.js`)
**Formula:**
```text
requiredTotal = count(check where isRequired === true)
requiredPassed = count(check where isRequired === true && status === "Passed")
requiredPending = count(check where isRequired === true && status === "Pending")
requiredFailed = count(check where isRequired === true && status === "Failed")

readinessPercentage = requiredTotal === 0
    ? 0
    : Math.round((requiredPassed / requiredTotal) * 100)
```

**Approval Gates (ALL 6 must be `true`):**
1. `impactAnalysisCompleted`: `impactAnalysis.analyzedAt !== null`
2. `impactSnapshotFresh`: `!(project.graphUpdatedAt > impactAnalysis.analyzedAt)`
3. `hasRequiredChecks`: `requiredTotal > 0` (empty checklist **never** passes)
4. `targetServiceCovered`: target service has `>= 1` required check
5. `allAffectedServicesCovered`: every `serviceId` in `impactAnalysis.affectedServices` has `>= 1` required check
6. `allRequiredChecksPassed`: `requiredTotal > 0 && requiredPending === 0 && requiredFailed === 0 && requiredPassed === requiredTotal`

`canApprove = all 6 gates === true && changeRequest.status === "In Validation"`

### 4.6 Change Request Status State Machine

```mermaid
stateDiagram-v2
    [*] --> Draft
    Draft --> ImpactAnalyzed : Run Impact Analysis
    Draft --> Cancelled : Cancel
    ImpactAnalyzed --> ImpactAnalyzed : Re-run Impact Analysis
    ImpactAnalyzed --> InValidation : Generate / Add Check
    ImpactAnalyzed --> Blocked : Block with Reason
    ImpactAnalyzed --> Cancelled : Cancel
    InValidation --> ImpactAnalyzed : Re-run Impact Analysis
    InValidation --> Blocked : Block with Reason
    InValidation --> Approved : Approve (all 6 gates pass)
    InValidation --> Cancelled : Cancel
    Blocked --> InValidation : Update / Add Checks
    Blocked --> ImpactAnalyzed : Re-run Impact Analysis
    Blocked --> Cancelled : Cancel
    Approved --> [*]
    Cancelled --> [*]
```

| Current Status | Allowed Next Statuses | Enforcement Notes |
|---|---|---|
| `Draft` | `Impact Analyzed`, `Cancelled` | Must run impact analysis before validation/approval. |
| `Impact Analyzed` | `Impact Analyzed`, `In Validation`, `Blocked`, `Cancelled` | Generating or adding a check auto-transitions to `In Validation`. |
| `In Validation` | `Impact Analyzed`, `Blocked`, `Approved`, `Cancelled` | `Approved` strictly requires `canApprove === true` server-side. |
| `Blocked` | `In Validation`, `Impact Analyzed`, `Cancelled` | Updating a check from `Blocked` transitions back to `In Validation` (or explicit move). |
| `Approved` | *(none — terminal)* | Read-only audit snapshot. New changes require a new change request. |
| `Cancelled` | *(none — terminal)* | Read-only closed record. |

---

## 5. REST API Specification (`/api`)

### Response Envelopes
- **Success:** `{ "success": true, "data": <payload>, "meta": { ... } }`
- **Error:** `{ "success": false, "error": { "code": "ERROR_CODE", "message": "Human readable summary", "details": [ { "field": "...", "message": "..." } ] } }`

### Endpoints Table

#### Health
| Method | Path | Description | Status Codes |
|---|---|---|---|
| `GET` | `/health` | Service liveness & MongoDB connection state | `200`, `503` |

#### Projects & Dashboard
| Method | Path | Description | Status Codes |
|---|---|---|---|
| `GET` | `/projects` | List all projects with counts | `200` |
| `POST` | `/projects` | Create a new project | `201`, `400`, `409` |
| `GET` | `/projects/:projectId` | Get project details + stats | `200`, `400`, `404` |
| `PATCH` | `/projects/:projectId` | Update project name, description, status | `200`, `400`, `404`, `409` |
| `DELETE` | `/projects/:projectId` | Safe delete (only when empty) | `200`, `400`, `404`, `409` |
| `GET` | `/projects/:projectId/dashboard` | KPI counts, active changes, recent activity | `200`, `400`, `404` |

#### Services
| Method | Path | Description | Status Codes |
|---|---|---|---|
| `GET` | `/projects/:projectId/services` | List services (query: `?type=&criticality=&search=`) | `200`, `400`, `404` |
| `POST` | `/projects/:projectId/services` | Register a service | `201`, `400`, `404`, `409` |
| `GET` | `/services/:serviceId` | Get single service + dependency counts | `200`, `400`, `404` |
| `PATCH` | `/services/:serviceId` | Update service metadata | `200`, `400`, `404`, `409` |
| `DELETE` | `/services/:serviceId` | Safe delete (blocked if referenced) | `200`, `400`, `404`, `409` |

#### Dependencies & Graph
| Method | Path | Description | Status Codes |
|---|---|---|---|
| `GET` | `/projects/:projectId/dependencies` | List directed edges (`A -> B`) | `200`, `400`, `404` |
| `GET` | `/projects/:projectId/graph` | Graph payload `{ services, dependencies, hasCycle, stats }` for React Flow | `200`, `400`, `404` |
| `POST` | `/projects/:projectId/dependencies` | Create dependency (`sourceServiceId`, `targetServiceId`, `description?`) | `201`, `400`, `404`, `409` |
| `DELETE` | `/dependencies/:dependencyId` | Remove dependency edge & bump `graphUpdatedAt` | `200`, `400`, `404` |

#### Change Requests
| Method | Path | Description | Status Codes |
|---|---|---|---|
| `GET` | `/projects/:projectId/change-requests` | List changes (query: `?status=&priority=&changeType=&search=`) | `200`, `400`, `404` |
| `POST` | `/projects/:projectId/change-requests` | Create change request (`Draft`) | `201`, `400`, `404` |
| `GET` | `/change-requests/:changeRequestId` | Full change request + computed readiness + `isImpactStale` | `200`, `400`, `404` |
| `PATCH` | `/change-requests/:changeRequestId` | Update title, description, changeType, priority (non-terminal only) | `200`, `400`, `404`, `409` |
| `PATCH` | `/change-requests/:changeRequestId/status` | Controlled manual transition (e.g., `Cancelled`) | `200`, `400`, `404`, `409` |
| `DELETE` | `/change-requests/:changeRequestId` | Safe delete (`Draft` or `Cancelled` only) | `200`, `400`, `404`, `409` |

#### Impact Analysis
| Method | Path | Description | Status Codes |
|---|---|---|---|
| `POST` | `/change-requests/:changeRequestId/analyze` | Execute reverse BFS, persist snapshot, log activity | `200`, `400`, `404`, `409` |
| `GET` | `/change-requests/:changeRequestId/impact` | Retrieve saved snapshot + `isImpactStale` flag | `200`, `400`, `404` |

#### Validation Checklist
| Method | Path | Description | Status Codes |
|---|---|---|---|
| `POST` | `/change-requests/:changeRequestId/validation-checks/generate` | Idempotently generate suggested manual checks | `200`, `400`, `404`, `409` |
| `POST` | `/change-requests/:changeRequestId/validation-checks` | Add custom manual check | `201`, `400`, `404`, `409` |
| `PATCH` | `/change-requests/:changeRequestId/validation-checks/:checkId` | Update status, expected/actual outcome, required flag, title | `200`, `400`, `404`, `409` |
| `DELETE` | `/change-requests/:changeRequestId/validation-checks/:checkId` | Remove check (non-terminal only) | `200`, `400`, `404`, `409` |

#### Release Readiness, Decisions & Activity
| Method | Path | Description | Status Codes |
|---|---|---|---|
| `GET` | `/change-requests/:changeRequestId/readiness` | Live readiness score, formula details, 6 gates, service coverage | `200`, `400`, `404` |
| `POST` | `/change-requests/:changeRequestId/approve` | Backend-enforced approval (returns `409` + blockers if ineligible) | `200`, `400`, `404`, `409` |
| `POST` | `/change-requests/:changeRequestId/block` | Mark change request `Blocked` with required `reason` | `200`, `400`, `404`, `409` |
| `GET` | `/change-requests/:changeRequestId/activity` | Chronological activity events (newest first) | `200`, `400`, `404` |

---

## 6. Key Architecture Decisions & Trade-offs

| # | Decision | Rationale | Trade-off |
|---|---|---|---|
| ADR-1 | **Embedded `impactAnalysis`, `validationChecks`, and `activityHistory` in `ChangeRequest`** | Single-query workspace load, atomic updates without requiring MongoDB multi-document transactions, simpler code for a 72-hour MVP. | Very large activity/check logs could eventually approach MongoDB's 16 MB doc limit (documented limitation). |
| ADR-2 | **Allow cyclic dependencies in storage; handle safely in analysis** | Real-world legacy microservices often contain circular dependencies; rejecting cycles on write would prevent teams from accurately modeling existing systems. | Graph UI and impact view must surface cycle warnings clearly and use 3-color DFS + `visited` Set. |
| ADR-3 | **Compute Release Readiness dynamically (never trust client or stale cached %) ** | Guarantees the approval endpoint and UI can never disagree or suffer drift when checks or dependencies change. | Tiny CPU cost per GET (negligible for typical checklist sizes of 5–100 items). |
| ADR-4 | **`project.graphUpdatedAt` stale-snapshot detection** | Prevents approving a change request against an outdated impact snapshot after new dependencies are registered. | Adds one lightweight timestamp update whenever a dependency is added or removed. |
| ADR-5 | **Pure domain service functions (no Mongoose/Express imports)** | Makes BFS, cycle detection, check generation, and readiness gates fast, deterministic, and trivial to unit-test with Vitest. | Requires passing plain JS objects/arrays from orchestrating controllers/services. |
| ADR-6 | **Deterministic layered graph layout (`graphLayout.js`) instead of `dagre`/`elkjs`** | Avoids extra bundle size and dependency complexity while still producing clean readable React Flow layouts grouped by service type layer. | Complex dense graphs (> 40 nodes) may need manual dragging (supported natively by React Flow). |
| ADR-7 | **Monorepo with JavaScript (ESM) and Zod** | Matches assessment stack exactly, removes build/type transpilation overhead inside 72 hours, and provides runtime schema safety on API boundaries via Zod. | Less compile-time refactoring safety than TypeScript (mitigated via ESLint + tests + clear JSDoc where helpful). |
| ADR-8 | **Dedicated test database (`MONGODB_TEST_URI`) rather than `mongodb-memory-server`** | Zero extra heavy binary download dependencies; validates real Mongoose/MongoDB index behavior identical to Atlas. | Requires a test URI (separate `changelens_test` Atlas DB or local MongoDB) configured in local `.env` / CI secrets. |
