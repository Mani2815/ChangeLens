# ChangeLens Phase 7B report

> Historical review. The deployment status and access recommendations below describe the reviewed revision. The [deployed release verification](TESTING_REPORT.md#deployed-release-verification) records the current public demo.

24 December 2026

**Deployment verdict** — The approval fixes passed local release verification. Keep the unauthenticated workspace off the public internet. A private evaluator demo is the next release target once a complete commit passes CI and the hosted access checks below. See [Phase 7A review](PHASE7A_REVIEW.md) and [QA evidence](TESTING_REPORT.md).

## Root causes and implementation decisions

| Finding | Root cause | Phase 7B change |
| --- | --- | --- |
| H1 · Old evidence qualified a changed request | A type edit cleared the snapshot while keeping passed checks. Reanalysis treated the absent snapshot as first analysis and reused checks keyed by service and service type. Manual outcomes could survive as well. | A type, title, or description edit returns the request to draft and resets all retained outcomes to pending, clears notes and timestamps, and replaces the check IDs so old submissions fail. A target change clears the previous checklist. First analysis also clears outcomes recorded while in draft. |
| H1 · Legacy records lacked the evidence context | Older snapshots held a graph revision without recording the analyzed request type. A current graph revision alone could conceal evidence reattached after an earlier type edit. | Snapshots record the analyzed type. Readiness blocks an open request with an older or mismatched snapshot until reanalysis and fresh validation. Same-input reanalysis and priority-only edits preserve evidence. A meaningful manual check definition edit also retires its previous result. |
| H2 · Approval raced separate documents | Approval read the project revision, then updated the request using a request timestamp. Another operation could advance the graph between those steps. Edge, service, and seed writes could also expose topology before revision tracking caught up. | Topology changes and their revision increments commit together. Approval reads both documents in one snapshot transaction and updates a private project write sequence before saving the approval. That write conflicts with a concurrent revision update without advancing the revision on approval. The seed increments it once when it adds topology. |
| H2 · Delayed request and checklist writes could overwrite approved state | Competing writers read the editable status, then saved later with no transaction boundary to reject a stale writer. | Change and checklist writes use snapshot transactions on the request document. Overlap on the request or project returns HTTP 409 `WRITE_CONFLICT` once a conflicting write wins. The user can review the latest state before retrying. Approval records its timestamp and activity in that same commit. |
| H3 · Public access and release contents | The API accepts direct requests without authentication. A large part of the application was outside the baseline commit. | Reviewed the tracked and untracked tree, exercised a clean temporary source copy, tightened ignore rules and production environment validation, and documented an access-restricted demo path. |

MongoDB transactions cover multiple API processes using the same database. They require a replica set or transaction-capable sharded cluster. The application checks topology and waits for model initialization at startup. Project-level writes can make independent operations on one busy project conflict, and a topology edit can stale other open reviews in the project. An approval that committed first remains a historical decision at its recorded revision. Direct database edits or an older application instance can bypass these guarantees, so switch all writers together. [Mongoose transaction guide](https://mongoosejs.com/docs/transactions.html)

## Files modified

| Area | Files |
| --- | --- |
| Change lifecycle and readiness | `server/src/services/changeRequest.service.js`, `validationChecklist.service.js`, `readiness.service.js`, `dashboard.service.js`, and `server/src/models/ChangeRequest.js` |
| Graph writes and transaction coordination | `server/src/services/transaction.js` (new), `dependency.service.js`, `service.service.js`, `project.service.js`, `server/src/models/Project.js`, and `server/scripts/seed.js` |
| Configuration and secret handling | `.gitignore`, `server/.env.example`, `client/.env.example`, `server/src/config/db.js`, `server/src/config/env.js`, and `server/src/middleware/errorHandler.js` |
| Tests | `server/tests/approvalIntegrity.test.js` (new), `server/tests/setup/testDb.js`, `server/tests/models.test.js`, `server/tests/health.test.js`, and `client/src/tests/workflows.test.jsx` |
| Documentation | `README.md`, `docs/API.md`, `docs/CORE_LOGIC.md`, `docs/TESTING_REPORT.md`, and this report |

Phase 7B used existing Mongoose support and test dependencies. The UI implementation and approval workflow were preserved. Clients that cache check IDs must refresh after invalidation. The API contract documents those IDs and the conflict response.

## Repository integrity

The starting tree had 40 tracked paths, 24 modified paths, one tracked deletion, and 71 untracked files. The baseline commit alone omits the frontend workspace and backend business logic. Review the following groups when preparing the release source.

- Include all three manifests and lockfiles, ESLint and Vite configuration, both environment templates, and the tracked edits and intended deletion of `client/src/pages/InitializationPage.jsx`.
- Include the untracked React pages, layouts and supporting workspace components, context providers, API adapters, utilities, and workflow tests under `client/src/`. Include the untracked API controllers, route modules, services, models, validators, middleware and utilities under `server/src/`, plus `server/scripts/seed.js`, `server/vitest.config.js` and the backend tests with their database harness.
- Include the API and core logic references, Postman collection, and QA reports with the release evidence. The clean temporary copy verified the implementation from lockfile installs through the production build.
- Ignore local `.env` and `.env.*` files except the committed `.env.example` templates. Ignore private key files, logs, installed dependencies, coverage, and build output. Git ignore checks confirmed that the local environment files, common environment variants, and `client/dist/` are ignored. The templates contain placeholders and public configuration. A targeted scan of release source found only the deliberately fake credential string in the error-redaction test.

The release source was tested as a working-tree candidate. The eventual commit still needs verification from a fresh checkout and CI. This work left Git history and remotes untouched.

## Minimal private demo

1. Serve the built UI and proxy `/api` under one HTTPS origin behind an existing identity-aware gateway or private network restricted to named evaluators. Keep the API origin private or reachable only from that gateway. Protect direct API requests as well as page requests. CORS limits browser cross-origin requests and leaves direct API traffic possible. [OWASP REST Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html)
2. Set `VITE_API_BASE_URL=/api` when building the demo client. Treat every `VITE_*` setting as public. Set the actual HTTPS origin in server `CLIENT_ORIGIN`, use `NODE_ENV=production`, and inject `MONGODB_URI` through the host's server-side secret store. Use credentials scoped to a dedicated demo database. Production validation rejects missing database configuration and invalid origins, and database connection diagnostics omit the URI.
3. Seed only the fictional TalentHub workspace in its disposable database. The test harness defaults to an isolated replica set. Keep any external `TEST_MONGODB_URI` confined to a disposable database named exactly `changelens_test` with dedicated credentials because tests erase its contents.
4. Before inviting evaluators, confirm an unauthenticated request cannot fetch either the UI or `/api/projects`, including through the backend's direct address. Check signed-in access, deep-link refresh, database health, and the blocked-to-approved workflow. Gateway access limits who can use the shared workspace. The application still has no per-user approval attribution or roles.

## Results and remaining limitations

**61 backend tests, 17 frontend tests, lint, production build, and loopback browser smoke passed.** The regression suite covers evidence reset and controlled race orders with persisted-state assertions. See [testing report](TESTING_REPORT.md) for command exits, environment, warnings, and gaps.

Existing approvals from before Phase 7B remain historical records and may need separate evidence review before anyone relies on them. Unapproved older snapshots require fresh analysis and checks. Generated templates still follow service type. The older blueprint's persisted block action and other draft contract differences remain outside this phase. Hosted access and persistence checks, a CI result for the release SHA, and real Code0 usage evidence remain open.
