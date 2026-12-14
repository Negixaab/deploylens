import { RISK_POLICY } from '../config/riskPolicy.js';

const LEVEL_RANK = {
  Low: 1,
  Medium: 2,
  High: 3,
  Critical: 4,
};

function getBandLevel(score, policy) {
  for (const band of policy.levels) {
    if (score >= band.min && score <= band.max) {
      return band.name;
    }
  }
  return 'Critical';
}

function getOverallRecommendation(effectiveLevel, isComplete) {
  let base;
  switch (effectiveLevel) {
    case 'Low':
      base = 'Ready for deployment based on the configured checks.';
      break;
    case 'Medium':
      base = 'Review recommended before deployment.';
      break;
    case 'High':
      base = 'Deployment not recommended without further review.';
      break;
    case 'Critical':
      base =
        'Deployment blocked by the configured risk policy until critical findings are addressed.';
      break;
    default:
      return 'Insufficient evidence to determine the final risk level. Provide the missing information.';
  }

  if (!isComplete && (effectiveLevel === 'High' || effectiveLevel === 'Critical')) {
    return `${base} Note: this assessment is incomplete because some inputs are missing.`;
  }
  return base;
}

/**
 * Pure deterministic risk evaluation function.
 * No database or HTTP dependencies.
 */
export function evaluateReleaseRisk(input = {}, policy = RISK_POLICY) {
  const t = policy.thresholds;
  const factors = [];
  const recommendations = [];

  // 1. CODE_CHANGES
  const codeChanges = input.codeChanges ?? null;
  if (codeChanges === null) {
    factors.push({
      factorId: 'CODE_CHANGES',
      known: false,
      value: null,
      points: 0,
      triggeredRuleIds: [],
      source: 'missing',
      evidence: 'Lines changed (added + deleted) not provided.',
    });
    recommendations.push('Provide lines changed (added + deleted) for this release.');
  } else {
    let points = 0;
    const triggeredRuleIds = [];
    if (codeChanges > t.codeChangesTier1) {
      points += t.codeChangesTier1Points;
      triggeredRuleIds.push('CODE_CHANGES_OVER_500');
    }
    if (codeChanges > t.codeChangesTier2) {
      points += t.codeChangesTier2Points;
      triggeredRuleIds.push('CODE_CHANGES_OVER_1000');
    }
    factors.push({
      factorId: 'CODE_CHANGES',
      known: true,
      value: codeChanges,
      points,
      triggeredRuleIds,
      source: 'manual',
      evidence:
        points > 0
          ? `${codeChanges} lines changed exceeds threshold (+${points} pts).`
          : `${codeChanges} lines changed is within the 500-line threshold (0 pts).`,
    });
    if (points > 0) {
      recommendations.push('Consider splitting large releases into smaller incremental changes.');
    }
  }

  // 2. FAILED_TESTS (imported report is authoritative; never double count)
  const activeReport = input.activeReport ?? null;
  let knownFailedForGate = 0;

  if (activeReport) {
    const failed = activeReport.failedTests ?? 0;
    const passed = activeReport.passedTests ?? 0;
    const skipped = activeReport.skippedTests ?? 0;
    const isStale = Boolean(activeReport.isStale);

    if (isStale) {
      const points =
        failed > 0 ? Math.min(t.failedTestMaxPoints, failed * t.failedTestPointsEach) : 0;
      if (failed > 0) {
        knownFailedForGate = failed;
      }
      factors.push({
        factorId: 'FAILED_TESTS',
        known: false,
        value: failed > 0 ? failed : null,
        points,
        triggeredRuleIds: failed > 0 ? ['FAILED_TESTS_STALE_REPORT'] : [],
        source: 'imported',
        evidence:
          failed > 0
            ? `${failed} failed test(s) from an outdated report (+${points} pts); import a fresh report.`
            : 'Imported test report is outdated because version or lines changed; import a fresh report.',
      });
      if (failed > 0) {
        recommendations.push('Resolve failed tests and import a fresh CSV test report.');
      } else {
        recommendations.push('Import a fresh CSV test report for the updated release.');
      }
    } else if (passed + failed > 0) {
      const points = Math.min(t.failedTestMaxPoints, failed * t.failedTestPointsEach);
      knownFailedForGate = failed;
      factors.push({
        factorId: 'FAILED_TESTS',
        known: true,
        value: failed,
        points,
        triggeredRuleIds: failed > 0 ? ['FAILED_TESTS_IMPORTED'] : [],
        source: 'imported',
        evidence:
          failed > 0
            ? `${failed} failed test(s) in imported report (${passed} passed, ${skipped} skipped) (+${points} pts).`
            : `0 failed tests in imported report (${passed} passed, ${skipped} skipped).`,
      });
      if (failed > 0) {
        recommendations.push('Investigate and resolve all failed test cases before deploying.');
      }
    } else {
      factors.push({
        factorId: 'FAILED_TESTS',
        known: false,
        value: null,
        points: 0,
        triggeredRuleIds: [],
        source: 'imported',
        evidence: `Imported report has ${skipped} skipped test(s) and 0 executed tests; test outcome unknown.`,
      });
      recommendations.push('Provide executed test results (passed or failed tests) in a CSV report.');
    }
  } else {
    const totalTests = input.totalTests ?? null;
    const failedTests = input.failedTests ?? null;

    if (totalTests !== null && totalTests > 0 && failedTests !== null) {
      const points = Math.min(t.failedTestMaxPoints, failedTests * t.failedTestPointsEach);
      knownFailedForGate = failedTests;
      factors.push({
        factorId: 'FAILED_TESTS',
        known: true,
        value: failedTests,
        points,
        triggeredRuleIds: failedTests > 0 ? ['FAILED_TESTS_MANUAL'] : [],
        source: 'manual',
        evidence:
          failedTests > 0
            ? `${failedTests} of ${totalTests} manual tests failed (+${points} pts).`
            : `0 of ${totalTests} manual tests failed.`,
      });
      if (failedTests > 0) {
        recommendations.push('Investigate and resolve all failed test cases before deploying.');
      }
    } else if (totalTests === null && failedTests !== null && failedTests > 0) {
      const points = Math.min(t.failedTestMaxPoints, failedTests * t.failedTestPointsEach);
      knownFailedForGate = failedTests;
      factors.push({
        factorId: 'FAILED_TESTS',
        known: false,
        value: failedTests,
        points,
        triggeredRuleIds: ['FAILED_TESTS_MANUAL_PARTIAL'],
        source: 'manual',
        evidence: `${failedTests} failed test(s) reported with unknown total test count (+${points} pts).`,
      });
      recommendations.push('Investigate failed tests and provide total test count.');
    } else {
      factors.push({
        factorId: 'FAILED_TESTS',
        known: false,
        value: null,
        points: 0,
        triggeredRuleIds: [],
        source: 'missing',
        evidence: 'Test execution results not provided or incomplete.',
      });
      recommendations.push('Provide manual test counts or import a CSV test report.');
    }
  }

  // 3. ROLLBACK
  const rollback = input.rollbackPlanAvailable ?? null;
  if (rollback === null) {
    factors.push({
      factorId: 'ROLLBACK',
      known: false,
      value: null,
      points: 0,
      triggeredRuleIds: [],
      source: 'missing',
      evidence: 'Rollback plan availability is unknown.',
    });
    recommendations.push('Confirm whether a verified rollback plan is available.');
  } else {
    const points = rollback === false ? t.rollbackMissingPoints : 0;
    factors.push({
      factorId: 'ROLLBACK',
      known: true,
      value: rollback,
      points,
      triggeredRuleIds: rollback === false ? ['ROLLBACK_MISSING'] : [],
      source: 'manual',
      evidence:
        rollback === false
          ? `No rollback plan available (+${points} pts).`
          : 'Rollback plan is available.',
    });
    if (rollback === false) {
      recommendations.push('Define and verify a rollback strategy before deployment.');
    }
  }

  // 4. CODE_REVIEW
  const codeReview = input.codeReviewApproved ?? null;
  if (codeReview === null) {
    factors.push({
      factorId: 'CODE_REVIEW',
      known: false,
      value: null,
      points: 0,
      triggeredRuleIds: [],
      source: 'missing',
      evidence: 'Code review approval status is unknown.',
    });
    recommendations.push('Confirm whether code review has been approved.');
  } else {
    const points = codeReview === false ? t.codeReviewMissingPoints : 0;
    factors.push({
      factorId: 'CODE_REVIEW',
      known: true,
      value: codeReview,
      points,
      triggeredRuleIds: codeReview === false ? ['CODE_REVIEW_NOT_APPROVED'] : [],
      source: 'manual',
      evidence:
        codeReview === false
          ? `Code review not approved (+${points} pts).`
          : 'Code review is approved.',
    });
    if (codeReview === false) {
      recommendations.push('Obtain required code review approval before release.');
    }
  }

  // 5. PREVIOUS_FAILURES
  const prevFailures = input.previousDeploymentFailures ?? null;
  if (prevFailures === null) {
    factors.push({
      factorId: 'PREVIOUS_FAILURES',
      known: false,
      value: null,
      points: 0,
      triggeredRuleIds: [],
      source: 'missing',
      evidence: 'Previous deployment failure count not provided.',
    });
    recommendations.push('Provide the count of previous deployment failures.');
  } else {
    const points = Math.min(t.previousFailureMaxPoints, prevFailures * t.previousFailurePointsEach);
    factors.push({
      factorId: 'PREVIOUS_FAILURES',
      known: true,
      value: prevFailures,
      points,
      triggeredRuleIds: prevFailures > 0 ? ['PREVIOUS_FAILURES_PRESENT'] : [],
      source: 'manual',
      evidence:
        prevFailures > 0
          ? `${prevFailures} previous deployment failure(s) recorded (+${points} pts).`
          : '0 previous deployment failures recorded.',
    });
    if (prevFailures > 0) {
      recommendations.push('Review root causes of earlier failed deployments.');
    }
  }

  // 6. CRITICAL_ISSUES
  const criticalIssues = input.unresolvedCriticalIssues ?? null;
  let knownCriticalForGate = 0;
  if (criticalIssues === null) {
    factors.push({
      factorId: 'CRITICAL_ISSUES',
      known: false,
      value: null,
      points: 0,
      triggeredRuleIds: [],
      source: 'missing',
      evidence: 'Unresolved critical issue count not provided.',
    });
    recommendations.push('Provide the count of unresolved critical issues.');
  } else {
    knownCriticalForGate = criticalIssues;
    const points = Math.min(t.criticalIssueMaxPoints, criticalIssues * t.criticalIssuePointsEach);
    factors.push({
      factorId: 'CRITICAL_ISSUES',
      known: true,
      value: criticalIssues,
      points,
      triggeredRuleIds: criticalIssues > 0 ? ['CRITICAL_ISSUES_UNRESOLVED'] : [],
      source: 'manual',
      evidence:
        criticalIssues > 0
          ? `${criticalIssues} unresolved critical issue(s) (+${points} pts).`
          : '0 unresolved critical issues.',
    });
    if (criticalIssues > 0) {
      recommendations.push('Resolve all unresolved critical issues before release.');
    }
  }

  const uncappedPoints = factors.reduce((sum, f) => sum + f.points, 0);
  const rawScore = Math.min(policy.maxScore, uncappedPoints);
  const bandLevel = getBandLevel(rawScore, policy);

  const gateReasons = [];
  if (knownFailedForGate > 0) {
    gateReasons.push(
      activeReport?.isStale ? 'failed tests from an outdated report' : 'failed tests'
    );
  }
  if (knownCriticalForGate > 0) {
    gateReasons.push('unresolved critical issues');
  }

  let minimumLevel = bandLevel;
  let gateApplied = false;
  if (gateReasons.length > 0 && LEVEL_RANK[bandLevel] < LEVEL_RANK.Medium) {
    minimumLevel = 'Medium';
    gateApplied = true;
  }

  const missingFactors = factors.filter((f) => !f.known).map((f) => f.factorId);
  const knownCount = factors.length - missingFactors.length;
  const isComplete = missingFactors.length === 0;

  let effectiveLevel = null;
  if (isComplete || LEVEL_RANK[minimumLevel] >= LEVEL_RANK.High) {
    effectiveLevel = minimumLevel;
  }

  const recommendation = getOverallRecommendation(effectiveLevel, isComplete);

  return {
    rulesetVersion: policy.rulesetVersion,
    uncappedPoints,
    rawScore,
    bandLevel,
    minimumLevel,
    effectiveLevel,
    gateApplied,
    gateReasons,
    isComplete,
    missingFactors,
    evidenceCompleteness: {
      known: knownCount,
      total: factors.length,
    },
    factors,
    recommendation,
    recommendations,
  };
}
