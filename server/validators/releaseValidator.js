import { z } from 'zod';

const nullableCount = z
  .number()
  .int('Must be a whole number.')
  .min(0, 'Cannot be negative.')
  .max(1000000, 'Cannot exceed 1,000,000.')
  .nullable()
  .optional();

const nullableBool = z.boolean().nullable().optional();

export const releaseCreateSchema = z
  .object({
    name: z.string().trim().min(1, 'Release name is required.').max(120),
    project: z.string().trim().min(1, 'Project is required.'),
    version: z.string().trim().min(1, 'Version is required.').max(60),
    status: z.enum(['draft', 'deployed', 'failed', 'cancelled']).optional(),
    releaseNotes: z.string().trim().max(3000).optional(),
    codeChanges: nullableCount,
    totalTests: nullableCount,
    failedTests: nullableCount,
    previousDeploymentFailures: nullableCount,
    rollbackPlanAvailable: nullableBool,
    codeReviewApproved: nullableBool,
    unresolvedCriticalIssues: nullableCount,
  })
  .strict();

export const releaseUpdateSchema = releaseCreateSchema
  .omit({ project: true })
  .partial()
  .strict();

export function validateTestCounts(totalTests, failedTests) {
  if (totalTests !== null && totalTests !== undefined && failedTests !== null && failedTests !== undefined) {
    if (totalTests === 0 && failedTests > 0) {
      const err = new Error(
        `Contradictory test counts: failedTests (${failedTests}) cannot be greater than 0 when totalTests is 0.`
      );
      err.statusCode = 400;
      err.code = 'CONTRADICTORY_TEST_COUNTS';
      throw err;
    }
    if (failedTests > totalTests) {
      const err = new Error(
        `Contradictory test counts: failedTests (${failedTests}) cannot exceed totalTests (${totalTests}).`
      );
      err.statusCode = 400;
      err.code = 'CONTRADICTORY_TEST_COUNTS';
      throw err;
    }
  }
}
