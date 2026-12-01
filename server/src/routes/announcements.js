import { Router } from 'express';
import Announcement from '../models/Announcement.js';
import requireAdmin from '../middleware/auth.js';
const router = Router();

// Admin: Get all announcements
router.get('/admin', requireAdmin, async (req, res) => {
    try {
        const announcements = await Announcement.find()
            .sort({ pinned: -1, publishDate: -1, createdAt: -1 });

        res.json(announcements);

    } catch (error) {
        res.status(500).json({
            message: 'Failed to fetch announcements.'
        });
    }
});



// GET: Public can view published announcements
router.get('/', async (req, res) => {
    try {
        const announcements = await Announcement.find({
            publishDate: { $lte: new Date() }
        }).sort({ pinned: -1, publishDate: -1, createdAt: -1 });

        res.json(announcements);
    } catch (error) {
        res.status(500).json({
            message: 'Failed to fetch announcements.'
        });
    }
});

// POST: Admin creates announcement
router.post('/', requireAdmin, async (req, res) => {
    try {
        const announcement = await Announcement.create(req.body);

        res.status(201).json({
            message: 'Announcement published successfully.',
            announcement
        });
    } catch (error) {
        res.status(400).json({
            message: error.message
        });
    }
});

// PUT: Admin edits announcement
router.put('/:id', requireAdmin, async (req, res) => {
    try {
        const announcement = await Announcement.findByIdAndUpdate(
            req.params.id,
            req.body,
            { new: true, runValidators: true }
        );

        if (!announcement) {
            return res.status(404).json({
                message: 'Announcement not found.'
            });
        }

        res.json({
            message: 'Announcement updated successfully.',
            announcement
        });
    } catch (error) {
        res.status(400).json({
            message: error.message
        });
    }
});

// DELETE: Admin deletes announcement
router.delete('/:id', requireAdmin, async (req, res) => {
    try {
        const announcement = await Announcement.findByIdAndDelete(
            req.params.id
        );

        if (!announcement) {
            return res.status(404).json({
                message: 'Announcement not found.'
            });
        }

        res.json({
            message: 'Announcement deleted successfully.'
        });
    } catch (error) {
        res.status(400).json({
            message: error.message
        });
    }
});

export default router;