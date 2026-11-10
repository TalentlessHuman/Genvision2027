import { Router } from 'express';
import multer from 'multer';
import { v2 as cloudinary } from 'cloudinary';
import requireAdmin from '../middleware/auth.js';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = /^image\/(jpeg|png|webp|gif)$/.test(file.mimetype);
    cb(allowed ? null : new Error('Only JPG, PNG, WEBP or GIF images are supported.'), allowed);
  },
});

function uploadToCloudinary(file) {
  return new Promise((resolve, reject) => {
    cloudinary.uploader.upload_stream(
      {
        folder: 'genvision2027',
        resource_type: 'image',
        use_filename: false,
        unique_filename: true,
        filename_override: file.originalname,
      },
      (error, result) => error ? reject(error) : resolve(result),
    ).end(file.buffer);
  });
}

router.post('/', requireAdmin, upload.single('image'), async (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'Choose a supported image under 10 MB.' });

  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env;
  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
    return res.status(503).json({ message: 'Image storage is not configured yet. Add the three Cloudinary environment variables in Render.' });
  }

  cloudinary.config({
    cloud_name: CLOUDINARY_CLOUD_NAME,
    api_key: CLOUDINARY_API_KEY,
    api_secret: CLOUDINARY_API_SECRET,
    secure: true,
  });

  try {
    const result = await uploadToCloudinary(req.file);
    return res.status(201).json({
      url: result.secure_url,
      publicId: result.public_id,
      format: result.format,
    });
  } catch (error) {
    console.error('Cloudinary upload failed:', error.message);
    return res.status(502).json({ message: 'Image upload failed. Check the Cloudinary configuration and try again.' });
  }
});

export default router;
