import mongoose from 'mongoose';

// The lab visit allotment made by managers in the registration admin (groups, days, labs per rotation).
// Internal only: never sent to students.
const schema = new mongoose.Schema({
  key: { type: String, unique: true, default: 'main' },
  plan: { type: mongoose.Schema.Types.Mixed, default: null },
  updatedBy: { type: String, default: '' }
}, { timestamps: true, minimize: false });

export default mongoose.model('LabVisitPlan', schema);
