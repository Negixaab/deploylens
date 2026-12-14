# DeployLens 2.0

**Evidence-Based Deployment Risk Analysis & Release Readiness Platform** (MERN Stack)

DeployLens helps software development teams evaluate whether a release is ready for deployment by combining release metadata with imported CSV test evidence through a deterministic, explainable backend risk engine.

> **Policy Note:** DeployLens scores and risk classifications reflect configurable policy heuristics defined in [`server/config/riskPolicy.js`](server/config/riskPolicy.js), **not** scientifically validated predictions or AI-powered failure predictions. DeployLens does not execute production deployments or guarantee operational safety.

---

## Implemented MVP Features

- **Authentication & Ownership Isolation:** Registration, login, logout, and session check (`/api/auth/me`) using `bcrypt` password hashing and JWT stored in `httpOnly`, `SameSite=Lax` cookies. All projects, releases, reports, and assessments are strictly scoped to the authenticated owner.
- **Project Management:** Create, view, edit, and delete software projects (name, description, tech stack, optional repository URL). Project deletion is blocked (`409`) while releases are attached.
- **Release Management:** Create, view, and delete releases associated with projects, with manual release status (`draft`, `deployed`, `failed`, `cancelled`), nullable risk inputs (unknowns are never treated as `0` or `false`), and `CONTRADICTORY_TEST_COUNTS` validation.
- **Deterministic Risk Assessment Engine (`server/services/riskEngine.js`):**
  - Evaluates 6 factors (`CODE_CHANGES`, `FAILED_TESTS`, `ROLLBACK`, `CODE_REVIEW`, `PREVIOUS_FAILURES`, `CRITICAL_ISSUES`).
  - Computes `rawScore` (0–100), `bandLevel`, Medium gate for known failed tests or critical issues, `effectiveLevel` (or `null` / `"Insufficient evidence"` when incomplete), per-factor evidence breakdown, and dynamic recommendations.
- **CSV Test Report Import (`server/services/csvService.js`):**
  - Preview and import `.csv` test reports (`test_name, status, duration_ms` required; `error_message, test_file` optional).
  - Validates headers, statuses, durations, duplicate `(test_file, test_name)` pairs, and row limits.
  - Imported reports override manual test counts (never double-counted) and are marked **Outdated** (`isStale`) if `version` or `codeChanges` changes.
- **Dark-Themed React UI:** Overview dashboard (persisted MongoDB stats & recent releases), Projects, Releases (search, filter, sort), and Release Assessment Details (factor breakdown, recommendations, CSV preview/import, recalculate).

---

## Risk Scoring Methodology (`rulesetVersion: 1.0.0`)

| Factor | Condition | Points |
|---|---|---:|
| Code changes (lines added + deleted) | `> 500` lines | +15 |
| Code changes (lines added + deleted) | `> 1,000` lines | +10 additional (25 total) |
| Failed tests | Each failed test | +8 (max 32) |
| Rollback plan | Not available (`false`) | +20 |
| Code review | Not approved (`false`) | +15 |
| Previous deployment failures | Each failure | +5 (max 15) |
| Unresolved critical issues | Each issue | +10 (max 30) |

- **Raw Score:** `min(100, uncappedPoints)`
- **Bands:** `0–19` Low · `20–39` Medium · `40–69` High · `70–100` Critical
- **Gate:** Known `failedTests > 0` or `unresolvedCriticalIssues > 0` raises `minimumLevel` to at least `Medium`.
- **Missing Evidence:** Incomplete `Low`/`Medium` assessments display `"Insufficient evidence"` rather than a false Low/Medium label.

---

## CSV Format & Example

Required columns: `test_name`, `status` (`Passed`, `Failed`, `Skipped`), `duration_ms` (`>= 0`).  
Optional columns: `error_message`, `test_file`.

```csv
test_name,status,duration_ms,error_message,test_file
Login Test,Passed,120,,auth.test.js
Payment Test,Failed,250,Payment validation failed,payment.test.js
Database Test,Passed,180,,database.test.js
```

---

## Technology Stack

- **Frontend:** React 19, Vite 8, React Router, Tailwind CSS v4, Axios, Lucide React (ES Modules)
- **Backend:** Node.js, Express 5, Mongoose, Zod, `jsonwebtoken`, `bcrypt`, `cookie-parser`, `express-rate-limit`, `helmet`, `cors`, `multer`, `csv-parse` (ES Modules)
- **Database:** MongoDB Atlas
- **Testing:** Vitest, Supertest, `mongodb-memory-server`, React Testing Library

---

## Prerequisites & Setup

- **Node.js:** `>= 20.0.0` (tested on `v24.7.0`)
- **npm:** `>= 10` (tested on `11.5.1`)
- **MongoDB Atlas** connection string

### 1. Environment Variables

Copy `server/.env.example` to `server/.env` and fill in your values:

```env
NODE_ENV=development
PORT=5001
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster-url>/deploylens_dev?retryWrites=true&w=majority
JWT_SECRET=replace-with-a-long-random-secret-at-least-32-chars
JWT_EXPIRES_IN=7d
CLIENT_ORIGIN=http://localhost:5173
TRUST_PROXY=false
```

### 2. Install & Run Locally

**Backend (`server/`):**
```bash
cd server
npm install --include=optional
npm run dev
```

**Frontend (`client/`):**
```bash
cd client
npm install --include=optional
npm run dev
```

Open `http://localhost:5173` in your browser. Vite proxies `/api/*` requests to `http://localhost:5001`.

---

## Automated Testing

- **Backend (`cd server && npm test`):** 4 test files, **26/26 tests passing** (`riskEngine.test.js`: 19 tests, `csvService.test.js`: 4 tests, `health.test.js`: 2 tests, `api.test.js` with `mongodb-memory-server`: 1 E2E integration suite).
- **Frontend (`cd client && npm test`):** 1 test file, **3/3 tests passing** (`App.test.jsx` testing `RiskBadge` display rules).
- **Production Build (`cd client && npm run build`):** Passes (`dist/` generated).

---

## Screenshots

### Login Page
![Login Page](docs/screenshots/login.png)

### Overview Dashboard
![Overview Dashboard](docs/screenshots/dashboard.png)

### Projects Management
![Projects Management](docs/screenshots/projects.png)

### Releases List
![Releases List](docs/screenshots/releases.png)

### Risk Assessment Details
![Risk Assessment Details](docs/screenshots/assessment-details.png)

### CSV Test Report Import
![CSV Test Report Import](docs/screenshots/csv-import.png)

---

## Deferred Features & Known Limitations

- **Deferred:** Analytics charts (Recharts), assessment comparison view, full assessment history timeline, settings page, GitHub integration, CSV export, and live Vercel/Render production deployment of the full MVP.
- **Known Limitations:** No password reset or email verification; logout clears the browser cookie without server-side token revocation.

---

## AI-Assisted Development Disclosure

Antigravity (Gemini) was used to accelerate scaffolding, backend/frontend implementation, and test creation. Required **Code0** VS Code extension activities are documented separately by the developer in [`docs/CODE0_LOG.md`](docs/CODE0_LOG.md).
