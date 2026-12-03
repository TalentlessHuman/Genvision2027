import {Router} from 'express';
import Registration from '../models/Registration.js';
import requireAdmin from '../middleware/auth.js';
const router=Router();
// Participant registration is handled by /api/portal/register. The legacy public
// POST endpoint is intentionally removed so it cannot bypass account/payment flow.
router.get('/',requireAdmin,async(_req,res)=>{const rows=await Registration.find({ status: { $ne: 'deleted' } }).select('-passwordHash -razorpaySignature -collegeIdDoc -governmentIdDoc').sort({createdAt:-1}).lean();res.json(rows)});
export default router;
