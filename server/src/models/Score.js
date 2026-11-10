import mongoose from 'mongoose';
const schema = new mongoose.Schema({ game: { type: String, required: true, enum: ['cat','mem','quiz','rx'] }, name: { type: String, default: 'Player' }, score: { type: Number, required: true } }, { timestamps: true });
schema.index({ game: 1, score: -1 });
export default mongoose.model('Score', schema);
