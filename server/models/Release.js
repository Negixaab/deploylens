import mongoose from 'mongoose';

const releaseSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    version: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
    },
    status: {
      type: String,
      enum: ['draft', 'deployed', 'failed', 'cancelled'],
      default: 'draft',
    },
    releaseNotes: {
      type: String,
      default: '',
      trim: true,
      maxlength: 3000,
    },
    codeChanges: { type: Number, default: null, min: 0 },
    totalTests: { type: Number, default: null, min: 0 },
    failedTests: { type: Number, default: null, min: 0 },
    previousDeploymentFailures: { type: Number, default: null, min: 0 },
    rollbackPlanAvailable: { type: Boolean, default: null },
    codeReviewApproved: { type: Boolean, default: null },
    unresolvedCriticalIssues: { type: Number, default: null, min: 0 },
    testSource: {
      type: String,
      enum: ['manual', 'imported', 'missing'],
      default: 'missing',
    },
    activeTestReport: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TestReport',
      default: null,
    },
    assessmentCounter: {
      type: Number,
      default: 0,
    },
    latestSummary: {
      assessmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Assessment', default: null },
      rawScore: { type: Number, default: null },
      minimumLevel: { type: String, default: null },
      effectiveLevel: { type: String, default: null },
      isComplete: { type: Boolean, default: false },
      assessedAt: { type: Date, default: null },
    },
  },
  { timestamps: true }
);

releaseSchema.index({ project: 1, version: 1 }, { unique: true });
releaseSchema.index({ owner: 1, 'latestSummary.assessedAt': -1 });
releaseSchema.index({ owner: 1, 'latestSummary.effectiveLevel': 1 });

export default mongoose.model('Release', releaseSchema);
