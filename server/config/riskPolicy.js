export const RISK_POLICY = {
  rulesetVersion: '1.0.0',
  maxScore: 100,
  thresholds: {
    codeChangesTier1: 500,
    codeChangesTier1Points: 15,
    codeChangesTier2: 1000,
    codeChangesTier2Points: 10,
    failedTestPointsEach: 8,
    failedTestMaxPoints: 32,
    rollbackMissingPoints: 20,
    codeReviewMissingPoints: 15,
    previousFailurePointsEach: 5,
    previousFailureMaxPoints: 15,
    criticalIssuePointsEach: 10,
    criticalIssueMaxPoints: 30,
  },
  levels: [
    { name: 'Low', min: 0, max: 19, rank: 1 },
    { name: 'Medium', min: 20, max: 39, rank: 2 },
    { name: 'High', min: 40, max: 69, rank: 3 },
    { name: 'Critical', min: 70, max: 100, rank: 4 },
  ],
};
