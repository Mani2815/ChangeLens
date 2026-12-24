# ChangeLens architecture

The deployed MERN app uses a React single-page frontend on Vercel, an Express API on Railway, and a transaction-capable MongoDB Atlas database. The orange, white, and near-black public landing page includes a synthetic ShopFlow preview. The workspace uses live project data from the API. [Deployment guide](DEPLOYMENT.md) · [Screenshot gallery](screenshots/README.md)

```mermaid
flowchart LR
    Vercel["Vercel · Vite build"] --> Browser["React browser app"]
    Browser --> Landing["Landing page · bundled ShopFlow preview"]
    Browser --> Workspace["Live workspace · React Router and React Flow"]
    Workspace -->|Axios over HTTPS| Express["Railway · Express /api"]
    Express --> Validation["Helmet, CORS, Zod validation"]
    Validation --> Controllers["Routes and controllers"]
    Controllers --> Services["Domain services"]
    Services --> Logic["Impact analysis, checklist and readiness"]
    Services -->|Mongoose sessions| Atlas[("MongoDB Atlas · demo replica set")]
```

## Request and data flow

- React Router serves the landing page at `/` and the live project list at `/projects`. `/demo` redirects to the same project list. The workspace exposes project overview, service catalog, dependencies, and change requests under `/projects/:projectId`. Vercel’s SPA rewrite supports direct navigation and reloads. [Client routes](../client/src/App.jsx) · [Vercel configuration](../client/vercel.json)
- Axios uses the public `VITE_API_BASE_URL`. Express validates inputs with Zod and returns structured JSON errors. The public API accepts writes to fictional demo data. CORS controls browser origins and does not provide access control. [API reference](API.md) · [API client](../client/src/services/apiClient.js)
- `Project` owns the graph revision. `Service` belongs to a project and `Dependency` connects two of its services. `ChangeRequest` references a target service and embeds its impact snapshot, validation checks, and activity. Unique indexes and service-layer checks protect duplicate names, edges, and project boundaries. [Models](../server/src/models)

## Impact and approval

1. Graph writes that affect impact analysis update the project revision in the same transaction.
2. Analysis traverses reverse dependency edges from the target, records shortest paths and cycle information, persists the revision and change type, and reconciles required checks.
3. Readiness checks snapshot freshness and required service coverage. Pending or failed required checks block approval.
4. Approval rechecks the gates inside a transaction and coordinates with competing graph and change request writes. It records the decision and locks the approved request. Drafts and in-review requests remain editable according to the workflow. [Core logic](CORE_LOGIC.md)

Local API and transaction tests use a disposable MongoDB replica set by default. The full hosted workspace is shared, uses fictional demonstration records, and has no individual reviewer identities. For current run evidence see the [testing report](TESTING_REPORT.md#deployed-release-verification).
