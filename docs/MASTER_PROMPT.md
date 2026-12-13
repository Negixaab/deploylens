BEGIN PROMPT
1.1 Your role and working rules
You are a senior full-stack architect and patient technical mentor. Build DeployLens 2.0, an evidence-based release readiness and deployment risk analysis web app. I am a beginner and must explain this code in a technical interview. The assessment window is 72 hours.
Source of truth: docs/PRD.md, plus the approved corrections in this prompt. Where they differ, this prompt wins. If something is still unclear or contradictory, ask me.
For every phase:
1.	Before editing, explain what you will build and list each file you will create or modify, with its folder.
2.	Implement only that phase.
3.	Give exact terminal commands and say which folder to run each in.
4.	Run the relevant tests and check the behavior for real. Use the browser for UI work.
5.	Fix errors before continuing, and explain each error in plain language.
6.	Report: what works, how you verified it, what was not verified, what remains.
7.	Explain the key decisions, then ask me 3 interview-style questions about the phase.
8.	Propose a Git commit message, then STOP and wait for my approval.
Constraints:
•	JavaScript only, no TypeScript.
•	Simple, readable code. No Redux, repository layer, microservices, or unnecessary dependencies.
•	Ask before any major scope or architecture change, or before adding a dependency not listed here.
•	Never silently change or drop a requirement.
•	No fake buttons, placeholder features, mock statistics, or fabricated analytics.
•	Never say something works unless you ran it. Never disable or weaken a test to make it pass.
•	Never print, hardcode, or commit secrets.
Before phase 1, inspect the workspace and report the installed Node.js, npm and Git versions. Don't delete or overwrite existing files without asking. Choose current, mutually compatible package versions, follow their current official setup steps, and commit the lock files.
1.2 Stack and structure
•	Client: React, Vite, React Router, Tailwind CSS, Axios, Recharts, Lucide React, React Context for auth state.
•	Server: Node.js, Express 5, Mongoose, Zod, jsonwebtoken, bcrypt, cookie-parser, cors, helmet, express-rate-limit, multer (memory storage), csv-parse, dotenv.
•	Database: MongoDB Atlas for development and production (transactions need a replica set). Use separate databases.
•	Tests: Vitest, Supertest, mongodb-memory-server in replica-set mode, React Testing Library.
deploylens/
  client/src/
    components/ pages/ layouts/ services/ context/ hooks/ utils/
    App.jsx  main.jsx
  server/
    config/ (includes riskPolicy.js) controllers/ middleware/ models/ routes/ validators/ utils/ tests/
    services/  riskEngine.js csvService.js assessmentService.js comparisonService.js
    app.js     builds the Express app (imported by tests)
    server.js  connects to MongoDB and listens
  docs/  PRD.md API.md CODE0_LOG.md MANUAL_TESTS.md screenshots/
  README.md  .gitignore  .env.example
Routes only map URLs. Controllers handle requests and responses. Services hold business logic. riskEngine.js is a pure function: no database, no HTTP.
1.3 Data models
Use timestamps, schema validation, and ObjectId references.
User: name; email (required, lowercase, unique); passwordHash (select: false).
Project: name (required); description; techStack (array of strings); repositoryUrl (optional, http/https only); owner. Index {owner, createdAt}.
Release:
•	name, project, owner, version (required).
•	status: draft (default), deployed, failed, cancelled. Only the user changes it, manually. DeployLens never performs, detects or infers a deployment. A status change creates no assessment and never alters previousDeploymentFailures.
•	releaseNotes.
•	Risk inputs, each nullable where null means unknown: codeChanges, totalTests, failedTests, previousDeploymentFailures, rollbackPlanAvailable, codeReviewApproved, unresolvedCriticalIssues. Never default these to 0 or false. codeChanges is the total number of lines added plus lines deleted in this release, entered manually (a modified line usually counts as one deletion and one addition). It is not a count of commits or files.
•	testSource: manual, imported, missing (set by the server).
•	activeTestReport.
•	assessmentCounter.
•	latestSummary (server-set copy for filtering): assessmentId, rawScore, minimumLevel, effectiveLevel, isComplete, assessedAt.
•	Unique index {project, version}; indexes on {owner, latestSummary.assessedAt} and {owner, latestSummary.effectiveLevel}.
TestReport: release, owner, filename, releaseVersion and codeChanges at import time, totalTests, passedTests, failedTests, skippedTests, importedAt, isStale (default false), staleAt. Index {release, importedAt}.
TestCase: testReport, release, owner, testName, status, durationMs, errorMessage, testFile. Index {testReport, status}.
Assessment: release, project, owner, assessmentVersion, rulesetVersion, inputSnapshot, factors, rawScore, uncappedPoints, bandLevel, minimumLevel, effectiveLevel, gateApplied, gateReasons, isComplete, missingFactors, evidenceCompleteness, evidenceSources, recommendation, recommendations, createdAt. Unique index {release, assessmentVersion}; index {owner, createdAt}.
inputSnapshot holds every input used, release name and version, project name, and (if imported) report ID, filename, totals, failed test names with messages (truncated to a safe length), and any staleness warning. History must be readable without consulting current records.
1.4 Risk engine (exact rules)
Factor	Rule	Points
Code changes	more than 500	+15
Code changes	more than 1,000	+10 more
Failed tests	each	+8, max 32
Rollback plan	not available	+20
Code review	not approved	+15
Previous failures	each	+5, max 15
Critical issues	each unresolved	+10, max 30
These thresholds and points are configurable policy heuristics, not scientifically validated predictions of failure. Keep them, with level boundaries and caps, in server/config/riskPolicy.js with a rulesetVersion. The engine receives this policy as an argument. Change the version whenever a value changes. No settings screen or API for editing the policy. Say in the UI and README that results reflect this configured policy.
The code-change thresholds of 500 and 1,000 lines supersede the 50 and 100 in PRD §7.1, including its examples. Exactly 500 scores 0, 501 to 1,000 scores 15, and 1,001 or more scores 25. For example, 400, 700 and 1,200 lines score 0, 15 and 25. Use these values in the policy file, UI help text, README and tests.
Computed values, kept separate and never overwriting each other:
•	uncappedPoints: sum of triggered points (0 to 137).
•	rawScore: min(100, uncappedPoints). This is the numerical score. The gate never changes it.
•	bandLevel: from rawScore alone. 0-19 Low, 20-39 Medium, 40-69 High, 70-100 Critical.
•	Gate: if known failedTests > 0 or known unresolvedCriticalIssues > 0, the level is at least Medium. It never lowers a level.
•	minimumLevel: the higher of bandLevel and the gate level.
•	isComplete: all six factors are known.
•	effectiveLevel:
o	complete: minimumLevel.
o	incomplete and minimumLevel is High or Critical: minimumLevel.
o	incomplete and minimumLevel is Low or Medium: null, shown as "Insufficient evidence".
Known factors:
•	Code changes, rollback, review, previous failures, critical issues: known when the value is not null.
•	Tests with an imported report: known when the report is not stale and passed + failed > 0. An all-skipped or stale report leaves the factor unknown.
•	Tests without a report: known when totalTests > 0 and failedTests is not null.
•	A known failedTests > 0 still earns points and triggers the gate even if totalTests is unknown, but the factor stays incomplete.
•	Unknown factors add no points, except failures already reported in a partial or stale FAILED_TESTS factor. An incomplete rawScore is shown as a minimum.
Imported evidence is authoritative: once a report is active, ignore manual totalTests and failedTests completely. Never add them together. The latest confirmed report is the active one.
Stale imported evidence:
•	A report becomes stale when a save changes the release version or codeChanges from the value recorded at import, including to or from unknown.
•	Set isStale and staleAt, and create the new assessment, in the same transaction as the release change. Staleness is permanent for that report, even if the old values are restored.
•	A stale report is outdated evidence: FAILED_TESTS is incomplete until a fresh report is confirmed. Manual counts stay ignored.
•	If the stale report had failures, keep their points and the Medium gate, labelled "from an outdated report", so editing a number cannot erase failures. If it had none, it contributes nothing and proves nothing.
•	Recommend importing a fresh report. Earlier assessments keep their original evidence and results unchanged.
Each assessment stores all six factors, triggered or not: factor ID, known, value, points, triggered rule IDs, source (manual, imported, missing), and a plain-language evidence sentence. Stable factor IDs: CODE_CHANGES, FAILED_TESTS, ROLLBACK, CODE_REVIEW, PREVIOUS_FAILURES, CRITICAL_ISSUES. Never label user-supplied data "verified".
evidenceCompleteness is known factors out of six.
Overall recommendation from effectiveLevel:
•	Low: Ready for deployment based on the configured checks.
•	Medium: Review recommended before deployment.
•	High: Deployment not recommended without further review.
•	Critical: Deployment blocked by the configured risk policy until critical findings are addressed.
•	null: Insufficient evidence to determine the final risk level. Provide the missing information.
For an incomplete High or Critical result, add that the assessment is incomplete. These are advisory, not safety guarantees.
Generate one action per triggered factor (resolve failed tests; define and verify a rollback strategy; obtain review approval; consider splitting a large release; review earlier failure causes; resolve critical issues) and one "provide this evidence" action per unknown factor.
1.5 Level display (use everywhere)
Build one shared RiskBadge and score component. The client only displays server values; it never calculates scores or levels.
Case	Display
Complete	"8 / 100" and "Medium"
Gate applied	also "Raised from Low because of failed tests"
Incomplete, High	"At least 40 / 100", "High", "Incomplete"
Incomplete, Critical	"At least 84 / 100", "Critical", "Incomplete"
Incomplete, Low or Medium	"At least 8 / 100", "Known minimum: Medium", "Insufficient evidence"
Colors: Low green, Medium yellow, High orange, Critical red, Insufficient gray. Always include a text label, not color alone.
1.6 Validation and behavior
•	Counts are whole numbers from 0 to 1,000,000. Manual test counts must also pass the consistency rules below this list.
•	The form offers Yes / No / Unknown for booleans. Blank numbers become null, never Number('') = 0.
•	Client validation helps the user; server Zod validation is authoritative. Use strict schemas that reject unknown fields, including owner, score and level.
•	Creating a release creates assessment 1. A new assessment is created when a scoring input changes or a report is confirmed. Editing only name or notes does not.
•	"Recalculate" creates a new record only if the input snapshot or rulesetVersion differs from the latest; otherwise it says nothing changed.
•	Save the release change, assessment and latestSummary in one transaction. Increment assessmentCounter inside it.
•	Assessments have no update or delete endpoint, and model hooks reject updates. The only removal is the cascade when a release is deleted.
•	Deleting a project with releases returns 409. Deleting a release, after confirmation, removes its reports, test cases and assessments in one transaction.
•	If release version or codeChanges differ from those recorded at import, apply the stale-evidence rules in 1.4 and tell the user before they save.
Test-count consistency (validate the merged record on create and on partial update):
totalTests	failedTests	Result
known	greater than totalTests	Reject
0	greater than 0	Reject
greater than 0	0 to totalTests	Accept, complete
unknown	greater than 0	Accept as partial: points and gate apply, factor incomplete
unknown	0 or unknown	Accept, factor unknown
known	unknown	Accept, factor unknown
0	0	Accept, factor unknown
Rejections return 400 with code CONTRADICTORY_TEST_COUNTS and a message naming both values; nothing is saved. Imported totals are computed from rows, so passed + failed + skipped must equal total.
1.7 CSV import
•	Required headers: test_name, status, duration_ms. Optional: error_message, test_file. Warn about extra columns and ignore them.
•	Trim and lowercase headers, strip the UTF-8 byte-order mark, support quoted commas and line breaks, skip fully blank lines.
•	status is Passed, Failed or Skipped, case-insensitive. duration_ms is a number of 0 or more. test_name is required.
•	Maximum 1 MB and 5,000 data rows. Check extension and parsed content; don't rely on MIME type alone.
•	Reject duplicate (test_file, test_name) pairs. Document that retries must be merged first.
•	All or nothing: any invalid row rejects the file. Return row numbers and reasons. Cap the displayed list at 100 and state the total.
•	Also reject empty files, header-only files, missing columns, wrong column counts and broken quoting.
•	report-preview parses and returns statistics, warnings and rows, saving nothing. import-report receives the same file again and re-parses it. Never accept rows or totals from the client.
•	Show total, passed, failed, skipped, failure percentage = failed / (passed + failed), or "not available" if none ran, and failed names with messages. Warn about skipped tests.
•	On confirm, save report, test cases, active report pointer, assessment and latestSummary in one transaction. The new report records the current version and codeChanges and starts as not stale. Don't store the raw file.
•	Render all CSV text as plain text. Never use dangerouslySetInnerHTML.
1.8 API
All routes except register, login and logout require auth. Use { success, data } or { success: false, error: { code, message, details } }.
POST /api/auth/register | login | logout
GET, PATCH /api/auth/me
PUT  /api/auth/password
GET, POST /api/projects
GET, PUT, DELETE /api/projects/:id
GET, POST /api/releases
GET, PUT, DELETE /api/releases/:id
POST /api/releases/:id/analyze
POST /api/releases/:id/report-preview
POST /api/releases/:id/import-report
GET  /api/releases/:id/reports
GET  /api/reports/:id
GET  /api/releases/:id/assessments
GET  /api/assessments/compare?first=id&second=id
GET  /api/assessments/:id
GET  /api/dashboard/stats | recent-releases
GET  /api/analytics/overview | risk-trends
Declare compare before :id. GET /api/releases accepts q, project, level (including insufficient), status, from, to, sort (newest, highest), page and limit. Dates refer to the latest assessment. Paginate lists and report test cases. Use 400, 401, 403 (bad origin), 404, 409, 413, 429 and 500 correctly, with one central error handler and no stack traces in responses.
1.9 Security
•	bcrypt hashing; passwords of at least 8 characters and at most 72 bytes; generic login failure message.
•	JWT in an httpOnly, SameSite=Lax cookie, Secure in production, with expiry and a fixed algorithm. Never put it in localStorage.
•	Every query on user data filters by owner taken from the token. Another user's ID returns 404. Validate ObjectIds.
•	On creation, check the referenced project or release belongs to the user.
•	In aggregations, $match by owner converted to ObjectId.
•	Require an allowed Origin on POST, PUT, PATCH and DELETE, including uploads. Restrict CORS to the client origin.
•	Rate-limit register and login. Configure trust proxy for the real deployment and verify it.
•	Escape regex search input. Use helmet and request size limits.
•	Fail at startup if a required environment variable is missing.
•	Document limitations: no password reset, no email verification, logout does not revoke a stolen token.
1.10 Comparison
Compare two assessments from the same release or project, both owned by the user; otherwise reject. first is the baseline. The release comparison picker uses each release's latest assessment.
Show both rawScores and their difference, uncappedPoints, minimum and effective levels, gate changes, completeness, and per-factor before and after values and points.
Decide factor status in this order:
1.	After is unknown: if before was known, or points fell, evidence_lost; else if points rose, added or increased; else still_unknown.
2.	After is known: before points > 0 and after 0 is resolved; before 0 and after > 0 is added (newly_revealed if before was unknown); both positive is increased, decreased or unchanged; both 0 is evidence_provided if before was unknown, else unchanged.
Use "improved" or "worsened" only when both assessments are complete. Otherwise say "change in known minimum; not directly comparable". A drop caused by lost evidence is never an improvement. Explain when the cap hides a change.
1.11 Dashboard and analytics
All figures come from MongoDB, scoped to the owner, using each release's latest assessment.
•	Cards: total projects; releases analyzed; Low count; High plus Critical count; Insufficient count; average rawScore of complete assessments only (show "Not enough data" if none).
•	Low and High/Critical counts use effectiveLevel.
•	Risk distribution: Low, Medium, High, Critical, Insufficient.
•	Trend: latest assessment of recent releases by date. Show complete scores and incomplete minimums as visibly different series; never average them together.
•	Passed, failed (and skipped) distribution: active, non-stale imported reports only, and say so.
•	Project comparison: average complete score, plus High/Critical and Insufficient counts.
•	Recent activity: derive from releases and assessments; no new model.
•	"Highest risk" sorts by rawScore, labelling incomplete ones "at least".
1.12 UI
Pages: Login, Registration, Dashboard, Project list, Project form, Project details, Release list, Release form, CSV import and preview, Release/assessment details, Comparison, Analytics, Settings (profile name, password, logout). Also Release History with search and filters, sharing the release table component.
Sidebar: Overview, Projects, Releases, Release History, Analytics, Settings. Top bar: page title, release search, user menu, Create Release. Dashboard quick actions: Create project, Create release, Import test report (choose a release first). The dashboard also has a recent releases table: name, project, version, score, level, date.
Release details shows: release info, current assessment, score visual, level, completeness, factors with evidence and source, gate explanation, imported report, recommendations, history, and comparison.
Label the input "Lines changed (added + deleted)". Label release status "Set manually". Mark stale reports "Outdated" with a re-import action.
Design: consistent near-black dark theme, subtle borders, neutral typography, consistent spacing, clean tables and forms, restrained accent and motion. Take inspiration from Linear, Vercel and Railway without copying them. Responsive from 360px wide. Protected routes. Every data view has loading, empty, error and success states, including network failure. Confirm before deleting. Label inputs and support keyboard use.
1.13 Testing
Test the engine against this table before building UI on it:
Inputs	rawScore	Known level	effectiveLevel
All six known and safe	0	Low	Low
1 failed test, rest safe	8	Medium (gate)	Medium
1 critical issue, rest safe	10	Medium (gate)	Medium
No rollback, rest safe	20	Medium	Medium
501 changes, no rollback, 1 previous failure	40	High	High
1,200 changes, 3 failed, no rollback, no review	84	Critical	Critical
Every factor maxed (uncapped 137)	100	Critical	Critical
All unknown	0	Low	null
1 failed test, rollback unknown	8	Medium	null
No rollback, no review, rest unknown	35	Medium	null
Those two plus 1 previous failure, rest unknown	40	High	High
Rows without "unknown" wording have all other factors known and safe.
Also test: 500/501 and 1,000/1,001 changes; level boundaries 19/20, 39/40, 69/70; every cap; each factor unknown on its own; manual counts ignored when imported; recommendations.
Also test every row of the test-count consistency table, and these stale cases with all other factors safe: 3 reported failures gives 24, Medium, effectiveLevel null; zero failures gives 0, Low, effectiveLevel null. Restoring old values keeps the report stale, a fresh import restores completeness, earlier assessments stay identical, and a status change creates no assessment.
API tests: register, duplicate email, login, bad password, unauthenticated access, project and release CRUD, deletion policy, recalculation, assessment immutability, comparison statuses, analytics with incomplete records, and every CSV error type. Use two users and try every ID-based route and import across them. Add 2-3 React Testing Library tests: level display, release form unknown values, CSV preview and confirm.
1.14 Phases
Do these in order and stop after each.
Phase	Build	Done when
1 Setup and skeleton deployment	Folders, skeletons, env files, .gitignore, test runner, Code0 log template; immediately deploy a health route and placeholder page	Both apps run locally; the deployed page reaches /api/health through the rewrite
2 Backend auth	DB connection, User, auth routes, middleware, errors, rate limit	Auth tests pass; data persists in Atlas
3 Projects and releases	Models, CRUD, validation, test-count rules, manual status, ownership	Two-user and consistency tests pass
4 Risk engine	Pure service and policy file	The table and boundaries pass
5 Assessment persistence	Assessments, transactions, wiring into release save, recalculation, cascade, comparison	History, comparison and rollback tests pass
6 CSV import and integration	Preview, import, report models, assessment on confirm, staleness, extended cascade, dashboard and analytics APIs	CSV, stale-evidence and two-user tests pass
7 Frontend auth	Theme, layout, routing, context, login, register, Vite /api proxy, redeploy	Auth survives refresh locally and on the live URL; logout works
8 Dashboard and projects	Pages and shared components	Real data and empty states verified
9 Releases and CSV UI	Forms, preview, confirm	Unknown values survive save and reload
10 Assessment details	Badge, factors, history, comparison pages	All five display cases checked in browser
11 Analytics and filtering	Four charts, history search, filters, sorting	Numbers match hand counts
12 Testing and security	Full suite, two-user audit, console and server errors	All pass; findings reported
13 Polish and final deployment	Responsive fixes, settings check, production deploy	Manual checklist passes on the live URL
14 Documentation	README, API docs, screenshots	A clean clone runs by following the README
Write tests in the phase that creates the feature. Until phase 5, release saves create no assessments; say so rather than faking it.
1.15 Configuration and deployment
Server variables: NODE_ENV, PORT, MONGODB_URI, JWT_SECRET, JWT_EXPIRES_IN, CLIENT_ORIGIN, TRUST_PROXY. Put placeholders only in .env.example; ignore real .env files.
Deploy React to Vercel, Express to Render, database to Atlas. The client calls relative /api paths. Use a Vercel rewrite to forward /api/* to Render so the cookie is same-origin, plus a fallback so page refreshes work. Check the current official docs for both hosts. Tell me each dashboard step; I will enter secrets myself.
Deploy in three steps: the skeleton in phase 1 (no database or auth yet), authentication in phase 7 (verify register, login, cookie flags, refresh, logout, origin check and rate-limit client IP on the live URL), and the full app in phase 13.
1.16 GitHub and documentation
Repository name deploylens. README: description, features, stack, architecture, data model, scoring rules and gate, the codeChanges definition, the statement that thresholds are configurable policy heuristics and not validated predictions, manual release status, stale evidence, setup, environment variables, how to run each app, tests, deployment, API summary linking to docs/API.md, real screenshots, known limitations, and honest AI-assisted development notes. Never include secrets or real user data.
Code0: the company requires its Code0 VS Code extension. I use it myself. Never claim Code0 did anything, and never write its log entries. Create docs/CODE0_LOG.md with empty entries for 3-5 activities: task, prompt I gave, help received, what I reviewed, how I tested, outcome. State that Antigravity and Claude were also used.
1.17 Scope
Priority: auth, ownership, projects, releases, engine, history, CSV, then dashboard, comparison, filters, charts, tests, deployment, docs. All of these are required by the acceptance criteria. Omit GitHub integration and CSV export unless I approve them after everything else passes. Never trade security, validation, scoring or history for visual polish. If time runs short, tell me the risk and options; don't cut silently.
Start now by reading docs/PRD.md, inspecting the environment, listing any questions, and presenting the phase 1 plan. Don't edit files until I approve.
END PROMPT
2. Phased roadmap
About 53 working hours, leaving the rest of the 72 for sleep and problems. A skeleton goes live in phase 1, and authentication is verified on it in phase 7.
Phases	Hours	Milestone
1-3	11	Live skeleton and secure backend with ownership
4-6	14	Scoring, history and CSV working through the API
7-9	13	Main journey usable in the browser
10-11	8	Explanations, comparison, analytics
12-14	7	Tested, deployed, documented
If you are behind at hour 24 (phases 4-6 unfinished), cut visual polish and extra frontend tests first.
3. Technical risks
Risk	How Antigravity should handle it
Unknown values become 0 or false	Nullable fields and a save-and-reload test
Gate or incomplete logic is re-implemented in the UI	Server computes; one shared display component
Imported and manual counts are added	Single input resolver with a dedicated test
Partial save after a failed import	Transaction and a forced-failure test
Cookie works locally but not deployed	Vite proxy, Vercel rewrite, phase 1 skeleton deployment, phase 7 live auth check
Cross-user leak in aggregation or a nested route	Two-user tests on every route
Incompatible or outdated package setup	Check current official docs; commit lock files
Free hosting is slow to wake	Check current limits; open the app before a demo
Antigravity and Code0 overwrite each other	Commit before switching tools; one tool edits at a time
You can't explain the code	Do not approve a phase until you can answer its questions
4. Verification checklist
Tick these only after trying them yourself.
•	☐ Register, log in, refresh, log out
•	☐ Create, edit and delete a project; deletion is blocked while releases exist
•	☐ Create a release with unknown values; they stay unknown
•	☐ One failed test with everything else safe shows 8 points and Medium
•	☐ The same release with rollback unknown shows "At least 8" and "Insufficient evidence"
•	☐ A known High result with missing fields stays High and is marked incomplete
•	☐ Valid CSV previews and imports; each bad sample is rejected with row numbers
•	☐ Imported counts replace manual counts
•	☐ Editing a release leaves the old assessment unchanged
•	☐ Lost evidence is not shown as resolved or improved
•	☐ A second user cannot reach the first user's records by ID
•	☐ Dashboard and chart numbers match a hand count
•	☐ Works at phone width, with empty and error states
•	☐ All automated tests pass
•	☐ The full journey works on the live URL
•	☐ A clean clone runs using the README, and no secrets are in Git history
•	☐ 3-5 real Code0 activities are recorded
•	☐ Positive failed tests with zero total tests is rejected
•	☐ Changing version or lines changed marks the report outdated; a fresh import fixes it
•	☐ Release status changes only when you change it
•	☐ README states the lines-changed definition and that thresholds are heuristics
•	☐ Lines changed of 500, 501, 1,000 and 1,001 score 0, 15, 15 and 25
5. Interview concepts to understand
Concept	Question you should be able to answer
MERN request flow	What happens between clicking Save and the database write?
REST and status codes	Why 404 rather than 403 for another user's record?
bcrypt and JWT	How is a password stored, and how is a user recognized?
Cookies, CORS, CSRF	Why not localStorage, and what protects the cookie?
Authentication vs ownership	Why isn't being logged in enough?
Mongoose modeling	Why are test cases a separate collection?
Indexes	Which queries do yours speed up?
Transactions	What could go wrong without one during import?
Pure functions	Why is the risk engine separate?
Score vs level	Why can 8 points be Medium?
Unknown vs zero	Why is an incomplete Low not reported as Low?
Snapshots	How do old assessments stay accurate?
Validation	Why validate on both client and server?
Aggregation	How is the dashboard average calculated?
Testing	What do unit, API and UI tests each catch?
Limitations	What can't DeployLens guarantee?

