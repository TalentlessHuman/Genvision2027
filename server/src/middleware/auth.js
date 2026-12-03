import jwt from 'jsonwebtoken';
export default function requireAdmin(req, res, next) {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ message: 'Authentication required.' });
  try {
    const claims = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    if (claims.role !== 'admin') return res.status(403).json({ message: 'Administrator access required.' });
    req.admin = claims;
    next();
  } catch {
    return res.status(401).json({ message: 'Please sign in again.' });
  }
}
