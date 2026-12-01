import mongoose from 'mongoose';

const announcementSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: true,
            trim: true
        },

        description: {
            type: String,
            required: true,
            trim: true
        },

        category: {
            type: String,
            enum: [
                'Important',
                'Event Update',
                'General',
                'Registration',
                'Schedule'
            ],
            default: 'General'
        },

        publishDate: {
            type: Date,
            default: Date.now
        },

        pinned: {
            type: Boolean,
            default: false
        }
    },
    {
        timestamps: true
    }
);

export default mongoose.model(
    'Announcement',
    announcementSchema
);