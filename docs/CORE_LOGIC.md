# ChangeLens — Core Business Logic & Algorithms

**Document Version:** 1.0 (Phase 4 Implementation)  
**Modules:**
- [`server/src/services/impactAnalysis.service.js`](../server/src/services/impactAnalysis.service.js)
- [`server/src/services/validationChecklist.service.js`](../server/src/services/validationChecklist.service.js)
- [`server/src/services/readiness.service.js`](../server/src/services/readiness.service.js)
- Orchestration: [`server/src/services/changeRequest.service.js`](../server/src/services/changeRequest.service.js)

All three core engines are **pure functions** (zero Mongoose or Express imports), making them deterministic, fast to unit-test, and easy to explain during technical interviews.

---

## 1. Dependency Edge Semantics

```text
A -> B   means   "Service A depends on Service B"
         (sourceServiceId = A, targetServiceId = B)
```

When **Service B** changes, **Service A** is potentially impacted because A relies on B. Therefore, impact analysis traverses edges **in reverse** (`B -> [A, ...]`).

> **Potential Impact vs. Confirmed Failure:** Impact analysis reports services that *could* be affected based on registered dependencies. It does not prove a change breaks those services.

---

## 2. Reverse-Dependency BFS Algorithm

### Step-by-Step Flow
1. Build a `serviceMap` (`serviceId -> { _id, name, type, criticality }`) and an empty `reverseAdj` map (`serviceId -> []`).
2. Verify `targetServiceId` exists inside `serviceMap` (otherwise throw `404 SERVICE_NOT_FOUND`).
3. Populate `reverseAdj`: for every deduplicated edge `A -> B`, push `A` onto `reverseAdj.get(B)`.
4. Sort each adjacency list deterministically by `(service.name ASC, serviceId ASC)` so tie-breaking on equal-length shortest paths is reproducible.
5. Run an iterative **3-color DFS** (`0 = unvisited`, `1 = visiting`, `2 = explored`) to detect whether the project dependency graph contains any true cycle (`hasCycle`).
   - *Why 3-color DFS instead of BFS?* A diamond DAG (`Candidate Portal -> Auth API -> User DB` and `Candidate Portal -> Hiring API -> User DB`) visits `Candidate Portal` twice from BFS's perspective even though **no cycle exists**. 3-color DFS detects back-edges only to nodes currently on the active DFS stack (`color === 1`).
6. Run **Breadth-First Search (BFS)** starting at `targetServiceId`:
   - `visited = new Set([targetId])` excludes the target service from the affected list, prevents duplicates, and prevents infinite loops on cycles.
   - Use an **index-pointer queue** (`let head = 0; queue[head++]`) instead of `Array.prototype.shift()` so every dequeue is `O(1)`.
   - Record `parentMap.set(dependentId, currentId)` when first visiting a node — guaranteeing the **minimum dependency distance** (shortest path).
   - Classify `distance === 1` as **`direct`** and `distance >= 2` as **`indirect`**.
7. Reconstruct one shortest path `[affected, ..., target]` per affected service by walking `parentMap`.
8. Sort affected services deterministically by `(depth ASC, name ASC, serviceId ASC)`.

### Time & Space Complexity
- Reverse adjacency construction: **`O(V + E)`** time, **`O(V + E)`** space.
- Iterative 3-color DFS cycle check: **`O(V + E)`** time, **`O(V)`** space.
- BFS traversal with index-pointer queue: **`O(V + E)`** time, **`O(V)`** space.
- Full path materialization (`dependencyPath` arrays): `O(∑ depth(v))` — linear for shallow graphs, **`O(V²)`** worst-case for a single linear chain of length `V`.

---

## 3. Worked Example: TalentHub (`User Database` Change)

```text
Candidate Portal -> Auth API   -> User Database
Candidate Portal -> Hiring API -> User Database
Admin Dashboard  -> Auth API   -> User Database
Admin Dashboard  -> Hiring API -> User Database
Hiring API       -> Email Service
```

When **`User Database`** is the target:
- **Target service (excluded from affected list):** `User Database`
- **Direct dependents (`depth = 1`):** `Auth API`, `Hiring API` (2)
- **Indirect dependents (`depth = 2`):** `Admin Dashboard`, `Candidate Portal` (2 — each appears **once**, despite having two paths)
  - Shortest path for `Candidate Portal` (deterministic tie-break): `["Candidate Portal", "Auth API", "User Database"]`
- **Unaffected:** `Email Service` (depends on nothing and nothing upstream changes it)
- **`hasCycle`:** `false`

---

## 4. Stale Impact Snapshot & Reanalysis Rules

- Every `Project` maintains a server-managed integer `graphRevision` (starting at `0`).
- `graphRevision` increments on topology-relevant mutations: creating/deleting a service, changing a service's `name` or `type`, and creating/deleting a dependency. No-op service updates and `description`/`criticality` updates do **not** increment `graphRevision`.
- An analysis snapshot is stale whenever:
  ```text
  impactSnapshot.graphRevision !== project.graphRevision || impactSnapshot.changeType !== change.changeType
  ```
- A changed title, description or type clears the snapshot, returns the request to draft and resets evidence on retained definitions. Retargeting drops all old checks. Priority alone preserves evidence.
- First analysis clears draft outcomes. A legacy snapshot without the analyzed type requires reanalysis. Reset checks get new IDs so late submissions against old URLs fail. Editing a manual title or expectation likewise retires the old outcome and ID.
- **Idempotent repeat analysis (current snapshot and same inputs):** Adds zero duplicate generated checks and preserves existing verification results.
- **Reanalysis after graph change (new revision):**
  - Removes checks targeting services no longer in `[target, ...affected]`.
  - Removes obsolete generated checks (e.g., if a service's `type` changed).
  - Resets all remaining generated and surviving manual checks to `status: "pending"`, `actualResult: ""`, `verifiedAt: null` so fresh human verification is required.
  - Inserts newly required generated checks for newly affected services.
  - Records `impact_analysis_completed`, `validation_checks_invalidated` (if anything reset/removed), and `validation_checks_generated` (if added) in `activityHistory`.

---

## 5. Manual Validation Checklist Generation

All checks represent **human-recorded verification**, never automatically executed tests.

| Service Type | Generated Check Title Template |
|---|---|
| `frontend` | `Verify affected user workflows and UI rendering (<Service Name>)` |
| `backend` | `Verify endpoint behavior and response compatibility (<Service Name>)` |
| `database` | `Verify schema consistency and data integrity (<Service Name>)` |
| `external_service` | `Verify request and response integration behavior (<Service Name>)` |
| `infrastructure` | `Verify configuration and operational availability (<Service Name>)` |

- Each generated check carries `source: "generated"`, `required: true`, `status: "pending"`, and stable `generationKey: "generated:<serviceId>:<serviceType>"`.
- **Protection rules:** Server-generated checks cannot be deleted, converted to `required: false`, or have their `title` / `expectedResult` altered (`409 GENERATED_CHECK_PROTECTED`). Users update only `status` and `actualResult`.

---

## 6. Release Readiness Formula & Approval Gates

```text
percentage = totalRequired === 0
  ? 0
  : Math.round((passedRequired / totalRequired) * 100)
```

Optional checks (`required: false`) are counted in `totalChecks` and `optionalChecks` but do **not** affect `percentage` or block approval.

A change request is `readyForApproval: true` **only** when `status === "in_review"` **and all 6 gates pass**:
1. Impact analysis exists (`impactSnapshot.analyzedAt`).
2. Impact snapshot matches both the project graph revision and the request type.
3. At least one required check exists (`totalRequired > 0`).
4. Target service has at least one required check.
5. Every potentially affected service has at least one required check.
6. Every required check has `status === "passed"` (`0` pending, `0` failed).

> **A 100% score alone never grants approval.** Missing service coverage, a stale snapshot, or an empty checklist still blocks approval with explicit `blockingReasons`.

---

## 7. Change Request Lifecycle & Status Transitions

```mermaid
stateDiagram-v2
    [*] --> draft
    draft --> in_review : POST /api/changes/:changeId/analyze
    in_review --> in_review : Re-run /analyze (idempotent or fresh reset)
    in_review --> draft : Target service or changeType edited (invalidates snapshot)
    in_review --> approved : POST /api/changes/:changeId/approve (all 6 gates pass)
    approved --> [*]
```

- `POST /api/changes/:changeId/approve` **always** recalculates readiness from persisted database state and never trusts a prior readiness response or client flag.
- Successful approval sets `status: "approved"`, records `approvedAt`, logs `change_request_approved`, and locks the record permanently (immutable audit evidence).
- Approval indicates completed manual validation — **not** automated deployment to production.

---

## 8. Concurrency Safeguards & Known Limitations

- Approval reads the request and project in one snapshot transaction. It increments a private project write sequence and saves the approved request with its activity. The sequence coordinates with graph writes without changing the graph revision.
- Service and dependency edits commit with graph revision changes. Seed additions advance the revision once per batch. Creation, retargeting and analysis also guard the project to protect references.
- All mutations of a request and its embedded checks use transactions. MongoDB detects overlapping writes to the same document. A transaction retry becomes HTTP 409 so the user can review current data before resubmitting. A later graph revision does not revoke an earlier committed approval.
- These guarantees require a replica set or transaction-capable sharded cluster and apply to writes through these services. Avoid parallel operations or nested transactions in the session.
