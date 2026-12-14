import { parse } from 'csv-parse/sync';

const MAX_ROWS = 5000;
const REQUIRED_HEADERS = ['test_name', 'status', 'duration_ms'];
const OPTIONAL_HEADERS = ['error_message', 'test_file'];
const VALID_STATUSES = new Map([
  ['passed', 'Passed'],
  ['failed', 'Failed'],
  ['skipped', 'Skipped'],
]);

export function parseAndValidateCsv(buffer, filename = 'report.csv') {
  if (!buffer || buffer.length === 0) {
    const err = new Error('Uploaded CSV file is empty.');
    err.statusCode = 400;
    err.code = 'CSV_EMPTY_FILE';
    throw err;
  }

  let content = buffer.toString('utf8');
  if (content.charCodeAt(0) === 0xfeff) {
    content = content.slice(1);
  }

  if (!content.trim()) {
    const err = new Error('Uploaded CSV file contains no data.');
    err.statusCode = 400;
    err.code = 'CSV_EMPTY_FILE';
    throw err;
  }

  let records;
  try {
    records = parse(content, {
      skip_empty_lines: true,
      relax_column_count: false,
      trim: true,
    });
  } catch (parseErr) {
    const err = new Error(`Invalid CSV format: ${parseErr.message}`);
    err.statusCode = 400;
    err.code = 'CSV_PARSE_ERROR';
    throw err;
  }

  if (records.length === 0) {
    const err = new Error('Uploaded CSV file has no headers.');
    err.statusCode = 400;
    err.code = 'CSV_EMPTY_FILE';
    throw err;
  }

  const rawHeaders = records[0].map((h) => String(h).trim().toLowerCase());
  const missingHeaders = REQUIRED_HEADERS.filter((req) => !rawHeaders.includes(req));
  if (missingHeaders.length > 0) {
    const err = new Error(`Missing required CSV column(s): ${missingHeaders.join(', ')}`);
    err.statusCode = 400;
    err.code = 'CSV_MISSING_COLUMNS';
    throw err;
  }

  const dataRows = records.slice(1);
  if (dataRows.length === 0) {
    const err = new Error('CSV file contains headers only and no test rows.');
    err.statusCode = 400;
    err.code = 'CSV_NO_DATA_ROWS';
    throw err;
  }

  if (dataRows.length > MAX_ROWS) {
    const err = new Error(`CSV exceeds maximum of ${MAX_ROWS} data rows.`);
    err.statusCode = 400;
    err.code = 'CSV_TOO_MANY_ROWS';
    throw err;
  }

  const knownHeaders = new Set([...REQUIRED_HEADERS, ...OPTIONAL_HEADERS]);
  const extraHeaders = rawHeaders.filter((h) => h && !knownHeaders.has(h));
  const warnings = [];
  if (extraHeaders.length > 0) {
    warnings.push(`Ignored extra column(s): ${extraHeaders.join(', ')}`);
  }

  const colIndex = {};
  rawHeaders.forEach((h, idx) => {
    if (!(h in colIndex)) {
      colIndex[h] = idx;
    }
  });

  const rowErrors = [];
  const seenPairs = new Set();
  const testCases = [];

  dataRows.forEach((row, idx) => {
    const rowNum = idx + 2;
    const testName = String(row[colIndex.test_name] ?? '').trim();
    const rawStatus = String(row[colIndex.status] ?? '').trim().toLowerCase();
    const rawDuration = String(row[colIndex.duration_ms] ?? '').trim();
    const errorMessage =
      colIndex.error_message !== undefined
        ? String(row[colIndex.error_message] ?? '').trim()
        : '';
    const testFile =
      colIndex.test_file !== undefined ? String(row[colIndex.test_file] ?? '').trim() : '';

    if (!testName) {
      rowErrors.push({ row: rowNum, reason: 'test_name is required.' });
      return;
    }

    const normalizedStatus = VALID_STATUSES.get(rawStatus);
    if (!normalizedStatus) {
      rowErrors.push({
        row: rowNum,
        reason: `Invalid status "${row[colIndex.status]}". Must be Passed, Failed, or Skipped.`,
      });
      return;
    }

    const durationMs = Number(rawDuration);
    if (rawDuration === '' || Number.isNaN(durationMs) || durationMs < 0) {
      rowErrors.push({
        row: rowNum,
        reason: `Invalid duration_ms "${rawDuration}". Must be a number >= 0.`,
      });
      return;
    }

    const pairKey = `${testFile}::${testName}`;
    if (seenPairs.has(pairKey)) {
      rowErrors.push({
        row: rowNum,
        reason: `Duplicate (test_file, test_name) pair "${testFile || '(none)'} / ${testName}". Merge retries before importing.`,
      });
      return;
    }
    seenPairs.add(pairKey);

    testCases.push({
      testName,
      status: normalizedStatus,
      durationMs,
      errorMessage: errorMessage.slice(0, 500),
      testFile,
    });
  });

  if (rowErrors.length > 0) {
    const err = new Error(`CSV validation failed with ${rowErrors.length} invalid row(s).`);
    err.statusCode = 400;
    err.code = 'CSV_INVALID_ROWS';
    err.details = {
      totalErrors: rowErrors.length,
      errors: rowErrors.slice(0, 100),
    };
    throw err;
  }

  const passedTests = testCases.filter((t) => t.status === 'Passed').length;
  const failedTests = testCases.filter((t) => t.status === 'Failed').length;
  const skippedTests = testCases.filter((t) => t.status === 'Skipped').length;
  const totalTests = testCases.length;
  const executed = passedTests + failedTests;
  const failurePercentage =
    executed > 0 ? Number(((failedTests / executed) * 100).toFixed(1)) : null;

  if (skippedTests > 0) {
    warnings.push(`${skippedTests} skipped test(s) detected.`);
  }

  return {
    filename,
    stats: {
      totalTests,
      passedTests,
      failedTests,
      skippedTests,
      failurePercentage,
    },
    failedCases: testCases.filter((t) => t.status === 'Failed').slice(0, 50),
    testCases,
    warnings,
  };
}
