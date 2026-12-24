# ChangeLens screenshot gallery

Captured on 24 December 2026 from the running production frontend build, Express API, and a disposable local MongoDB replica set. All records came from the fictional TalentHub seed. The screenshots show the request after analysis with five required checks pending.

| View | What it shows |
| --- | --- |
| [Dashboard](dashboard.png) | Project metrics, validation progress, and recent activity |
| [Service catalog](service-catalog.png) | Six fictional services with types and criticality |
| [Dependency graph](dependency-graph.png) | Seven directed edges and the graph controls |
| [Change request details](change-details.png) | Request metadata, impact summary, readiness, and activity |
| [Impact analysis](impact-analysis.png) | Two direct and two indirect dependents with shortest paths |
| [Validation checklist](validation-checklist.png) | Five required checks covering the target and four affected services |
| [Release readiness](release-readiness.png) | Current analysis and service coverage with approval blocked on pending checks |

## Local demo

Follow the [README setup](../../README.md#run-locally), run the seed, and open [the local workspace](http://localhost:5173). In **TalentHub**, open **Change Requests** and select **Add MFA recovery fields to User Database schema**. Run **Impact Analysis**, follow one dependency path, and inspect **Release Readiness**. Save a note and a passed outcome for each required check. Confirm approval and reload the detail page to see its read-only audit state. The Phase 9 browser run exercised this flow. [Verification report](../TESTING_REPORT.md#phase-9-verification)
