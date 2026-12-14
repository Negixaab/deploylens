# DeployLens 2.0
## Evidence-Based Deployment Risk Analysis & Release Readiness Platform

**Version:** 2.0  
**Project Type:** Full-stack web application  
**Development Stack:** MERN  
**Target:** Software Developer Intern Technical Assessment  
**Development Constraint:** 72-hour assessment window

---

# 1. Executive Summary

DeployLens is a web-based release readiness and deployment risk analysis platform designed to help software development teams identify potential risks before releasing a new version of their applications.

The platform allows developers to register software projects, create releases, import test reports, analyze release information and generate explainable risk assessments.

Unlike a simple deployment checklist, DeployLens uses evidence from release information and imported test reports to calculate risk scores and explain the reasons behind them.

The platform helps answer three important questions:

1. Is this release ready for deployment?
2. What specific factors make this release risky?
3. What should developers fix before releasing it?

DeployLens does not execute actual production deployments or guarantee deployment safety. It is a decision-support tool for evaluating release readiness.

# 2. Problem Statement

Software releases can introduce production failures, application downtime, broken functionality and unexpected operational problems.

Common release risks include:

- Failed automated tests.
- Large numbers of code changes.
- Unresolved critical issues.
- Missing rollback strategies.
- Incomplete code reviews.
- Repeated failures in previous releases.

In many small development teams, these factors are reviewed across different tools or manually before deployment.

This makes it difficult to maintain a centralized and consistent overview of release readiness.

# 3. Proposed Solution

DeployLens provides a centralized platform that combines manually entered release information with imported testing evidence.

The application processes this information through a deterministic risk assessment engine.

Each release receives:

- A numerical risk score from 0 to 100.
- A risk classification.
- A deployment recommendation.
- A detailed breakdown of contributing risk factors.
- Evidence references explaining identified problems.
- Actionable recommendations.
- Historical comparison with previous releases.

The application should prioritize transparency and explainability.

Every risk score must be traceable to actual input data or imported evidence.

# 4. Target Users

- Software developers.
- DevOps engineers.
- QA engineers.
- Engineering team leads.
- Small software development teams.

# 5. Core Product Workflow

The main user journey should work as follows:

1. User registers and logs in.
2. User creates a software project.
3. User creates a new release associated with that project.
4. User enters release metadata.
5. User optionally imports a CSV test report.
6. The application validates and processes the imported data.
7. The backend risk engine evaluates the release.
8. The application displays the risk score, classification and contributing factors.
9. The user reviews recommended actions.
10. The user updates the release after addressing issues.
11. The user recalculates the assessment.
12. The user compares the current release with previous releases.

The entire workflow must function with persistent MongoDB data.

# 6. Functional Requirements

## 6.1 Authentication and User Management

Implement:

- User registration.
- User login.
- User logout.
- JWT authentication.
- Password hashing using bcrypt.
- Protected frontend routes.
- Protected backend APIs.
- User-specific data access.

Users must only access their own projects, releases, reports and activity records.

## 6.2 Main Dashboard

Create a modern engineering-focused dashboard.

Display:

**Summary cards**
- Total projects.
- Total releases analyzed.
- Low-risk releases.
- High and critical-risk releases.
- Average risk score.

**Analytics**
- Release risk distribution.
- Risk score trends across recent releases.
- Recent release activity.

**Recent releases table**
- Release name.
- Project name.
- Version.
- Risk score.
- Risk classification.
- Assessment date.

**Quick actions**
- Create project.
- Create release.
- Import test report.

All dashboard information must come from MongoDB.

Do not use hardcoded dashboard statistics.

Show useful empty states when a user has no projects or releases.

## 6.3 Project Management

Users must be able to:

- Create projects.
- View projects.
- Edit project information.
- Delete projects.
- View releases belonging to a project.

Project fields:

- Project name.
- Description.
- Technology stack.
- Repository URL (optional).
- Owner ID.
- Created date.
- Updated date.

Project names must be required.

A project cannot be accessed by another user.

Deleting a project must follow a deliberate policy. Prefer preventing deletion while releases are attached, or implement a clearly documented cascade deletion strategy.

## 6.4 Release Management

Users can create and manage software releases.

Release creation fields:

| Field | Type |
|---|---|
| Release name | String |
| Associated project | Project reference |
| Version number | String |
| Number of code changes | Number |
| Failed tests | Number |
| Total tests | Number |
| Previous deployment failures | Number |
| Rollback plan available | Boolean |
| Code review approved | Boolean |
| Unresolved critical issues | Number |
| Release notes | Text |

Release requirements:

- Validate all fields.
- Prevent negative numeric values.
- Failed tests cannot exceed total tests.
- Require a valid project owned by the current user.
- Allow users to edit release details.
- Allow risk recalculation after changes.
- Store analysis results in MongoDB.
- Maintain release history.

Use sensible defaults without silently assuming that an unknown value means zero.

For example, an unknown test result should not automatically be treated as a successful test.

## 6.5 Evidence Import — CSV Test Reports

This is one of the primary differentiating features of DeployLens.

Allow users to upload a CSV file containing test execution results.

Support the following columns:

| Column | Description |
|---|---|
| test_name | Name of the test |
| status | Passed, Failed or Skipped |
| duration_ms | Test execution duration |
| error_message | Optional failure description |
| test_file | Optional test file name |

Example:

test_name,status,duration_ms,error_message,test_file

Login Test,Passed,120,,auth.test.js

Payment Test,Failed,250,Payment validation failed,payment.test.js

Database Test,Passed,180,,database.test.js

API Test,Failed,320,Unexpected response,api.test.js

### Import workflow

1. User selects a CSV file.
2. Application validates the file format and size.
3. Application parses the CSV.
4. Application validates required columns and values.
5. Application displays a preview.
6. User confirms the import.
7. Application calculates the test statistics.
8. The report is associated with the selected release.
9. The risk engine uses the imported results during analysis.

### Import validation

Handle:

- Invalid CSV format.
- Missing required columns.
- Empty files.
- Invalid status values.
- Invalid durations.
- Duplicate or malformed rows.
- Oversized files.

Invalid rows must be reported clearly.

Do not silently discard invalid evidence.

### Test report results

Display:

- Total tests.
- Passed tests.
- Failed tests.
- Skipped tests.
- Failure percentage.
- Failed test names.
- Failure messages where available.

The report must be persistently stored in MongoDB or in a documented storage mechanism.

For this assessment, store parsed report metadata and test records in MongoDB. Avoid unnecessarily storing large raw files.

### Important rule

If imported report data exists, it must be the authoritative source for test statistics.

Do not double-count manually entered failed tests and imported failed tests.

If the report is unavailable, allow manual test statistics as an alternative and clearly identify their source.

# 7. Deployment Risk Assessment Engine

This is the core business logic of DeployLens.

Implement the risk engine in a separate backend service.

The algorithm must be deterministic, reusable, independently testable and explainable.

The frontend must never calculate or submit the authoritative risk score.

## 7.1 Risk Scoring Model

Start with zero risk points.

Apply the following rules:

| Risk factor | Condition | Points |
|---|---|---:|
| Code changes | More than 500 changes | +15 |
| Code changes | More than 1000 changes | +10 additional |
| Failed tests | Each failed test | +8, maximum +32 |
| Rollback plan | Not available | +20 |
| Code review | Not approved | +15 |
| Previous failures | Each previous deployment failure | +5, maximum +15 |
| Critical issues | Each unresolved critical issue | +10, maximum +30 |

Final calculation:

Risk Score = minimum of 100 and total applicable risk points.

Code-change penalties are cumulative.

For example:
- 400 changes = 0 points.
- 700 changes = 15 points.
- 1200 changes = 25 points.

Failed-test penalties are capped at 32 points.

## 7.2 Risk Classification

| Score | Classification |
|---|---|
| 0–19 | Low |
| 20–39 | Medium |
| 40–69 | High |
| 70–100 | Critical |

## 7.3 Deployment Recommendation

- Low: Ready for deployment based on the configured checks.
- Medium: Review recommended before deployment.
- High: Deployment not recommended without further review.
- Critical: Deployment blocked by the configured risk policy until critical findings are addressed.

These are advisory recommendations based on the application's rules, not guarantees of operational safety.

## 7.4 Risk Breakdown

Every assessment must explain:

- Which rule was triggered.
- What evidence triggered it.
- How many risk points were added.
- Whether the factor came from manual input or imported evidence.

Example:

Release: v2.4.0

Risk Score: 82/100

Classification: Critical

Risk contributors:

- 1200 code changes: +25 points.
- 3 failed tests: +24 points.
- Missing rollback plan: +20 points.
- Code review pending: +15 points.

Total before capping: 84 points.

Final risk score: 84/100.

The numerical example is illustrative. Actual scores must be computed from actual inputs.

## 7.5 Recommendations Engine

Generate recommendations from the rules that were triggered.

Examples:

- Failed tests detected: Investigate and resolve failed test cases.
- Missing rollback plan: Define and verify a rollback strategy.
- Code review incomplete: Obtain the required review approval.
- Large release: Consider splitting changes into smaller releases.
- Previous failures: Review the root causes of earlier failed deployments.
- Critical issues detected: Resolve critical issues before release.

Recommendations must be dynamic, not hardcoded as one generic paragraph.

## 7.6 Missing Evidence Handling

This is important for credibility.

Do not silently treat missing information as a safe value.

For example:

- Unknown rollback status must not be interpreted as rollback available.
- Missing test report must not be interpreted as zero failed tests.
- Missing code review information must not be interpreted as approved.

Display evidence completeness separately from risk score.

An assessment must clearly distinguish:

- Verified information.
- Manually entered information.
- Imported evidence.
- Missing information.

If critical inputs are unavailable, show an incomplete assessment state and identify what is missing.

Do not classify incomplete information as a verified low-risk release.

# 8. Evidence and Assessment History

Each analysis should preserve a record of the information used at that time.

Store:

- Release reference.
- Assessment version.
- Calculated score.
- Risk classification.
- Risk breakdown.
- Recommendations.
- Evidence sources.
- Assessment timestamp.

When a user edits release data or imports a new report, a new assessment should be created.

Do not overwrite the previous assessment.

This allows users to compare how the release risk changes over time.

## 8.1 Release Comparison

Allow users to compare two assessments belonging to the same release or two releases from the same project.

Show:

- Previous risk score.
- Current risk score.
- Difference in score.
- Changed risk factors.
- Resolved findings.
- Newly introduced findings.

Example:

Previous score: 78

Current score: 34

Improvement: 44 points.

Explain exactly which changes caused the score to improve.

# 9. Release History

Create a searchable release history page.

Display:

- Release name.
- Project.
- Version.
- Risk score.
- Risk classification.
- Assessment date.
- Release status.

Filters:

- Project.
- Risk classification.
- Date range.
- Release status.

Support sorting by newest assessment and highest risk score.

# 10. Release Details Page

Every release must have a dedicated details page.

Include:

1. Release information.
2. Current assessment.
3. Risk score visualization.
4. Risk classification.
5. Evidence completeness.
6. Contributing risk factors.
7. Imported test report details.
8. Actionable recommendations.
9. Previous assessment history.
10. Assessment comparison.

The user should be able to recalculate the assessment after changing release information.

# 11. Analytics

Create useful analytical visualizations using Recharts.

Required charts:

- Risk distribution across releases.
- Risk score trend over time.
- Failed versus passed test distribution.
- Project-wise risk comparison.

Charts must use actual persisted data.

Handle cases where insufficient data exists.

Do not fabricate analytics to make the dashboard look populated.

# 12. Optional GitHub Integration

This is a stretch feature, not a mandatory requirement.

If sufficient time remains, allow a user to connect a public GitHub repository and retrieve basic repository information or recent commit metadata.

Possible information:

- Repository name.
- Recent commits.
- Commit count.
- Commit messages.

Do not require GitHub OAuth for the core application.

If integration takes too much time, omit it completely rather than compromising the core product.

# 13. UI/UX Design Requirements

## Design direction

Build a premium, modern developer-focused SaaS application.

Visual inspiration:

- Linear.
- Vercel.
- Railway.
- Modern observability dashboards.

Do not copy their interfaces.

### Visual language

- Dark charcoal or near-black background.
- Subtle card borders.
- Neutral typography.
- Consistent spacing.
- Clean data tables.
- Minimal gradients.
- Restrained accent colors.

Risk colors:

- Low: Green.
- Medium: Yellow.
- High: Orange.
- Critical: Red.

Use colors consistently.

### Main sidebar

- Overview.
- Projects.
- Releases.
- Release History.
- Analytics.
- Settings.

### Top navigation

- Page title.
- Search.
- User profile.
- Create Release action.

### Required pages

1. Login.
2. Registration.
3. Dashboard.
4. Project listing.
5. Project creation/editing.
6. Project details.
7. Release listing.
8. Release creation/editing.
9. CSV import and preview.
10. Risk assessment details.
11. Release comparison.
12. Analytics.
13. Settings.

### UX requirements

- Responsive layout.
- Clear loading states.
- Useful empty states.
- Confirmation before deletion.
- Success and error notifications.
- Form validation messages.
- No non-functional buttons.
- No broken navigation.

Prioritize usability over excessive visual effects.

# 14. Technology Stack

## Frontend

- React.js.
- Vite.
- JavaScript.
- React Router.
- Tailwind CSS.
- Axios.
- Recharts.
- Lucide React.

## Backend

- Node.js.
- Express.js.
- JavaScript.
- Mongoose.
- JWT.
- bcrypt.
- Zod or express-validator.
- A suitable CSV parsing library.

## Database

- MongoDB Atlas or local MongoDB during development.

## Testing

- Vitest or Jest for unit testing.
- Supertest for backend API testing.
- React Testing Library for important frontend workflows.

Choose compatible package versions and avoid unnecessary dependencies.

# 15. Architecture and Folder Structure

Use a maintainable modular structure.

deploylens/

client/
- src/
  - components/
  - pages/
  - layouts/
  - services/
  - context/
  - hooks/
  - utils/
  - App.jsx
  - main.jsx

server/
- config/
- controllers/
- middleware/
- models/
- routes/
- services/
- validators/
- utils/
- tests/
- server.js

Additional root files:
- README.md
- .gitignore
- .env.example

Keep business logic separate from controllers and route definitions.

The risk engine and CSV processing should be implemented as independent backend services.

# 16. Database Design

Use MongoDB with Mongoose.

## User

- name.
- email.
- passwordHash.
- createdAt.
- updatedAt.

## Project

- name.
- description.
- techStack.
- repositoryUrl.
- owner.
- createdAt.
- updatedAt.

## Release

- name.
- project.
- version.
- codeChanges.
- previousDeploymentFailures.
- rollbackPlanAvailable.
- codeReviewApproved.
- unresolvedCriticalIssues.
- testSource.
- releaseNotes.
- status.
- owner.
- createdAt.
- updatedAt.

## TestReport

- release.
- owner.
- filename.
- totalTests.
- passedTests.
- failedTests.
- skippedTests.
- importedAt.

## TestCase

- testReport.
- testName.
- status.
- durationMs.
- errorMessage.
- testFile.

## Assessment

- release.
- assessmentVersion.
- riskScore.
- riskLevel.
- recommendation.
- riskBreakdown.
- recommendations.
- evidenceCompleteness.
- evidenceSources.
- createdAt.

Use appropriate references, indexes and validation.

Ensure user ownership is enforced in every relevant database query.

# 17. REST API Requirements

Authentication:

POST /api/auth/register

POST /api/auth/login

GET /api/auth/me

Projects:

GET /api/projects

POST /api/projects

GET /api/projects/:id

PUT /api/projects/:id

DELETE /api/projects/:id

Releases:

GET /api/releases

POST /api/releases

GET /api/releases/:id

PUT /api/releases/:id

DELETE /api/releases/:id

POST /api/releases/:id/analyze

Test reports:

POST /api/releases/:id/import-report

GET /api/releases/:id/reports

GET /api/reports/:id

Assessments:

GET /api/releases/:id/assessments

GET /api/assessments/:id

GET /api/assessments/compare?first=id&second=id

Dashboard:

GET /api/dashboard/stats

GET /api/dashboard/recent-releases

Analytics:

GET /api/analytics/overview

GET /api/analytics/risk-trends

Use appropriate HTTP status codes and consistent JSON response structures.

Validate all request parameters and request bodies.

Never rely on frontend ownership checks alone.

# 18. Security Requirements

- Secure password hashing.
- JWT-based authentication.
- Protected routes.
- User ownership validation.
- Environment variable configuration.
- Input validation.
- File upload size limits.
- CSV content validation.
- File type validation.
- Authentication rate limiting.
- Appropriate CORS configuration.
- No exposed database credentials.
- No committed secrets.

Never trust the frontend to provide authoritative risk scores or ownership information.

# 19. Testing Requirements

## Authentication testing

- Successful registration.
- Duplicate email rejection.
- Successful login.
- Invalid credentials.
- Unauthorized API requests.

## Project testing

- Project creation.
- Project editing.
- Project deletion policy.
- Ownership enforcement.

## Release testing

- Release creation.
- Release updates.
- Release deletion.
- Risk recalculation.
- Release history.

## CSV testing

- Valid CSV import.
- Invalid CSV rejection.
- Missing column detection.
- Invalid status detection.
- Empty file handling.
- Malformed row handling.
- Failed test statistics.

## Risk engine testing

Test all scoring conditions independently.

Include:
- Zero-risk case.
- Medium-risk case.
- High-risk case.
- Critical-risk case.
- Score cap.
- Cumulative code-change penalties.
- Failed-test cap.
- Missing evidence.
- Correct recommendations.

## Assessment history testing

- New assessments are created.
- Old assessments remain unchanged.
- Score comparisons are accurate.
- Assessment data belongs to the correct user.

Use automated tests for the risk engine and important API workflows.

Document manually tested workflows as well.

# 20. Error Handling

Implement centralized backend error handling.

Handle:

- Invalid input.
- Invalid authentication.
- Unauthorized access.
- Missing records.
- Duplicate data.
- Invalid CSV uploads.
- MongoDB errors.
- Unexpected server failures.

Frontend requirements:

- Show meaningful errors.
- Avoid exposing internal stack traces.
- Provide loading indicators.
- Handle empty API responses.
- Handle network failures gracefully.

# 21. Deployment Requirements

Suggested deployment:

- React frontend: Vercel.
- Express backend: Render.
- MongoDB: MongoDB Atlas.

Use separate development and production environment variables.

Test the complete deployed application.

Ensure:
- Registration works.
- Login works.
- Projects persist.
- Releases persist.
- CSV reports import correctly.
- Risk calculations work.
- Assessment history persists.
- Protected APIs enforce ownership.

# 22. GitHub Requirements

Repository name: deploylens

The public repository must include:

- Complete frontend source.
- Complete backend source.
- README.
- .gitignore.
- .env.example.
- Screenshots.
- API documentation.
- Test instructions.
- Code0 development documentation.

Make regular commits with meaningful messages.

Do not commit:
- API secrets.
- Database credentials.
- Real user passwords.
- Private environment files.

# 23. AI Development Tool Documentation

The hiring company requires the use of Code0.

Code0 must be genuinely used during development.

Document 3–5 actual development activities.

Possible activities:

1. Architecture understanding and backend structure.
2. React dashboard component development.
3. Express API creation and review.
4. CSV import debugging.
5. Risk engine testing and refactoring.

For every activity document:

- Task.
- Prompt or request made to Code0.
- Code0 assistance received.
- Independent verification.
- Final outcome.

Claude and Antigravity may be used as additional development tools, but Code0 usage must not be fabricated.

# 24. Development Priorities

## P0 — Essential

- Authentication.
- Project management.
- Release management.
- CSV test report import.
- Backend risk engine.
- Explainable risk breakdown.
- Dynamic recommendations.
- MongoDB persistence.
- Ownership enforcement.
- Basic dashboard.

## P1 — Important

- Assessment history.
- Release comparison.
- Search and filtering.
- Analytics.
- Automated tests.
- Responsive UI.
- Deployment.

## P2 — Optional

- GitHub integration.
- CSV export.
- Additional charts.
- Advanced analytics.

The P0 features must work before implementing P1 or P2 features.

If the deadline becomes tight, reduce optional functionality rather than compromising the essential workflows.

# 25. Acceptance Criteria

DeployLens is considered complete when:

1. A user can register and authenticate.
2. A user can create and manage projects.
3. A user can create and manage releases.
4. A user can upload and validate a CSV test report.
5. The system calculates test statistics correctly.
6. The backend risk engine calculates risk deterministically.
7. The system explains every contributing risk factor.
8. Recommendations are generated dynamically.
9. Missing evidence is clearly identified.
10. Assessment history is preserved.
11. Release comparisons work correctly.
12. Dashboard analytics use persisted data.
13. Unauthorized cross-user access is prevented.
14. Important automated tests pass.
15. The application works after deployment.
16. The public GitHub repository is documented.
17. The developer can explain the implementation.

# 26. Scope Restrictions

The following are explicitly outside the mandatory scope:

- Actual production deployment.
- Real-time cloud infrastructure monitoring.
- Automatic code modification.
- Predictive machine learning.
- AI-generated root-cause analysis.
- Mandatory GitHub OAuth.
- Paid third-party APIs.
- Complex multi-tenant enterprise permissions.

Do not claim to implement these capabilities unless they are genuinely developed and tested.

# 27. Final Product Objective

DeployLens should demonstrate the ability to transform a practical software engineering problem into a working full-stack application.

Its strongest technical characteristics should be:

1. Evidence-based input processing.
2. Deterministic business logic.
3. Explainable risk analysis.
4. Persistent historical assessments.
5. Secure backend architecture.
6. Reliable data validation.
7. Meaningful automated testing.
8. Professional documentation.

The final deliverable should be a functional, maintainable and demonstrable application—not merely an attractive frontend or a collection of AI-generated code files.