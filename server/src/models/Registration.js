import mongoose from 'mongoose';
const schema = new mongoose.Schema({
  registrationId: { type: String, unique: true, required: true }, name: { type: String, required: true, trim: true },
  email: { type: String, required: true, lowercase: true, trim: true }, phone: { type: String, required: true },
  institute: { type: String, required: true }, status: String, city: String, ticket: String, amount: Number,
  events: [String], transactionId: String
}, { timestamps: true });
export default mongoose.model('Registration', schema);
