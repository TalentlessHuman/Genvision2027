import mongoose from 'mongoose';

// Accounts for the registration admin, each limited to a role:
//   oc          – overview, analytics, participants, announcements
//   hospitality – accommodation
//   event       – one event (eventId)
//   tech        – everything, including managing these accounts
const adminUserSchema = new mongoose.Schema(
    {
        email: { type: String, required: true, unique: true, lowercase: true, trim: true },
        name: { type: String, trim: true, default: '' },
        role: { type: String, enum: ['oc', 'hospitality', 'event', 'tech', 'labvisit'], required: true },
        eventId: { type: String, trim: true, default: '' },
        passwordHash: { type: String, required: true },
        active: { type: Boolean, default: true },
        lastLoginAt: { type: Date, default: null }
    },
    { timestamps: true }
);

export default mongoose.model('AdminUser', adminUserSchema);
