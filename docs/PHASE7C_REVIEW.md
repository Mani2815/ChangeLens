# ChangeLens Phase 7C | Targeted release verification

> Historical review. The deployment status and access recommendations below describe the reviewed revision. The [deployed release verification](TESTING_REPORT.md#deployed-release-verification) records the current public demo.

24 December 2026 · Local working tree based on `553cca1` · Read-only application review

**Phase 8 — GO for restricted demo preparation. HOLD evaluator access until the release candidate and access boundary are verified. No unrestricted public deployment.** The original type-change defect and the reviewed transaction races are addressed. The largest remaining submission risk is that the tested application is not reproducible from the current commit. Production data isolation cannot be certified from this checkout.

## Disposition of Phase 7A findings

| Finding | Status | Basis |
|---|---|---|
| High H1 · Request edits reused old outcomes | **Resolved** | Material edits invalidate evidence. Four independent service checks blocked approval until fresh verification. The separate mixed manual-check update described below needs a precise contract. |
| High H2 · Approval raced other writers | **Resolved for the reviewed application paths** | Project and request write conflicts now protect the decision. Phase 7B recorded passing race tests on matching source. Local listener restrictions prevented a fresh database run here. |
| High H3 · Release contents and access | **Partially resolved** | Clean-copy install and build reproduced. The baseline lacks implementation files. The private gateway design is appropriate but its enforcement is unverified. |
| Medium M1 · Blueprint differences | **Unresolved** | `server/src/utils/constants.js` still uses draft, in_review and approved, with direct/indirect impact levels. Templates still depend on service type. Computed blockers differ from a persisted block action. Clarify assessment scope, without expanding this demo. |
| Medium M2 · QA evidence and database isolation | **Partially resolved** | The QA report exists. `server/tests/setup/testDb.js#assertSafeTestDatabase` requires exactly `changelens_test` and `models.test.js` rejects `contest`. `docs/CODE0_EXPERIENCE.md` still lists five pending activities. |
| Low L1 · Maintenance and request volume | **Unresolved, non-blocking** | `ProjectsPage.jsx` still fetches details per project. The list uses readiness caching, and the `listChecks` adapter appears unused by the application. Neither warrants delaying the demo. |

## Approval integrity

In `server/src/services/changeRequest.service.js`, `updateChange` clears the previous checklist on retargeting. A changed type, title or description clears the snapshot and returns an analyzed request to draft. `validationChecklist.service.js#resetEvidence` retires the ID and clears status to pending, note and verification time. Priority alone preserves valid evidence.

`analyzeChange` treats first or stale analysis as requiring fresh outcomes, including checks recorded during draft. It stores the analyzed type and graph revision. `readiness.service.js#isAnalysisStale` detects a mismatched revision or type, including legacy snapshots without the type. `approveChange` recomputes readiness from database state and requires in_review plus all gates. Only then does it guard the project, set approval status and time, append activity and save. Prior historical approvals are not revalidated.

**Independent reproduction.** I ran the actual service functions with Mongoose document validation, substituting in-memory reads, writes and transaction execution. Starting from a passed, eligible single-service request, I changed the type at the same revision, repeated with an advanced revision, and separately changed title and description. All four returned to draft, blocked approval after editing and again after analysis, produced a different check ID with blank pending evidence, and approved after a fresh pass. These checks exercise business logic only.

**Regression evidence.** `server/tests/approvalIntegrity.test.js` covers generated and manual outcomes, both revision cases, old-ID rejection, draft results, legacy snapshots, a changed expectation, partial completion and same-input preservation. `server/tests/api.test.js` checks retargeting. The source matches the tested candidate below.

**Narrow API limitation.** `updateCheckBodySchema` accepts definition and outcome fields together. `updateValidationCheck` resets a changed manual definition, then applies any explicitly supplied result. In a separate in-memory check, sending a changed expectation with `passed` and the original note produced a new ID but retained eligibility. This required explicitly resubmitting the note. It did not occur on a type edit or a definition-only edit. `ValidationChecklist.jsx#handleSubmitModal` sends definitions separately. The existing regression covers that normal flow. For the evaluator UI this is non-blocking. If separate verification is mandatory for API clients, reject mixed submissions and test that rule before claiming enforcement.

## Concurrency decision

- `server/src/services/transaction.js#transactional` propagates the Mongoose session through async local storage, uses snapshot reads and majority writes, and rejects callback replay with HTTP 409 `WRITE_CONFLICT`. Competing change, analysis, checklist and approval writes contend on the same request document. Approval status, time and activity commit together.
- `guardProject` increments a private write sequence on the same Project that topology changes update. This creates a write conflict that a snapshot read alone would miss. Approval does not increment the graph revision. `dependency.service.js`, `service.service.js` and `server/scripts/seed.js` pair relevant topology changes with revision updates in transactions.
- `approvalIntegrity.test.js#interleave` pauses one database operation, commits the competing HTTP request and then releases the first. It asserts 409 and the conflict code. Both orders are covered for edge insertion, check failure and type edit. Additional tests cover service type change and rollback of an edge after an injected revision-write failure. Assertions inspect persisted state, not just HTTP success.
- Limits are acceptable for this demo. An approval committed first is historical at that revision. Project-level contention can require a reload. Transactions cover overlapping writes, not every later edit from a stale browser. No simultaneous double-approval case was identified in the race suite. All writers must use the corrected paths and a transaction-capable database. Direct database changes and older writers are outside these guarantees.

## Reproducibility and QA evidence

I compared `docs/PHASE7A_REVIEW.md`, `docs/PHASE7B_REPORT.md` and `docs/TESTING_REPORT.md` with the current tree. Recomputing the QA report’s sorted path, NUL and file-digest fingerprint across 94 files produced an exact match, `328bf66feaf1905c7708cf313e8bbc32262be3a8b9560716d550100f34b992a2`. This ties the prior report to the inspected inputs, without independently proving its execution.

| Check | Phase 7B recorded | Phase 7C independent result |
|---|---|---|
| Root, server and client installs | All passed | All three offline lockfile installs passed using the local npm cache, with server install scripts disabled as in Phase 7B. |
| Backend | 61/61 across six files | Exit 1. 12 passed, 5 failed, 44 skipped. Loopback bind failed with `EPERM` on 127.0.0.1. Direct retry of the integrity suite skipped all 13 cases during replica-set setup. This is an environment failure. |
| Frontend | 17/17 | 17/17 across two files passed. |
| ESLint | Passed | Exit 0, no diagnostics. |
| Production build | Passed in 1.16 s | Passed in 1.19 s with `VITE_API_BASE_URL=/api`, 2,371 modules, 616.54 kB main JS chunk and 200.95 kB gzip. |
| Browser | Local Chrome smoke passed, including graph change, blocked approval, recovery and persisted approval after reconnect | Reviewed prior evidence only. No browser or hosted check in this review. |

I used Node 25.6.0 and npm 11.12.1 in a temporary copy of the 94 inputs with both database URI variables empty. Commands were `npm ci --offline --no-audit --no-fund` in each package with `--ignore-scripts` added for server, then root `npm run test:server`, `npm run test:client`, `npm run lint` and `npm run build`. The copy was removed. The local-storage warning, dependency deprecations and bundle warning did not fail the client checks. This establishes cached installation and build reproducibility for the candidate, not a cold install from Git.

**Release inventory before this report.** Git showed 40 tracked paths, 27 tracked changes including the deletion of `InitializationPage.jsx`, and 75 untracked files. The untracked set includes React pages and adapters, backend models, services including `transaction.js`, controllers, validators, seed, tests, replica-set harness and QA reports. `git diff --check` passed for tracked edits only. The local workflows directory was empty and no remote was configured. No hosted repository state was inferred.

## Deployment boundary and remaining gates

The minimal private demo in Phase 7B is suitable. Use one protected HTTPS origin serving the UI and proxying `/api`. Restrict the backend origin to that gateway. Use fictional TalentHub records in a dedicated disposable replica set with database-scoped credentials. Avoid production credentials and data. A role system is unnecessary for this shared demo.

`server/src/config/env.js#parseEnv` requires a production database URI and explicit HTTPS origins. `server/src/config/db.js#connectDatabase` checks topology, initializes models and omits the URI from connection failure messages. `server/server.js` refuses disconnected production startup. `server/tests/health.test.js` checks configuration and error redaction. Git ignore checks covered environment variants, installed packages and build output. Both example templates are tracked, with blank database values and only a public client base URL. No private environment file was read.

**Exposure remains unverified.** `server/src/app.js#createApp` permits requests without Origin and mounts the API without authentication. CORS cannot restrict direct API clients. The source and local QA do not establish hosted ingress, database identity or data contents. Nothing in this review required access to production data.

1. **Before releasing source**, capture the complete intended files and deletion in a reviewed commit. Verify a fresh checkout in CI or an equivalent loopback-enabled runner, including all 61 server cases, client tests, lint and build. Keep generated output and credentials out.
2. **Before evaluator access**, verify anonymous denial at both UI and API, including the direct backend address. Confirm demo-only database scope, authorized deep-link refresh, healthy storage and the blocked-to-approved flow through the gateway.

The local listener restriction alone is not an application defect. The missing release snapshot and unverified access boundary are the release blockers.
