import mongoose from 'mongoose';

// Event-day check-in: one record per participant marked present at an event.
const eventAttendanceSchema = new mongoose.Schema(
    {
        eventId: { type: String, required: true, index: true },
        participant: { type: mongoose.Schema.Types.ObjectId, ref: 'Registration', required: true },
        by: { type: String, default: '' }
    },
    { timestamps: true }
);
eventAttendanceSchema.index({ eventId: 1, participant: 1 }, { unique: true });

export default mongoose.model('EventAttendance', eventAttendanceSchema);
