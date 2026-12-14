import { describe, it, expect } from 'vitest';
import { parseAndValidateCsv } from '../services/csvService.js';

describe('CSV Service', () => {
  it('parses valid CSV with BOM and calculates stats', () => {
    const csv =
      '\uFEFFtest_name,status,duration_ms,error_message,test_file\n' +
      'Login Test,Passed,120,,auth.test.js\n' +
      'Payment Test,Failed,250,"Payment failed, retry",payment.test.js\n' +
      'Skip Test,Skipped,0,,skip.test.js\n';

    const result = parseAndValidateCsv(Buffer.from(csv, 'utf8'), 'report.csv');
    expect(result.stats).toEqual({
      totalTests: 3,
      passedTests: 1,
      failedTests: 1,
      skippedTests: 1,
      failurePercentage: 50,
    });
    expect(result.failedCases).toHaveLength(1);
    expect(result.warnings).toContain('1 skipped test(s) detected.');
  });

  it('rejects empty CSV', () => {
    expect(() => parseAndValidateCsv(Buffer.from('', 'utf8'))).toThrow(/empty/i);
  });

  it('rejects missing required columns', () => {
    const csv = 'test_name,status\nLogin,Passed\n';
    expect(() => parseAndValidateCsv(Buffer.from(csv, 'utf8'))).toThrow(/Missing required/i);
  });

  it('rejects invalid status and duplicate (test_file, test_name)', () => {
    const csv =
      'test_name,status,duration_ms,test_file\n' +
      'Login,Passed,10,auth.js\n' +
      'Login,Passed,12,auth.js\n';
    expect(() => parseAndValidateCsv(Buffer.from(csv, 'utf8'))).toThrow(/validation failed/i);
  });
});
