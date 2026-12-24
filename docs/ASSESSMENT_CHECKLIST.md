# Frigga Cloud assessment checklist

**Company** — Frigga Cloud Private Limited  
**Role** — Software Developer Intern  
**Source** — Recruitment requirements supplied by the project author for Phase 9.

## Technical and development requirements

| Requirement | Status | Evidence |
| --- | --- | --- |
| Build a small, functional MERN application | Verified locally | React UI, Express API on Node.js, and MongoDB via Mongoose. [Client entry point](../client/src/App.jsx) · [Server entry point](../server/server.js) · [Database connection](../server/src/config/db.js) |
| Define a practical problem and core user workflows | Documented | ChangeLens models service dependencies, estimates potential impact, and records manual validation and release approval. [Problem and workflow](../README.md#workflow) |
| Implement a functional frontend and backend APIs | Verified locally | Browser coverage includes navigation, graph rendering, impact analysis, checklist updates, and approval. HTTP routes and errors are documented. [Gallery](screenshots/README.md) · [API reference](API.md) · [Phase 9 verification](TESTING_REPORT.md#phase-9-verification) |
| Integrate MongoDB for persistent storage | Verified locally | Four domain models, unique indexes, embedded evidence, and transaction-capable replica set. The seed ran twice and approval persisted across a reload. [Models](../server/src/models) · [Model tests](../server/tests/models.test.js) · [Browser evidence](TESTING_REPORT.md#phase-9-verification) |
| Implement input validation and error handling | Verified locally | Zod validates payloads, queries, and IDs. Express maps operational errors to structured responses, and Mongoose enforces model constraints. [Validation middleware](../server/src/middleware/validate.js) · [Validators](../server/src/validators) · [Error handler](../server/src/middleware/errorHandler.js) · [API tests](../server/tests/api.test.js) |
| Follow maintainable architecture and clean code practices | Evidenced | Routes, controllers, domain services, and models have separate responsibilities. Graph analysis and readiness are testable in isolation. React pages reuse components and API adapters. Lint and formatting checks passed. [Architecture](../README.md#stack-and-architecture) · [Domain logic](CORE_LOGIC.md) |
| Test major workflows, API responses, and database operations | Verified locally | 62 backend and 18 frontend tests passed in Phase 9. Coverage includes seeded workflow, model indexes, cross-project safeguards, stale approval, race interleavings, and demo access. [Backend tests](../server/tests) · [Frontend tests](../client/src/tests) · [Test results](TESTING_REPORT.md#phase-9-verification) |
| Document known limitations | Documented | Manual topology and verification, shared access without individual attribution, limited lifecycle, and scaling trade-offs. [README limitations](../README.md#known-limitations) · [Approval API boundary](PHASE7C_REVIEW.md#approval-integrity) |
| Use the Frigga Cloud Code0 VS Code extension and document 3–5 specific activities | Documented | Five author-confirmed activities record assistance, files, verification scope, and outcomes. The author’s Phase 6A terminal results are distinguished from Code0 review results and later Codex work. [Code0 evidence log](CODE0_USAGE.md) |
| Submit within 72 hours of the assessment email | Pending confirmation | The email receipt timestamp and submission timestamp were not supplied. The 72-hour window is confirmed by the author. |

## Public GitHub repository requirements

| Requirement | Status | Evidence |
| --- | --- | --- |
| Public GitHub repository | Pending publication | The local tree contains the source and documentation. The existing commit omits much of the application, and no remote is configured in this checkout. |
| 1. Project name and description | Prepared | [README overview](../README.md#changelens) |
| 2. Features and functionality | Prepared | [Workflow](../README.md#workflow) · [API reference](API.md) |
| 3. Technologies used | Prepared | [Stack](../README.md#stack-and-architecture) |
| 4. Application architecture | Prepared | [Mermaid architecture and layers](../README.md#stack-and-architecture) · [Core logic](CORE_LOGIC.md) |
| 5. Setup and installation instructions | Prepared | [Prerequisites, installation, and environment](../README.md#run-locally) |
| 6. Instructions to run the application | Prepared | [Seed and local commands](../README.md#run-locally) · [Local walkthrough](screenshots/README.md#local-demo) |
| 7. Screenshots or short demonstration | Prepared | [Seven real application views](screenshots/README.md) with key views embedded in the README |
| 8. AI development experience using Code0 | Prepared | [README summary](../README.md#ai-development-experience) |
| 9. Three to five specific Code0-assisted activities | Prepared | [Five activities](CODE0_USAGE.md) backed by author confirmation, source files, and the available phase reviews |

## Evaluation criteria

| Criterion | Weight | Evidence for evaluation |
| --- | --- | --- |
| Technical implementation | 25% | MERN workflow steps work against real storage. API enforces input, references, access, and approval rules. [API reference](API.md) · [Catalog-to-approval smoke run](TESTING_REPORT.md#phase-9-verification) |
| Code quality and maintainability | 20% | Layered server, reusable client components and adapters, pure graph and readiness functions, lint and formatting results. [Architecture](../README.md#stack-and-architecture) · [Logic and trade-offs](CORE_LOGIC.md) |
| Problem-solving abilities | 15% | Reverse BFS, iterative cycle detection, idempotent checks, stale evidence invalidation, and transaction race tests demonstrate the core engineering decisions. [Algorithm source](../server/src/services/impactAnalysis.service.js) · [Integrity regression suite](../server/tests/approvalIntegrity.test.js) |
| AI tool usage | 15% | Five distinct Code0 activities and preserved source reviews with clear attribution. [Evidence log](CODE0_USAGE.md) |
| Functionality and testing | 10% | 80 locally passing tests, production build, and real browser verification. [Testing report](TESTING_REPORT.md#phase-9-verification) |
| GitHub repository and documentation | 10% | README, setup, screenshots, API, QA, and Code0 evidence are prepared locally. The complete commit and public repository are still pending. [README](../README.md) · [Deployment and release guide](DEPLOYMENT.md) |
| Independent understanding | 5% | The author's independent Phase 6A run is recorded. The candidate can use the review questions and source to explain edge direction, why 100% alone is insufficient, and why approval writes to both the project and change request. [Independent verification](CODE0_USAGE.md#4-phase-6a--debugging-and-regression-corrections) · [Review questions](PHASE7A_REVIEW.md#ten-technical-interview-questions) |

## Open items and scope

- **Required for submission.** Create a complete release commit, publish the public repository, and send its URL within the assessment window. Local verification applies to the current working-tree candidate.
- **Project release goals.** Hosted demo URLs, hosted smoke checks, and CI evidence for the release commit are pending. The supplied recruitment requirements accept screenshots or a short demonstration and do not separately require hosting or CI.
- **Historical blueprint differences.** The draft includes an explicit block/cancel lifecycle, blocked-change navigation, criticality-weighted impact levels, wider stored snapshot fields, and templates tailored by change type. The application uses computed blockers, direct/indirect levels, a narrower revisioned snapshot, and service-type templates. Generated mandatory checks are protected from deletion or weakening. These are scope differences in the project blueprint, not additional recruitment email requirements. [Blueprint](PROJECT_REQUIREMENTS.md) · [Phase 7 review differences](PHASE7A_REVIEW.md#medium--m1--requirements-and-implemented-contracts-diverge)
