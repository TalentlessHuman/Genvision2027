import { Router } from 'express';
import Score from '../models/Score.js';
const router = Router();
router.get('/:game', async (req,res) => { const direction = ['mem','rx'].includes(req.params.game) ? 1 : -1; const rows = await Score.find({game:req.params.game}).sort({score:direction,createdAt:1}).limit(8).lean(); res.json(rows); });
router.post('/', async (req,res) => { const {game,name,score} = req.body; if (!['cat','mem','quiz','rx'].includes(game) || !Number.isFinite(Number(score)) || Number(score)<0) return res.status(400).json({message:'Invalid score.'}); const row = await Score.create({game,name:String(name||'Player').slice(0,16),score:Number(score)}); res.status(201).json(row); });
export default router;
