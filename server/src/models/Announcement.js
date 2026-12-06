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
        },

        // Optional button in the announcement, e.g. "Register now" linking to the registration site.
        linkLabel: {
            type: String,
            trim: true,
            maxlength: 60,
            default: ''
        },

        linkUrl: {
            type: String,
            trim: true,
            default: '',
            validate: {
                validator: value => !value || /^(https?:\/\/|\/)[^\s]*$/i.test(value),
                message: 'The link must start with https://, http:// or /.'
            }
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
