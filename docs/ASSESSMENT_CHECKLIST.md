# Frigga Cloud assessment checklist

**Company** — Frigga Cloud Private Limited  
**Role** — Software Developer Intern  
**Source** — Recruitment requirements supplied by the project author for Phase 9.

## Technical and development requirements

| Requirement | Status | Evidence |
| --- | --- | --- |
| Build a small, functional MERN application | Verified locally | React UI, Express API on Node.js, and MongoDB via Mongoose. [Client entry point](../client/src/App.jsx) · [Server entry point](../server/server.js) · [Database connection](../server/src/config/db.js) |
| Define a practical problem and core user workflows | Documented | ChangeLens models service dependencies, estimates potential impact, and records manual validation and release approval. [Problem and workflow](../README.md#workflow) |
| Implement a functional frontend and backend APIs | Verified locally | Browser coverage includes navigation, graph rendering, impact analysis, checklist updates, and approval. HTTP routes and errors are documented. [Gallery](screenshots/README.md) · [API reference](API.md) · [Deployed release verification](TESTING_REPORT.md#deployed-release-verification) |
| Integrate MongoDB for persistent storage | Verified locally | Four domain models, unique indexes, embedded evidence, and transaction-capable replica set. The seed ran twice and approval persisted across a reload. [Models](../server/src/models) · [Model tests](../server/tests/models.test.js) · [Browser evidence](TESTING_REPORT.md#deployed-release-verification) |
| Implement input validation and error handling | Verified locally | Zod validates payloads, queries, and IDs. Express maps operational errors to structured responses, and Mongoose enforces model constraints. [Validation middleware](../server/src/middleware/validate.js) · [Validators](../server/src/validators) · [Error handler](../server/src/middleware/errorHandler.js) · [API tests](../server/tests/api.test.js) |
| Follow maintainable architecture and clean code practices | Evidenced | Routes, controllers, domain services, and models have separate responsibilities. Graph analysis and readiness are testable in isolation. React pages reuse components and API adapters. Lint and formatting checks passed. [Architecture](../README.md#stack-and-architecture) · [Domain logic](CORE_LOGIC.md) |
| Test major workflows, API responses, and database operations | Verified locally | 63 backend and 19 frontend tests passed for the deployed release. Coverage includes seeded workflow, model indexes, cross-project safeguards, stale approval, race interleavings, and credential-free launch. [Backend tests](../server/tests) · [Frontend tests](../client/src/tests) · [Test results](TESTING_REPORT.md#deployed-release-verification) |
| Document known limitations | Documented | Manual topology and verification, public writable demo without individual attribution, limited lifecycle, and scaling trade-offs. [README limitations](../README.md#known-limitations) · [Approval API boundary](PHASE7C_REVIEW.md#approval-integrity) |
| Use the Frigga Cloud Code0 VS Code extension and document 3–5 specific activities | Documented | Five Code0 activities document the assistance, findings, outcomes, and the author’s own verification. The log separates the review results from later implementation and regression testing. [Code0 evidence log](CODE0_USAGE.md) |
| Submit within 72 hours of the assessment email | Pending confirmation | The email receipt timestamp and submission timestamp were not supplied. The 72-hour window is confirmed by the author. |

## Public GitHub repository requirements

| Requirement | Status | Evidence |
| --- | --- | --- |
| Public GitHub repository | Verified public | The release includes the app, tests, README, screenshots, and Code0 evidence. [Submission repository](https://github.com/Mani2815/ChangeLens) |
| 1. Project name and description | Prepared | [README overview](../README.md#changelens) |
| 2. Features and functionality | Prepared | [Workflow](../README.md#workflow) · [API reference](API.md) |
| 3. Technologies used | Prepared | [Stack](../README.md#stack-and-architecture) |
| 4. Application architecture | Prepared | [Mermaid architecture and layers](../README.md#stack-and-architecture) · [Core logic](CORE_LOGIC.md) |
| 5. Setup and installation instructions | Prepared | [Prerequisites, installation, and environment](../README.md#run-locally) |
| 6. Instructions to run the application | Prepared | [Seed and local commands](../README.md#run-locally) · [Local walkthrough](screenshots/README.md#walkthrough) |
| 7. Screenshots or short demonstration | Prepared | [Nine deployed application views](screenshots/README.md) with key views embedded in the README |
| 8. AI development experience using Code0 | Prepared | [README Code0 summary](../README.md#code0-development-experience) |
| 9. Three to five specific Code0-assisted activities | Prepared | [README Code0 summary](../README.md#code0-development-experience) and [evidence log](CODE0_USAGE.md) |

## Evaluation criteria

| Criterion | Weight | Evidence for evaluation |
| --- | --- | --- |
| Technical implementation | 25% | MERN workflow steps work against real storage. API enforces input, project references, and approval rules. [API reference](API.md) · [Catalog-to-approval smoke run](TESTING_REPORT.md#deployed-release-verification) |
| Code quality and maintainability | 20% | Layered server, reusable client components and adapters, pure graph and readiness functions, lint and formatting results. [Architecture](../README.md#stack-and-architecture) · [Logic and trade-offs](CORE_LOGIC.md) |
| Problem-solving abilities | 15% | Reverse BFS, iterative cycle detection, idempotent checks, stale evidence invalidation, and transaction race tests demonstrate the core engineering decisions. [Algorithm source](../server/src/services/impactAnalysis.service.js) · [Integrity regression suite](../server/tests/approvalIntegrity.test.js) |
| AI tool usage | 15% | Five documented Code0 activities, supporting phase reviews, and personal checks for all five. The log distinguishes Code0 review results from implementation assistance and personal verification. [Evidence log](CODE0_USAGE.md) |
| Functionality and testing | 10% | 82 locally passing tests, production build, and real browser verification. [Testing report](TESTING_REPORT.md#deployed-release-verification) |
| GitHub repository and documentation | 10% | README, setup, screenshots, API, QA, and Code0 evidence are prepared locally. The final audit records the release evidence. [Submission audit](SUBMISSION_AUDIT.md) · [README](../README.md) · [Deployment and release guide](DEPLOYMENT.md) |
| Independent understanding | 5% | The author compared the original and current architecture, checked the API and approval safeguards, and ran 29 API/model, 14 logic/workflow, and 13 approval-integrity tests at `dce5844`. The existing Phase 6A Mac run passed 48 backend and 15 frontend tests, lint, and the build. [Independent verification](CODE0_USAGE.md) · [Personal verification steps](#personal-verification-steps) · [Review questions](PHASE7A_REVIEW.md#ten-technical-interview-questions) |

## Open items and scope

- **Submission deadline.** The author must send the public repository URL within 72 hours of the assessment email. The final audit covers the complete release candidate.
- **Demo and CI.** The [live demo](https://change-lens-nine.vercel.app/) was verified. The supplied recruitment requirements accept screenshots or a short demonstration. Hosted CI remains outside the documented results.
- **Historical blueprint differences.** The draft includes an explicit block/cancel lifecycle, blocked-change navigation, criticality-weighted impact levels, wider stored snapshot fields, and templates tailored by change type. The application uses computed blockers, direct/indirect levels, a narrower revisioned snapshot, and service-type templates. Generated mandatory checks are protected from deletion or weakening. These are scope differences in the project blueprint, not additional recruitment email requirements. [Blueprint](PROJECT_REQUIREMENTS.md) · [Phase 7 review differences](PHASE7A_REVIEW.md#medium--m1--requirements-and-implemented-contracts-diverge)

## Personal verification steps

The [Code0 evidence log](CODE0_USAGE.md) records the completed checks. To reproduce them, run from the repository root using the [local setup](../README.md#run-locally). The backend commands use the disposable test database.

| Activity | Run and inspect | Expected behavior |
| --- | --- | --- |
| **1A · Architecture** | Run `git ls-tree -r --name-only 553cca1 -- server/src server/tests` and `git ls-tree -r --name-only HEAD -- server/src/models server/src/routes server/tests/setup/testDb.js`. Trace the historical mount with `git show 553cca1:server/src/app.js`. | The baseline has a health route and health tests. Current source adds the domain models, CRUD routes, and isolated database harness. |
| **3A · REST API and integrity** | Run `TEST_MONGODB_URI='' npm --prefix server test -- tests/api.test.js tests/models.test.js`. Inspect `createDependency` in [dependency.service.js](../server/src/services/dependency.service.js) and the unique index in [Dependency.js](../server/src/models/Dependency.js). | Invalid IDs and cross-project edges return 400. Duplicate edges return 409. The integration and model cases pass. |
| **4A · Impact and approval** | Run `TEST_MONGODB_URI='' npm --prefix server test -- tests/coreLogic.test.js tests/workflow.test.js`. Trace `analyzeDependencyImpact` and `calculateReadiness`. [Impact source](../server/src/services/impactAnalysis.service.js) · [Readiness source](../server/src/services/readiness.service.js) | The TalentHub User Database change finds two direct and two indirect dependents, generates five required checks, and blocks approval until those checks pass. |
| **6A · Frontend debugging** | The author’s Mac run is documented. For an optional focused rerun, use `npm --prefix client test -- src/tests/workflows.test.jsx`. Inspect [ChangeRequestDetailsPage.jsx](../client/src/pages/ChangeRequestDetailsPage.jsx) and [ValidationChecklist.jsx](../client/src/components/changes/ValidationChecklist.jsx). | Stale responses cannot replace the current change. Silent refresh syncs saved rows and preserves dirty sibling drafts. |
| **7A/7C · Defect verification** | Run `TEST_MONGODB_URI='' npm --prefix server test -- tests/approvalIntegrity.test.js`. Inspect evidence invalidation in [changeRequest.service.js](../server/src/services/changeRequest.service.js) and project coordination in [transaction.js](../server/src/services/transaction.js). | A material edit clears prior evidence and blocks approval until fresh validation. Race tests assert HTTP 409 and check that conflicting writes do not leave partial state. |

For future reruns, record the checkout SHA, the observed result or test count, and a short source observation.
