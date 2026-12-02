import {Router} from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import Razorpay from 'razorpay';
import PDFDocument from 'pdfkit';
import multer from 'multer';
import Registration from '../models/Registration.js';
import PortalConfig from '../models/PortalConfig.js';
import CapacityCounter from '../models/CapacityCounter.js';
import requireAdmin from '../middleware/auth.js';
import requireParticipant from '../middleware/participant.js';
import {sendMail,uploadPrivateDocument} from '../services.js';
const router=Router();
const upload=multer({storage:multer.memoryStorage(),limits:{fileSize:1024*1024},fileFilter:(_r,f,cb)=>cb(null,/^(image\/(jpeg|png|webp)|application\/pdf)$/.test(f.mimetype))});
const defaults=[
 {key:'name',label:'Full Name',type:'text',required:true},{key:'email',label:'Email ID',type:'email',required:true},{key:'phone',label:'Mobile Number',type:'tel',required:true},{key:'whatsapp',label:'WhatsApp Number',type:'tel',required:true},{key:'gender',label:'Gender',type:'radio',required:true,options:['Male','Female','Other']},{key:'studyingInMumbai',label:'Are you studying in college present in Mumbai?',type:'radio',required:true,options:['Yes','No']},{key:'collegeId',label:'College ID',type:'file',required:true,accept:'image/*,.pdf'},{key:'governmentId',label:'Aadhaar ID or Valid Government ID Card',type:'file',required:true,accept:'image/*,.pdf'},{key:'institute',label:'College name (as written on student ID)',type:'college',required:true},{key:'instituteAddress',label:'Institute Address',type:'textarea',required:true},{key:'district',label:'District',type:'text',required:true},{key:'degree',label:'Degree',type:'radio',required:true,options:['B.Sc.','BTech','M.Sc','MTech','PhD','Other']},{key:'branch',label:'Branch/Specialization',type:'text',required:true},{key:'teamName',label:'For Group Registration: common team name',type:'text',required:false}
];
async function config(){let c=await PortalConfig.findOne({key:'main'});if(!c)c=await PortalConfig.create({key:'main',fee:409,overallAccommodationCap:500,otherCap:0,colleges:[],formFields:defaults,events:[]});if(!c.formFields?.length){c.formFields=defaults;await c.save()} await CapacityCounter.updateOne({key:'overall'},{$setOnInsert:{cap:c.overallAccommodationCap,reserved:0}},{upsert:true}); await CapacityCounter.updateOne({key:'other'},{$setOnInsert:{cap:c.otherCap,reserved:0}},{upsert:true}); for(const x of c.colleges) await CapacityCounter.updateOne({key:`college:${x.key}`},{$setOnInsert:{cap:x.cap,reserved:0}},{upsert:true}); if(process.env.REGISTRATION_FEE&&Number(process.env.REGISTRATION_FEE)>0)c.fee=Number(process.env.REGISTRATION_FEE); return c;}
const participantToken=r=>jwt.sign({role:'participant',sub:String(r._id)},process.env.JWT_SECRET,{expiresIn:'14d'});
const publicUser=r=>({registrationId:r.registrationId,name:r.name,email:r.email,phone:r.phone,whatsapp:r.whatsapp,gender:r.gender,institute:r.institute,collegeCategory:r.collegeCategory,degree:r.degree,branch:r.branch,paymentStatus:r.paymentStatus,paymentMethod:r.paymentMethod,amount:r.amount,paidAt:r.paidAt,receiptNumber:r.receiptNumber,accommodationRequested:r.accommodationRequested,accommodationStatus:r.accommodationStatus,accommodationLocation:r.accommodationLocation,events:r.events||[],createdAt:r.createdAt});
router.get('/config',async(_req,res)=>{const c=await config();const counters=await CapacityCounter.find({}).lean();const count=k=>counters.find(x=>x.key===k);res.json({fee:c.fee,overallAccommodationCap:c.overallAccommodationCap,overallRemaining:Math.max(0,(count('overall')?.cap??c.overallAccommodationCap)-(count('overall')?.reserved||0)),colleges:c.colleges.filter(x=>x.active).map(x=>({name:x.name,key:x.key,cap:x.cap,remaining:Math.max(0,(count(`college:${x.key}`)?.cap??x.cap)-(count(`college:${x.key}`)?.reserved||0))})),otherCap:c.otherCap,otherRemaining:Math.max(0,(count('other')?.cap??c.otherCap)-(count('other')?.reserved||0)),formFields:c.formFields,events:c.events.filter(x=>x.active)});});
router.post('/documents/:kind',upload.single('file'),async(req,res)=>{if(!['collegeId','governmentId'].includes(req.params.kind))return res.status(400).json({message:'Invalid document type.'});if(!req.file)return res.status(400).json({message:'Upload a PDF or image up to 1 MB.'});try{const doc=await uploadPrivateDocument(req.file);res.status(201).json({document:doc});}catch(e){res.status(503).json({message:e.message})}});
// Participant sign-up now lives on the separate registration site, which calls
// /external/register below. The old in-site form endpoint is retired so nobody can bypass it.
router.post('/register', (_req, res) => res.status(410).json({
  message: 'Registration has moved. Please register at ' + (process.env.REGISTRATION_SITE_URL || 'https://genvision-registration.onrender.com') + '.'
}));

// ---- Registration-site bridge -------------------------------------------------
// The registration site (server side) calls this with a shared secret. It creates the
// participant account exactly as the old form did, emails the credentials, and returns a
// short-lived participant token so the registration site can start the Razorpay payment.
const requireBridge = (req, res, next) => {
  const secret = process.env.REGISTRATION_BRIDGE_SECRET || '';
  const given = String(req.headers['x-bridge-secret'] || '');
  const a = Buffer.from(secret), b = Buffer.from(given);
  if (!secret || a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(401).json({ message: 'Unauthorized.' });
  }
  next();
};

async function sendWelcomeEmail(rec, tempPassword, fee) {
  const siteUrl = String(process.env.SITE_URL || 'https://genvision2027.onrender.com').replace(/\/$/, '');
  try {
    const safeName = String(rec.name).replace(/[<>]/g, '');
    await sendMail({
      to: rec.email,
      subject: 'Welcome to Genvision 2027',
      html: `<p>Dear ${safeName},</p>
        <p>Thank you for registering for Genvision 2027 at IIT Bombay.</p>
        <p><b>Login ID:</b> ${rec.registrationId}<br/>
        <b>Temporary password:</b> ${tempPassword}</p>
        <p>Please log in at <a href="${siteUrl}">${siteUrl}</a> (use <b>Join us</b>) and complete your ₹${fee} registration payment if you have not paid yet.
        Change your password after signing in.</p>
        <p>Regards,<br/>Genvision 2027 Team</p>`
    });
    await Registration.updateOne({ _id: rec._id }, { $set: { welcomeEmailSent: true, emailDeliveryStatus: 'sent' } });
    console.log('Welcome email sent:', rec.email);
  } catch (mailError) {
    await Registration.updateOne({ _id: rec._id }, { $set: { emailDeliveryStatus: 'failed' } });
    console.error('Welcome email failed:', mailError.message);
  }
}

router.post('/external/register', requireBridge, async (req, res) => {
  try {
    const c = await config();
    const b = req.body || {};
    const name = String(b.name || '').trim();
    const email = String(b.email || '').trim().toLowerCase();
    const phone = String(b.phone || '').trim();
    const institute = String(b.institute || '').trim();

    if (!name || !phone || !institute) return res.status(400).json({ message: 'Name, mobile number and college are required.' });
    if (!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ message: 'Enter a valid email address.' });

    const aadhaar = String(b.aadhaar || '').replace(/\s+/g, '');
    if (!/^\d{12}$/.test(aadhaar)) return res.status(400).json({ message: 'Enter a valid 12-digit Aadhaar number.' });

    if (await Registration.exists({ email })) {
      return res.status(409).json({ message: 'This email is already registered. Please log in on the Genvision site with the ID and password we emailed you.' });
    }

    // Login ID = first three letters of the name + last four digits of the Aadhaar number.
    // Only the last four digits are kept; the full number is never stored.
    const namePrefix = name.replace(/[^a-z]/gi, '').slice(0, 3).toUpperCase().padEnd(3, 'X');
    const lastFour = aadhaar.slice(-4);
    const registrationId = `${namePrefix}${lastFour}`;
    if (await Registration.exists({ registrationId })) {
      return res.status(409).json({ message: 'This generated login ID already exists. Please contact the event team.' });
    }

    // If the college matches one of the admin-configured colleges, use its accommodation quota.
    const match = (c.colleges || []).find(x => x.active && x.name.trim().toLowerCase() === institute.toLowerCase());
    const tempPassword = crypto.randomBytes(9).toString('base64url');

    const rec = await Registration.create({
      registrationId,
      name,
      email,
      phone,
      whatsapp: b.whatsapp,
      gender: b.gender,
      institute: match ? match.name : institute,
      collegeCategory: match ? 'listed' : 'other',
      accommodationCollegeKey: match ? match.key : 'other',
      degree: b.degree,
      branch: b.branch,
      teamName: b.teamName || undefined,
      customAnswers: {
        governmentIdLast4: lastFour,
        participationType: b.participationType || 'individual',
        source: 'registration-site'
      },
      passwordHash: await bcrypt.hash(tempPassword, 12),
      amount: c.fee,
      paymentStatus: 'unpaid',
      emailDeliveryStatus: 'sending'
    });

    res.status(201).json({
      registrationId: rec.registrationId,
      temporaryPassword: tempPassword,
      fee: c.fee,
      // Short-lived participant token, used only to pay right after registering.
      paymentToken: jwt.sign({ role: 'participant', sub: String(rec._id) }, process.env.JWT_SECRET, { expiresIn: '2h' }),
      emailStatus: 'sending'
    });

    setImmediate(() => { sendWelcomeEmail(rec, tempPassword, c.fee); });
  } catch (e) {
    console.error('External registration failed:', e);
    if (!res.headersSent) res.status(500).json({ message: 'Registration could not be completed.' });
  }
});
router.post('/login',async(req,res)=>{const id=String(req.body?.loginId||'').trim().toUpperCase(),password=String(req.body?.password||'');const r=await Registration.findOne({registrationId:id}).select('+passwordHash');if(!r||!await bcrypt.compare(password,r.passwordHash))return res.status(401).json({message:'Invalid login ID or password.'});res.json({token:participantToken(r),user:publicUser(r)});});
router.get('/me',requireParticipant,async(req,res)=>{const r=await Registration.findById(req.participantId);if(!r)return res.status(404).json({message:'Account not found.'});res.json({user:publicUser(r)});});
router.post('/password',requireParticipant,async(req,res)=>{const {currentPassword,newPassword}=req.body||{};if(!newPassword||newPassword.length<10)return res.status(400).json({message:'New password must contain at least 10 characters.'});const r=await Registration.findById(req.participantId).select('+passwordHash');if(!await bcrypt.compare(currentPassword||'',r.passwordHash))return res.status(401).json({message:'Current password is incorrect.'});r.passwordHash=await bcrypt.hash(newPassword,12);await r.save();res.json({message:'Password updated.'});});
router.post('/payment/order',requireParticipant,async(req,res)=>{try{if(!process.env.RAZORPAY_KEY_ID||!process.env.RAZORPAY_KEY_SECRET)return res.status(503).json({message:'Razorpay is not configured.'});const r=await Registration.findById(req.participantId),c=await config();if(r.paymentStatus==='paid')return res.status(409).json({message:'Payment is already completed.'});if(req.body?.accommodationConsent!==true)return res.status(400).json({message:'Please accept the registration and accommodation terms before payment.'});const wantAccommodation=Boolean(req.body?.accommodationRequested); if(wantAccommodation && !r.accommodationCapacityReserved){r.accommodationRequested=true;r.accommodationStatus='pending';const key=r.accommodationCollegeKey==='other'?'other':`college:${r.accommodationCollegeKey}`;const [overall,local]=await Promise.all([CapacityCounter.findOneAndUpdate({key:'overall', $expr:{$lt:['$reserved','$cap']}},{$inc:{reserved:1}},{new:true}),CapacityCounter.findOneAndUpdate({key, $expr:{$lt:['$reserved','$cap']}},{$inc:{reserved:1}},{new:true})]);if(overall&&local){r.accommodationCapacityReserved=true;}else{if(overall)await CapacityCounter.updateOne({key:'overall'},{$inc:{reserved:-1}});if(local)await CapacityCounter.updateOne({key},{$inc:{reserved:-1}});r.accommodationCapacityReserved=false;}}else if(!wantAccommodation&&r.accommodationStatus==='not_requested'){r.accommodationRequested=false;}const razorpay=new Razorpay({key_id:process.env.RAZORPAY_KEY_ID,key_secret:process.env.RAZORPAY_KEY_SECRET});const order=await razorpay.orders.create({amount:c.fee*100,currency:'INR',receipt:r.registrationId,notes:{registrationId:r.registrationId}});r.razorpayOrderId=order.id;r.paymentStatus='created';r.amount=c.fee;await r.save();res.json({orderId:order.id,amount:order.amount,currency:order.currency,keyId:process.env.RAZORPAY_KEY_ID,registrationId:r.registrationId});}catch(e){console.error(e);res.status(502).json({message:'Could not create payment order.'})}});
router.post('/payment/verify',requireParticipant,async(req,res)=>{const {razorpay_order_id,razorpay_payment_id,razorpay_signature}=req.body||{};const r=await Registration.findById(req.participantId);if(!r?.razorpayOrderId||r.razorpayOrderId!==razorpay_order_id)return res.status(400).json({message:'Payment order mismatch.'});const expected=crypto.createHmac('sha256',process.env.RAZORPAY_KEY_SECRET||'').update(`${razorpay_order_id}|${razorpay_payment_id}`).digest('hex');if(Buffer.byteLength(expected)!==Buffer.byteLength(String(razorpay_signature||''))||!crypto.timingSafeEqual(Buffer.from(expected),Buffer.from(String(razorpay_signature||''))))return res.status(400).json({message:'Payment signature verification failed.'});r.razorpayPaymentId=razorpay_payment_id;r.razorpaySignature=razorpay_signature;r.paymentStatus='paid';r.paymentMethod='razorpay';r.paidAt=new Date();r.receiptNumber=`GV27-R-${Date.now().toString().slice(-8)}`;await r.save();res.json({message:'Payment verified successfully.',user:publicUser(r)});});
router.get('/receipt',requireParticipant,async(req,res)=>{const r=await Registration.findById(req.participantId);if(!r||r.paymentStatus!=='paid')return res.status(404).json({message:'A receipt is available after successful payment.'});const doc=new PDFDocument({size:'A4',margin:54});res.setHeader('Content-Type','application/pdf');res.setHeader('Content-Disposition',`attachment; filename="${r.receiptNumber}.pdf"`);doc.pipe(res);doc.fontSize(22).fillColor('#17365d').text('GENVISION 2027',{align:'center'});doc.moveDown(.4);doc.fontSize(12).fillColor('#333').text('PAYMENT RECEIPT',{align:'center'});doc.moveDown(2);[['Receipt No.',r.receiptNumber],['Registration ID',r.registrationId],['Participant',r.name],['Email',r.email],['College',r.institute],['Amount',`INR ${r.amount}`],['Payment method',r.paymentMethod==='cash'?'Cash (confirmed by admin)':'Razorpay'],['Payment ID',r.razorpayPaymentId],['Paid on',r.paidAt?.toLocaleString('en-IN')||'']].forEach(([k,v])=>{doc.font('Helvetica-Bold').text(k,{continued:true,width:150});doc.font('Helvetica').text(String(v||''));doc.moveDown(.7)});doc.moveDown(2);doc.fontSize(10).text('This is a computer-generated receipt for Genvision 2027, IIT Bombay.');doc.end();});
router.post('/events/register',requireParticipant,async(req,res)=>{const {eventName}=req.body||{},c=await config();const event=c.events.find(e=>e.active&&e.name===eventName);if(!event)return res.status(400).json({message:'Select an active event.'});const r=await Registration.findById(req.participantId);if(!r)return res.status(404).json({message:'Participant account not found.'});if(event.paymentRequired!==false&&r.paymentStatus!=='paid')return res.status(403).json({message:'Complete the registration payment before joining this event.'});if(!r.events.includes(eventName)){r.events.push(eventName);await r.save()}res.json({events:r.events});});
router.get('/admin/config',requireAdmin,async(_req,res)=>res.json(await config()));
router.put('/admin/config',requireAdmin,async(req,res)=>{const body=req.body||{};if(body.fee!==undefined&&Number(body.fee)!==409)return res.status(400).json({message:'Registration fee is fixed at ₹409.'});const c=await config();for(const k of ['overallAccommodationCap','otherCap','colleges','formFields','events'])if(body[k]!==undefined)c[k]=body[k];c.fee=409;await c.save();await CapacityCounter.updateOne({key:'overall'},{$set:{cap:c.overallAccommodationCap}},{upsert:true});await CapacityCounter.updateOne({key:'other'},{$set:{cap:c.otherCap}},{upsert:true});for(const x of c.colleges)await CapacityCounter.updateOne({key:`college:${x.key}`},{$set:{cap:x.cap}},{upsert:true});res.json(c);});
router.get('/admin/participants',requireAdmin,async(_req,res)=>{const rows=await Registration.find().select('-passwordHash -razorpaySignature -collegeIdDoc -governmentIdDoc').sort({createdAt:-1}).lean();res.json(rows)});
router.patch('/admin/participants/:id/payment',requireAdmin,async(req,res)=>{const {status}=req.body||{};if(!['paid','unpaid','failed'].includes(status))return res.status(400).json({message:'Invalid payment status.'});const r=await Registration.findById(req.params.id);if(!r)return res.status(404).json({message:'Participant not found.'});if(r.razorpayPaymentId)return res.status(409).json({message:'A Razorpay payment is recorded. Its status cannot be changed manually.'});if(r.paymentStatus==='created')return res.status(409).json({message:'A Razorpay order is in progress. Resolve it before recording a cash payment.'});if(status!=='paid'&&(['pending','allotted'].includes(r.accommodationStatus)||r.accommodationCapacityReserved))return res.status(409).json({message:'Cancel the accommodation allotment before changing payment to unpaid or failed.'});if(status==='paid'){r.paymentStatus='paid';r.paymentMethod='cash';r.paidAt=new Date();r.receiptNumber=`GV27-C-${r.registrationId}`;r.razorpayOrderId=undefined;}else{r.paymentStatus=status;r.paymentMethod=undefined;r.paidAt=undefined;r.receiptNumber=undefined;r.razorpayOrderId=undefined;}await r.save();res.json({message:`Payment marked ${status}${status==='paid'?' (cash/manual)':''}.`,participant:{_id:r._id,paymentStatus:r.paymentStatus,paymentMethod:r.paymentMethod,paidAt:r.paidAt,receiptNumber:r.receiptNumber}});});
router.delete('/admin/participants/:id', requireAdmin, async (req, res) => {
  try {
    const r = await Registration.findById(req.params.id);
    if (!r) return res.status(404).json({ message: 'Participant not found.' });

    // Preserve financial records and avoid deleting an account with an open Razorpay order.
    if (r.paymentStatus === 'paid' || r.razorpayPaymentId) {
      return res.status(409).json({
        message: 'This participant has a recorded payment. The account cannot be deleted from the admin panel.'
      });
    }
    if (r.paymentStatus === 'created' || r.razorpayOrderId) {
      return res.status(409).json({
        message: 'This participant has a payment order in progress. Resolve or verify that payment before deleting the account.'
      });
    }

    // Release any accommodation capacity reserved for this participant.
    if (r.accommodationCapacityReserved) {
      const key = r.accommodationCollegeKey === 'other'
        ? 'other'
        : `college:${r.accommodationCollegeKey}`;

      await Promise.all([
        CapacityCounter.updateOne(
          { key: 'overall', reserved: { $gt: 0 } },
          { $inc: { reserved: -1 } }
        ),
        CapacityCounter.updateOne(
          { key, reserved: { $gt: 0 } },
          { $inc: { reserved: -1 } }
        )
      ]);
    }

    await Registration.deleteOne({ _id: r._id });
    return res.json({
      message: `Participant ${r.registrationId} was deleted. They can register again using the same email.`
    });
  } catch (error) {
    console.error('Participant deletion failed:', error);
    return res.status(500).json({ message: 'Could not delete participant.' });
  }
});
router.patch('/admin/participants/:id/accommodation',requireAdmin,async(req,res)=>{const {status,location}=req.body||{};if(!['pending','allotted','cancelled'].includes(status))return res.status(400).json({message:'Invalid accommodation status.'});const r=await Registration.findById(req.params.id);if(!r)return res.status(404).json({message:'Participant not found.'});if(['pending','allotted'].includes(status)&&r.paymentStatus!=='paid')return res.status(403).json({message:'Confirm payment before assigning accommodation.'});if(!r.accommodationRequested&&status!=='allotted')return res.status(400).json({message:'Participant did not request accommodation.'});if(status==='allotted'&&!String(location||'').trim())return res.status(400).json({message:'Enter hostel name and room number.'});const wasActive=['pending','allotted'].includes(r.accommodationStatus);const willActive=['pending','allotted'].includes(status);if(wasActive&&!willActive&&r.accommodationCapacityReserved){const key=r.accommodationCollegeKey==='other'?'other':`college:${r.accommodationCollegeKey}`;await Promise.all([CapacityCounter.updateOne({key:'overall',reserved:{$gt:0}},{$inc:{reserved:-1}}),CapacityCounter.updateOne({key,reserved:{$gt:0}},{$inc:{reserved:-1}})]);r.accommodationCapacityReserved=false;}if(status==='allotted'&&!r.accommodationCapacityReserved){const key=r.accommodationCollegeKey==='other'?'other':`college:${r.accommodationCollegeKey}`;const [overall,local]=await Promise.all([CapacityCounter.findOneAndUpdate({key:'overall',$expr:{$lt:['$reserved','$cap']}},{$inc:{reserved:1}},{new:true}),CapacityCounter.findOneAndUpdate({key,$expr:{$lt:['$reserved','$cap']}},{$inc:{reserved:1}},{new:true})]);if(!overall||!local){if(overall)await CapacityCounter.updateOne({key:'overall'},{$inc:{reserved:-1}});if(local)await CapacityCounter.updateOne({key},{$inc:{reserved:-1}});return res.status(409).json({message:'No accommodation capacity is currently available for this category.'});}r.accommodationCapacityReserved=true;}if(status==='allotted')r.accommodationRequested=true;r.accommodationStatus=status;r.accommodationLocation=status==='allotted'?String(location).trim():'';await r.save();res.json({message:'Accommodation updated.'});});
router.post('/admin/participants/:id/resend-welcome',requireAdmin,async(req,res)=>{const r=await Registration.findById(req.params.id).select('+passwordHash');if(!r)return res.status(404).json({message:'Participant not found.'});return res.status(400).json({message:'For security, passwords cannot be retrieved or resent. Use the password reset workflow.'});});
router.post('/admin/broadcast',requireAdmin,async(req,res)=>{const {subject,html}=req.body||{};if(!subject||!html)return res.status(400).json({message:'Subject and message are required.'});const rows=await Registration.find({},'email name').lean();let sent=0,failed=0;for(let i=0;i<rows.length;i+=20){const batch=rows.slice(i,i+20);const outcomes=await Promise.allSettled(batch.map(p=>sendMail({to:p.email,subject,html:`<p>Dear ${p.name},</p>${html}<p>Genvision 2027 Team</p>`})));sent+=outcomes.filter(x=>x.status==='fulfilled').length;failed+=outcomes.filter(x=>x.status==='rejected').length;}res.json({total:rows.length,sent,failed});});
export default router;
