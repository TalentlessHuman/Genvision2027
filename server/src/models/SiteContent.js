import mongoose from 'mongoose';
const siteContentSchema = new mongoose.Schema({ key: { type: String, unique: true, default: 'main' }, eventRevision: { type: Number, default: 0 }, content: { type: mongoose.Schema.Types.Mixed, required: true } }, { timestamps: true });
export default mongoose.model('SiteContent', siteContentSchema);
