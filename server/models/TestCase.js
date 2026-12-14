import mongoose from 'mongoose';

const testCaseSchema = new mongoose.Schema({
  testReport: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'TestReport',
    required: true,
  },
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
  testName: { type: String, required: true },
  status: { type: String, enum: ['Passed', 'Failed', 'Skipped'], required: true },
  durationMs: { type: Number, required: true, min: 0 },
  errorMessage: { type: String, default: '' },
  testFile: { type: String, default: '' },
});

testCaseSchema.index({ testReport: 1, status: 1 });

export default mongoose.model('TestCase', testCaseSchema);
