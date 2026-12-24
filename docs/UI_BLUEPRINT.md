# ChangeLens — UI/UX Blueprint

**Document Version:** 1.0 (Phase 0 Blueprint)

This blueprint preserves the initial visual and UX plan. The deployed interface uses an orange, white, and black palette with a landing page and a shared live workspace. See the [live screenshot gallery](screenshots/README.md).

**Design Philosophy:** Minimal, high-clarity developer tool inspired by Linear / Vercel / GitHub engineering interfaces. Functional density without clutter, decorative gradients, or unnecessary animations.

---

## 1. Visual Design System

### 1.1 Color Palette (White, Slate & Indigo)
| Token / Role | Tailwind Classes | Hex Reference | Usage |
|---|---|---|---|
| **App Background** | `bg-slate-50` | `#F8FAFC` | Main canvas behind cards/panels |
| **Surface / Card** | `bg-white` | `#FFFFFF` | Cards, tables, forms, modals, sidebar |
| **Border / Divider** | `border-slate-200` | `#E2E8F0` | Subtle structural borders |
| **Primary Text** | `text-slate-900` | `#0F172A` | Headings, key metrics, entity titles |
| **Secondary Text** | `text-slate-600` | `#475569` | Descriptions, metadata, table labels |
| **Muted Text** | `text-slate-400` | `#94A3B8` | Placeholders, timestamps, disabled labels |
| **Primary Accent (Indigo)** | `bg-indigo-600 hover:bg-indigo-700 text-white` | `#4F46E5` | Primary CTAs, active nav indicator, focus rings |
| **Accent Soft** | `bg-indigo-50 text-indigo-700 border-indigo-200` | `#EEF2FF` | Selected node highlight, info tags |
| **Success / Passed / Approved** | `bg-emerald-50 text-emerald-700 border-emerald-200` | `#059669` | Passed checks, Approved status, 100% readiness |
| **Warning / Pending / Stale** | `bg-amber-50 text-amber-700 border-amber-200` | `#D97706` | Pending checks, stale snapshot banner, Medium impact |
| **Danger / Failed / Blocked** | `bg-rose-50 text-rose-700 border-rose-200` | `#E11D48` | Failed checks, Blocked status, Critical/High impact |
| **Neutral / Draft / Cancelled** | `bg-slate-100 text-slate-700 border-slate-200` | `#475569` | Draft status, optional tags, cancelled state |

### 1.2 Typography & Spacing
- **Font Family:** `Inter`, system-ui, `-apple-system`, sans-serif (fallback sans stack; monospace `JetBrains Mono` / `ui-monospace` for IDs, dependency paths, and formula readouts).
- **Scale:**
  - Page title: `text-2xl font-semibold tracking-tight text-slate-900`
  - Section heading: `text-base font-semibold text-slate-900`
  - KPI value: `text-3xl font-semibold tabular-nums text-slate-900`
  - Body text: `text-sm text-slate-700`
  - Caption / metadata: `text-xs text-slate-500`
- **Spacing:** Consistent 4px grid (`gap-4`, `p-5`/`p-6` cards, `max-w-7xl mx-auto` content container).
- **Borders & Radii:** Crisp `rounded-lg` cards/buttons, `rounded-md` inputs/badges, subtle `shadow-sm` only on elevated surfaces and modals.
- **No decorative clutter:** Zero hero/marketing landing page, zero animated background blobs, zero gratuitous gradients. App opens directly into the workspace Dashboard (or Project selector if zero projects exist).

---

## 2. Navigation Structure & Application Shell

```
+-------------------------------------------------------------------+
| Top Bar: [Project Switcher v]    [Breadcrumb]    [+ New Change]   |
+-------------------+-----------------------------------------------+
| Left Sidebar      | Main Content Area (Scrollable)                |
| (Collapsible on   |                                               |
|  mobile/tablet)   |                                               |
|                   |                                               |
| ChangeLens logo   |                                               |
| ----------------- |                                               |
| Workspace         |                                               |
|  • Dashboard      |                                               |
|  • Projects       |                                               |
|                   |                                               |
| Active Project    |                                               |
|  • Service Catalog|                                               |
|  • Dependency Graph                                               |
|  • Change Requests|                                               |
|                   |                                               |
| Context tabs inside Change Request detail:                        |
|  [Overview & Impact] [Validation Checklist] [Release Readiness]   |
+-------------------+-----------------------------------------------+
```

### Route Map (React Router — Implemented in Phase 5)
| Route | Screen | Notes |
|---|---|---|
| `/` | Redirects to `/projects/:activeProjectId/overview` or `/projects` if none exist | Avoids empty marketing landing page |
| `/projects` | Projects List & Create/Edit | Global entry point for switching/managing projects |
| `/projects/:projectId/overview` | Project Overview / Dashboard | Project KPIs, distributions, recent changes & activity |
| `/projects/:projectId/services` | Service Catalog | Table, filters, create/edit/details modal, safe delete feedback |
| `/projects/:projectId/dependencies` | Dependency Graph | Interactive React Flow graph + Add/Delete dependency panel (positions are client view state only) |
| `/projects/:projectId/changes` | Change Requests | Table, filters, readiness bars, create/edit/delete draft modal |
| `/projects/:projectId/changes/:changeId` | Change Request Details | Unified workspace: Overview, Impact Analysis, React Flow Impact Visualization, Stale Banner, Validation Checklist, Release Readiness Panel, and Activity Timeline |
| `*` | Not Found Page | Actionable link back to `/projects` |

*(Implementation note: Rather than splitting Validation Checklist and Release Readiness into separate routes, Phase 5 combines them onto `/projects/:projectId/changes/:changeId` so reviewers can verify impact graphs, record check outcomes, and watch server-computed readiness gates update together in one cohesive view.)*

---

## 3. Screen-by-Screen Blueprint

### Screen 1 — Dashboard (`/projects/:projectId/dashboard`)
**Purpose:** Single-glance engineering health view for the active project.
- **Header:** Project name, status badge, description, primary CTA `+ New Change Request`.
- **KPI Grid (2 rows × 3 or responsive 6-card grid):**
  1. Total Services
  2. Total Dependencies
  3. Active Change Requests (`Draft`, `Impact Analyzed`, `In Validation`, `Blocked`)
  4. Potentially Impacted Services (unique services across active analyzed changes)
  5. Validation Progress (aggregate % of required checks passed across active changes)
  6. Approved / Blocked Changes (split readout: e.g. `4 Approved · 1 Blocked`)
- **Lower Split Layout (2 columns on desktop):**
  - Left (7 cols): **Active Change Requests** compact table (Title, Target Service, Status badge, Readiness bar, Link to detail).
  - Right (5 cols): **Recent Activity** feed (chronological timestamped events with type icon + short summary + link to change request).
- **Empty State:** If project has 0 services, shows a clean onboarding card with 3 numbered steps: (1) Register Services → (2) Map Dependencies → (3) Create Change Request.

### Screen 2 — Projects (`/projects`)
**Purpose:** Manage all ChangeLens projects.
- **Header:** Page title, count badge, `+ New Project` CTA.
- **Content:** Clean card/table grid displaying Project Name, Description, Status badge (`Active`/`Archived`), Service Count, Dependency Count, Active Changes Count, Updated Timestamp, and Actions (`Open`, `Edit`, `Archive`, `Delete`).
- **Create / Edit Modal:** Accessible form with `name` (required), `description`, `status` (edit only). Inline Zod-aligned validation errors.
- **Safe Delete Modal:** Explains consequences; if server returns `409 Conflict` (services still exist), displays clear error message with count of existing services and suggests archiving instead.

### Screen 3 — Service Catalog (`/projects/:projectId/services`)
**Purpose:** Register, edit, filter, and safely delete software components.
- **Toolbar:** Search input (by name), Type filter dropdown (`All`, `Frontend`, `Backend/API`, `Database`, `External Service`, `Infrastructure`), Criticality filter dropdown (`All`, `Low`, `Medium`, `High`, `Critical`), `+ Add Service` CTA.
- **Data Table Columns:**
  - Service Name (with subtle type icon)
  - Type Badge
  - Criticality Badge (color-coded)
  - Dependency Summary (`X depends on · Y dependents`)
  - Description (truncated with tooltip/expand)
  - Actions (`Edit`, `View in Graph`, `Delete`)
- **Create / Edit Modal:** Fields: `name`, `description`, `type`, `criticality`.
- **Safe Delete Feedback:** If blocked by dependencies or change requests, displays structured message listing exact counts (e.g., *"Cannot delete Payments API: referenced by 3 dependencies and 1 change request."*).

### Screen 4 — Dependency Graph (`/projects/:projectId/graph`)
**Purpose:** Visualize and edit directed service dependencies (`A -> B` means `A depends on B`).
- **Layout:** Full-height workspace split into Graph Canvas (left ~72%) and Dependency Side Panel (right ~28%, collapsible on narrow screens).
- **Always-Visible Legend Banner:**
  - Explicit direction rule: **`A → B` means Service A depends on Service B.**
  - Color key for service types or criticality.
  - Cycle badge if `hasCycle === true` (*"Circular dependency detected — impact analysis handles cycles safely."*).
- **React Flow Canvas:**
  - Custom `ServiceNode` card showing service name, type badge, criticality pill, and connection handles.
  - Directed edges with clear arrowheads (`MarkerType.ArrowClosed`).
  - Built-in `<Controls />` (zoom/fit view), `<MiniMap />`, and `<Background />` (subtle dot grid in slate-200).
  - Clicking a node highlights its immediate incoming dependents and outgoing dependencies in indigo/amber, and previews them in the side panel.
  - Auto-layout algorithm (deterministic layered/grid layout helper in `client/src/utils/graphLayout.js` using topological-style grouping by `type` layer: Frontend → Backend/API → Database / External / Infrastructure) so nodes never pile on top of each other at `(0, 0)` without needing a heavy extra layout package!
- **Side Panel — Add & Manage Dependencies:**
  - **Add Dependency Form:** Select `Source Service (Dependent)` → `Depends on Target Service` + optional `description`. Submits to API; shows inline errors for self-dependency, duplicate edge, or invalid selection.
  - **Selected Node / All Edges List:** Filterable list showing `A → B` rows with delete button (`Trash`) and confirmation.
- **Empty State:** If fewer than 2 services exist, prompts user to add services before creating dependencies.

### Screen 5 — Change Requests (`/projects/:projectId/changes`)
**Purpose:** List, filter, and create change requests for the active project.
- **Toolbar:** Search input, Status filter, Priority filter, Change Type filter, `+ New Change Request` CTA.
- **Data Table Columns:**
  - Title (clickable link to Change Details)
  - Target Service (name + type badge)
  - Change Type
  - Priority badge
  - Status badge
  - Impact Count (`—` if not analyzed, else e.g. `4 affected`)
  - Readiness (`—` or compact progress bar + `%`)
  - Created Date
- **Create Change Request Modal:** `title`, `description`, `targetServiceId` (dropdown of project services), `changeType`, `priority`.

### Screen 6 — Change Details & Impact Analysis (`/projects/:projectId/changes/:changeId`)
**Purpose:** Persistent Change Request workspace header + Impact Analysis results and Activity Timeline.
- **Persistent Change Request Header (shared across Tabs 6, 7, 8):**
  - Breadcrumb: `Change Requests / <Title>`
  - Title, Status badge, Priority badge, Change Type tag, Target Service badge, Created timestamp.
  - Quick status summary pills: Affected count · Readiness `%`.
  - Tab Bar: `Impact Analysis` | `Validation Checklist` | `Release Readiness`.
  - **Stale Snapshot Banner (conditional):** Shown whenever `isImpactStale === true` — warns that dependencies changed after the last analysis and offers a one-click `Re-run Impact Analysis` button.
- **Impact Analysis Tab Content:**
  - **Action Bar:** `Run Impact Analysis` / `Re-run Impact Analysis` primary button (disabled when `Approved` or `Cancelled`). Last analyzed timestamp shown beside it.
  - **Potential Impact Disclaimer Banner:** *"Impact analysis identifies **potentially affected** components based on registered dependencies. It does not indicate confirmed failures."*
  - **Cycle Warning Banner (conditional):** Shown if `impactAnalysis.hasCycle === true`.
  - **Summary Cards:** Target Service (1), Direct Dependents (N), Indirect Dependents (M), Total Potentially Affected (N + M).
  - **Mini Focused Impact Graph (React Flow, read-only):** Highlights target node (indigo), direct dependents (rose/amber), and indirect dependents (slate/amber) — reusing the React Flow custom node component!
  - **Affected Services Table:** Columns: Service Name, Type, Criticality, Relationship (`Direct` / `Indirect`), Distance (hops), Impact Level badge, Dependency Path (`Web Checkout → Orders API → Payments API`).
  - **Activity History Timeline (collapsible / lower card):** Newest-first timestamped audit events for this change request.
- **Empty State (pre-analysis):** Clear callout explaining BFS reverse-dependency traversal with primary button `Run Impact Analysis`.

### Screen 7 — Validation Checklist (`/projects/:projectId/changes/:changeId/validation`)
**Purpose:** Manage manual verification checks across the target service and affected services.
- **Manual Testing Disclaimer:** Subtle info banner clarifying these are **manual validation checks**, not automated executed tests.
- **Action Bar:**
  - `Generate Suggested Checks` button (idempotent; shows toast with how many new checks were added vs. already present).
  - `+ Add Custom Check` button (opens modal: Service selector [limited to target + affected services], Title, Description, Expected Outcome, `Required for Approval` checkbox).
  - Compact filter chips: `All`, `Pending`, `Passed`, `Failed`, `Required Only`, plus Group-by-Service toggle.
- **Checklist Sections (grouped by Service: Target first, then Direct Dependents, then Indirect Dependents):**
  - Service header showing coverage pill (e.g., `2/2 Required Passed` or `⚠ Missing Required Check`).
  - Each check row/card shows:
    - Title + `Suggested` / `Custom` tag + `Required` / `Optional` tag.
    - Expected Outcome (editable) & Actual Outcome input/textarea.
    - Segmented status control or dropdown: `Pending` | `Passed` | `Failed`.
    - Save/Update feedback (inline saving indicator + error retry) and Delete button (disabled when change request is locked).
- **Empty State:** Prompts user to run Impact Analysis first (if unanalyzed), or click `Generate Suggested Checks` / `+ Add Custom Check`.

### Screen 8 — Release Readiness (`/projects/:projectId/changes/:changeId/readiness`)
**Purpose:** Transparent go/no-go decision view powered by the backend Release Readiness Engine.
- **Top Summary Card:**
  - Large Readiness Score (`tabular-nums`, e.g., `75%`) + segmented progress bar.
  - Explicit formula readout: `Required checks passed / Total required checks × 100` (e.g., `3 / 4 × 100 = 75%`).
  - Counters: Required Passed, Required Pending, Required Failed, Optional Checks.
  - Overall Verdict Banner: `READY FOR APPROVAL` (emerald) or `NOT READY — X blockers remaining` (rose/amber).
- **Gate Checklist Table (6 deterministic backend gates):**
  1. Impact analysis completed
  2. Impact snapshot up to date (not stale)
  3. Checklist contains at least one required check
  4. Target service has required validation coverage
  5. All affected services have required validation coverage
  6. All required checks have `Passed` status (0 pending, 0 failed)
  *(Each row shows Pass/Fail icon, label, and specific remediation link — e.g., jump to Impact tab or Validation tab.)*
- **Coverage Breakdown by Service Table:** Service Name, Role (`Target`/`Direct`/`Indirect`), Required Total, Passed, Pending, Failed, Coverage Status badge.
- **Decision Panel (disabled if locked as `Approved`/`Cancelled`):**
  - **Approve Release** button (enabled only when `canApprove === true`; optional approval note input). Shows inline tooltip/list of blocking reasons when disabled.
  - **Block Change** button (opens modal requiring a short blocking reason).
  - **Cancel Change** secondary danger action (with confirmation dialog).
- **Activity History Snippet:** Shows approval/blocking events and recent readiness changes.

---

## 4. Reusable Component Plan

| Category | Components |
|---|---|
| **Layout** | `AppShell`, `Sidebar`, `TopBar`, `ProjectSwitcher`, `ChangeRequestHeader` |
| **UI Primitives** | `Button`, `Card`, `Badge`, `StatusBadge`, `CriticalityBadge`, `ImpactBadge`, `Modal`, `ConfirmDialog`, `Input`, `Textarea`, `Select`, `EmptyState`, `ErrorBanner`, `LoadingSpinner`, `SkeletonTable`, `ToastProvider` |
| **Domain Components** | `ServiceFormModal`, `ServiceTable`, `DependencyGraphCanvas`, `ServiceNode`, `DependencySidePanel`, `ChangeRequestFormModal`, `ChangeRequestTable`, `ImpactSummaryCards`, `AffectedServicesTable`, `ValidationCheckCard`, `CustomCheckModal`, `ReadinessGateList`, `ServiceCoverageTable`, `ActivityTimeline` |

---

## 5. Cross-Cutting UI States & Accessibility

### Required States on Every Data-Driven Screen
1. **Loading:** Skeleton rows / subtle centered spinner (`aria-busy="true"`), never blank white flicker.
2. **Empty:** Actionable empty state explaining what the view does + primary CTA button (e.g., *"No dependencies mapped yet"* + focus/form callout).
3. **Error:** Inline `ErrorBanner` displaying server `error.message` (never raw stack traces) with a **Retry** button.
4. **Validation Error:** Field-level messages mapped directly from backend Zod `error.details` plus lightweight client-side required checks.
5. **Success Feedback:** Non-intrusive toast notifications for create/update/delete/analyze/approve actions.
6. **Disabled / Locked State:** Read-only banner and disabled mutation buttons on `Approved` / `Cancelled` change requests.

### Accessibility Baseline
- Semantic HTML landmarks (`<nav>`, `<main>`, `<header>`, `<table>` with `<thead>`/`<th>`).
- Explicit `<label htmlFor="...">` on every form control; `aria-invalid` and `aria-describedby` for field errors.
- Visible indigo focus rings (`focus-visible:ring-2 focus-visible:ring-indigo-500`).
- Status indicators always pair color with **text labels and/or icons** (never color alone).
- Modals trap focus appropriately, support `Escape` to close, and restore focus to trigger button.
- Responsive layouts down to `375px` mobile (collapsible sidebar drawer, horizontal scroll wrappers on dense tables, stacked graph/panel layout).
