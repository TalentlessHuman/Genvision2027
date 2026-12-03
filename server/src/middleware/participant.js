import jwt from 'jsonwebtoken';
import Registration from '../models/Registration.js';

export default async function requireParticipant(req, res, next) {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, '');
  let claims;
  try {
    claims = jwt.verify(token, process.env.JWT_SECRET);
    if (claims.role !== 'participant' || !/^[a-f0-9]{24}$/i.test(claims.sub)) throw new Error('Invalid participant');
  } catch {
    return res.status(401).json({ message: 'Please log in again.' });
  }
  try {
    if (!await Registration.exists({ _id: claims.sub, status: { $ne: 'deleted' } })) {
      return res.status(401).json({ message: 'Participant account not found.' });
    }
    req.participantId = claims.sub;
    next();
  } catch (error) {
    next(error);
  }
}
