# ChangeLens testing report

For the current hosted application, see [deployed release verification](#deployed-release-verification). The Phase 7B and Phase 9 runs below are historical.

## Phase 7B baseline

The final local run on 23 December 2026 passed **61 backend tests and 17 frontend tests**, ESLint, and the production frontend build. A separate loopback browser smoke test passed on the built client and real API. The Phase 7 report was missing at the start of the review.

## Tested source and environment

- Working-tree candidate based on `553cca1afa2e01444185e8cead2e403989ef076b`. The candidate includes tracked edits and untracked implementation files. That SHA identifies the baseline only.
- Tests ran in a clean temporary copy populated with the tracked files still present and unignored additions. The copy excluded local environment files and generated output. All 94 verified files matched the tested copy byte for byte. The count includes the source and configuration under `client/` and `server/` and the root package manifest, lockfile, and ESLint configuration. The source fingerprint was `328bf66feaf1905c7708cf313e8bbc32262be3a8b9560716d550100f34b992a2`, computed by hashing each sorted relative path, a NUL byte, and the raw SHA-256 digest of that file.
- macOS arm64, Node.js 25.6.0, npm 11.12.1, Vitest 3.2.7, Vite 6.4.6, and system MongoDB 7.0.29. MongoDB ran as a disposable single-node replica set managed by `mongodb-memory-server`. The browser run used Chrome Headless Shell 152.0.7977.75.

## Command results

| Command | Exit | Observed result |
| --- | --- | --- |
| `npm ci --offline --no-audit --no-fund` | 0 | Root dependencies installed from the lockfile and local npm cache. |
| `npm --prefix server ci --offline --no-audit --no-fund --ignore-scripts` | 0 | Server dependencies installed from the lockfile. The existing system MongoDB binary supplied the database for tests. |
| `npm --prefix client ci --offline --no-audit --no-fund` | 0 | Client dependencies installed from the lockfile and local npm cache. |
| `TEST_MONGODB_URI='' npm test` | 0 | **61/61** backend tests in 6 files and **17/17** frontend tests in 2 files. |
| `npm run lint` | 0 | ESLint completed without diagnostics. |
| `VITE_API_BASE_URL=/api npm run build` | 0 | 2,371 modules transformed in 1.16 seconds. Main JavaScript chunk was 616.54 kB minified and 200.95 kB gzip. |
| `git diff --check` | 0 | No whitespace errors in the tracked patch. |

The first sandboxed backend run failed to bind loopback ports with `EPERM`. The completed run had loopback access. The first browser run on a fresh database exposed a startup conflict with collection initialization. Startup now waits for model initialization, and the final empty-database smoke run passed. MongoMemoryServer warned about using system MongoDB 7.0.29 in place of its requested 8.3.16. Frontend tests emitted a Node local-storage path warning. Vite warned that the main chunk exceeded 500 kB, and npm reported existing dependency deprecations. The commands above completed successfully with those warnings.

## Regression coverage

| Area | Evidence |
| --- | --- |
| Material change invalidation | HTTP tests cover request type changes with an unchanged and an advanced graph revision, description edits, and older snapshots without an analyzed type. They check pending outcomes, cleared notes and timestamps, retired check IDs, blocked approval before reanalysis and fresh verification, and successful approval afterward. |
| Evidence preservation | Same-input reanalysis and a priority-only edit retain completed checks. Redefining a manual check's expectation retires its prior outcome and ID. |
| Races and rollback | Tests pause an operation after its snapshot reads, let a competing HTTP request commit, then release the paused operation. They cover both commit orders for approval with an edge insertion, a checklist failure, and a type edit. They also cover a service template change and an injected graph revision write failure. Assertions inspect stored request, check, edge, and revision state. |
| Frontend regression gaps | A pending debounced Service Catalog search leaves old rows visible until the response arrives. A failed readiness refresh clears the stale percentage and a subsequent search can refetch it. |
| Configuration | Health and environment tests cover production database configuration, explicit HTTPS origins, degraded health, and redacted unexpected errors. Test database safety rejects names such as `contest`. |

The 13 approval integrity cases can be rerun independently with `TEST_MONGODB_URI='' npm --prefix server test -- tests/approvalIntegrity.test.js`. They use a real isolated database. The concurrency cases interleave operations with promises and require no sleep-based timing.

## Local full-stack smoke evidence

A temporary Chrome automation script used the production frontend build, a same-origin loopback Express server with an SPA fallback, and a fresh fictional TalentHub database. The browser rendered six nodes and seven edges and opened the seeded change from its details URL. The workflow blocked immediate approval, recorded five check results through the UI, and rejected approval after an edge change made those results stale. Reanalysis showed a circular dependency warning and produced five pending checks with blank results. A failed required check blocked approval. After all five UI results were saved again, approval succeeded and the read-only view survived a database reconnect and a direct-page reload. A referenced-service delete returned HTTP 409. The smoke run recorded no browser JavaScript or console errors.

The existing Supertest suite provides cross-project rejection, draft retargeting, deletion guards, invalid input, and dashboard coverage. The Postman collection was inspected as a release asset. This run used Supertest and Chrome for execution.

## Historical Phase 7 follow-ups

- Run CI against the eventual release commit. This checkout had an empty workflows directory and no configured remote.
- Phase 7 proposed a restricted access gateway. The deployed assessment application now uses a shared public workspace with fictional data. Current hosted and local checks are recorded below.
- Reconcile the draft test-plan scenario for a persisted `blocked` status with the current computed readiness blocker. The local run exercised fail, block, and recover using the implemented workflow.
- Code0 activity evidence was pending during Phase 7B. The author supplied the confirmed activities in Phase 9. See the [Code0 evidence log](CODE0_USAGE.md).

## Phase 9 verification

This run predates the orange theme and current public workspace. Its former demo access configuration is superseded.

On 24 December 2026, Codex ran the current working-tree source in a clean temporary copy based on `553cca1`. The copy included untracked source, including the Phase 8 demo access gate, and excluded local environment files and prior build output. All 101 application and configuration files in the tested copy matched the workspace byte for byte. This run is separate from the Phase 7B results above. Environment was macOS arm64, Node.js 25.6.0, npm 11.12.1, MongoDB 7.0.29 as a disposable replica set, and Chrome Headless Shell 152.0.7977.75.

| Check | Observed result |
| --- | --- |
| Root, server, and client lockfile installs | Passed using the local npm cache. Server install scripts were disabled and the system MongoDB binary was used for tests. |
| `TEST_MONGODB_URI='' npm test` | Exit 0. 62 backend tests in six files and 18 frontend tests in three files passed. |
| `npm run lint` | Exit 0. No diagnostics. |
| `npm run format:check` | Exit 0. All matched application files passed. |
| `VITE_API_BASE_URL=/api npm run build` | Exit 0. Vite 6.4.6 built 2,372 modules in 1.15 seconds. Main JavaScript chunk was 620.93 kB minified and 202.06 kB gzip. |
| `npm run seed` twice | Exit 0 on both runs. The first created one fictional project, six services, seven edges, and one draft. The second reported no duplicate creations. |
| `npm run dev` | Vite started on 5173 and Express started on an alternate API port with a healthy isolated database. That run also checked the superseded restricted access configuration. |
| Local browser smoke and screenshots | Confirmed project overview, service catalog, graph, and change detail pages. Pending evidence blocked approval. The browser saved five fictional verification notes, approved through the confirmation dialog, and reloaded the direct details route into the read-only audit view. The persisted API status was approved. No browser console errors were recorded. [Screenshot gallery](screenshots/README.md) |

Non-blocking warnings covered npm dependency deprecations, the system MongoDB version differing from the memory server’s requested binary, Node’s local-storage test path, and the Vite chunk size. The browser used a loopback server with an SPA fallback in front of the built client and Express app. Hosted deployment and remote CI were outside this run. The historical access tests applied to the earlier configuration.

## Deployed release verification

24 December 2026. Application source `ef062b390aaefe6e86a8bc428f11614cfdacf73c` was tested from a clean Git archive. Dependencies installed from all three lockfiles using a local npm cache and the system MongoDB binary. Local checks used Node.js 25.6.0, npm 11.12.1, Vitest 3.2.7, MongoDB 7.0.29 on a disposable replica set, and Chrome Headless Shell 152.0.7977.75.

| Check | Result |
| --- | --- |
| `TEST_MONGODB_URI='' npm test` | Passed. **63 backend tests in 6 files and 19 frontend tests in 3 files.** |
| `npm run lint` | Passed with no diagnostics. |
| `npm run format:check` | Passed for all matched files. |
| `npm run build` with the deployed `VITE_API_BASE_URL` | Passed in 1.14 seconds. Vite 6.4.6 transformed 2,373 modules. The 636.45 kB JavaScript bundle and 47.69 kB stylesheet matched the assets served by Vercel byte for byte. |
| Local seed and approval smoke | Seeded TalentHub and ShopFlow in a disposable database. A second run created no duplicate records. Pending checks blocked approval. Five browser saves enabled approval, and the approved audit state persisted after deep-link reload. |

Warnings covered MongoDB’s system binary version, Node’s local-storage path, dependency deprecations, and the JavaScript chunk size. All listed commands exited successfully.

### Hosted checks

- [Landing page](https://change-lens-nine.vercel.app/) returned HTTP 200. **Launch Demo** and `/demo` opened [Projects](https://change-lens-nine.vercel.app/projects) without credentials. A fresh Chrome session loaded the overview and direct change-detail URLs without console or network errors.
- [Railway health](https://changelens-production-00ecb394.up.railway.app/api/health) returned HTTP 200 with `healthy`, `connected`, and `production`. The API returned the deployed origin in its CORS response and the browser loaded both projects directly.
- TalentHub showed six services, seven dependencies, and two seeded drafts. ShopFlow showed six services, six dependencies, and one seeded draft.
- The temporary fictional TalentHub request produced two direct and two indirect dependents and five required checks. Pending checks disabled approval. A saved failed result persisted after reload and kept approval blocked. Cleanup returned the temporary request to draft, deleted it, and verified both original TalentHub drafts remained. Final approval was exercised locally to avoid leaving an irreversible record in the shared demo.
- Nine [screenshots](screenshots/README.md) came from the deployed app. No cloud database administration or hosted CI run was part of this verification.
