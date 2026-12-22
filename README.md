# ChangeLens

**Dependency-Aware Software Change Impact & Validation Platform**

ChangeLens is an original standalone MERN-stack engineering tool developed for the **Frigga Cloud Labs Software Developer Intern** technical assessment. It helps software teams model service dependencies, analyze the potential blast radius of changes, coordinate manual validation checklists, and enforce evidence-backed release readiness gates.

> **Current Status:** **Phase 1 Complete — MERN Project Initialization.**  
> Core domain features (projects, services, dependency graph, change requests, BFS impact analysis, validation checklists, release readiness, and dashboard) are **planned** for Phases 2–4 and are not implemented yet.

---

## Planned Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 18, Vite, JavaScript (ESM), Tailwind CSS v4, React Router, Axios *(React Flow planned for Phase 4)* |
| **Backend** | Node.js, Express.js, JavaScript (ESM), Mongoose, MongoDB Atlas, Zod, Helmet, CORS, dotenv |
| **Testing & Quality** | Vitest, Supertest, React Testing Library, ESLint, Prettier, Postman *(Phase 5)*, GitHub Actions *(CI expansion in later phases)* |
| **Deployment (Planned)** | Vercel (frontend), Render (backend), MongoDB Atlas (database) |

---

## Current Project Structure

```text
.
├── client/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── layouts/AppShell.jsx
│   │   ├── pages/InitializationPage.jsx
│   │   ├── services/
│   │   │   ├── apiClient.js
│   │   │   └── healthService.js
│   │   ├── tests/
│   │   │   ├── App.test.jsx
│   │   │   └── setup.js
│   │   ├── utils/
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── server/
│   ├── scripts/
│   ├── src/
│   │   ├── config/
│   │   │   ├── db.js
│   │   │   └── env.js
│   │   ├── controllers/
│   │   ├── middleware/
│   │   │   ├── errorHandler.js
│   │   │   └── notFound.js
│   │   ├── models/
│   │   ├── routes/health.routes.js
│   │   ├── services/
│   │   ├── utils/
│   │   │   ├── AppError.js
│   │   │   └── response.js
│   │   ├── validators/
│   │   └── app.js
│   ├── tests/health.test.js
│   ├── .env.example
│   ├── package.json
│   └── server.js
├── docs/
│   ├── PROJECT_REQUIREMENTS.md
│   ├── ARCHITECTURE.md
│   ├── IMPLEMENTATION_PLAN.md
│   ├── TEST_PLAN.md
│   ├── CODE0_EXPERIENCE.md
│   └── UI_BLUEPRINT.md
├── .github/workflows/
├── eslint.config.js
├── .prettierrc
├── .gitignore
└── package.json
```

---

## Local Setup Instructions

### Prerequisites
- Node.js (v20+ recommended)
- npm (v10+)
- Git
- MongoDB Atlas URI or local MongoDB instance *(optional during Phase 1 dev startup; required for database readiness and production)*

### 1. Install Dependencies
```bash
npm install
npm --prefix server install
npm --prefix client install
```

### 2. Configure Environment Variables
Copy the example files (do **not** commit real `.env` files):
```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

#### `server/.env.example`
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=
CLIENT_ORIGIN=http://localhost:5173
```

#### `client/.env.example`
```env
VITE_API_BASE_URL=http://localhost:5000/api
```

> **Note:** In development mode, leaving `MONGODB_URI` blank starts the API while honestly reporting `database: "not_configured"` and `status: "degraded"` on `GET /api/health`. In `NODE_ENV=production`, a valid `MONGODB_URI` and active connection are strictly required.

---

## Development & Quality Commands

Run from the repository root:

| Command | Description |
|---|---|
| `npm run dev` | Start backend (`:5000`) and frontend (`:5173`) concurrently |
| `npm run dev:server` | Start Express backend with nodemon |
| `npm run dev:client` | Start Vite frontend dev server |
| `npm test` | Run backend and frontend Vitest suites |
| `npm run lint` | Run ESLint across root, server, and client |
| `npm run format` | Format source files with Prettier |
| `npm run build` | Build production frontend bundle (`client/dist/`) |

---

## Implementation Status

### Completed (Phase 0 & Phase 1)
- [x] Phase 0 planning documents (`docs/`).
- [x] Monorepo structure (`client/`, `server/`, `docs/`, `.github/workflows/`).
- [x] Express backend with Helmet, configurable CORS, JSON body limits, Zod env validation, centralized error handling, and graceful shutdown.
- [x] MongoDB connection module (`server/src/config/db.js`) with honest connection-state reporting.
- [x] `GET /api/health` endpoint distinguishing API availability from database readiness.
- [x] React + Vite + Tailwind CSS v4 application shell wired to `GET /api/health` via centralized Axios client.
- [x] Initial automated backend (Supertest + Vitest) and frontend (React Testing Library + Vitest) test suites.
- [x] Local Git repository initialized with `.gitignore`, ESLint, and Prettier.

### Planned (Upcoming Phases)
- [ ] Phase 1A: Code0 Architecture & Codebase Exploration (documented in `docs/CODE0_EXPERIENCE.md`).
- [ ] Phase 2: Mongoose models (`Project`, `Service`, `Dependency`, `ChangeRequest`), CRUD APIs, and isolated test DB integration tests.
- [ ] Phase 3: Reverse-dependency BFS impact analysis, 3-color DFS cycle detection, manual validation generator, and release readiness engine.
- [ ] Phase 4: Full UI screens including interactive React Flow dependency graph.
- [ ] Phase 5: End-to-end verification, Postman collection, and QA hardening.
- [ ] Phase 6: Deployment (MongoDB Atlas, Render, Vercel), live screenshots, and final README update.

---

## Planning Documentation Alignment Note

Compared with the initial Phase 0 blueprint:
- Phase 1 exposes `GET /api/health` (with `VITE_API_BASE_URL=http://localhost:5000/api`) and uses `CLIENT_ORIGIN`, `client/src/services/`, and `client/src/tests/` to match Phase 1 specifications. Versioned `/api/v1` prefixing or documentation updates can be aligned cleanly before Phase 2 domain routes are introduced.
