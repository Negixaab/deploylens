import Assessment from '../models/Assessment.js';
import { evaluateReleaseRisk } from './riskEngine.js';
import { RISK_POLICY } from '../config/riskPolicy.js';

export async function createAssessmentForRelease(release, projectName, activeReport = null) {
  const input = {
    codeChanges: release.codeChanges,
    totalTests: release.totalTests,
    failedTests: release.failedTests,
    previousDeploymentFailures: release.previousDeploymentFailures,
    rollbackPlanAvailable: release.rollbackPlanAvailable,
    codeReviewApproved: release.codeReviewApproved,
    unresolvedCriticalIssues: release.unresolvedCriticalIssues,
    activeReport: activeReport
      ? {
          passedTests: activeReport.passedTests,
          failedTests: activeReport.failedTests,
          skippedTests: activeReport.skippedTests,
          isStale: activeReport.isStale,
        }
      : null,
  };

  const result = evaluateReleaseRisk(input, RISK_POLICY);

  release.assessmentCounter = (release.assessmentCounter || 0) + 1;
  const assessmentVersion = release.assessmentCounter;

  const assessment = await Assessment.create({
    release: release._id,
    project: release.project,
    owner: release.owner,
    assessmentVersion,
    rulesetVersion: result.rulesetVersion,
    inputSnapshot: {
      releaseName: release.name,
      version: release.version,
      projectName,
      codeChanges: release.codeChanges,
      totalTests: release.totalTests,
      failedTests: release.failedTests,
      previousDeploymentFailures: release.previousDeploymentFailures,
      rollbackPlanAvailable: release.rollbackPlanAvailable,
      codeReviewApproved: release.codeReviewApproved,
      unresolvedCriticalIssues: release.unresolvedCriticalIssues,
      activeReport: activeReport
        ? {
            reportId: activeReport._id,
            filename: activeReport.filename,
            totalTests: activeReport.totalTests,
            passedTests: activeReport.passedTests,
            failedTests: activeReport.failedTests,
            skippedTests: activeReport.skippedTests,
            isStale: activeReport.isStale,
          }
        : null,
    },
    factors: result.factors,
    rawScore: result.rawScore,
    uncappedPoints: result.uncappedPoints,
    bandLevel: result.bandLevel,
    minimumLevel: result.minimumLevel,
    effectiveLevel: result.effectiveLevel,
    gateApplied: result.gateApplied,
    gateReasons: result.gateReasons,
    isComplete: result.isComplete,
    missingFactors: result.missingFactors,
    evidenceCompleteness: result.evidenceCompleteness,
    recommendation: result.recommendation,
    recommendations: result.recommendations,
  });

  release.latestSummary = {
    assessmentId: assessment._id,
    rawScore: assessment.rawScore,
    minimumLevel: assessment.minimumLevel,
    effectiveLevel: assessment.effectiveLevel,
    isComplete: assessment.isComplete,
    assessedAt: assessment.createdAt,
  };

  await release.save();
  return assessment;
}
