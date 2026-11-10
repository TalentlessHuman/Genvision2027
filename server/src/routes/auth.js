import { Router } from 'express';
import { timingSafeEqual } from 'node:crypto';
import jwt from 'jsonwebtoken';
const router = Router();

router.post('/login', (req, res) => {
  const configuredEmail = process.env.ADMIN_EMAIL || '';
  const configuredPassword = process.env.ADMIN_PASSWORD || '';
  const jwtSecret = process.env.JWT_SECRET || '';
  if (!configuredEmail || !configuredPassword || !jwtSecret) {
    return res.status(503).json({ message: 'Admin login is not configured. Check server/.env and restart the server.' });
  }
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const expectedPassword = Buffer.from(configuredPassword, 'utf8');
  const suppliedPassword = Buffer.from(password, 'utf8');
  const passwordMatches = expectedPassword.length === suppliedPassword.length && timingSafeEqual(expectedPassword, suppliedPassword);
  const emailMatches = email === configuredEmail.trim().toLowerCase();
  if (!emailMatches || !passwordMatches) return res.status(401).json({ message: 'Invalid email or password. Check server/.env and restart the server after editing it.' });
  const token = jwt.sign({ role: 'admin', email }, jwtSecret, { expiresIn: '8h' });
  return res.json({ token, email });
});
export default router;
