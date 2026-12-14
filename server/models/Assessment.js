import mongoose from 'mongoose';

const assessmentSchema = new mongoose.Schema({
  release: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Release',
    required: true,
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
  assessmentVersion: { type: Number, required: true },
  rulesetVersion: { type: String, required: true },
  inputSnapshot: { type: mongoose.Schema.Types.Mixed, required: true },
  factors: { type: [mongoose.Schema.Types.Mixed], required: true },
  rawScore: { type: Number, required: true },
  uncappedPoints: { type: Number, required: true },
  bandLevel: { type: String, required: true },
  minimumLevel: { type: String, required: true },
  effectiveLevel: { type: String, default: null },
  gateApplied: { type: Boolean, default: false },
  gateReasons: { type: [String], default: [] },
  isComplete: { type: Boolean, required: true },
  missingFactors: { type: [String], default: [] },
  evidenceCompleteness: {
    known: { type: Number, required: true },
    total: { type: Number, required: true },
  },
  recommendation: { type: String, required: true },
  recommendations: { type: [String], default: [] },
  createdAt: { type: Date, default: Date.now },
});

assessmentSchema.index({ release: 1, assessmentVersion: 1 }, { unique: true });
assessmentSchema.index({ owner: 1, createdAt: -1 });

export default mongoose.model('Assessment', assessmentSchema);
