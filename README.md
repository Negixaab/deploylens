# DeployLens 2.0

Evidence-based deployment risk analysis and release readiness platform (MERN stack).

> **Policy Note:** DeployLens scores and risk classifications reflect configurable policy heuristics (defined in `server/config/riskPolicy.js` starting in Phase 4), not scientifically validated predictions of deployment failure.

## Current Status: Phase 1 (Setup & Skeleton Deployment)

Phase 1 provides the project directory structure, environment templates, test runners (Vitest + Supertest + React Testing Library), an Express 5 `/api/health` endpoint, and a placeholder React + Vite + Tailwind CSS v4 frontend that checks API connectivity via `/api/health`.

Database persistence (MongoDB Atlas) and authentication (JWT in `httpOnly` cookies) begin in Phase 2.

## Project Structure

```text
deploylens/
  client/          # React + Vite + Tailwind CSS v4 frontend (ESM)
  server/          # Node.js + Express 5 backend (ESM)
  docs/            # PRD, MASTER_PROMPT, CODE0_LOG, and screenshots
  .env.example     # Reference environment variables
  .gitignore
```

## Environment Configuration

- Reference template: [`.env.example`](.env.example)
- Active local backend config: copy `server/.env.example` to `server/.env` (gitignored).
- In Phase 1, `MONGODB_URI` and `JWT_SECRET` are **not** required yet; only `PORT`, `NODE_ENV`, `CLIENT_ORIGIN`, and `TRUST_PROXY` are used.

## Local Setup & Commands

### 1. Backend (`server/`)

```bash
cd server
npm install
cp .env.example .env
npm test
npm run dev
```

The backend runs on `http://localhost:5001` by default (avoiding macOS AirPlay Receiver on port 5000) and exposes `GET /api/health`.

### 2. Frontend (`client/`)

```bash
cd client
npm install
npm test
npm run build
npm run dev
```

The frontend runs on `http://localhost:5173` and proxies `/api/*` requests to `http://localhost:5001` in development.
