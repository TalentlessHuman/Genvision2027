import { Router } from 'express';
import multer from 'multer';
import { randomUUID } from 'node:crypto';
import requireAdmin from '../middleware/auth.js';
import { uploadMedia } from '../services.js';

const router = Router();
const megabyte = 1024 * 1024;
const receive = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * megabyte, files: 1 } })
  .fields([{ name: 'image', maxCount: 1 }, { name: 'file', maxCount: 1 }]);

router.post('/', requireAdmin, (req, res, next) => {
  receive(req, res, error => error ? res.status(400).json({ message: 'Choose one file up to 25 MB.' }) : next());
}, async (req, res) => {
  const file = req.files?.file?.[0] || req.files?.image?.[0];
  if (!file) return res.status(400).json({ message: 'Choose a file to upload.' });
  const options = { folder: 'genvision2027', overwrite: false };
  if (/^image\/(jpeg|png|webp|gif)$/.test(file.mimetype) && file.size <= 10 * megabyte) {
    options.resource_type = 'image';
  } else if (/^video\/(mp4|webm|quicktime)$/.test(file.mimetype)) {
    options.resource_type = 'video';
  } else if (file.mimetype === 'application/pdf' && file.size <= 10 * megabyte && file.buffer.subarray(0, 5).toString() === '%PDF-') {
    options.resource_type = 'raw';
    options.public_id = `${randomUUID()}.pdf`;
  } else {
    return res.status(400).json({ message: 'Use JPG, PNG, WebP, GIF or PDF up to 10 MB, or MP4, WebM or MOV up to 25 MB.' });
  }
  try {
    res.status(201).json(await uploadMedia(file, options));
  } catch {
    res.status(502).json({ message: 'Cloudinary could not store this file. Try again shortly.' });
  }
});

export default router;
