# ChangeLens screenshot gallery

Captured from the [deployed ChangeLens app](https://change-lens-nine.vercel.app/) on 24 December 2026. Workspace and landing views use 2160 × 1350 pixel captures. The impact, checklist, and readiness images show focused browser captures at the same pixel scale.

| View | What it shows |
| --- | --- |
| [Landing page](landing.png) | Orange, white, and black UI with the interactive fictional ShopFlow preview |
| [Projects](projects.png) | The live TalentHub and ShopFlow projects |
| [Dashboard](dashboard.png) | TalentHub topology totals, change requests, readiness, and activity |
| [Service catalog](service-catalog.png) | Six fictional TalentHub services with types and criticality |
| [Dependency graph](dependency-graph.png) | Seven directed TalentHub edges and graph controls |
| [Change request details](change-details.png) | Request metadata, impact analysis, readiness, and activity |
| [Impact analysis](impact-analysis.png) | Two direct and two indirect dependents of User Database, with shortest paths |
| [Validation checklist](validation-checklist.png) | Five required manual checks covering the target and affected services |
| [Release readiness](release-readiness.png) | Approval blocked while required checks are pending |

## Walkthrough

Select **Launch Demo**, open **TalentHub** or **ShopFlow**, and navigate from the service catalog and graph to the project’s change requests. The change details, impact, checklist, and readiness captures used a temporary fictional TalentHub request. It was removed after verification. For a complete approval walkthrough use the [local seed and startup instructions](../../README.md#run-locally) and follow the same flow on your own database. [Live smoke evidence](../TESTING_REPORT.md#deployed-release-verification)
