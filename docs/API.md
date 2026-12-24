# ChangeLens — REST API Documentation

**Base URL (Local Development):** `http://localhost:5001/api`  
**Scope:** Current local API, including restricted demo access

> **Algorithm Guide:** See [`docs/CORE_LOGIC.md`](CORE_LOGIC.md) for BFS traversal details, complexity analysis, checklist templates, readiness gates, and concurrency trade-offs.

> **Demo access** — When the server has a `DEMO_ACCESS_KEY`, data routes require it via `x-demo-access-key` or `Authorization: Bearer`. Production requires the key. The health endpoint remains public for probes. Use fictional data in this shared workspace. [Deployment and access configuration](DEPLOYMENT.md)

---

## Response & Error Conventions

### Success Envelope
```json
{
  "success": true,
  "data": {}
}
```

### Error Envelope
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request input.",
    "details": [{ "field": "name", "message": "Project name is required." }]
  }
}
```

### Standard Status Codes
| Code | Meaning |
|---|---|
| `200` | Successful read, update, or delete |
| `201` | Resource created |
| `400` | Invalid ObjectId, Zod validation error, unknown/protected field, self-dependency, cross-project reference, invalid check rule |
| `401` | Configured demo key is missing or invalid (`DEMO_ACCESS_REQUIRED`) |
| `404` | Referenced resource or route does not exist |
| `409` | Duplicate unique key (`E11000`), safe-delete conflict (`PROJECT_IN_USE` / `SERVICE_IN_USE`), or locked `approved` change request |
| `500` | Unexpected server error (stack traces and credentials are never leaked) |
| `503` | Database unavailable (or production health check when DB is disconnected) |

---

## Implemented Endpoints

### Health
- **`GET /api/health`** — Returns API availability, environment, real Mongoose database readiness (`connected | disconnected | connecting | disconnecting | not_configured`), the `accessProtected` flag, and an ISO-8601 timestamp.

### Projects
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/projects` | List projects (`?status=active\|archived&search=...`, literal regex-escaped search) |
| `POST` | `/api/projects` | Create project (`name`, optional `description`, `status`). Returns `201`. |
| `GET` | `/api/projects/:projectId` | Project details + `counts: { services, dependencies, changeRequests }` |
| `PATCH` | `/api/projects/:projectId` | Update `name`, `description`, or `status`. Rejects `graphRevision` and protected fields. |
| `DELETE` | `/api/projects/:projectId` | Deletes empty project only (`409 PROJECT_IN_USE` if services, dependencies, or changes exist). |

### Services
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/projects/:projectId/services` | List project services (`?type=&criticality=&search=`) |
| `POST` | `/api/projects/:projectId/services` | Create service (`name`, `type`, optional `criticality`, `description`). Increments `graphRevision`. |
| `GET` | `/api/services/:serviceId` | Service details + `counts: { dependsOn, dependents, changeRequests }` |
| `PATCH` | `/api/services/:serviceId` | Update `name`, `description`, `type`, or `criticality` (cannot change `projectId`). Increments `graphRevision` **only** when `name` or `type` actually changes (not no-op, `description`, or `criticality` updates). |
| `DELETE` | `/api/services/:serviceId` | Safe delete (`409 SERVICE_IN_USE` if referenced by any dependency, change target, impact snapshot, or validation check). |

### Dependencies (`A -> B` means A depends on B)
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/projects/:projectId/dependencies` | List directed edges with populated `sourceService` and `targetService` summaries (`?type=`) |
| `POST` | `/api/projects/:projectId/dependencies` | Create directed edge (`sourceServiceId`, `targetServiceId`, optional `type`, `description`). Rejects self-deps (`400`), cross-project refs (`400`), missing services (`404`), and duplicates (`409`). Allows circular graphs. Increments `graphRevision`. |
| `DELETE` | `/api/dependencies/:dependencyId` | Remove dependency edge and increment `graphRevision`. |

### Change Requests
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/projects/:projectId/changes` | List changes (`?status=&changeType=&priority=&targetServiceId=&search=`) |
| `POST` | `/api/projects/:projectId/changes` | Create **draft** change request (`targetServiceId`, `title`, `description`, `changeType`, optional `priority`). Logs `change_request_created`. |
| `GET` | `/api/changes/:changeId` | Retrieve full change request with embedded snapshot, validation checks, and activity history. |
| `PATCH` | `/api/changes/:changeId` | Update `targetServiceId`, `title`, `description`, `changeType`, or `priority`. Rejects protected fields (`status`, `approvedAt`, `impactSnapshot`, `activityHistory`, `validationChecks`). Retargeting clears checks. A changed title, description or type retains definitions but resets outcomes and check IDs. Each scope change returns the request to draft and requires reanalysis. Priority alone preserves evidence. Blocked on `approved` changes (`409`). |
| `DELETE` | `/api/changes/:changeId` | Deletes `draft` change requests only (`409` if `approved` or non-draft). |

### Validation Checks (Manual Verification)
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/changes/:changeId/checks` | List embedded validation checks |
| `POST` | `/api/changes/:changeId/checks` | Add custom check (`serviceId`, `title`, optional `expectedResult`, `actualResult`, `required`). Defaults to `status: "pending"`, `required: true`. Before impact analysis, only `targetServiceId` is allowed. Logs `validation_check_added`. |
| `PATCH` | `/api/changes/:changeId/checks/:checkId` | Update `title`, `expectedResult`, `actualResult`, `required`, or `status` (`pending | passed | failed`). Setting `passed`/`failed` requires non-empty `actualResult`; auto-sets `verifiedAt`. A changed manual title or expectation clears prior evidence and replaces the check ID. Reload checks after edits or reanalysis. Logs `validation_check_updated`. |
| `DELETE` | `/api/changes/:changeId/checks/:checkId` | Remove manual check (blocked on `approved` changes and server-generated checks: `409 GENERATED_CHECK_PROTECTED`). Logs `validation_check_deleted`. |

### Impact Analysis, Readiness & Approval (Phase 4)
| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/changes/:changeId/analyze` | Run reverse-dependency BFS (`A -> B` means A depends on B), persist `impactSnapshot`, reconcile/generate mandatory manual checks, move `draft -> in_review`, log activity. Preserves outcomes only on current, same-input reruns. First analysis and stale analysis reset results and retire old check IDs. Blocked on `approved` changes (`409`). |
| `GET` | `/api/changes/:changeId/readiness` | Dynamically compute readiness (`passedRequired / totalRequired × 100`), 6 gates, `missingServiceCoverage`, `analysisStale`, `readyForApproval`, and `blockingReasons`. |
| `POST` | `/api/changes/:changeId/approve` | Recalculate readiness server-side and conditionally approve (`in_review -> approved`, sets `approvedAt`, logs event). Returns `409 APPROVAL_BLOCKED` with blocking reasons if any gate fails, or `409 WRITE_CONFLICT` on concurrent edit. Approved records are immutable. |

*(Validation check updates on `source: "generated"` checks allow modifying `status` and `actualResult` only; renaming, altering `expectedResult`, deleting, or setting `required: false` returns `409 GENERATED_CHECK_PROTECTED`.)*

### Dashboard (Database-Derived Metrics Only)
- **`GET /api/projects/:projectId/dashboard`** — Returns:
  - `project`: `{ _id, name, status, graphRevision }`
  - `totals`: `{ services, dependencies, changeRequests }`
  - `changesByStatus`: `{ draft, in_review, approved }`
  - `changesByPriority`: `{ low, medium, high, critical }`
  - `validationChecksByStatus`: `{ pending, passed, failed }`
  - `impactSummary`: `{ analyzedChanges, staleAnalyses, directImpactsTotal, indirectImpactsTotal, uniqueImpactedServices }` *(active non-approved impact counts)*
  - `validationProgress`: `{ totalChecks, totalRequired, passedRequired, failedRequired, pendingRequired, percentage }`
  - `readinessCounts`: `{ readyForApproval, blocked, awaitingAnalysis }` *(computed via `calculateReadiness` across non-approved changes)*
  - `recentActivity`: up to 15 newest events across the project's change requests

---

## Data Integrity & Concurrency Notes
1. All request `params`, `query`, and `body` objects are validated with strict Zod schemas (`.strict()` blocks unknown/protected fields and injected query operators).
2. Search filters use `escapeRegex()` for literal matching.
3. **Transactions** — Use a MongoDB replica set or transaction-capable sharded cluster. Graph mutations commit together with their revision increment. Concurrent graph and request writes can return `409 WRITE_CONFLICT`. Reload and review before retrying.

---

## Example End-to-End Workflow
1. `POST /api/projects` → save `projectId`.
2. `POST /api/projects/:projectId/services` (create `Hiring API` and `User Database`) → save `serviceId` & `targetServiceId`.
3. `POST /api/projects/:projectId/dependencies` (`sourceServiceId: Hiring API`, `targetServiceId: User Database`).
4. `POST /api/projects/:projectId/changes` targeting `User Database` → save `changeId`.
5. `POST /api/changes/:changeId/checks` adding a manual check for `User Database` → save `checkId`.
6. `PATCH /api/changes/:changeId/checks/:checkId` recording `{ "status": "passed", "actualResult": "Verified rollback." }`.
7. `GET /api/projects/:projectId/dashboard` inspecting live counts and recent activity.

Import [ChangeLens.postman_collection.json](postman/ChangeLens.postman_collection.json) to execute this workflow interactively.
