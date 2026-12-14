import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../app.js';

let mongod;

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongod) {
    await mongod.stop();
  }
});

beforeEach(async () => {
  const collections = mongoose.connection.collections;
  for (const key of Object.keys(collections)) {
    await collections[key].deleteMany({});
  }
});

describe('DeployLens API Integration', () => {
  it('handles auth, two-user isolation, project/release CRUD, CSV import, and dashboard stats', async () => {
    const agentA = request.agent(app);
    const agentB = request.agent(app);

    // Unauthenticated check
    const unauthRes = await request(app).get('/api/projects');
    expect(unauthRes.status).toBe(401);

    // Register User A & duplicate email
    const regA = await agentA.post('/api/auth/register').send({
      name: 'Alice',
      email: 'alice@example.com',
      password: 'password123',
    });
    expect(regA.status).toBe(201);

    const dupReg = await request(app).post('/api/auth/register').send({
      name: 'Alice Dup',
      email: 'alice@example.com',
      password: 'password123',
    });
    expect(dupReg.status).toBe(409);

    // Register User B
    const regB = await agentB.post('/api/auth/register').send({
      name: 'Bob',
      email: 'bob@example.com',
      password: 'password123',
    });
    expect(regB.status).toBe(201);

    // Create project as Alice
    const projRes = await agentA.post('/api/projects').send({
      name: 'Billing Service',
      description: 'Core payments API',
      techStack: ['Node.js', 'MongoDB'],
    });
    expect(projRes.status).toBe(201);
    const projectId = projRes.body.data.project._id;

    // Bob cannot access Alice's project
    const crossProj = await agentB.get(`/api/projects/${projectId}`);
    expect(crossProj.status).toBe(404);

    // Contradictory test counts rejected
    const badRel = await agentA.post('/api/releases').send({
      name: 'v1.0',
      project: projectId,
      version: '1.0.0',
      totalTests: 0,
      failedTests: 2,
    });
    expect(badRel.status).toBe(400);
    expect(badRel.body.error.code).toBe('CONTRADICTORY_TEST_COUNTS');

    // Create release with 1 failed test and rest safe -> 8 / Medium (gate)
    const relRes = await agentA.post('/api/releases').send({
      name: 'v1.0.0',
      project: projectId,
      version: '1.0.0',
      codeChanges: 120,
      totalTests: 10,
      failedTests: 1,
      rollbackPlanAvailable: true,
      codeReviewApproved: true,
      previousDeploymentFailures: 0,
      unresolvedCriticalIssues: 0,
    });
    expect(relRes.status).toBe(201);
    expect(relRes.body.data.assessment.rawScore).toBe(8);
    expect(relRes.body.data.assessment.minimumLevel).toBe('Medium');
    expect(relRes.body.data.assessment.gateApplied).toBe(true);
    const releaseId = relRes.body.data.release._id;

    // Cannot delete project while release is attached
    const delProjBlocked = await agentA.delete(`/api/projects/${projectId}`);
    expect(delProjBlocked.status).toBe(409);

    // Import CSV report with 0 failures -> overrides manual failedTests, score drops to 0 Low
    const csvContent = 'test_name,status,duration_ms\nLogin,Passed,120\nCheckout,Passed,140\n';
    const importRes = await agentA
      .post(`/api/releases/${releaseId}/import-report`)
      .attach('file', Buffer.from(csvContent, 'utf8'), 'ci.csv');
    expect(importRes.status).toBe(201);
    expect(importRes.body.data.assessment.rawScore).toBe(0);
    expect(importRes.body.data.assessment.effectiveLevel).toBe('Low');

    // Update codeChanges -> marks imported report stale
    const updateRes = await agentA.put(`/api/releases/${releaseId}`).send({ codeChanges: 600 });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.becameStale).toBe(true);
    expect(updateRes.body.data.assessment.effectiveLevel).toBeNull();

    // Dashboard stats reflect Alice's data only
    const statsA = await agentA.get('/api/dashboard/stats');
    expect(statsA.status).toBe(200);
    expect(statsA.body.data.totalProjects).toBe(1);
    expect(statsA.body.data.totalReleasesAnalyzed).toBe(1);
    expect(statsA.body.data.insufficientCount).toBe(1);

    const statsB = await agentB.get('/api/dashboard/stats');
    expect(statsB.status).toBe(200);
    expect(statsB.body.data.totalProjects).toBe(0);
  });
});
