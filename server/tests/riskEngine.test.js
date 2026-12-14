import { describe, it, expect } from 'vitest';
import { evaluateReleaseRisk } from '../services/riskEngine.js';

const ALL_SAFE = {
  codeChanges: 100,
  totalTests: 10,
  failedTests: 0,
  rollbackPlanAvailable: true,
  codeReviewApproved: true,
  previousDeploymentFailures: 0,
  unresolvedCriticalIssues: 0,
};

describe('Risk Engine (MASTER_PROMPT §1.4 & §1.13)', () => {
  it('All six known and safe -> 0 Low / Low', () => {
    const res = evaluateReleaseRisk(ALL_SAFE);
    expect(res.rawScore).toBe(0);
    expect(res.minimumLevel).toBe('Low');
    expect(res.effectiveLevel).toBe('Low');
    expect(res.isComplete).toBe(true);
    expect(res.gateApplied).toBe(false);
  });

  it('1 failed test, rest safe -> 8 Medium (gate)', () => {
    const res = evaluateReleaseRisk({ ...ALL_SAFE, failedTests: 1 });
    expect(res.rawScore).toBe(8);
    expect(res.bandLevel).toBe('Low');
    expect(res.minimumLevel).toBe('Medium');
    expect(res.effectiveLevel).toBe('Medium');
    expect(res.gateApplied).toBe(true);
  });

  it('1 critical issue, rest safe -> 10 Medium (gate)', () => {
    const res = evaluateReleaseRisk({ ...ALL_SAFE, unresolvedCriticalIssues: 1 });
    expect(res.rawScore).toBe(10);
    expect(res.minimumLevel).toBe('Medium');
    expect(res.effectiveLevel).toBe('Medium');
    expect(res.gateApplied).toBe(true);
  });

  it('No rollback, rest safe -> 20 Medium', () => {
    const res = evaluateReleaseRisk({ ...ALL_SAFE, rollbackPlanAvailable: false });
    expect(res.rawScore).toBe(20);
    expect(res.minimumLevel).toBe('Medium');
    expect(res.effectiveLevel).toBe('Medium');
  });

  it('501 changes, no rollback, 1 previous failure -> 40 High', () => {
    const res = evaluateReleaseRisk({
      ...ALL_SAFE,
      codeChanges: 501,
      rollbackPlanAvailable: false,
      previousDeploymentFailures: 1,
    });
    expect(res.rawScore).toBe(40);
    expect(res.minimumLevel).toBe('High');
    expect(res.effectiveLevel).toBe('High');
  });

  it('1200 changes, 3 failed, no rollback, no review -> 84 Critical', () => {
    const res = evaluateReleaseRisk({
      ...ALL_SAFE,
      codeChanges: 1200,
      failedTests: 3,
      rollbackPlanAvailable: false,
      codeReviewApproved: false,
    });
    expect(res.rawScore).toBe(84);
    expect(res.minimumLevel).toBe('Critical');
    expect(res.effectiveLevel).toBe('Critical');
  });

  it('Every factor maxed (uncapped 137) -> rawScore capped at 100 Critical', () => {
    const res = evaluateReleaseRisk({
      codeChanges: 5000,
      totalTests: 50,
      failedTests: 20,
      rollbackPlanAvailable: false,
      codeReviewApproved: false,
      previousDeploymentFailures: 10,
      unresolvedCriticalIssues: 10,
    });
    expect(res.uncappedPoints).toBe(137);
    expect(res.rawScore).toBe(100);
    expect(res.effectiveLevel).toBe('Critical');
  });

  it('All unknown -> 0 Low, effectiveLevel null', () => {
    const res = evaluateReleaseRisk({});
    expect(res.rawScore).toBe(0);
    expect(res.minimumLevel).toBe('Low');
    expect(res.effectiveLevel).toBeNull();
    expect(res.isComplete).toBe(false);
    expect(res.evidenceCompleteness).toEqual({ known: 0, total: 6 });
  });

  it('1 failed test, rollback unknown -> 8 Medium, effectiveLevel null', () => {
    const res = evaluateReleaseRisk({ ...ALL_SAFE, failedTests: 1, rollbackPlanAvailable: null });
    expect(res.rawScore).toBe(8);
    expect(res.minimumLevel).toBe('Medium');
    expect(res.effectiveLevel).toBeNull();
  });

  it('No rollback, no review, rest unknown -> 35 Medium, effectiveLevel null', () => {
    const res = evaluateReleaseRisk({ rollbackPlanAvailable: false, codeReviewApproved: false });
    expect(res.rawScore).toBe(35);
    expect(res.minimumLevel).toBe('Medium');
    expect(res.effectiveLevel).toBeNull();
  });

  it('No rollback, no review, 1 previous failure, rest unknown -> 40 High / High', () => {
    const res = evaluateReleaseRisk({
      rollbackPlanAvailable: false,
      codeReviewApproved: false,
      previousDeploymentFailures: 1,
    });
    expect(res.rawScore).toBe(40);
    expect(res.minimumLevel).toBe('High');
    expect(res.effectiveLevel).toBe('High');
    expect(res.isComplete).toBe(false);
  });

  it('Code changes boundaries: 500=0, 501=15, 1000=15, 1001=25', () => {
    expect(evaluateReleaseRisk({ ...ALL_SAFE, codeChanges: 500 }).rawScore).toBe(0);
    expect(evaluateReleaseRisk({ ...ALL_SAFE, codeChanges: 501 }).rawScore).toBe(15);
    expect(evaluateReleaseRisk({ ...ALL_SAFE, codeChanges: 1000 }).rawScore).toBe(15);
    expect(evaluateReleaseRisk({ ...ALL_SAFE, codeChanges: 1001 }).rawScore).toBe(25);
  });

  it('Imported report overrides manual test counts (never double counts)', () => {
    const res = evaluateReleaseRisk({
      ...ALL_SAFE,
      failedTests: 4,
      totalTests: 10,
      activeReport: {
        passedTests: 10,
        failedTests: 0,
        skippedTests: 0,
        isStale: false,
      },
    });
    expect(res.rawScore).toBe(0);
    expect(res.effectiveLevel).toBe('Low');
  });

  it('Stale imported report with 3 failures keeps 24 pts, Medium gate, effectiveLevel null', () => {
    const res = evaluateReleaseRisk({
      ...ALL_SAFE,
      activeReport: {
        passedTests: 7,
        failedTests: 3,
        skippedTests: 0,
        isStale: true,
      },
    });
    expect(res.rawScore).toBe(24);
    expect(res.minimumLevel).toBe('Medium');
    expect(res.effectiveLevel).toBeNull();
  });

  // Missing coverage: level boundary pairs.
  // Note: 19 is unreachable with the configured point values (possible sums below 20
  // are 0, 5, 10, 15), so the reachable Low/Medium boundary is 15 vs 20 and the
  // meaningful band transitions tested here are 39/40 and 69/70.
  it('Level boundary pairs: 39/40 and 69/70', () => {
    const r39 = evaluateReleaseRisk({ ...ALL_SAFE, codeChanges: 501, failedTests: 3 });
    expect(r39.rawScore).toBe(39);
    expect(r39.bandLevel).toBe('Medium');
    expect(r39.minimumLevel).toBe('Medium');
    expect(r39.effectiveLevel).toBe('Medium');
    expect(r39.gateApplied).toBe(false);

    const r40 = evaluateReleaseRisk({ ...ALL_SAFE, codeChanges: 1200, codeReviewApproved: false });
    expect(r40.rawScore).toBe(40);
    expect(r40.bandLevel).toBe('High');
    expect(r40.effectiveLevel).toBe('High');

    const r69 = evaluateReleaseRisk({
      ...ALL_SAFE,
      failedTests: 3,
      rollbackPlanAvailable: false,
      codeReviewApproved: false,
      unresolvedCriticalIssues: 1,
    });
    expect(r69.rawScore).toBe(69);
    expect(r69.bandLevel).toBe('High');
    expect(r69.minimumLevel).toBe('High');
    expect(r69.effectiveLevel).toBe('High');

    const r70 = evaluateReleaseRisk({
      ...ALL_SAFE,
      codeChanges: 1200,
      rollbackPlanAvailable: false,
      codeReviewApproved: false,
      unresolvedCriticalIssues: 1,
    });
    expect(r70.rawScore).toBe(70);
    expect(r70.bandLevel).toBe('Critical');
    expect(r70.effectiveLevel).toBe('Critical');
  });

  // Missing coverage: each of the six factors unknown on its own.
  it('Each factor unknown on its own stays incomplete and adds no points', () => {
    const unknowns = [
      ['CODE_CHANGES', 'codeChanges'],
      ['FAILED_TESTS', 'failedTests'],
      ['ROLLBACK', 'rollbackPlanAvailable'],
      ['CODE_REVIEW', 'codeReviewApproved'],
      ['PREVIOUS_FAILURES', 'previousDeploymentFailures'],
      ['CRITICAL_ISSUES', 'unresolvedCriticalIssues'],
    ];
    for (const [factorId, field] of unknowns) {
      const input = { ...ALL_SAFE, [field]: null };
      const res = evaluateReleaseRisk(input);
      expect(res.isComplete).toBe(false);
      expect(res.missingFactors).toContain(factorId);
      expect(res.evidenceCompleteness).toEqual({ known: 5, total: 6 });
      expect(res.rawScore).toBe(0);
      expect(res.effectiveLevel).toBeNull();
      const factor = res.factors.find((f) => f.factorId === factorId);
      expect(factor.known).toBe(false);
      expect(factor.value).toBeNull();
      expect(factor.points).toBe(0);
    }
  });

  // Missing coverage: stale imported report with zero failures.
  it('Stale imported report with zero failures yields 0, Low minimum, effectiveLevel null', () => {
    const res = evaluateReleaseRisk({
      ...ALL_SAFE,
      activeReport: {
        passedTests: 0,
        failedTests: 0,
        skippedTests: 0,
        isStale: true,
      },
    });
    expect(res.rawScore).toBe(0);
    expect(res.minimumLevel).toBe('Low');
    expect(res.effectiveLevel).toBeNull();
    expect(res.isComplete).toBe(false);
    const failedFactor = res.factors.find((f) => f.factorId === 'FAILED_TESTS');
    expect(failedFactor.known).toBe(false);
    expect(failedFactor.value).toBeNull();
    expect(failedFactor.points).toBe(0);
    expect(failedFactor.source).toBe('imported');
  });

  // Missing coverage: recommendations (one per triggered factor; one
  // "provide this evidence" action per unknown factor).
  it('Recommendations are generated per triggered factor and per unknown factor', () => {
    const triggered = evaluateReleaseRisk({
      ...ALL_SAFE,
      codeChanges: 1200,
      failedTests: 1,
      rollbackPlanAvailable: false,
      codeReviewApproved: false,
      previousDeploymentFailures: 1,
      unresolvedCriticalIssues: 1,
    });
    const expectedTriggered = [
      'Consider splitting large releases into smaller incremental changes.',
      'Investigate and resolve all failed test cases before deploying.',
      'Define and verify a rollback strategy before deployment.',
      'Obtain required code review approval before release.',
      'Review root causes of earlier failed deployments.',
      'Resolve all unresolved critical issues before release.',
    ];
    for (const msg of expectedTriggered) {
      expect(triggered.recommendations).toContain(msg);
    }

    const unknownOnly = evaluateReleaseRisk({});
    const expectedUnknown = [
      'Provide lines changed (added + deleted) for this release.',
      'Provide manual test counts or import a CSV test report.',
      'Confirm whether a verified rollback plan is available.',
      'Confirm whether code review has been approved.',
      'Provide the count of previous deployment failures.',
      'Provide the count of unresolved critical issues.',
    ];
    for (const msg of expectedUnknown) {
      expect(unknownOnly.recommendations).toContain(msg);
    }
  });

  // Missing coverage: per-factor caps in isolation.
  it('Per-factor point caps apply in isolation', () => {
    const base = { ...ALL_SAFE };
    const rFailed = evaluateReleaseRisk({ ...base, totalTests: 10, failedTests: 5 });
    expect(rFailed.uncappedPoints).toBe(32);
    const rPrev = evaluateReleaseRisk({ ...base, previousDeploymentFailures: 5 });
    expect(rPrev.uncappedPoints).toBe(15);
    const rCritical = evaluateReleaseRisk({ ...base, unresolvedCriticalIssues: 4 });
    expect(rCritical.uncappedPoints).toBe(30);
    const rCode = evaluateReleaseRisk({ ...base, codeChanges: 1200 });
    expect(rCode.uncappedPoints).toBe(25);
  });
});
