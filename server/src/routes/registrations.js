import { Router } from 'express';
import Registration from '../models/Registration.js';
import requireAdmin from '../middleware/auth.js';
const router = Router();
router.post('/', async (req,res) => {
  const {name,email,phone,institute,status,city,ticket,amount,events,transactionId,termsAccepted} = req.body;
  if (!name?.trim() || !/^\S+@\S+\.\S+$/.test(email||'') || !/^[+\d][\d\s-]{8,14}$/.test(phone||'') || !institute?.trim() || !termsAccepted) return res.status(400).json({message:'Please complete all required fields and accept the confirmation.'});
  if (Number(amount)>0 && !transactionId?.trim()) return res.status(400).json({message:'Transaction / UTR ID is required for paid tickets.'});
  const registrationId = `GV27-${Math.random().toString(36).slice(2,8).toUpperCase()}`;
  const rec = await Registration.create({registrationId,name,email,phone,institute,status,city,ticket,amount:Number(amount)||0,events:events||[],transactionId});
  res.status(201).json({message:'Registration submitted successfully.',registrationId:rec.registrationId});
});
router.get('/', requireAdmin, async (_req,res) => { const rows = await Registration.find().sort({createdAt:-1}).lean(); res.json(rows); });
export default router;
