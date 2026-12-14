import mongoose from 'mongoose';
import Project from '../models/Project.js';
import Release from '../models/Release.js';
import TestReport from '../models/TestReport.js';
import TestCase from '../models/TestCase.js';
import Assessment from '../models/Assessment.js';
import {
  releaseCreateSchema,
  releaseUpdateSchema,
  validateTestCounts,
} from '../validators/releaseValidator.js';
import { createAssessmentForRelease } from '../services/assessmentService.js';
import { parseAndValidateCsv } from '../services/csvService.js';

function isValidId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const SCORING_FIELDS = [
  'codeChanges',
  'totalTests',
  'failedTests',
  'previousDeploymentFailures',
  'rollbackPlanAvailable',
  'codeReviewApproved',
  'unresolvedCriticalIssues',
];

export async function listReleases(req, res) {
  const filter = { owner: req.user._id };
  const { q, project, level, status, sort } = req.query;

  if (q && String(q).trim()) {
    const regex = new RegExp(escapeRegex(String(q).trim()), 'i');
    filter.$or = [{ name: regex }, { version: regex }];
  }

  if (project && isValidId(project)) {
    filter.project = project;
  }

  if (status && ['draft', 'deployed', 'failed', 'cancelled'].includes(status)) {
    filter.status = status;
  }

  if (level) {
    if (level === 'insufficient') {
      filter['latestSummary.effectiveLevel'] = null;
    } else if (['Low', 'Medium', 'High', 'Critical'].includes(level)) {
      filter['latestSummary.effectiveLevel'] = level;
    }
  }

  const sortOrder =
    sort === 'highest'
      ? { 'latestSummary.rawScore': -1, createdAt: -1 }
      : { 'latestSummary.assessedAt': -1, createdAt: -1 };

  const releases = await Release.find(filter)
    .populate('project', 'name')
    .sort(sortOrder)
    .limit(100)
    .lean();

  res.status(200).json({ success: true, data: { releases } });
}

export async function createRelease(req, res) {
  const parsed = releaseCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message || 'Invalid release data.',
        details: parsed.error.issues,
      },
    });
  }

  const data = parsed.data;
  if (!isValidId(data.project)) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Project not found.' },
    });
  }

  const project = await Project.findOne({ _id: data.project, owner: req.user._id });
  if (!project) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Project not found.' },
    });
  }

  validateTestCounts(data.totalTests ?? null, data.failedTests ?? null);

  const testSource =
    (data.totalTests !== null && data.totalTests !== undefined) ||
    (data.failedTests !== null && data.failedTests !== undefined)
      ? 'manual'
      : 'missing';

  const release = await Release.create({
    ...data,
    owner: req.user._id,
    testSource,
  });

  const assessment = await createAssessmentForRelease(release, project.name, null);

  res.status(201).json({
    success: true,
    data: { release, assessment },
  });
}

export async function getRelease(req, res) {
  if (!isValidId(req.params.id)) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Release not found.' },
    });
  }

  const release = await Release.findOne({ _id: req.params.id, owner: req.user._id })
    .populate('project', 'name')
    .lean();

  if (!release) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Release not found.' },
    });
  }

  const [latestAssessment, activeReport, assessments] = await Promise.all([
    release.latestSummary?.assessmentId
      ? Assessment.findOne({ _id: release.latestSummary.assessmentId, owner: req.user._id }).lean()
      : null,
    release.activeTestReport
      ? TestReport.findOne({ _id: release.activeTestReport, owner: req.user._id }).lean()
      : null,
    Assessment.find({ release: release._id, owner: req.user._id })
      .sort({ assessmentVersion: -1 })
      .limit(10)
      .lean(),
  ]);

  let failedCases = [];
  if (activeReport) {
    failedCases = await TestCase.find({
      testReport: activeReport._id,
      owner: req.user._id,
      status: 'Failed',
    })
      .limit(50)
      .lean();
  }

  res.status(200).json({
    success: true,
    data: { release, latestAssessment, activeReport, failedCases, assessments },
  });
}

export async function updateRelease(req, res) {
  if (!isValidId(req.params.id)) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Release not found.' },
    });
  }

  const parsed = releaseUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message || 'Invalid release update data.',
        details: parsed.error.issues,
      },
    });
  }

  const release = await Release.findOne({ _id: req.params.id, owner: req.user._id });
  if (!release) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Release not found.' },
    });
  }

  const updates = parsed.data;
  const mergedTotal = 'totalTests' in updates ? updates.totalTests : release.totalTests;
  const mergedFailed = 'failedTests' in updates ? updates.failedTests : release.failedTests;
  validateTestCounts(mergedTotal ?? null, mergedFailed ?? null);

  let scoringChanged = false;
  for (const field of SCORING_FIELDS) {
    if (field in updates && updates[field] !== release[field]) {
      scoringChanged = true;
    }
  }

  const versionChanged = 'version' in updates && updates.version !== release.version;
  const codeChangesChanged =
    'codeChanges' in updates && updates.codeChanges !== release.codeChanges;

  Object.assign(release, updates);

  if (!release.activeTestReport) {
    release.testSource =
      release.totalTests !== null || release.failedTests !== null ? 'manual' : 'missing';
  }

  let activeReport = null;
  let becameStale = false;
  if (release.activeTestReport) {
    activeReport = await TestReport.findOne({
      _id: release.activeTestReport,
      owner: req.user._id,
    });
    if (activeReport && !activeReport.isStale && (versionChanged || codeChangesChanged)) {
      activeReport.isStale = true;
      activeReport.staleAt = new Date();
      await activeReport.save();
      becameStale = true;
    }
  }

  await release.save();

  let assessment = null;
  if (scoringChanged || becameStale) {
    const project = await Project.findById(release.project).lean();
    assessment = await createAssessmentForRelease(
      release,
      project?.name || 'Unknown Project',
      activeReport
    );
  }

  res.status(200).json({
    success: true,
    data: { release, assessment, becameStale },
  });
}

export async function deleteRelease(req, res) {
  if (!isValidId(req.params.id)) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Release not found.' },
    });
  }

  const release = await Release.findOne({ _id: req.params.id, owner: req.user._id });
  if (!release) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Release not found.' },
    });
  }

  await Promise.all([
    TestCase.deleteMany({ release: release._id, owner: req.user._id }),
    TestReport.deleteMany({ release: release._id, owner: req.user._id }),
    Assessment.deleteMany({ release: release._id, owner: req.user._id }),
  ]);
  await release.deleteOne();

  res.status(200).json({ success: true, data: { message: 'Release deleted.' } });
}

export async function analyzeRelease(req, res) {
  if (!isValidId(req.params.id)) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Release not found.' },
    });
  }

  const release = await Release.findOne({ _id: req.params.id, owner: req.user._id });
  if (!release) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Release not found.' },
    });
  }

  const project = await Project.findById(release.project).lean();
  const activeReport = release.activeTestReport
    ? await TestReport.findOne({ _id: release.activeTestReport, owner: req.user._id }).lean()
    : null;

  const assessment = await createAssessmentForRelease(
    release,
    project?.name || 'Unknown Project',
    activeReport
  );

  res.status(201).json({ success: true, data: { release, assessment } });
}

export async function previewReport(req, res) {
  if (!isValidId(req.params.id)) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Release not found.' },
    });
  }

  const release = await Release.findOne({ _id: req.params.id, owner: req.user._id }).lean();
  if (!release) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Release not found.' },
    });
  }

  if (!req.file) {
    return res.status(400).json({
      success: false,
      error: { code: 'NO_FILE', message: 'Please attach a CSV file.' },
    });
  }

  const parsed = parseAndValidateCsv(req.file.buffer, req.file.originalname);
  res.status(200).json({
    success: true,
    data: {
      filename: parsed.filename,
      stats: parsed.stats,
      failedCases: parsed.failedCases,
      warnings: parsed.warnings,
      sampleRows: parsed.testCases.slice(0, 10),
    },
  });
}

export async function importReport(req, res) {
  if (!isValidId(req.params.id)) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Release not found.' },
    });
  }

  const release = await Release.findOne({ _id: req.params.id, owner: req.user._id });
  if (!release) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Release not found.' },
    });
  }

  if (!req.file) {
    return res.status(400).json({
      success: false,
      error: { code: 'NO_FILE', message: 'Please attach a CSV file.' },
    });
  }

  const parsed = parseAndValidateCsv(req.file.buffer, req.file.originalname);

  const report = await TestReport.create({
    release: release._id,
    owner: req.user._id,
    filename: parsed.filename,
    releaseVersion: release.version,
    codeChanges: release.codeChanges,
    totalTests: parsed.stats.totalTests,
    passedTests: parsed.stats.passedTests,
    failedTests: parsed.stats.failedTests,
    skippedTests: parsed.stats.skippedTests,
    isStale: false,
  });

  const caseDocs = parsed.testCases.map((tc) => ({
    ...tc,
    testReport: report._id,
    release: release._id,
    owner: req.user._id,
  }));
  await TestCase.insertMany(caseDocs);

  release.activeTestReport = report._id;
  release.testSource = 'imported';
  await release.save();

  const project = await Project.findById(release.project).lean();
  const assessment = await createAssessmentForRelease(
    release,
    project?.name || 'Unknown Project',
    report
  );

  res.status(201).json({
    success: true,
    data: { release, report, assessment, warnings: parsed.warnings },
  });
}
