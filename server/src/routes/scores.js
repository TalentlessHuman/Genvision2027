import { Router } from 'express';
import Score from '../models/Score.js';
const router = Router();

// Only the best scores are kept: the leaderboard shows 8, a couple more are kept as a buffer.
const KEEP = 10;
const GAMES = ['cat', 'mem', 'quiz', 'rx'];
// Memory and reflex games are timed, so a lower score is better there.
const direction = game => (['mem', 'rx'].includes(game) ? 1 : -1);
const best = game => ({ score: direction(game), createdAt: 1 });

// Deletes every score of a game below the top KEEP.
async function prune(game) {
  const extra = await Score.find({ game }).sort(best(game)).skip(KEEP).select('_id').lean();
  if (extra.length) await Score.deleteMany({ _id: { $in: extra.map(row => row._id) } });
}

// Clear out scores saved before this rule existed.
Promise.all(GAMES.map(prune)).catch(error => console.error('Could not trim old scores', error.message));

router.get('/:game', async (req, res, next) => {
  try {
    const rows = await Score.find({ game: req.params.game }).sort(best(req.params.game)).limit(8).lean();
    res.json(rows);
  } catch (error) { next(error); }
});

router.post('/', async (req, res, next) => {
  const { game, name } = req.body;
  const score = Number(req.body.score);
  if (!GAMES.includes(game) || !Number.isFinite(score) || score < 0) return res.status(400).json({ message: 'Invalid score.' });
  try {
    // Skip scores that would not make the top KEEP.
    const cutoff = await Score.findOne({ game }).sort(best(game)).skip(KEEP - 1).lean();
    if (cutoff && (direction(game) === 1 ? score >= cutoff.score : score <= cutoff.score)) return res.json({ saved: false });
    const row = await Score.create({ game, name: String(name || 'Player').slice(0, 16), score });
    await prune(game);
    res.status(201).json(row);
  } catch (error) { next(error); }
});

export default router;
