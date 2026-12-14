import mongoose from 'mongoose';

const testReportSchema = new mongoose.Schema({
  release: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Release',
    required: true,
  },
  owner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  filename: { type: String, required: true },
  releaseVersion: { type: String, required: true },
  codeChanges: { type: Number, default: null },
  totalTests: { type: Number, required: true },
  passedTests: { type: Number, required: true },
  failedTests: { type: Number, required: true },
  skippedTests: { type: Number, required: true },
  importedAt: { type: Date, default: Date.now },
  isStale: { type: Boolean, default: false },
  staleAt: { type: Date, default: null },
});

testReportSchema.index({ release: 1, importedAt: -1 });

export default mongoose.model('TestReport', testReportSchema);
