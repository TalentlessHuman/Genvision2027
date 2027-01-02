import {Router} from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import Razorpay from 'razorpay';
import PDFDocument from 'pdfkit';
import multer from 'multer';
import SiteContent from '../models/SiteContent.js';
import { defaults as siteDefaults } from './content.js';
import Registration from '../models/Registration.js';
import Announcement from '../models/Announcement.js';
import { NEARBY_KEY, nearbyDefaults, saveNearby } from '../data/nearby.js';
import PortalConfig from '../models/PortalConfig.js';
import TeamEnrollment from '../models/TeamEnrollment.js';
import CapacityCounter from '../models/CapacityCounter.js';
import AdminUser from '../models/AdminUser.js';
import EventAttendance from '../models/EventAttendance.js';
import LabVisitPlan from '../models/LabVisitPlan.js';
import requireAdmin from '../middleware/auth.js';
import requireParticipant from '../middleware/participant.js';
import {sendMail,uploadMedia,uploadPrivateDocument,readPrivateDocument,deletePrivateDocument} from '../services.js';
const router=Router();
// Registration fee: ₹500 + ₹10 platform charges = ₹510, charged through Razorpay.
const REGISTRATION_BASE_FEE = 500;
const PLATFORM_CHARGE = 10;
const defaultRegistrationFee = REGISTRATION_BASE_FEE + PLATFORM_CHARGE;
function registrationFee() {
  return REGISTRATION_BASE_FEE + PLATFORM_CHARGE;
}
// Extra rooms (Jan 2027): the institute charges for rooms beyond the free ones, so paid students still Pending or
// Waitlisted can confirm a room for ₹650 + ₹13 payment charges (2%, as on the registration fee). Non-refundable.
const EXTRA_ROOM_BASE = 650;
const EXTRA_ROOM_CHARGE = 13;
const EXTRA_ROOM_FEE = EXTRA_ROOM_BASE + EXTRA_ROOM_CHARGE;
const EXTRA_ROOM_DEADLINE = new Date('2027-01-04T12:00:00+05:30');
const extraRoomOpen = () => Date.now() <= EXTRA_ROOM_DEADLINE.getTime();
const canBuyExtraRoom = r => !!r && r.paymentStatus === 'paid' && r.accommodationRequested && ['pending', 'waitlisted'].includes(r.accommodationStatus)
  && r.extraRoom?.status !== 'paid' && r.extraRoom?.status !== 'declined' && !isSchoolStudent(r);
// After the deadline, paid students still Pending or Waitlisted who did not pay for a room don't get one:
// their request is cancelled once (on the first request after the deadline), with the reason shown in their dashboard.
const EXTRA_ROOM_LAPSED = 'You did not pay for a room by 4 Jan 2027, 12 noon, so no room was kept for you.';
let extraRoomLapseDone = false;
async function lapseUnpaidRoomRequests() {
  if (extraRoomLapseDone || extraRoomOpen()) return;
  extraRoomLapseDone = true;
  try {
    await Registration.updateMany(
      { ...activeAccounts, paymentStatus: 'paid', accommodationRequested: true, accommodationStatus: { $in: ['pending', 'waitlisted'] }, 'extraRoom.status': { $nin: ['paid'] } },
      { $set: { accommodationStatus: 'cancelled', accommodationCancelReason: EXTRA_ROOM_LAPSED } }
    );
  } catch (error) { extraRoomLapseDone = false; console.error('Could not close unpaid room requests:', error.message); }
}
const feeDetails = () => ({ fee: registrationFee(), baseFee: REGISTRATION_BASE_FEE, platformCharge: PLATFORM_CHARGE });

function fetchOrderWithPayments(razorpay, orderId) {
  return Promise.all([
    razorpay.orders.fetch(orderId), razorpay.orders.fetchPayments(orderId)
  ]);
}

async function canReplaceOrder(razorpay, orderId) {
  const [order, payments] = await fetchOrderWithPayments(razorpay, orderId);
  return ['created', 'attempted'].includes(order.status) && order.amount_paid === 0
    && Array.isArray(payments.items) && payments.items.every(payment => ['failed', 'refunded'].includes(payment.status));
}
const upload=multer({storage:multer.memoryStorage(),limits:{fileSize:1024*1024},fileFilter:(_r,f,cb)=>cb(null,/^(image\/(jpeg|png|webp)|application\/pdf)$/.test(f.mimetype))});
const defaults=[
 {key:'name',label:'Full Name',type:'text',required:true},{key:'email',label:'Email ID',type:'email',required:true},{key:'phone',label:'Mobile Number',type:'tel',required:true},{key:'whatsapp',label:'WhatsApp Number',type:'tel',required:true},{key:'gender',label:'Gender',type:'radio',required:true,options:['Male','Female','Other']},{key:'studyingInMumbai',label:'Are you studying in college present in Mumbai?',type:'radio',required:true,options:['Yes','No']},{key:'collegeId',label:'College ID',type:'file',required:true,accept:'image/*,.pdf'},{key:'governmentId',label:'Aadhaar ID or Valid Government ID Card',type:'file',required:true,accept:'image/*,.pdf'},{key:'institute',label:'College name (as written on student ID)',type:'college',required:true},{key:'instituteAddress',label:'Institute Address',type:'textarea',required:true},{key:'district',label:'District',type:'text',required:true},{key:'degree',label:'Degree',type:'radio',required:true,options:['B.Sc.','BTech','M.Sc','MTech','PhD','Other']},{key:'branch',label:'Branch/Specialization',type:'text',required:true},{key:'teamName',label:'For Group Registration: common team name',type:'text',required:false}
];
async function config(){let c=await PortalConfig.findOne({key:'main'});if(!c)c=await PortalConfig.create({key:'main',fee:defaultRegistrationFee,overallAccommodationCap:500,otherCap:0,colleges:[],formFields:defaults,events:[]});if(!c.formFields?.length){c.formFields=defaults;await c.save()} await CapacityCounter.updateOne({key:'overall'},{$setOnInsert:{cap:c.overallAccommodationCap,reserved:0}},{upsert:true}); await CapacityCounter.updateOne({key:'other'},{$setOnInsert:{cap:c.otherCap,reserved:0}},{upsert:true}); for(const x of c.colleges) await CapacityCounter.updateOne({key:`college:${x.key}`},{$setOnInsert:{cap:x.cap,reserved:0}},{upsert:true}); await ensureGenderCounters(c); await releaseUnallottedHolds(); await lapseUnpaidRoomRequests(); if(!waitlistChecked){waitlistChecked=true;void markUnpaidRequests().then(promoteWaitlisted);} c.fee=registrationFee(); return c;}
const participantToken = r => jwt.sign({ role: 'participant', sub: String(r._id) }, process.env.JWT_SECRET);
const activeAccounts = { status: { $ne: 'deleted' } };
// Class 11 and Class 12 (school) students are not offered accommodation.
const genderCapacityKey = r => { const g = String(r?.gender || '').trim().toLowerCase(); return g === 'male' ? 'gender:male' : g === 'female' ? 'gender:female' : null; };
const genderCaps = c => ({ 'gender:male': Math.max(0, Number(c.maleAccommodationCap ?? 250) || 0), 'gender:female': Math.max(0, Number(c.femaleAccommodationCap ?? 250) || 0) });
async function ensureGenderCounters(c) {
  for (const [key, cap] of Object.entries(genderCaps(c))) {
    if (await CapacityCounter.exists({ key })) continue;
    // First run: count rooms already reserved by participants of this gender.
    const reserved = await Registration.countDocuments({ ...activeAccounts, accommodationCapacityReserved: true, gender: new RegExp(`^${key.slice(7)}$`, 'i') });
    await CapacityCounter.updateOne({ key }, { $setOnInsert: { cap, reserved } }, { upsert: true });
  }
}
// Rooms count against the male/female limits only once allotted. Earlier, starting a payment held a room for every
// request; this frees those holds once per server start and recounts each limit from actual allotments.
let unallottedHoldsReleased = null;
function releaseUnallottedHolds() {
  if (!unallottedHoldsReleased) unallottedHoldsReleased = (async () => {
    await Registration.updateMany(
      { accommodationCapacityReserved: true, accommodationStatus: { $ne: 'allotted' } },
      { $set: { accommodationCapacityReserved: false }, $unset: { accommodationCapacityKeys: '' } }
    );
    for (const key of ['gender:male', 'gender:female']) {
      const reserved = await Registration.countDocuments({
        ...activeAccounts, accommodationCapacityReserved: true, accommodationStatus: 'allotted', gender: new RegExp(`^${key.slice(7)}$`, 'i')
      });
      await CapacityCounter.updateOne({ key }, { $set: { reserved } });
    }
  })().catch(error => { unallottedHoldsReleased = null; console.error('Could not release unallotted room holds:', error.message); });
  return unallottedHoldsReleased;
}
// Waitlist: only PAID requests (pending + allotted) count toward a gender's room limit. Once paid requests reach
// the limit, further requests are waitlisted. Unpaid requests hold no place until the student pays.
const genderMatch = key => new RegExp(`^${key.slice(7)}$`, 'i');
const paidHeldFor = (key, excludeId) => Registration.countDocuments({
  ...activeAccounts, accommodationRequested: true, paymentStatus: 'paid', accommodationStatus: { $in: ['pending', 'allotted'] },
  'extraRoom.status': { $ne: 'paid' }, gender: genderMatch(key), ...(excludeId && { _id: { $ne: excludeId } })
});
async function accommodationFullFor(gender) {
  const key = genderCapacityKey({ gender });
  if (!key) return false;
  const counter = await CapacityCounter.findOne({ key }).lean();
  if (!counter) return false;
  return await paidHeldFor(key) >= (counter.cap || 0);
}
// When a student pays, their room request is checked again: Pending if a place is free, otherwise Waitlisted.
async function settleAccommodationOnPayment(id) {
  try {
    const r = await Registration.findOne({ _id: id, ...activeAccounts, paymentStatus: 'paid', accommodationRequested: true, accommodationStatus: { $in: ['awaiting_payment', 'pending', 'waitlisted'] } }).select('gender accommodationStatus').lean();
    const key = r && genderCapacityKey(r);
    if (!key) return;
    const counter = await CapacityCounter.findOne({ key }).lean();
    if (!counter) return;
    const status = await paidHeldFor(key, r._id) < (counter.cap || 0) ? 'pending' : 'waitlisted';
    if (status !== r.accommodationStatus) await Registration.updateOne({ _id: r._id, accommodationStatus: r.accommodationStatus }, { $set: { accommodationStatus: status } });
  } catch (error) { console.error('Could not settle accommodation after payment:', error.message); }
}
// When places free up (a request cancelled, a participant deleted, the limit raised), the earliest-paid waitlisted
// students move to Pending automatically. No email is sent. Unpaid waitlisted students are checked when they pay.
let promoting = Promise.resolve();
function promoteWaitlisted() {
  promoting = promoting.then(async () => {
    if (!extraRoomOpen()) return;
    for (const key of ['gender:male', 'gender:female']) {
      const counter = await CapacityCounter.findOne({ key }).lean();
      if (!counter) continue;
      const free = (counter.cap || 0) - await paidHeldFor(key);
      if (free <= 0) continue;
      const next = await Registration.find({ ...activeAccounts, accommodationRequested: true, paymentStatus: 'paid', accommodationStatus: 'waitlisted', gender: genderMatch(key) })
        .sort({ paidAt: 1, createdAt: 1 }).limit(free).select('_id').lean();
      if (next.length) await Registration.updateMany({ _id: { $in: next.map(x => x._id) }, accommodationStatus: 'waitlisted' }, { $set: { accommodationStatus: 'pending' } });
    }
  }).catch(error => console.error('Could not move waitlisted students:', error.message));
  return promoting;
}
let waitlistChecked = false;
// Once per server start: unpaid room requests still marked Pending or Waitlisted move to Awaiting payment.
const markUnpaidRequests = () => Registration.updateMany(
  { ...activeAccounts, accommodationRequested: true, paymentStatus: { $ne: 'paid' }, accommodationStatus: { $in: ['pending', 'waitlisted'] } },
  { $set: { accommodationStatus: 'awaiting_payment' } }
).catch(error => console.error('Could not mark unpaid room requests:', error.message));
const eventSeatsTaken = (eventId, session) => Registration.countDocuments({ ...activeAccounts, events: eventId }).session(session || null);
// Seats an event has used. Normally every registered student takes a seat; an event set to count "entries"
// (e.g. Poster Presentation) counts each team once plus each solo participant.
const eventSeatsUsed = async (event, session) => {
  if (event?.seatMode !== 'entries') return eventSeatsTaken(event.id, session);
  const people = await Registration.find({ ...activeAccounts, events: event.id }).select('eventTeams').session(session || null).lean();
  const teams = new Set();
  let solos = 0;
  for (const person of people) {
    const entry = (person.eventTeams || []).find(t => t.eventId === event.id && t.status !== 'pending' && t.teamKey);
    if (entry) teams.add(entry.teamKey); else solos += 1;
  }
  return teams.size + solos;
};
const eventFullMessage = event => event.seatMode === 'entries'
  ? `${event.name} is full: all ${event.seats} places (teams and solo entries) are taken.`
  : `${event.name} is full: all ${event.seats} seats are taken.`;
const isSchoolStudent = r => /^(class|std\.?|grade)?\s*1[12](th)?$/i.test(String(r?.degree || '').trim());
const schoolAccommodationMessage = 'Accommodation is not available for Class 11 and Class 12 students.';
const normalizeTeam = name => String(name || '').trim().replace(/\s+/g, ' ').toLowerCase();
const maxTeamMembers = 4;
// Largest team allowed for an event (set per event in the website editor; 1 = individual only).
const groupSize = value => Math.max(1, Math.min(20, Number.parseInt(value, 10) || 1));
// ---- Event eligibility (from each event's "Eligibility" text in the website editor) ----
// Level of study from the degree a participant gave at sign-up.
const studyLevel = degree => {
  const d = String(degree || '').toLowerCase().replace(/\./g, '').replace(/\s+/g, ' ').trim();
  if (!d) return 'unknown';
  if (/^(class|std|grade)? ?(9|10|11|12)(th)?\b/.test(d) || /\b(school|hsc|ssc|puc)\b/.test(d)) return 'school';
  if (/\b(phd|ph d|doctorate|post ?doc)\b/.test(d)) return 'phd';
  if (/^(mbbs|bds|bams|bhms)\b/.test(d)) return 'bachelors';
  if (/^(m ?(sc|tech|e|a|com|pharm|s|ba|ca|des|arch|phil|d|stat|ed)|master|pg\b|post ?grad|integrated|dual)/.test(d)) return 'masters';
  if (/^(b ?(sc|tech|e|a|com|pharm|s|ba|ca|des|arch|stat|ed|voc)|bachelor|ug\b|under ?grad)/.test(d)) return 'bachelors';
  return 'unknown';
};
// Levels allowed by an event's eligibility text; null means open to everyone.
const eligibleLevels = text => {
  const t = String(text || '').toLowerCase();
  if (!t.trim() || /\b(all|open|anyone|everyone|no restriction)\b/.test(t)) return null;
  const levels = [];
  if (/bachelor|under ?grad|\bug\b/.test(t)) levels.push('bachelors');
  if (/master|post ?grad|\bpg\b/.test(t)) levels.push('masters');
  if (/ph\.? ?d|doctoral|research scholar/.test(t)) levels.push('phd');
  if (/school|class (11|12)|1[12]th/.test(t)) levels.push('school');
  return levels.length ? levels : null;
};
const isEligible = (eligibility, degree) => {
  const levels = eligibleLevels(eligibility);
  return !levels || levels.includes(studyLevel(degree));
};
const notEligibleMessage = (event, degree) =>
  `${event.name} is open to ${event.eligibility} students only.`;
// Accepted members of an event team. Join requests stay 'pending' until the team creator accepts them.
const approvedTeam = (eventId, teamKey) => ({
  ...activeAccounts, events: eventId,
  eventTeams: { $elemMatch: { eventId, teamKey, status: { $ne: 'pending' } } }
});
// Adds team members (and, for whoever answers requests, pending join requests) to a participant's event teams.
const teamProgress = user => Promise.all((user?.eventTeams || []).map(async entry => {
  const pending = entry.status === 'pending';
  const members = await Registration.find(approvedTeam(entry.eventId, entry.teamKey)).select('name eventTeams').lean();
  const result = {
    eventId: entry.eventId, teamName: entry.teamName, teamSize: entry.teamSize, role: entry.role,
    status: pending ? 'pending' : 'approved', members: members.length, memberNames: members.map(member => member.name)
  };
  if (pending) return result;
  // The creator answers join requests; if the creator has left the team, any remaining member can.
  const leaderPresent = members.some(member => member.eventTeams?.some(team =>
    team.eventId === entry.eventId && team.teamKey === entry.teamKey && team.role === 'leader'));
  if (entry.role === 'leader' || !leaderPresent) {
    const requests = await Registration.find({
      ...activeAccounts, eventTeams: { $elemMatch: { eventId: entry.eventId, teamKey: entry.teamKey, status: 'pending' } }
    }).select('name registrationId institute').lean();
    result.requests = requests.map(person => ({
      id: String(person._id), name: person.name, registrationId: person.registrationId, institute: person.institute
    }));
  }
  return result;
}));

// Questions an event asks at sign-up (set in the main site admin, Events → Registration questionnaire).
const QUESTION_TYPES = ['text', 'textarea', 'email', 'number', 'select', 'radio'];
const ANSWER_LIMITS = { text: 300, textarea: 10000, email: 200, number: 40, select: 200, radio: 200 };
const cleanQuestionnaire = list => (Array.isArray(list) ? list : [])
  .filter(q => String(q?.question || '').trim())
  .slice(0, 12)
  .map(q => ({
    question: String(q.question).trim().slice(0, 300),
    type: QUESTION_TYPES.includes(q.type) ? q.type : 'text',
    required: q.required !== false,
    options: String(q.options || '').split(/\n|,/).map(o => o.trim()).filter(Boolean).slice(0, 30)
  }));
// Checks a participant's answers against the event's questions; returns { answers } or { error }.
function checkAnswers(event, raw) {
  const given = Array.isArray(raw) ? raw : [];
  const answers = [];
  for (const [i, q] of event.questionnaire.entries()) {
    const value = String(given[i] ?? '').trim();
    const label = `"${q.question}"`;
    if (!value) {
      if (q.required) return { error: `Please answer ${label}.` };
      answers.push({ question: q.question, answer: '' });
      continue;
    }
    if (value.length > ANSWER_LIMITS[q.type]) return { error: `Your answer to ${label} is too long (up to ${ANSWER_LIMITS[q.type]} characters).` };
    if (q.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return { error: `Enter a valid email address for ${label}.` };
    if (q.type === 'number' && !Number.isFinite(Number(value))) return { error: `Enter a number for ${label}.` };
    if (['select', 'radio'].includes(q.type) && q.options.length && !q.options.includes(value)) return { error: `Choose one of the options for ${label}.` };
    answers.push({ question: q.question, answer: value });
  }
  return { answers };
}

// Labs a Lab visit student ranks (edited in the admin Content tab, on the event). Untick "use" to hide one.
function cleanLabChoices(list) {
  const seen = new Set();
  return (Array.isArray(list) ? list : []).map(l => ({
    name: String(l?.name || '').trim().slice(0, 120),
    pi: String(l?.pi || '').trim().slice(0, 80),
    floor: String(l?.floor || '').trim().slice(0, 20),
    room: String(l?.room || '').trim().slice(0, 20),
    use: l?.use !== false
  })).filter(l => l.name && l.use && !seen.has(l.name.toLowerCase()) && seen.add(l.name.toLowerCase()))
    .map(({ use, ...l }) => l);
}
// A date alone means the whole of that day in India; a date with a time is taken as written (India time).
function preferenceDeadlineAt(value) {
  const v = String(value || '').trim();
  if (!v) return null;
  const at = /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T23:59:59+05:30`)
    : new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(v) ? v : `${v.replace(' ', 'T')}+05:30`);
  return Number.isNaN(at.getTime()) ? null : at;
}
const LAB_PREFS_QUESTION = 'Lab preferences (1 = most wanted)';

async function siteEvents(portalConfig, doc) {
  const c = portalConfig || await config();
  doc ??= await SiteContent.findOne({ key: 'main' }).lean();
  const items = doc?.content?.events?.items ?? siteDefaults.events.items;
  const events = new Map();
  const previousNames = doc?.content?.events?.retired || {};
  for (const event of c.events) {
    events.set(event.name, { id: event.name, name: event.name, active: event.active, minGroupSize: 1, maxGroupSize: 1, eligibility: '', questionnaire: [] });
  }
  for (const [id, name] of Object.entries(previousNames)) {
    events.delete(id);
    events.delete(name);
  }
  for (const event of items) {
    if (!event.name?.trim()) continue;
    const id = event.portalId || event.name;
    events.set(id, {
      id, name: event.name,
      active: event.active !== false,
      // registration closed: the event stays on the website, but nobody new can sign up for it
      closed: event.registrationClosed === true,
      minGroupSize: Math.min(groupSize(event.minGroupSize), groupSize(event.maxGroupSize)),
      maxGroupSize: groupSize(event.maxGroupSize),
      eligibility: String(event.eligibility || '').trim(),
      questionnaire: cleanQuestionnaire(event.questionnaire),
      // lab visit: the labs students rank in their dashboard, and the last day to change the ranking
      labChoices: cleanLabChoices(event.labChoices),
      preferenceDeadline: String(event.preferenceDeadline || '').trim()
    });
  }
  // Seat limit per event (students, not teams), set in the registration admin; 0 means no limit.
  for (const event of events.values()) {
    event.seats = Math.max(0, Number(c.eventSeats?.[event.id]) || 0);
    event.seatMode = c.eventSeatModes?.[event.id] === 'entries' ? 'entries' : 'students';
  }
  return [...events.values()];
}

const publicUser=r=>({registrationId:r.registrationId,name:r.name,email:r.email,phone:r.phone,whatsapp:r.whatsapp,gender:r.gender,institute:r.institute,collegeCategory:r.collegeCategory,degree:r.degree,branch:r.branch,paymentStatus:r.paymentStatus,paymentMethod:r.paymentMethod,amount:r.amount,paidAt:r.paidAt,receiptNumber:r.receiptNumber,accommodationRequested:r.accommodationRequested,accommodationStatus:r.accommodationStatus,accommodationLocation:r.accommodationLocation,accommodationCancelReason:r.accommodationStatus==='cancelled'?(r.accommodationCancelReason||''):'',paymentDetailsComplete:Boolean(r.collegeIdMime),extraRoom:r.extraRoom?.status?{status:r.extraRoom.status,amount:r.extraRoom.amount,paidAt:r.extraRoom.paidAt,receiptNumber:r.extraRoom.receiptNumber}:null,extraRoomOffer:canBuyExtraRoom(r)&&extraRoomOpen()?{fee:EXTRA_ROOM_FEE,base:EXTRA_ROOM_BASE,charge:EXTRA_ROOM_CHARGE,deadline:EXTRA_ROOM_DEADLINE}:null,extraRoomAfterFee:r.paymentStatus!=='paid'&&r.accommodationRequested&&!isSchoolStudent(r)&&extraRoomOpen()?{fee:EXTRA_ROOM_FEE,base:EXTRA_ROOM_BASE,charge:EXTRA_ROOM_CHARGE,deadline:EXTRA_ROOM_DEADLINE}:null,events:r.events||[],eventTeams:r.eventTeams||[],eventAnswers:(r.eventAnswers||[]).map(({eventId,answers,submittedAt})=>({eventId,answers,submittedAt})),createdAt:r.createdAt});
// Admins can close accommodation requests: nobody can newly ask for a room. Students who already asked keep their place
// in line (unpaid requests are still checked when they pay; paid ones stay Pending or Waitlisted).
const accommodationClosedText = c => String(c?.accommodationClosedMessage || '').trim() || 'Accommodation requests are closed. We are not accepting new accommodation requests.';
// Emails and mobile numbers an admin has blocked from registering (kept in the database, not in code).
// Phone numbers are compared by their last 10 digits so +91 / spaces / dashes don't matter.
const contactKey = value => {
  const text = String(value || '').trim().toLowerCase();
  if (text.includes('@')) return text;
  const digits = text.replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : '';
};
const cleanBlockedContacts = list => [...new Set((Array.isArray(list) ? list : []).map(contactKey).filter(Boolean))].slice(0, 500);
const blockedRegistrationText = 'Registration is already full, so you can\'t register.';
const registrationsPausedText = c => String(c?.registrationsPausedMessage || '').trim() || 'Registrations are closed right now. Please check back later.';
const paymentsPausedText = c => String(c?.paymentsPausedMessage || '').trim() || 'Payments are paused right now. Please check back later.';
// Seats left per event for the public event cards (only events with a seat limit). Cached for 30 seconds.
let eventSeatsCache = { at: 0, data: null };
router.get('/event-seats', async (_req, res, next) => {
  try {
    if (!eventSeatsCache.data || Date.now() - eventSeatsCache.at > 30000) {
      const events = (await siteEvents(await config())).filter(event => event.active && event.seats);
      const data = await Promise.all(events.map(async event => {
        const left = Math.max(0, event.seats - await eventSeatsUsed(event));
        return { id: event.id, seatsLeft: left, full: left === 0 };
      }));
      eventSeatsCache = { at: Date.now(), data };
    }
    res.set('Cache-Control', 'public, max-age=30');
    res.json({ events: eventSeatsCache.data });
  } catch (error) {
    next(error);
  }
});
router.get('/config',async(_req,res)=>{const c=await config();const events=await siteEvents(c);const counters=await CapacityCounter.find({}).lean();const count=k=>counters.find(x=>x.key===k);res.json({...feeDetails(),overallAccommodationCap:c.overallAccommodationCap,overallRemaining:Math.max(0,(count('overall')?.cap??c.overallAccommodationCap)-(count('overall')?.reserved||0)),colleges:c.colleges.filter(x=>x.active).map(x=>({name:x.name,key:x.key,cap:x.cap,remaining:Math.max(0,(count(`college:${x.key}`)?.cap??x.cap)-(count(`college:${x.key}`)?.reserved||0))})),otherCap:c.otherCap,otherRemaining:Math.max(0,(count('other')?.cap??c.otherCap)-(count('other')?.reserved||0)),accommodationFull:{male:await accommodationFullFor('male'),female:await accommodationFullFor('female')},accommodationClosed:!!c.accommodationClosed,accommodationClosedMessage:c.accommodationClosed?accommodationClosedText(c):'',registrationsPaused:!!c.registrationsPaused,registrationsPausedMessage:c.registrationsPaused?registrationsPausedText(c):'',paymentsPaused:!!c.paymentsPaused,paymentsPausedMessage:c.paymentsPaused?paymentsPausedText(c):'',formFields:c.formFields,events:await Promise.all(events.filter(x=>x.active).map(async x=>({...x,full:!!x.seats&&await eventSeatsUsed(x)>=x.seats}))),eventNames:Object.fromEntries(events.map(event=>[event.id,event.name]))});});
router.post('/documents/:kind',requireParticipant,upload.single('file'),async(req,res)=>{if(!['collegeId','governmentId'].includes(req.params.kind))return res.status(400).json({message:'Invalid document type.'});if(!req.file)return res.status(400).json({message:'Upload a PDF or image up to 1 MB.'});try{const doc=await uploadPrivateDocument(req.file);res.status(201).json({document:{publicId:doc.publicId,cloud:doc.cloud,format:doc.format}});}catch(e){res.status(503).json({message:e.message})}});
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
        <p>Please log in at <a href="${siteUrl}">${siteUrl}</a> (use <b>Register/Login</b>) and complete your ₹${fee} registration payment if you have not paid yet.
        Change your password after signing in.</p>
        ${emailSignature('', '').html}`
    });
    await Registration.updateOne({ _id: rec._id, ...activeAccounts }, { $set: { welcomeEmailSent: true, emailDeliveryStatus: 'sent' } });
    console.log('Welcome email sent:', rec.email);
  } catch (mailError) {
    await Registration.updateOne({ _id: rec._id, ...activeAccounts }, { $set: { emailDeliveryStatus: 'failed' } });
    console.error('Welcome email failed:', mailError.message);
  }
}

router.post('/external/register', requireBridge, async (req, res) => {
  try {
    // Admins can pause new registrations from the registration admin; existing participants are unaffected.
    const current = await config();
    if (current.registrationsPaused) return res.status(503).json({ message: registrationsPausedText(current), registrationsPaused: true });
    const b = req.body || {};
    const name = String(b.name || '').trim();
    const email = String(b.email || '').trim().toLowerCase();
    const phone = String(b.phone || '').trim();
    const institute = String(b.institute || '').trim();

    if (!name || !phone || !institute) return res.status(400).json({ message: 'Name, mobile number and college are required.' });
    if (!/^[a-z0-9_%+'-]+(?:[.][a-z0-9_%+'-]+)*@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:[.][a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*[.][a-z]{2,}$/i.test(email) || email.length > 180) {
      return res.status(400).json({ message: 'Enter a valid email address.' });
    }

    const blocked = new Set(current.blockedContacts || []);
    if ([email, phone, b.whatsapp].some(value => { const key = contactKey(value); return key && blocked.has(key); })) {
      return res.status(409).json({ message: blockedRegistrationText });
    }

    const lastFour = String(b.aadhaarLast4 ?? '');
    if (!/^[0-9]{4}$/.test(lastFour)) return res.status(400).json({ message: 'Enter the last four digits of your Aadhaar card.' });

    const teamName = b.participationType === 'group' ? String(b.teamName || '').trim() : '';
    const teamNameKey = normalizeTeam(teamName);
    if (b.participationType === 'group' && (!teamNameKey || teamName.length > 100)) {
      return res.status(400).json({ message: 'Enter a team name of up to 100 characters.' });
    }

    if (await Registration.exists({ ...activeAccounts, email })) {
      return res.status(409).json({ message: 'This email is already registered. Please log in on the Genvision site with your registration ID and password.' });
    }

    // Login ID = first three letters of the name + last four digits of the Aadhaar number.
    const namePrefix = name.replace(/[^a-z]/gi, '').slice(0, 3).toUpperCase().padEnd(3, 'X');
    const registrationId = `${namePrefix}${lastFour}`;
    if (await Registration.exists({ registrationId })) {
      return res.status(409).json({ message: 'This generated login ID already exists. Please contact the event team.' });
    }

    const c = await config();
    // If the college matches one of the admin-configured colleges, use its accommodation quota.
    const match = (c.colleges || []).find(x => x.active && x.name.trim().toLowerCase() === institute.toLowerCase());
    const tempPassword = crypto.randomBytes(9).toString('base64url');

    const record = {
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
      teamName: teamName || undefined,
      teamNameKey: teamNameKey || undefined,
      customAnswers: {
        governmentIdLast4: lastFour,
        participationType: b.participationType || 'individual',
        source: 'registration-site'
      },
      passwordHash: await bcrypt.hash(tempPassword, 12),
      amount: registrationFee(),
      paymentStatus: 'unpaid',
      emailDeliveryStatus: 'sending'
    };
    let rec;
    if (teamNameKey) {
      // Serialize joins to the same team, including concurrent signup requests.
      await TeamEnrollment.updateOne({ _id: teamNameKey }, { $setOnInsert: { revision: 0 } }, { upsert: true })
        .catch(error => { if (error.code !== 11000) throw error; });
      const session = await Registration.startSession();
      try {
        await session.withTransaction(async () => {
          await TeamEnrollment.updateOne({ _id: teamNameKey }, { $inc: { revision: 1 } }, { session });
          const modern = await Registration.countDocuments({ ...activeAccounts, teamNameKey }).session(session);
          const legacy = await Registration.find({
            ...activeAccounts, teamNameKey: { $exists: false }, teamName: { $type: 'string' }
          }).select('teamName').session(session).lean();
          if (modern + legacy.filter(member => normalizeTeam(member.teamName) === teamNameKey).length >= maxTeamMembers) {
            throw Object.assign(new Error('This team already has 4 members. Choose a different team or register individually.'), { status: 409 });
          }
          [rec] = await Registration.create([record], { session });
        });
      } finally {
        await session.endSession();
      }
    } else {
      rec = await Registration.create(record);
    }

    res.status(201).json({
      registrationId: rec.registrationId,
      temporaryPassword: tempPassword,
      ...feeDetails(),
      // Short-lived participant token, used only to pay right after registering.
      paymentToken: jwt.sign({ role: 'participant', sub: String(rec._id) }, process.env.JWT_SECRET, { expiresIn: '2h' }),
      emailStatus: 'sending'
    });

    setImmediate(() => { sendWelcomeEmail(rec, tempPassword, registrationFee()); });
  } catch (e) {
    if (e.status === 409) return res.status(409).json({ message: e.message });
    console.error('External registration failed:', e);
    if (!res.headersSent) res.status(500).json({ message: 'Registration could not be completed.' });
  }
});
router.post('/login',async(req,res)=>{const id=String(req.body?.loginId||'').trim().toUpperCase(),password=String(req.body?.password||'');const r=await Registration.findOne({registrationId:id}).select('+passwordHash');if(!r||!await bcrypt.compare(password,r.passwordHash))return res.status(401).json({message:'Invalid login ID or password.'});res.json({token:participantToken(r),user:publicUser(r)});});
router.get('/me',requireParticipant,async(req,res)=>{const r=await Registration.findById(req.participantId);if(!r)return res.status(404).json({message:'Account not found.'});res.json({user:{...publicUser(r),eventTeams:await teamProgress(r)}});});
// Forgot password: emails a one-time reset link (valid 30 minutes). The reply never says whether an account exists.
const RESET_MINUTES = 30;
const hashResetToken = token => crypto.createHash('sha256').update(String(token)).digest('hex');
router.post('/password/forgot', async (req, res, next) => {
  try {
    const raw = String(req.body?.identifier || '').trim();
    const generic = { message: `If that login ID or email is registered, a password reset link has been sent to its email address. The link works for ${RESET_MINUTES} minutes.` };
    if (!raw || raw.length > 180) return res.status(400).json({ message: 'Enter your login ID or email address.' });
    const filter = raw.includes('@') ? { email: raw.toLowerCase() } : { registrationId: raw.toUpperCase() };
    const accounts = await Registration.find({ ...filter, ...activeAccounts }).select('+resetRequestedAt').limit(3);
    const siteUrl = String(process.env.SITE_URL || 'https://genvision2027.onrender.com').replace(/\/$/, '');
    for (const account of accounts) {
      // At most one reset email per account every 2 minutes.
      if (account.resetRequestedAt && Date.now() - account.resetRequestedAt.getTime() < 2 * 60 * 1000) continue;
      const token = crypto.randomBytes(32).toString('hex');
      await Registration.updateOne({ _id: account._id }, { $set: {
        resetTokenHash: hashResetToken(token), resetTokenExpires: new Date(Date.now() + RESET_MINUTES * 60 * 1000), resetRequestedAt: new Date()
      } });
      const link = `${siteUrl}/participant#reset=${token}`;
      const signature = emailSignature('', '');
      sendMail({
        to: account.email, subject: 'Reset your Genvision 2027 password',
        html: `<p>Dear ${escapeHtml(account.name)},</p><p>We received a request to reset the password for your Genvision 2027 account (login ID <b>${escapeHtml(account.registrationId)}</b>).</p>`
          + `<p><a href="${link}">Set a new password</a></p><p>This link works for ${RESET_MINUTES} minutes and can be used once. If you didn't ask for this, you can ignore this email; your password stays the same.</p>${signature.html}`,
        text: `Dear ${account.name},\n\nWe received a request to reset the password for your Genvision 2027 account (login ID ${account.registrationId}).\n\nSet a new password: ${link}\n\nThis link works for ${RESET_MINUTES} minutes and can be used once. If you didn't ask for this, you can ignore this email; your password stays the same.\n\n${signature.text}`
      }).catch(error => console.error('Password reset email failed:', account.registrationId, error.message));
    }
    res.json(generic);
  } catch (error) {
    next(error);
  }
});
router.post('/password/reset', async (req, res, next) => {
  try {
    const token = String(req.body?.token || '');
    const newPassword = String(req.body?.newPassword || '');
    if (!/^[a-f0-9]{64}$/.test(token)) return res.status(400).json({ message: 'This reset link is not valid. Ask for a new one.' });
    if (newPassword.length < 10) return res.status(400).json({ message: 'New password must contain at least 10 characters.' });
    const r = await Registration.findOneAndUpdate(
      { resetTokenHash: hashResetToken(token), resetTokenExpires: { $gt: new Date() }, ...activeAccounts },
      { $set: { passwordHash: await bcrypt.hash(newPassword, 12) }, $unset: { resetTokenHash: '', resetTokenExpires: '' } },
      { new: true }
    );
    if (!r) return res.status(400).json({ message: 'This reset link has expired or was already used. Ask for a new one.' });
    res.json({ message: 'Password updated.', token: participantToken(r), user: publicUser(r) });
  } catch (error) {
    next(error);
  }
});
router.post('/password',requireParticipant,async(req,res)=>{const {currentPassword,newPassword}=req.body||{};if(!newPassword||newPassword.length<10)return res.status(400).json({message:'New password must contain at least 10 characters.'});const r=await Registration.findById(req.participantId).select('+passwordHash');if(!await bcrypt.compare(currentPassword||'',r.passwordHash))return res.status(401).json({message:'Current password is incorrect.'});r.passwordHash=await bcrypt.hash(newPassword,12);await r.save();res.json({message:'Password updated.'});});
const accommodationCounterKey = user => user.accommodationCollegeKey === 'other' ? 'other' : `college:${user.accommodationCollegeKey}`;
// Rooms are capped separately for male and female participants (the only limit applied to new reservations).
// Each reservation records the counters it used, so releasing it frees exactly those.
const reserveKeysFor = user => { const key = genderCapacityKey(user); return key ? [key] : []; };
const releaseKeysFor = user => user.accommodationCapacityKeys?.length
  ? user.accommodationCapacityKeys
  : ['overall', accommodationCounterKey(user), genderCapacityKey(user)].filter(Boolean);
async function reserveAccommodation(user, session) {
  const keys = reserveKeysFor(user);
  if (keys.length) {
    const available = { key: { $in: keys }, $expr: { $lt: ['$reserved', '$cap'] } };
    if (await CapacityCounter.countDocuments(available).session(session || null) !== keys.length) return false;
    await CapacityCounter.updateMany(available, { $inc: { reserved: 1 } }, { session });
  }
  user.accommodationCapacityReserved = true;
  user.accommodationCapacityKeys = keys;
  return true;
}
async function releaseAccommodation(user, session) {
  await CapacityCounter.updateMany({ key: { $in: releaseKeysFor(user) }, reserved: { $gt: 0 } }, { $inc: { reserved: -1 } }, { session });
}
const maxCollegeIdBytes = 2 * 1024 * 1024;
const collegeIdUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maxCollegeIdBytes + 1, files: 1, fields: 2, fieldSize: 8 }
}).single('collegeId');

// Checks the file's first bytes so only real PDF, JPG, PNG or WebP files up to 2 MB are accepted.
function validCollegeId(file) {
  const bytes = file?.buffer;
  const mime = file?.mimetype;
  const signature = bytes?.subarray(0, 12);
  return Boolean(signature && bytes.length <= maxCollegeIdBytes && (
    (mime === 'application/pdf' && signature.subarray(0, 5).toString() === '%PDF-') ||
    (mime === 'image/jpeg' && signature.subarray(0, 3).toString('hex') === 'ffd8ff') ||
    (mime === 'image/png' && signature.subarray(0, 8).toString('hex') === '89504e470d0a1a0a') ||
    (mime === 'image/webp' && signature.toString('ascii', 0, 4) === 'RIFF' && signature.toString('ascii', 8, 12) === 'WEBP')
  ));
}

router.post('/payment/details', requireParticipant, (req, res, next) => {
  collegeIdUpload(req, res, error => {
    if (error) return res.status(400).json({ message: 'Upload one PDF, JPG, PNG or WebP file up to 2 MB.' });
    next();
  });
}, async (req, res, next) => {
  try {
    const { accommodationRequested } = req.body || {};
    if (!['yes', 'no'].includes(accommodationRequested)) {
      return res.status(400).json({ message: 'Select Yes or No for accommodation to continue.' });
    }
    if (accommodationRequested === 'yes') {
      const settings = await config();
      if (settings.accommodationClosed) return res.status(400).json({ message: accommodationClosedText(settings), accommodationClosed: true });
      const applicant = await Registration.findOne({ _id: req.participantId, ...activeAccounts }).select('degree gender');
      if (isSchoolStudent(applicant)) return res.status(400).json({ message: schoolAccommodationMessage });
    }
    const mime = req.file?.mimetype;
    if (!validCollegeId(req.file)) return res.status(400).json({ message: 'Upload your College ID Card as a PDF, JPG, PNG or WebP up to 2 MB.' });
    const eligible = { _id: req.participantId, ...activeAccounts, paymentStatus: { $ne: 'paid' }, collegeIdMime: { $exists: false } };
    if (!await Registration.exists(eligible)) return res.status(409).json({ message: 'Payment details have already been saved.' });
    let document;
    try {
      document = await uploadPrivateDocument(req.file);
    } catch {
      return res.status(503).json({ message: 'College ID storage is unavailable. Try again shortly.' });
    }
    const wantsAccommodation = accommodationRequested === 'yes';
    const session = await Registration.startSession();
    let user;
    try {
      await session.withTransaction(async () => {
        const before = await Registration.findOneAndUpdate({
          ...eligible
        }, { $set: {
          accommodationRequested: wantsAccommodation,
          // Unpaid room requests get their own status and are not counted; the check runs when the student pays.
          accommodationStatus: wantsAccommodation ? 'awaiting_payment' : 'not_requested',
          ...(!wantsAccommodation && { accommodationCapacityReserved: false }),
          collegeIdDoc: { publicId: document.publicId, cloud: document.cloud, format: document.format },
          collegeIdMime: mime
        } }, { session });
        if (before?.accommodationCapacityReserved && !wantsAccommodation) {
          await releaseAccommodation(before, session);
        }
        user = before && await Registration.findById(before._id).session(session);
      });
    } finally {
      await session.endSession();
    }
    if (!user) return res.status(409).json({ message: 'Payment details have already been saved. Refresh to continue.' });
    res.json({ user: publicUser(user) });
  } catch (error) {
    next(error);
  }
});

// Once the payment details are saved (before or after paying), students can change their accommodation answer and
// replace their College ID Card. A paid student asking for a room gets Pending if a place is free, otherwise
// Waitlisted. Allotted or cancelled requests can be changed only by the organisers.
router.post('/me/details', requireParticipant, (req, res, next) => {
  collegeIdUpload(req, res, error => {
    if (error) return res.status(400).json({ message: 'Upload one PDF, JPG, PNG or WebP file up to 2 MB.' });
    next();
  });
}, async (req, res, next) => {
  try {
    const answer = req.body?.accommodationRequested;
    if (answer !== undefined && !['yes', 'no'].includes(answer)) return res.status(400).json({ message: 'Select Yes or No for accommodation.' });
    if (answer === undefined && !req.file) return res.status(400).json({ message: 'Change your accommodation answer or choose a new ID card file.' });
    if (req.file && !validCollegeId(req.file)) return res.status(400).json({ message: 'Upload your College ID Card as a PDF, JPG, PNG or WebP up to 2 MB.' });
    const user = await Registration.findOne({ _id: req.participantId, ...activeAccounts });
    if (!user) return res.status(404).json({ message: 'Account not found.' });
    // Students marked paid without an ID card on file (for example cash payments) can add one here.
    if (!user.collegeIdMime && user.paymentStatus !== 'paid') return res.status(409).json({ message: 'Save your accommodation answer and ID card first.' });
    if (!user.collegeIdMime && !req.file) return res.status(400).json({ message: 'Upload your College ID Card to continue.' });
    const wants = answer === undefined ? !!user.accommodationRequested : answer === 'yes';
    const changing = wants !== !!user.accommodationRequested;
    if (changing && ['allotted', 'cancelled'].includes(user.accommodationStatus)) {
      return res.status(409).json({ message: 'Your accommodation has already been decided. Contact the organisers to change it.' });
    }
    if (changing && wants && isSchoolStudent(user)) return res.status(400).json({ message: schoolAccommodationMessage });
    if (changing && wants) {
      const settings = await config();
      if (settings.accommodationClosed) return res.status(400).json({ message: accommodationClosedText(settings), accommodationClosed: true });
    }
    let document;
    if (req.file) {
      try {
        document = await uploadPrivateDocument(req.file);
      } catch {
        return res.status(503).json({ message: 'College ID storage is unavailable. Try again shortly.' });
      }
    }
    const oldDoc = document && user.collegeIdDoc?.publicId ? { publicId: user.collegeIdDoc.publicId, cloud: user.collegeIdDoc.cloud } : null;
    const heldPlace = user.paymentStatus === 'paid' && user.accommodationStatus === 'pending';
    if (changing && wants) {
      let status = 'awaiting_payment';
      if (user.paymentStatus === 'paid') {
        const key = genderCapacityKey(user);
        const counter = key && await CapacityCounter.findOne({ key }).lean();
        status = counter && await paidHeldFor(key, user._id) >= (counter.cap || 0) ? 'waitlisted' : 'pending';
      }
      user.accommodationRequested = true;
      user.accommodationStatus = status;
    } else if (changing) {
      if (user.accommodationCapacityReserved) {
        await releaseAccommodation(user);
        user.accommodationCapacityReserved = false;
        user.accommodationCapacityKeys = undefined;
      }
      user.accommodationRequested = false;
      user.accommodationStatus = 'not_requested';
      user.accommodationLocation = '';
      user.accommodationCancelReason = undefined;
    }
    if (document) {
      user.collegeIdDoc = { publicId: document.publicId, cloud: document.cloud, format: document.format };
      user.collegeIdMime = req.file.mimetype;
      user.collegeIdFile = undefined;
    }
    await user.save();
    if (changing && !wants && heldPlace) await promoteWaitlisted();
    if (oldDoc) deletePrivateDocument(oldDoc).catch(error => console.error('Could not delete the old ID card:', error.message));
    const parts = [];
    if (changing) parts.push(wants ? (user.accommodationStatus === 'waitlisted' ? 'Accommodation requested. Rooms are currently full, so you are on the waitlist.' : 'Accommodation requested.') : 'Accommodation request withdrawn.');
    if (document) parts.push('ID card updated.');
    res.json({ message: parts.join(' ') || 'No changes made.', user: publicUser(user) });
  } catch (error) {
    next(error);
  }
});

router.post('/payment/order', requireParticipant, async (req, res) => {
  try {
    // Admins can pause new payments; payments already in progress can still be verified.
    const settings = await config();
    if (settings.paymentsPaused) return res.status(503).json({ message: paymentsPausedText(settings), paymentsPaused: true });
    const user = await Registration.findOne({ _id: req.participantId, ...activeAccounts });
    if (!user) return res.status(404).json({ message: 'Participant account not found.' });
    if (user.paymentStatus === 'paid') return res.status(409).json({ message: 'Payment is already completed.' });
    if (user.lateRazorpayPayments?.length) {
      return res.status(409).json({ message: 'Contact the event team to review your earlier payment before paying again.' });
    }
    if (!user.collegeIdMime) {
      return res.status(400).json({ message: 'Choose your accommodation preference and upload your College ID Card before payment.' });
    }
    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret) return res.status(503).json({ message: 'Razorpay is not configured.' });

    const fee = registrationFee();
    const needsOrder = !user.razorpayOrderId || user.amount !== fee;
    let payment = user;
    if (needsOrder || (user.accommodationRequested && !user.accommodationCapacityReserved)) {
      let order;
      if (needsOrder) {
        const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
        if (user.razorpayOrderId && !await canReplaceOrder(razorpay, user.razorpayOrderId)) {
          return res.status(409).json({ message: 'An earlier Razorpay payment is pending or recorded. Contact the event team to review it before paying again.' });
        }
        order = await razorpay.orders.create({
          amount: fee * 100, currency: 'INR',
          receipt: `${user.registrationId}-${crypto.randomBytes(6).toString('hex')}`,
          notes: { registrationId: user.registrationId }
        });
      }
      await config();
      const session = await Registration.startSession();
      try {
        await session.withTransaction(async () => {
          payment = await Registration.findOne({ _id: user._id, ...activeAccounts }).session(session);
          if (!payment || payment.paymentStatus === 'paid' || payment.lateRazorpayPayments?.length) return;
          // A room request waits as 'pending'; a room is only taken from the male/female limit when an admin allots it.
          if (payment.accommodationRequested && !payment.accommodationCapacityReserved && !['allotted', 'waitlisted', 'cancelled'].includes(payment.accommodationStatus)) {
            payment.accommodationStatus = 'awaiting_payment';
          }
          if (order && payment.razorpayOrderId === user.razorpayOrderId && (!payment.razorpayOrderId || payment.amount !== fee)) {
            if (payment.razorpayOrderId) payment.replacedRazorpayOrders.addToSet(payment.razorpayOrderId);
            payment.razorpayOrderId = order.id;
            payment.paymentStatus = 'created';
            payment.amount = fee;
          }
          await payment.save({ session });
        });
      } finally {
        await session.endSession();
      }
    }

    if (!payment || payment.paymentStatus === 'paid' || payment.lateRazorpayPayments?.length) {
      return res.status(409).json({ message: 'This account can no longer start a payment. Refresh the dashboard.' });
    }
    if (!payment.razorpayOrderId || payment.amount !== fee) {
      return res.status(409).json({ message: 'The registration fee changed. Try checkout again.' });
    }
    res.json({
      orderId: payment.razorpayOrderId, amount: payment.amount * 100, currency: 'INR',
      keyId, registrationId: payment.registrationId
    });
  } catch (error) {
    console.error('Could not create payment order:', error.message);
    res.status(502).json({ message: 'Could not create payment order.' });
  }
});
router.post('/payment/verify', requireParticipant, async (req, res, next) => {
  try {
    const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = req.body || {};
    if (!orderId || !paymentId || !signature || !process.env.RAZORPAY_KEY_SECRET) {
      return res.status(400).json({ message: 'Payment details are incomplete.' });
    }
    const expected = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(`${orderId}|${paymentId}`).digest('hex');
    const received = Buffer.from(String(signature));
    if (Buffer.byteLength(expected) !== received.length || !crypto.timingSafeEqual(Buffer.from(expected), received)) {
      return res.status(400).json({ message: 'Payment signature verification failed.' });
    }
    const order = { _id: req.participantId, ...activeAccounts, razorpayOrderId: orderId };
    const user = await Registration.findOneAndUpdate(
      { ...order, paymentStatus: { $ne: 'paid' }, amount: registrationFee() },
      { $set: {
        razorpayPaymentId: paymentId, razorpaySignature: signature, paymentStatus: 'paid',
        paymentMethod: 'razorpay', paidAt: new Date(), receiptNumber: `GV27-R-${Date.now().toString().slice(-8)}`
      } }, { new: true }
    );
    if (user) {
      await settleAccommodationOnPayment(user._id);
      const fresh = await Registration.findById(user._id);
      return res.json({ message: 'Payment verified successfully.', user: publicUser(fresh || user) });
    }

    const previous = await Registration.findOne(order);
    if (previous?.razorpayPaymentId === paymentId) return res.json({ user: publicUser(previous) });
    if (previous?.paymentMethod === 'cash') {
      await Registration.updateOne({ ...order, paymentMethod: 'cash' }, { $addToSet: { lateRazorpayPayments: paymentId } });
      return res.status(409).json({ message: 'Cash is already recorded for this account. Contact the event team about this online payment.' });
    }
    const outdatedOrder = await Registration.updateOne({
      _id: req.participantId, ...activeAccounts,
      $or: [{ replacedRazorpayOrders: orderId }, { razorpayOrderId: orderId, amount: { $ne: registrationFee() } }]
    }, { $addToSet: { lateRazorpayPayments: paymentId } });
    if (outdatedOrder.matchedCount) {
      return res.status(409).json({ message: 'This payment was made against an earlier fee. Contact the event team to reconcile it.' });
    }
    res.status(400).json({ message: 'Payment order mismatch.' });
  } catch (error) {
    next(error);
  }
});
router.get('/receipt/room', requireParticipant, async (req, res) => {
  const r = await Registration.findById(req.participantId);
  if (!r || r.extraRoom?.status !== 'paid') return res.status(404).json({ message: 'A room receipt is available after the room payment.' });
  const doc = new PDFDocument({ size: 'A4', margin: 54 });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${r.extraRoom.receiptNumber}.pdf"`);
  doc.pipe(res);
  doc.fontSize(22).fillColor('#17365d').text('Genvision 2027', { align: 'center' });
  doc.moveDown(.4); doc.fontSize(12).fillColor('#333').text('ACCOMMODATION PAYMENT RECEIPT', { align: 'center' }); doc.moveDown(2);
  [['Receipt No.', r.extraRoom.receiptNumber], ['Registration ID', r.registrationId], ['Participant', r.name], ['Email', r.email], ['College', r.institute],
   ['For', 'Accommodation (extra room), 8 Jan 2027 evening to 11 Jan 2027 morning'], ['Amount', `INR ${r.extraRoom.amount} (INR ${EXTRA_ROOM_BASE} + INR ${r.extraRoom.amount - EXTRA_ROOM_BASE} payment charges)`],
   ['Payment method', 'Razorpay'], ['Payment ID', r.extraRoom.paymentId], ['Paid on', r.extraRoom.paidAt?.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) || '']]
    .forEach(([k, v]) => { doc.font('Helvetica-Bold').text(k, { continued: true, width: 150 }); doc.font('Helvetica').text(String(v || '')); doc.moveDown(.7); });
  doc.moveDown(2); doc.fontSize(10).text('The accommodation payment is non-refundable.'); doc.moveDown(.4);
  doc.text('This is a computer-generated receipt for Genvision 2027, IIT Bombay.'); doc.end();
});
// ---- Extra room: pay ₹663 to confirm a room, or say no ----
const razorpayClient = () => new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET });
const roomReceipt = () => `GV27-A-${Date.now().toString().slice(-8)}`;
// Marks the room paid and confirmed (status Allotted; Hospitality adds the hostel and room later). Only once.
async function confirmExtraRoom(id, orderId, paymentId, signature) {
  return Registration.findOneAndUpdate(
    { _id: id, ...activeAccounts, 'extraRoom.orderId': orderId, 'extraRoom.status': 'created' },
    { $set: { 'extraRoom.status': 'paid', 'extraRoom.paymentId': paymentId, 'extraRoom.signature': signature || '', 'extraRoom.paidAt': new Date(),
      'extraRoom.receiptNumber': roomReceipt(), accommodationStatus: 'allotted', accommodationRequested: true }, $unset: { accommodationCancelReason: '' } },
    { new: true }
  );
}
router.post('/accommodation/extra-room/order', requireParticipant, async (req, res) => {
  try {
    if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) return res.status(503).json({ message: 'Razorpay is not configured.' });
    let r = await Registration.findOne({ _id: req.participantId, ...activeAccounts });
    if (!r) return res.status(404).json({ message: 'Account not found.' });
    if (r.extraRoom?.status === 'paid') return res.status(409).json({ message: 'Your room is already paid for.' });
    if (!canBuyExtraRoom(r)) return res.status(403).json({ message: 'This offer is not available for your account.' });
    if (!extraRoomOpen()) return res.status(403).json({ message: 'The last date to pay for a room has passed.' });
    const razorpay = razorpayClient();
    // An earlier order may already have been paid (for example, the window closed before we heard back).
    if (r.extraRoom?.orderId) {
      const [order, payments] = await fetchOrderWithPayments(razorpay, r.extraRoom.orderId);
      const captured = payments.items?.find(p => p.status === 'captured');
      if (captured) {
        const done = await confirmExtraRoom(r._id, r.extraRoom.orderId, captured.id, '');
        return res.status(409).json({ message: 'Your earlier payment has been received and your room is confirmed.', user: publicUser(done || r) });
      }
      if (order.amount === EXTRA_ROOM_FEE * 100 && order.status !== 'paid' && !payments.items?.some(p => ['authorized', 'created'].includes(p.status))) {
        return res.json({ orderId: order.id, amount: order.amount, currency: 'INR', keyId: process.env.RAZORPAY_KEY_ID });
      }
      if (payments.items?.some(p => p.status === 'authorized')) return res.status(409).json({ message: 'An earlier room payment is still being processed. Please try again in a few minutes.' });
    }
    const order = await razorpay.orders.create({
      amount: EXTRA_ROOM_FEE * 100, currency: 'INR',
      receipt: `${r.registrationId}-room-${crypto.randomBytes(4).toString('hex')}`,
      notes: { registrationId: r.registrationId, purpose: 'extra-room' }
    });
    r = await Registration.findOneAndUpdate({ _id: r._id, 'extraRoom.status': { $ne: 'paid' } },
      { $set: { 'extraRoom.status': 'created', 'extraRoom.amount': EXTRA_ROOM_FEE, 'extraRoom.orderId': order.id } }, { new: true });
    if (!r) return res.status(409).json({ message: 'Your room is already paid for.' });
    res.json({ orderId: order.id, amount: order.amount, currency: 'INR', keyId: process.env.RAZORPAY_KEY_ID });
  } catch (error) {
    console.error('Could not create room payment order:', error.message);
    res.status(502).json({ message: 'Could not start the room payment. Please try again.' });
  }
});
router.post('/accommodation/extra-room/verify', requireParticipant, async (req, res, next) => {
  try {
    const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = req.body || {};
    if (!orderId || !paymentId || !signature || !process.env.RAZORPAY_KEY_SECRET) return res.status(400).json({ message: 'Payment details are incomplete.' });
    const expected = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET).update(`${orderId}|${paymentId}`).digest('hex');
    const received = Buffer.from(String(signature));
    if (Buffer.byteLength(expected) !== received.length || !crypto.timingSafeEqual(Buffer.from(expected), received)) {
      return res.status(400).json({ message: 'Payment signature verification failed.' });
    }
    const done = await confirmExtraRoom(req.participantId, orderId, paymentId, signature);
    if (done) return res.json({ message: 'Room confirmed.', user: publicUser(done) });
    const r = await Registration.findById(req.participantId);
    if (r?.extraRoom?.paymentId === paymentId) return res.json({ user: publicUser(r) });
    res.status(400).json({ message: 'Payment order mismatch. Contact the event team.' });
  } catch (error) {
    next(error);
  }
});
router.post('/accommodation/extra-room/decline', requireParticipant, async (req, res, next) => {
  try {
    const r = await Registration.findOne({ _id: req.participantId, ...activeAccounts });
    if (!canBuyExtraRoom(r)) return res.status(403).json({ message: 'This offer is not available for your account.' });
    if (r.extraRoom?.status === 'created') {
      const [, payments] = await fetchOrderWithPayments(razorpayClient(), r.extraRoom.orderId);
      if (payments.items?.some(p => ['captured', 'authorized'].includes(p.status))) return res.status(409).json({ message: 'A room payment was already made. Refresh the page.' });
    }
    const done = await Registration.findOneAndUpdate({ _id: r._id, 'extraRoom.status': { $ne: 'paid' } },
      { $set: { 'extraRoom.status': 'declined', 'extraRoom.declinedAt': new Date(), accommodationStatus: 'cancelled',
        accommodationCancelReason: 'You chose not to take a paid room.' } }, { new: true });
    if (!done) return res.status(409).json({ message: 'Your room is already paid for.' });
    void promoteWaitlisted();
    res.json({ user: publicUser(done) });
  } catch (error) {
    next(error);
  }
});
router.get('/receipt',requireParticipant,async(req,res)=>{const r=await Registration.findById(req.participantId);if(!r||r.paymentStatus!=='paid')return res.status(404).json({message:'A receipt is available after successful payment.'});const doc=new PDFDocument({size:'A4',margin:54});res.setHeader('Content-Type','application/pdf');res.setHeader('Content-Disposition',`attachment; filename="${r.receiptNumber}.pdf"`);doc.pipe(res);doc.fontSize(22).fillColor('#17365d').text('Genvision 2027',{align:'center'});doc.moveDown(.4);doc.fontSize(12).fillColor('#333').text('PAYMENT RECEIPT',{align:'center'});doc.moveDown(2);[['Receipt No.',r.receiptNumber],['Registration ID',r.registrationId],['Participant',r.name],['Email',r.email],['College',r.institute],['Amount',`INR ${r.amount}`],['Payment method',r.paymentMethod==='cash'?'Cash (confirmed by admin)':'Razorpay'],['Payment ID',r.razorpayPaymentId],['Paid on',r.paidAt?.toLocaleString('en-IN')||'']].forEach(([k,v])=>{doc.font('Helvetica-Bold').text(k,{continued:true,width:150});doc.font('Helvetica').text(String(v||''));doc.moveDown(.7)});doc.moveDown(2);doc.fontSize(10).text('The registration fee is non-refundable.');doc.moveDown(.4);doc.text('This is a computer-generated receipt for Genvision 2027, IIT Bombay.');doc.end();});
router.post('/events/register', requireParticipant, async (req, res, next) => {
  try {
    await config();
    await SiteContent.updateOne({ key: 'main' }, { $setOnInsert: { content: siteDefaults } }, { upsert: true })
      .catch(error => { if (error.code !== 11000) throw error; });
    const session = await Registration.startSession();
    let result;
    try {
      result = await session.withTransaction(async () => {
        const website = await SiteContent.findOneAndUpdate(
          { key: 'main' }, { $inc: { eventRevision: 1 } }, { session, timestamps: false }
        ).lean();
        const c = await PortalConfig.findOne({ key: 'main' }).session(session);
        const event = (await siteEvents(c, website)).find(e => e.active && (e.id === req.body?.eventId || e.name === req.body?.eventName));
        if (!event) return { status: 400, message: 'This event is not open for registration right now.' };
        const applicant = await Registration.findOne({ _id: req.participantId, ...activeAccounts }).select('degree events').session(session).lean();
        if (event.closed && !applicant?.events?.includes(event.id)) return { status: 403, message: `Registration for ${event.name} is closed.` };
        if (!isEligible(event.eligibility, applicant?.degree)) return { status: 403, message: notEligibleMessage(event, applicant?.degree) };
        // Joining an existing team uses no new place when the event counts entries (the team already holds one).
        const joiningTeam = event.seatMode === 'entries' && req.body?.mode === 'join';
        if (event.seats && !joiningTeam && !applicant?.events?.includes(event.id) && await eventSeatsUsed(event, session) >= event.seats) {
          return { status: 409, message: eventFullMessage(event), eventFull: true };
        }
        // Events with sign-up questions: answers are required (except when asking to join an existing team).
        const checked = event.questionnaire?.length && req.body?.mode !== 'join' ? checkAnswers(event, req.body?.answers) : null;
        if (checked?.error) return { status: 400, message: checked.error };
        // Team entries: one member creates the team and chooses its size; the others join it by name.
        // Team names are unique per event, so two groups can never be merged by picking the same name.
        let team = null;
        const mode = req.body?.mode;
        if (mode === 'create' || mode === 'join') {
          if (event.maxGroupSize < 2) return { status: 400, message: `${event.name} is for individual participants only.` };
          const teamName = String(req.body?.teamName || '').trim().replace(/\s+/g, ' ');
          if (!teamName || teamName.length > 100) return { status: 400, message: 'Enter a team name of up to 100 characters.' };
          const teamKey = normalizeTeam(teamName);
          const existing = await Registration.find({
            _id: { $ne: req.participantId }, ...activeAccounts, events: event.id,
            eventTeams: { $elemMatch: { eventId: event.id, teamKey, status: { $ne: 'pending' } } }
          }).select('eventTeams').session(session).lean();
          const entries = existing.map(person => person.eventTeams.find(entry => entry.eventId === event.id && entry.teamKey === teamKey)).filter(Boolean);
          if (mode === 'create') {
            if (existing.length) {
              return { status: 409, message: `A team called "${teamName}" already exists for ${event.name}. Choose a different name, or pick "Join a team" if it is your team.` };
            }
            const smallest = Math.max(2, event.minGroupSize);
            const size = Number.parseInt(req.body?.teamSize, 10);
            if (!(size >= smallest && size <= event.maxGroupSize)) {
              return { status: 400, message: `Choose a team size between ${smallest} and ${event.maxGroupSize}.` };
            }
            team = { eventId: event.id, teamName, teamKey, teamSize: size, role: 'leader', status: 'approved' };
          } else {
            if (!existing.length) {
              return { status: 404, message: `No team called "${teamName}" has been created for ${event.name} yet. Check the exact name with the member who created it.` };
            }
            const size = entries.map(entry => entry.teamSize).find(Boolean) || event.maxGroupSize;
            if (existing.length >= size) return { status: 409, message: `Team "${entries[0]?.teamName || teamName}" is already full (${size} members).` };
            // A join is only a request: the participant is registered once the team creator accepts it.
            team = { eventId: event.id, teamName: entries[0]?.teamName || teamName, teamKey, teamSize: size, role: 'member', status: 'pending' };
          }
        }
        // Individual entry is always allowed; for team-only events the organisers pair solo participants into teams.
        let user = await Registration.findOneAndUpdate(
          { _id: req.participantId, ...activeAccounts, paymentStatus: 'paid' },
          team?.status === 'pending'
            ? { $pull: { events: event.id, eventTeams: { eventId: event.id } } }
            : { $addToSet: { events: event.id }, $pull: { eventTeams: { eventId: event.id }, eventAnswers: { eventId: event.id } } },
          { new: true, session }
        );
        if (user && team) user = await Registration.findByIdAndUpdate(user._id, { $push: { eventTeams: team } }, { new: true, session });
        if (user && checked?.answers) {
          user = await Registration.findByIdAndUpdate(user._id, { $push: { eventAnswers: { eventId: event.id, answers: checked.answers, submittedAt: new Date() } } }, { new: true, session });
        }
        return user
          ? { events: user.events, eventTeams: user.eventTeams || [], eventAnswers: user.eventAnswers || [] }
          : { status: 403, message: 'Payment is required before registering for any event.' };
      });
    } finally {
      await session.endSession();
    }
    if (result.status) return res.status(result.status).json({ message: result.message });
    res.json({ ...result, eventTeams: await teamProgress(result) });
  } catch (error) {
    next(error);
  }
});

// The team creator accepts or declines a pending join request.
// Lab visit: a registered student ranks every lab (saved with their sign-up answers, so admin exports show it).
router.post('/events/lab-preferences', requireParticipant, async (req, res, next) => {
  try {
    const event = (await siteEvents()).find(e => e.id === req.body?.eventId);
    if (!event?.labChoices?.length) return res.status(400).json({ message: 'This event has no labs to choose from.' });
    const user = await Registration.findOne({ _id: req.participantId, ...activeAccounts }).select('events eventAnswers').lean();
    if (!user) return res.status(404).json({ message: 'Account not found.' });
    if (!user.events?.includes(event.id)) return res.status(403).json({ message: `Register for ${event.name} first.` });
    const closesAt = preferenceDeadlineAt(event.preferenceDeadline);
    if (closesAt && Date.now() > closesAt.getTime()) return res.status(403).json({ message: 'Lab preferences are closed.' });
    const names = event.labChoices.map(l => l.name);
    const ranking = Array.isArray(req.body?.ranking) ? req.body.ranking.map(x => String(x || '').trim()) : [];
    if (ranking.length !== names.length || new Set(ranking).size !== names.length || ranking.some(x => !names.includes(x))) {
      return res.status(400).json({ message: `Please rank all ${names.length} labs, each once.` });
    }
    const answer = ranking.map((name, i) => `${i + 1}) ${name}`).join(' | ');
    const prev = (user.eventAnswers || []).find(a => a.eventId === event.id);
    const answers = [...(prev?.answers || []).filter(a => a.question !== LAB_PREFS_QUESTION), { question: LAB_PREFS_QUESTION, answer }];
    const updated = prev
      ? await Registration.findOneAndUpdate({ _id: req.participantId, 'eventAnswers.eventId': event.id }, { $set: { 'eventAnswers.$.answers': answers, 'eventAnswers.$.submittedAt': new Date() } }, { new: true })
      : await Registration.findByIdAndUpdate(req.participantId, { $push: { eventAnswers: { eventId: event.id, answers, submittedAt: new Date() } } }, { new: true });
    res.json({ eventAnswers: (updated.eventAnswers || []).map(({ eventId, answers, submittedAt }) => ({ eventId, answers, submittedAt })) });
  } catch (error) {
    next(error);
  }
});

router.post('/events/team-requests', requireParticipant, async (req, res, next) => {
  try {
    const { eventId, participantId, action } = req.body || {};
    if (typeof eventId !== 'string' || !/^[a-f0-9]{24}$/i.test(String(participantId)) || !['approve', 'decline'].includes(action)) {
      return res.status(400).json({ message: 'Invalid join request.' });
    }
    const session = await Registration.startSession();
    let result;
    try {
      result = await session.withTransaction(async () => {
        // Same lock as event registration, so accepting can't overfill a team.
        const website = await SiteContent.findOneAndUpdate({ key: 'main' }, { $inc: { eventRevision: 1 } }, { session, timestamps: false }).lean();
        const event = (await siteEvents(null, website)).find(e => e.id === eventId);
        const me = await Registration.findOne({ _id: req.participantId, ...activeAccounts, events: eventId }).session(session);
        const mine = me?.eventTeams?.find(entry => entry.eventId === eventId && entry.status !== 'pending');
        if (!mine) return { status: 403, message: 'Only members of this team can answer its join requests.' };
        if (mine.role !== 'leader') {
          const leader = await Registration.exists({
            ...activeAccounts, events: eventId,
            eventTeams: { $elemMatch: { eventId, teamKey: mine.teamKey, role: 'leader', status: { $ne: 'pending' } } }
          }).session(session);
          if (leader) return { status: 403, message: 'Only the member who created the team can answer join requests.' };
        }
        const pendingFilter = { eventTeams: { $elemMatch: { eventId, teamKey: mine.teamKey, status: 'pending' } } };
        const target = await Registration.findOne({ _id: participantId, ...activeAccounts, ...pendingFilter }).session(session);
        if (!target) return { status: 404, message: 'This join request is no longer pending.' };
        if (action === 'decline') {
          await Registration.updateOne({ _id: target._id }, { $pull: { eventTeams: { eventId } } }, { session });
          return { ok: true };
        }
        if (event && !isEligible(event.eligibility, target.degree)) {
          return { status: 409, message: `${target.name} is not eligible for ${event.name} (open to ${event.eligibility} students only).` };
        }
        if (target.paymentStatus !== 'paid') return { status: 409, message: `${target.name} has not completed payment yet.` };
        if (event?.seats && event.seatMode !== 'entries' && await eventSeatsUsed(event, session) >= event.seats) return { status: 409, message: eventFullMessage(event) };
        const size = mine.teamSize || 20;
        const count = await Registration.countDocuments(approvedTeam(eventId, mine.teamKey)).session(session);
        if (count >= size) return { status: 409, message: `Your team is already full (${size} members).` };
        await Registration.updateOne(
          { _id: target._id, ...pendingFilter },
          { $set: { 'eventTeams.$.status': 'approved' }, $addToSet: { events: eventId } }, { session }
        );
        return { ok: true };
      });
    } finally {
      await session.endSession();
    }
    if (result.status) return res.status(result.status).json({ message: result.message });
    const me = await Registration.findById(req.participantId);
    res.json({ events: me.events, eventTeams: await teamProgress(me) });
  } catch (error) {
    next(error);
  }
});

router.delete('/events/register', requireParticipant, async (req, res, next) => {
  try {
    const { eventId } = req.body || {};
    if (typeof eventId !== 'string' || !eventId.trim()) return res.status(400).json({ message: 'Select an event.' });
    const user = await Registration.findOneAndUpdate(
      { _id: req.participantId, ...activeAccounts }, { $pull: { events: eventId, eventTeams: { eventId }, eventAnswers: { eventId } } }, { new: true }
    );
    if (!user) return res.status(404).json({ message: 'Participant account not found.' });
    res.json({ events: user.events, eventTeams: await teamProgress(user), eventAnswers: user.eventAnswers || [] });
  } catch (error) {
    next(error);
  }
});

router.get('/admin/config',requireAdmin,async(_req,res)=>{const c=await config();res.json({...c.toObject(),events:await siteEvents(c)});});
router.put('/admin/config',requireAdmin,async(req,res)=>{const body=req.body||{};if(body.fee!==undefined&&Number(body.fee)!==registrationFee())return res.status(400).json({message:'The registration fee is fixed at ₹510 (₹500 + ₹10 platform charges).'});const c=await config();for(const k of ['overallAccommodationCap','otherCap','colleges','formFields'])if(body[k]!==undefined)c[k]=body[k];c.fee=registrationFee();await c.save();await CapacityCounter.updateOne({key:'overall'},{$set:{cap:c.overallAccommodationCap}},{upsert:true});await CapacityCounter.updateOne({key:'other'},{$set:{cap:c.otherCap}},{upsert:true});for(const x of c.colleges)await CapacityCounter.updateOne({key:`college:${x.key}`},{$set:{cap:x.cap}},{upsert:true});res.json({...c.toObject(),events:await siteEvents(c)});});
router.get('/admin/participants',requireAdmin,async(_req,res)=>{const rows=await Registration.find(activeAccounts).select('-passwordHash -razorpaySignature -collegeIdDoc -governmentIdDoc').sort({createdAt:-1}).lean();res.json(rows)});
async function updatePayment(req, res, next) {
  try {
    const { status, method = 'cash' } = req.body || {};
    if (!['paid', 'unpaid', 'failed'].includes(status)) return res.status(400).json({ message: 'Invalid payment status.' });
    if (!['cash', 'razorpay'].includes(method) || (method === 'razorpay' && status !== 'paid')) {
      return res.status(400).json({ message: 'Invalid payment method for this status.' });
    }
    const user = await Registration.findOne({ _id: req.params.id, ...activeAccounts });
    if (!user) return res.status(404).json({ message: 'Participant not found.' });
    if (user.razorpayPaymentId || user.lateRazorpayPayments?.length) {
      return res.status(409).json({ message: 'An online payment needs to be reconciled in Razorpay before changing this record.' });
    }

    const filter = {
      _id: user._id, ...activeAccounts, paymentStatus: user.paymentStatus,
      razorpayOrderId: user.razorpayOrderId ?? { $exists: false },
      razorpayPaymentId: { $exists: false }, 'lateRazorpayPayments.0': { $exists: false }
    };
    let update;
    if (status === 'paid') {
      if (user.paymentStatus === 'paid') return res.status(409).json({ message: 'Payment is already recorded.' });
      if (method === 'razorpay' && !user.razorpayOrderId) {
        return res.status(409).json({ message: 'This registration has no Razorpay order.' });
      }
      const amount = method === 'razorpay' ? user.amount : registrationFee();
      const payment = { paymentStatus: 'paid', paymentMethod: method, amount, paidAt: new Date(), receiptNumber: `GV27-C-${user.registrationId}` };
      if (user.razorpayOrderId) {
        try {
          const razorpay = new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET });
          if (method === 'razorpay') {
            const [order, payments] = await fetchOrderWithPayments(razorpay, user.razorpayOrderId);
            if (order.status !== 'paid') {
              return res.status(409).json({ message: 'Razorpay has yet to capture payment for this order. Check its status in Razorpay and retry once it is captured.' });
            }
            const captured = payments.items?.filter(item =>
              item.id && item.order_id === user.razorpayOrderId && item.status === 'captured'
              && item.currency === 'INR' && item.amount === amount * 100 && item.amount_refunded === 0
            );
            if (order.currency !== 'INR' || order.amount !== amount * 100 || order.amount_paid !== amount * 100 || captured?.length !== 1) {
              return res.status(409).json({ message: 'Razorpay did not return a single captured payment matching the full registration amount. Review the order and any refunds in Razorpay.' });
            }
            filter.amount = amount;
            payment.razorpayPaymentId = captured[0].id;
            payment.receiptNumber = `GV27-R-${user.registrationId}`;
          } else if (!await canReplaceOrder(razorpay, user.razorpayOrderId)) {
            return res.status(409).json({ message: 'This Razorpay order has a payment or pending transaction. Use Confirm Razorpay payment to check whether it was captured.' });
          }
        } catch (error) {
          console.error('Razorpay order check failed:', error.message);
          return res.status(502).json({ message: 'Could not check this order with Razorpay. Try again.' });
        }
      }
      update = { $set: payment };
    } else {
      if (user.paymentStatus === 'created') {
        return res.status(409).json({ message: 'Check the Razorpay order before changing its status.' });
      }
      if (['pending', 'waitlisted', 'allotted'].includes(user.accommodationStatus) || user.accommodationCapacityReserved) {
        return res.status(409).json({ message: 'Cancel the accommodation request before changing payment to unpaid or failed.' });
      }
      filter.accommodationStatus = { $nin: ['pending', 'waitlisted', 'allotted'] };
      filter.accommodationCapacityReserved = { $ne: true };
      update = { $set: { paymentStatus: status }, $unset: { paymentMethod: '', paidAt: '', receiptNumber: '' } };
    }
    const updated = await Registration.findOneAndUpdate(filter, update, { new: true })
      .select('paymentStatus paymentMethod amount paidAt receiptNumber razorpayOrderId razorpayPaymentId');
    if (!updated) return res.status(409).json({ message: 'Payment changed while you were editing. Reload and try again.' });
    if (status === 'paid') await settleAccommodationOnPayment(updated._id);
    const message = method === 'razorpay' ? 'Razorpay payment confirmed.' : status === 'paid' ? 'Cash payment recorded.' : `Payment marked ${status}.`;
    res.json({ message, participant: updated });
  } catch (error) {
    next(error);
  }
}
router.patch('/admin/participants/:id/payment', requireAdmin, updatePayment);
// Registration admin: confirm a pending Razorpay payment (e.g. the student closed the checkout window before
// the site could verify it). It is marked paid only if Razorpay shows one captured payment of the full fee.
router.post('/external/participants/:id/confirm-razorpay', requireBridge, (req, res, next) => {
  if (!/^[a-f0-9]{24}$/i.test(req.params.id)) return res.status(400).json({ message: 'Invalid participant ID.' });
  req.body = { status: 'paid', method: 'razorpay' };
  return updatePayment(req, res, next);
});
// Registration admin: confirm a room (₹663) payment when the student paid but the site never heard back
// (for example, they closed the window). It is marked paid only if Razorpay shows a captured payment of the full fee.
router.post('/external/participants/:id/confirm-room-payment', requireBridge, async (req, res, next) => {
  if (!/^[a-f0-9]{24}$/i.test(req.params.id)) return res.status(400).json({ message: 'Invalid participant ID.' });
  try {
    const r = await Registration.findOne({ _id: req.params.id, ...activeAccounts });
    if (!r) return res.status(404).json({ message: 'Participant not found.' });
    if (r.extraRoom?.status === 'paid') return res.status(409).json({ message: 'This room is already paid for.' });
    if (r.extraRoom?.status !== 'created' || !r.extraRoom?.orderId) return res.status(400).json({ message: 'This student has not started a room payment.' });
    if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) return res.status(503).json({ message: 'Razorpay is not configured.' });
    let order, payments;
    try { [order, payments] = await fetchOrderWithPayments(razorpayClient(), r.extraRoom.orderId); }
    catch (error) { console.error('Could not check room payment:', error.message); return res.status(502).json({ message: 'Could not reach Razorpay. Try again in a minute.' }); }
    const full = EXTRA_ROOM_FEE * 100;
    const captured = order.amount === full ? payments.items?.find(x => x.status === 'captured' && x.amount === full) : null;
    if (!captured) {
      if (payments.items?.some(x => x.status === 'authorized')) return res.status(409).json({ message: 'Razorpay is still processing this payment. Check again in a few minutes.' });
      return res.status(409).json({ message: 'Razorpay shows no completed room payment for this student, so nothing was changed.' });
    }
    const done = await confirmExtraRoom(r._id, r.extraRoom.orderId, captured.id, '');
    if (!done) return res.status(409).json({ message: 'This room payment was already confirmed.' });
    res.json({ message: 'Room payment confirmed.', paymentId: captured.id, receipt: done.extraRoom?.receiptNumber || '' });
  } catch (error) {
    next(error);
  }
});
// Lab visit planner (registration admin, Lab Visit role): the saved plan plus the lab list with floors.
// Internal only; nothing here is shown to students.
router.get('/external/lab-visit-plan', requireBridge, async (_req, res, next) => {
  try {
    const [doc, events] = await Promise.all([LabVisitPlan.findOne({ key: 'main' }).lean(), siteEvents()]);
    const lab = [...events.values()].find(e => Array.isArray(e.labChoices) && e.labChoices.length);
    res.json({ plan: doc?.plan || null, updatedAt: doc?.updatedAt || null, updatedBy: doc?.updatedBy || '',
      eventId: lab?.id || '', labs: lab?.labChoices || [] });
  } catch (error) {
    next(error);
  }
});
router.put('/external/lab-visit-plan', requireBridge, async (req, res, next) => {
  try {
    const plan = req.body?.plan;
    if (!plan || typeof plan !== 'object' || Array.isArray(plan)) return res.status(400).json({ message: 'Nothing to save.' });
    if (JSON.stringify(plan).length > 1_500_000) return res.status(413).json({ message: 'The plan is too large to save.' });
    const base = req.body?.baseUpdatedAt ? new Date(req.body.baseUpdatedAt) : null;
    const current = await LabVisitPlan.findOne({ key: 'main' }).lean();
    if (current?.updatedAt && base && +new Date(current.updatedAt) !== +base) {
      return res.status(409).json({ message: `Someone else saved the plan after you opened it${current.updatedBy ? ` (${current.updatedBy})` : ''}. Reload to see their changes.` });
    }
    const doc = await LabVisitPlan.findOneAndUpdate({ key: 'main' }, { $set: { plan, updatedBy: String(req.body?.by || '').slice(0, 120) } }, { upsert: true, new: true }).lean();
    res.json({ updatedAt: doc.updatedAt, updatedBy: doc.updatedBy });
  } catch (error) {
    next(error);
  }
});

async function deleteParticipant(req, res, next) {
  if (!/^[a-f0-9]{24}$/i.test(req.params.id)) return res.status(400).json({ message: 'Invalid participant ID.' });
  try {
    const session = await Registration.startSession();
    try {
      const deleted = await session.withTransaction(async () => {
        const user = await Registration.findOneAndUpdate(
          { _id: req.params.id, ...activeAccounts },
          {
            $set: { status: 'deleted', registrationId: `deleted-${req.params.id}`, events: [], accommodationCapacityReserved: false },
            $unset: {
              name: '', email: '', phone: '', whatsapp: '', gender: '', studyingInMumbai: '',
              institute: '', instituteAddress: '', district: '', degree: '', branch: '', teamName: '',
              passwordHash: '', collegeIdFile: '', collegeIdMime: '', collegeIdDoc: '', governmentIdDoc: '',
              customAnswers: '', teamNameKey: '', accommodationLocation: '', accommodationConsent: ''
            }
          },
          { session }
        );
        if (!user) return await Registration.exists({ _id: req.params.id, status: 'deleted' }).session(session);
        if (user.accommodationCapacityReserved) await releaseAccommodation(user, session);
        return true;
      });
      if (!deleted) return res.status(404).json({ message: 'Participant not found.' });
      await promoteWaitlisted();
      res.json({ message: 'Participant deleted from both sites.' });
    } finally {
      await session.endSession();
    }
  } catch (error) {
    next(error);
  }
}

router.delete('/admin/participants/:id', requireAdmin, deleteParticipant);
router.delete('/external/participants/:id', requireBridge, deleteParticipant);

router.get('/external/participants', requireBridge, async (_req, res, next) => {
  try {
    const [rows, events] = await Promise.all([
      Registration.find(activeAccounts)
        .select('registrationId name email phone whatsapp gender institute degree branch teamName teamNameKey customAnswers.participationType createdAt emailDeliveryStatus events eventTeams paymentStatus paymentMethod amount paidAt receiptNumber razorpayOrderId razorpayPaymentId accommodationRequested accommodationStatus accommodationLocation accommodationCancelReason collegeIdMime eventAnswers extraRoom.status extraRoom.amount extraRoom.paymentId extraRoom.paidAt extraRoom.receiptNumber extraRoom.declinedAt')
        .sort({ createdAt: -1 }).lean(),
      siteEvents()
    ]);
    const settings = await config();
    const genderCounters = await CapacityCounter.find({ key: { $in: ['gender:male', 'gender:female'] } }).lean();
    const counter = key => { const c = genderCounters.find(x => x.key === key); return { cap: c?.cap || 0, reserved: c?.reserved || 0 }; };
    res.json({
      events: Object.fromEntries(events.map(event => [event.id, event.name])),
      eventRules: Object.fromEntries(events.map(event => [event.id, { min: event.minGroupSize, max: event.maxGroupSize, active: event.active, seats: event.seats, seatMode: event.seatMode }])),
      accommodationCapacity: { male: counter('gender:male'), female: counter('gender:female') },
      payments: { paused: !!settings.paymentsPaused, message: settings.paymentsPausedMessage || '' },
      registrations: { paused: !!settings.registrationsPaused, message: settings.registrationsPausedMessage || '' },
      accommodationRequests: { closed: !!settings.accommodationClosed, message: settings.accommodationClosedMessage || '' },
      blockedContacts: settings.blockedContacts || [],
      participants: rows.map(row => ({
        _id: row._id, registrationId: row.registrationId, paymentStatus: row.paymentStatus,
        accommodation: { requested: !!row.accommodationRequested, status: row.accommodationStatus || 'not_requested', location: row.accommodationLocation || '', cancelReason: row.accommodationStatus === 'cancelled' ? (row.accommodationCancelReason || '') : '' },
        extraRoom: row.extraRoom?.status ? { status: row.extraRoom.status, amount: row.extraRoom.amount || null, paymentId: row.extraRoom.paymentId || '', paidAt: row.extraRoom.paidAt || null, receipt: row.extraRoom.receiptNumber || '', declinedAt: row.extraRoom.declinedAt || null } : null,
        collegeId: row.collegeIdMime ? { type: row.collegeIdMime } : null,
        payment: { method: row.paymentMethod || '', transactionId: row.razorpayPaymentId || '', orderId: row.razorpayOrderId || '', amount: row.amount || null, paidAt: row.paidAt || null, receipt: row.receiptNumber || '' },
        eventTeams: (row.eventTeams || []).map(({ eventId, teamName, teamKey, teamSize, role, status }) => ({ eventId, teamName, teamKey, teamSize, role, status })),
        eventAnswers: (row.eventAnswers || []).map(({ eventId, answers, submittedAt }) => ({ eventId, answers: (answers || []).map(({ question, answer }) => ({ question, answer })), submittedAt })),
        fullName: row.name, email: row.email, mobile: row.phone, whatsapp: row.whatsapp,
        gender: row.gender, college: row.institute, degree: row.degree, branch: row.branch,
        teamName: row.teamName, teamNameKey: row.teamNameKey || normalizeTeam(row.teamName),
        participationType: row.customAnswers?.participationType || (row.teamName ? 'group' : 'individual'),
        createdAt: row.createdAt, emailStatus: row.emailDeliveryStatus || '', events: row.events.filter(id => events.some(event => event.id === id))
      }))
    });
  } catch (error) {
    next(error);
  }
});

const sendCollegeId = async (req, res, next) => {
  try {
    const user = await Registration.findOne({ _id: req.params.id, ...activeAccounts }).select('+collegeIdFile');
    if (!user?.collegeIdDoc?.publicId && !user?.collegeIdFile) return res.status(404).json({ message: 'College ID Card not found.' });
    const extension = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[user.collegeIdMime];
    res.set('Cache-Control', 'no-store');
    const bytes = user.collegeIdFile || await readPrivateDocument(user.collegeIdDoc);
    const name = `college-id-${String(user.registrationId || 'participant').replace(/[^\w-]/g, '')}.${extension}`;
    if (req.query.inline === '1') res.set('Content-Disposition', `inline; filename="${name}"`); else res.attachment(name);
    res.type(user.collegeIdMime).send(bytes);
  } catch (error) {
    next(error);
  }
};
router.get('/admin/participants/:id/college-id', requireAdmin, sendCollegeId);
router.get('/external/participants/:id/college-id', requireBridge, sendCollegeId);
const updateAccommodation = async(req,res)=>{const {status,location,reason}=req.body||{};if(!['pending','waitlisted','allotted','cancelled'].includes(status))return res.status(400).json({message:'Invalid accommodation status.'});const r=await Registration.findOne({ _id: req.params.id, ...activeAccounts });if(!r)return res.status(404).json({message:'Participant not found.'});if(['pending','waitlisted','allotted'].includes(status)&&isSchoolStudent(r))return res.status(400).json({message:schoolAccommodationMessage});if(['pending','allotted'].includes(status)&&r.paymentStatus!=='paid')return res.status(403).json({message:'Confirm payment before assigning accommodation.'});if(!r.accommodationRequested&&status!=='allotted')return res.status(400).json({message:'Participant did not request accommodation.'});if(status==='allotted'&&!String(location||'').trim())return res.status(400).json({message:'Enter hostel name and room number.'});const wasActive=['pending','allotted'].includes(r.accommodationStatus);const willActive=['pending','allotted'].includes(status);if(status!=='allotted'&&r.accommodationCapacityReserved){await releaseAccommodation(r);r.accommodationCapacityReserved=false;r.accommodationCapacityKeys=undefined;}if(status==='allotted'&&!r.accommodationCapacityReserved&&r.extraRoom?.status!=='paid'){await config();if(!await reserveAccommodation(r)){const g=genderCapacityKey(r);return res.status(409).json({message:g?`All ${g.slice(7)} rooms are taken. Raise the ${g.slice(7)} capacity to allot more.`:'No accommodation capacity is available.'});}}if(status==='allotted')r.accommodationRequested=true;r.accommodationStatus=status;r.accommodationLocation=status==='allotted'?String(location).trim().slice(0,160):'';r.accommodationCancelReason=status==='cancelled'?String(reason||'').trim().slice(0,300):undefined;await r.save();if(status==='cancelled')await promoteWaitlisted();res.json({message:'Accommodation updated.',accommodation:{requested:r.accommodationRequested,status:r.accommodationStatus,location:r.accommodationLocation||'',cancelReason:r.accommodationCancelReason||''}});};
router.patch('/admin/participants/:id/accommodation',requireAdmin,updateAccommodation);
router.patch('/external/participants/:id/accommodation',requireBridge,updateAccommodation);
async function setGenderCaps(c, body) {
  const caps = {};
  for (const [field, key, label] of [['male', 'gender:male', 'male'], ['female', 'gender:female', 'female']]) {
    if (body[field] === undefined) continue;
    const value = Number(body[field]);
    if (!Number.isInteger(value) || value < 0 || value > 100000) throw Object.assign(new Error(`Enter a whole number for the ${label} capacity.`), { status: 400 });
    const current = await CapacityCounter.findOne({ key }).lean();
    if (current && value < current.reserved) throw Object.assign(new Error(`${current.reserved} ${label} rooms are already taken, so the ${label} capacity can't be lower than that.`), { status: 409 });
    caps[field] = value;
  }
  if (caps.male !== undefined) c.maleAccommodationCap = caps.male;
  if (caps.female !== undefined) c.femaleAccommodationCap = caps.female;
  await c.save();
  if (caps.male !== undefined) await CapacityCounter.updateOne({ key: 'gender:male' }, { $set: { cap: caps.male } }, { upsert: true });
  if (caps.female !== undefined) await CapacityCounter.updateOne({ key: 'gender:female' }, { $set: { cap: caps.female } }, { upsert: true });
  await promoteWaitlisted();
}
// ---- Email centre (registration admin) ----
// Sends a personal copy to each selected participant in the background and reports progress.
const broadcastJobs = new Map();
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
const messageHtml = message => String(message).trim().split(/\n\s*\n/).map(part => `<p>${escapeHtml(part).replace(/\n/g, '<br>')}</p>`).join('');
const publicJob = job => ({ id: job.id, subject: job.subject, total: job.total, sent: job.sent, failed: job.failed, failedEmails: job.failedEmails.slice(0, 50), errors: (job.errors || []).slice(0, 10), status: job.status, startedAt: job.startedAt, finishedAt: job.finishedAt || null });
// Sign-off for admin emails: "Regards," + sender name and role (or "Genvision 2027 Team"), then the Symbiotek logo and council line.
const SYMBIOTEK_LOGO = 'https://res.cloudinary.com/nlzahcrj/image/upload/w_320/v1796472657/genvision2027/dw5brtisis5zpiacerpl.png';
function emailSignature(name, role) {
  const who = [name || 'Genvision 2027 Team', role].filter(Boolean);
  return {
    html: `<p>Regards,<br>${who.map(escapeHtml).join('<br>')}</p>`
      + `<p style="margin:18px 0 4px"><img src="${SYMBIOTEK_LOGO}" alt="Symbiotek" width="150" style="display:block;width:150px;height:auto;border:0"></p>`
      + `<p style="margin:4px 0 0;font-family:Georgia,'Times New Roman',serif;font-style:italic;font-size:16px;line-height:1.6;color:#333">Symbiotek Council 2026-27,<br>Biosciences and Bioengineering Dept., IIT Bombay.</p>`,
    text: `Regards,\n${who.join('\n')}\n\nSymbiotek Council 2026-27,\nBiosciences and Bioengineering Dept., IIT Bombay.`
  };
}
// Placeholders: {name} etc. in the subject or message are filled in per participant.
const MERGE_FIELDS = ['name', 'firstName', 'loginId', 'college', 'events', 'teams', 'payment', 'accommodation', 'room'];
const MERGE_SELECT = 'email name registrationId institute events eventTeams paymentStatus accommodationRequested accommodationStatus accommodationLocation';
const unknownPlaceholders = text => [...new Set([...String(text).matchAll(/\{([^{}\s]{1,40})\}/g)].map(m => m[1]))].filter(key => !MERGE_FIELDS.includes(key));
const ACC_LABELS = { not_requested: 'Not requested', awaiting_payment: 'Awaiting payment', pending: 'Pending', waitlisted: 'Waitlisted', cancelled: 'Not available (rooms full)' };
function mergeValues(row, eventNames) {
  const teams = new Map((row.eventTeams || []).filter(t => t.status !== 'pending' && t.teamName).map(t => [t.eventId, t.teamName]));
  const events = (row.events || []).filter(id => eventNames.has(id)).map(id => teams.has(id) ? `${eventNames.get(id)} (Team ${teams.get(id)})` : eventNames.get(id));
  const status = row.accommodationStatus || 'not_requested';
  return {
    name: row.name || '', firstName: String(row.name || '').trim().split(/\s+/)[0] || '', loginId: row.registrationId || '', college: row.institute || '',
    events: events.length ? events.join(', ') : 'No events yet',
    teams: [...new Set(teams.values())].join(', ') || 'No team',
    payment: row.paymentStatus === 'paid' ? 'Paid' : row.paymentStatus === 'created' ? 'Pending' : 'Not paid',
    accommodation: status === 'allotted' ? `Allotted${row.accommodationLocation ? ` (${row.accommodationLocation})` : ''}` : (ACC_LABELS[status] || status),
    room: status === 'allotted' && row.accommodationLocation ? row.accommodationLocation : 'Not allotted yet'
  };
}
const fillPlaceholders = (text, values) => String(text).replace(/\{([^{}\s]{1,40})\}/g, (all, key) => Object.hasOwn(values, key) ? values[key] : all);
const eventNameMap = async () => new Map((await siteEvents()).map(event => [event.id, event.name]));
// Attachments are files uploaded to Cloudinary; the email carries download links to them.
function cleanAttachments(list) {
  if (list === undefined || list === null) return [];
  if (!Array.isArray(list) || list.length > 5) throw Object.assign(new Error('Attach at most 5 files.'), { status: 400 });
  return list.map(item => {
    const url = String(item?.url || ''), name = String(item?.name || '').trim().slice(0, 120) || 'Attachment';
    if (!/^https:\/\/res\.cloudinary\.com\/[\w-]+\/(image|raw)\/upload\/[\w\/.,-]+$/.test(url)) throw Object.assign(new Error('An attachment link is not valid. Upload the file again.'), { status: 400 });
    return { url, name };
  });
}
function renderEmail({ row, values, subject, message, signature, attachments }) {
  const files = attachments.length
    ? { html: `<p><strong>Attachments:</strong><br>${attachments.map(a => `<a href="${escapeHtml(a.url)}">${escapeHtml(a.name)}</a>`).join('<br>')}</p>`, text: `Attachments:\n${attachments.map(a => `${a.name}: ${a.url}`).join('\n')}\n\n` }
    : { html: '', text: '' };
  const body = fillPlaceholders(message, values);
  return {
    to: row.email, subject: fillPlaceholders(subject, values),
    html: `<p>Dear ${escapeHtml(row.name)},</p>${messageHtml(body)}${files.html}${signature.html}`,
    text: `Dear ${row.name},\n\n${body}\n\n${files.text}${signature.text}`
  };
}
const placeholderError = (subject, message) => {
  const unknown = unknownPlaceholders(`${subject}\n${message}`);
  return unknown.length ? `Unknown placeholder${unknown.length > 1 ? 's' : ''} ${unknown.map(k => `{${k}}`).join(', ')}. Use: ${MERGE_FIELDS.map(k => `{${k}}`).join(', ')}.` : '';
};
// Preview: the email exactly as one participant would receive it.
router.post('/external/broadcast/preview', requireBridge, async (req, res, next) => {
  try {
    const { id, subject, message, signName, signRole, attachments } = req.body || {};
    if (!/^[a-f0-9]{24}$/i.test(String(id || ''))) return res.status(400).json({ message: 'Choose a participant to preview.' });
    const problem = placeholderError(subject || '', message || '');
    if (problem) return res.status(400).json({ message: problem });
    const row = await Registration.findOne({ _id: id, ...activeAccounts }, MERGE_SELECT).lean();
    if (!row) return res.status(404).json({ message: 'Participant not found.' });
    const mail = renderEmail({ row, values: mergeValues(row, await eventNameMap()), subject: String(subject || '').trim(), message: String(message || '').trim(),
      signature: emailSignature(String(signName || '').trim().slice(0, 80), String(signRole || '').trim().slice(0, 80)), attachments: cleanAttachments(attachments) });
    res.json({ to: mail.to, subject: mail.subject, html: mail.html });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ message: error.message });
    next(error);
  }
});
// Upload a file to attach to an admin email (PDF or image, up to 10 MB). Returns its download link.
const receiveAttachment = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024, files: 1 } }).single('file');
router.post('/external/uploads', requireBridge, (req, res, next) => {
  receiveAttachment(req, res, error => error ? res.status(400).json({ message: 'Choose one file up to 10 MB.' }) : next());
}, async (req, res) => {
  const file = req.file;
  if (!file) return res.status(400).json({ message: 'Choose a file to attach.' });
  const options = { folder: 'genvision2027/email-attachments', overwrite: false };
  if (/^image\/(jpeg|png|webp)$/.test(file.mimetype)) options.resource_type = 'image';
  else if (file.mimetype === 'application/pdf' && file.buffer.subarray(0, 5).toString() === '%PDF-') { options.resource_type = 'raw'; options.public_id = `${crypto.randomUUID()}.pdf`; }
  else return res.status(400).json({ message: 'Attach a PDF, JPG, PNG or WebP file up to 10 MB.' });
  try {
    const uploaded = await uploadMedia(file, options);
    res.status(201).json({ url: uploaded.url, name: String(file.originalname || 'Attachment').slice(0, 120) });
  } catch {
    res.status(502).json({ message: 'The file could not be stored. Try again shortly.' });
  }
});
router.post('/external/broadcast', requireBridge, async (req, res, next) => {
  try {
    const { ids, subject, message, signName, signRole } = req.body || {};
    const cleanName = String(signName || '').trim().slice(0, 80), cleanRole = String(signRole || '').trim().slice(0, 80);
    const cleanSubject = String(subject || '').trim(), cleanMessage = String(message || '').trim();
    if (!cleanSubject || cleanSubject.length > 200) return res.status(400).json({ message: 'Enter a subject of up to 200 characters.' });
    if (!cleanMessage || cleanMessage.length > 10000) return res.status(400).json({ message: 'Enter a message of up to 10,000 characters.' });
    const problem = placeholderError(cleanSubject, cleanMessage);
    if (problem) return res.status(400).json({ message: problem });
    let attachments;
    try { attachments = cleanAttachments(req.body?.attachments); } catch (error) { return res.status(error.status || 400).json({ message: error.message }); }
    const list = Array.isArray(ids) ? [...new Set(ids.map(String))].filter(id => /^[a-f0-9]{24}$/i.test(id)) : [];
    if (!list.length) return res.status(400).json({ message: 'Choose at least one recipient.' });
    if (list.length > 2000) return res.status(400).json({ message: 'Send to at most 2,000 people at a time.' });
    if ([...broadcastJobs.values()].some(job => job.status === 'sending')) return res.status(409).json({ message: 'Another email is still being sent. Wait for it to finish.' });
    const rows = await Registration.find({ _id: { $in: list }, ...activeAccounts }, MERGE_SELECT).lean();
    if (!rows.length) return res.status(400).json({ message: 'None of the selected participants were found.' });
    const eventNames = await eventNameMap();
    const job = { id: crypto.randomUUID(), subject: cleanSubject, total: rows.length, sent: 0, failed: 0, failedEmails: [], errors: [], status: 'sending', startedAt: new Date() };
    broadcastJobs.set(job.id, job);
    for (const old of [...broadcastJobs.keys()].slice(0, Math.max(0, broadcastJobs.size - 20))) broadcastJobs.delete(old);
    res.status(202).json({ job: publicJob(job) });
    const signature = emailSignature(cleanName, cleanRole);
    (async () => {
      // One email at a time with a short gap (Brevo refuses bursts). When Brevo says "too many requests" (429),
      // wait and retry; if it still refuses, its sending limit is used up, so stop and list everyone not sent.
      const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
      const rateLimited = error => /\(429\)/.test(String(error?.message || ''));
      let stopped = false;
      for (const p of rows) {
        if (stopped) { job.failed += 1; job.failedEmails.push(p.email); continue; }
        let error = null;
        for (const wait of [5000, 20000, 60000, null]) {
          try {
            await sendMail(renderEmail({ row: p, values: mergeValues(p, eventNames), subject: cleanSubject, message: cleanMessage, signature, attachments }));
            error = null;
            break;
          } catch (err) {
            error = err;
            if (!rateLimited(err) || wait === null) break;
            await pause(wait);
          }
        }
        if (!error) job.sent += 1;
        else {
          job.failed += 1; job.failedEmails.push(p.email);
          console.error('Email failed:', p.email, error.message);
          if (rateLimited(error)) {
            stopped = true;
            job.errors.unshift('Brevo refused more emails: the sending limit is used up (it resets daily). The rest were not sent; send again to them later.');
          } else if (job.errors.length < 10) job.errors.push(`${p.email}: ${String(error.message || 'Unknown error').slice(0, 200)}`);
        }
        await pause(300);
      }
      job.status = 'done';
    })().catch(error => { console.error('Broadcast failed:', error.message); job.status = 'failed'; }).finally(() => { job.finishedAt = new Date(); });
  } catch (error) {
    next(error);
  }
});
// Email log for the registration admin: Brevo's delivery events for the past days, one row per email sent.
const LOG_RANK = { requests: 1, deferred: 2, delivered: 3, loadedByProxy: 4, opened: 4, clicks: 5, unsubscribed: 6, softBounces: 7, hardBounces: 8, bounces: 8, invalid: 8, blocked: 8, spam: 8, error: 8 };
router.get('/external/email-log', requireBridge, async (req, res, next) => {
  try {
    const apiKey = process.env.BREVO_API_KEY;
    if (!apiKey) return res.status(503).json({ message: 'Email is not configured.' });
    const days = Math.min(30, Math.max(1, parseInt(req.query.days, 10) || 7));
    const params = new URLSearchParams({ days: String(days), limit: '2500', sort: 'desc' });
    const email = String(req.query.email || '').trim().toLowerCase();
    if (email) params.set('email', email);
    const response = await fetch(`https://api.brevo.com/v3/smtp/statistics/events?${params}`, { headers: { accept: 'application/json', 'api-key': apiKey } });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) return res.status(502).json({ message: `Brevo could not return the email log${data.message ? `: ${data.message}` : '.'}` });
    const messages = new Map();
    for (const e of data.events || []) {
      const key = e.messageId || `${e.email}|${e.date}`;
      const row = messages.get(key) || { messageId: key, email: e.email, subject: '', sentAt: e.date, status: 'requests', reason: '', events: [] };
      if (e.subject && !row.subject) row.subject = e.subject;
      if (new Date(e.date) < new Date(row.sentAt)) row.sentAt = e.date;
      if ((LOG_RANK[e.event] || 0) > (LOG_RANK[row.status] || 0)) { row.status = e.event; if (e.reason) row.reason = e.reason; }
      if (e.reason && !row.reason) row.reason = e.reason;
      row.events.push({ event: e.event, date: e.date });
      messages.set(key, row);
    }
    const rows = [...messages.values()].sort((a, b) => new Date(b.sentAt) - new Date(a.sentAt)).slice(0, 500);
    res.json({ days, rows });
  } catch (error) {
    next(error);
  }
});
router.get('/external/broadcast/:id', requireBridge, (req, res) => {
  const job = broadcastJobs.get(String(req.params.id));
  if (!job) return res.status(404).json({ message: 'That email job was not found. The server may have restarted.' });
  res.json({ job: publicJob(job) });
});
// Registration admin: put solo entrants of an event into a team (new team, or add to an existing team by name).
router.post('/external/events/:eventId/teams', requireBridge, async (req, res, next) => {
  try {
    const eventId = String(req.params.eventId || '');
    const teamName = String(req.body?.teamName || '').trim().replace(/\s+/g, ' ');
    const ids = Array.isArray(req.body?.participantIds) ? [...new Set(req.body.participantIds.map(String))].filter(id => /^[a-f0-9]{24}$/i.test(id)) : [];
    if (!teamName || teamName.length > 100) return res.status(400).json({ message: 'Enter a team name of up to 100 characters.' });
    if (!ids.length) return res.status(400).json({ message: 'Choose at least one participant.' });
    const session = await Registration.startSession();
    let result;
    try {
      result = await session.withTransaction(async () => {
        // Same lock as student event registration, so a team can't be overfilled at the same moment.
        const website = await SiteContent.findOneAndUpdate({ key: 'main' }, { $inc: { eventRevision: 1 } }, { session, timestamps: false }).lean();
        const event = (await siteEvents(null, website)).find(e => e.id === eventId);
        if (!event) return { status: 404, message: 'Event not found.' };
        if (event.maxGroupSize < 2) return { status: 400, message: `${event.name} is for individual participants only.` };
        const teamKey = normalizeTeam(teamName);
        const existing = await Registration.find(approvedTeam(eventId, teamKey)).select('name eventTeams').session(session);
        const people = await Registration.find({ _id: { $in: ids }, ...activeAccounts }).select('name paymentStatus events eventTeams').session(session);
        if (people.length !== ids.length) return { status: 404, message: 'Some participants were not found. Refresh and try again.' };
        for (const person of people) {
          if (person.paymentStatus !== 'paid') return { status: 409, message: `${person.name} has not completed payment.` };
          if (!person.events?.includes(eventId)) return { status: 409, message: `${person.name} is not registered for ${event.name}.` };
          const current = person.eventTeams?.find(t => t.eventId === eventId && t.status !== 'pending');
          if (current) return { status: 409, message: `${person.name} is already in team "${current.teamName}". Remove them from it first.` };
        }
        const total = existing.length + people.length;
        if (total < 2) return { status: 400, message: 'A team needs at least 2 members.' };
        if (total > event.maxGroupSize) return { status: 409, message: `${event.name} teams can have at most ${event.maxGroupSize} members; this would make ${total}.` };
        const name = existing[0]?.eventTeams?.find(t => t.eventId === eventId && t.teamKey === teamKey)?.teamName || teamName;
        const size = Math.max(total, existing[0]?.eventTeams?.find(t => t.eventId === eventId && t.teamKey === teamKey)?.teamSize || 0);
        for (const [index, person] of people.entries()) {
          await Registration.updateOne({ _id: person._id }, { $pull: { eventTeams: { eventId } } }, { session });
          await Registration.updateOne({ _id: person._id }, { $push: { eventTeams: {
            eventId, teamName: name, teamKey, teamSize: size, role: !existing.length && index === 0 ? 'leader' : 'member', status: 'approved'
          } } }, { session });
        }
        // Keep everyone's recorded team size in step with the new member count.
        await Registration.updateMany(approvedTeam(eventId, teamKey), { $set: { 'eventTeams.$[t].teamSize': size } }, { arrayFilters: [{ 't.eventId': eventId, 't.teamKey': teamKey }], session });
        return { team: { name, size, members: total, added: people.length, created: !existing.length } };
      });
    } finally {
      await session.endSession();
    }
    if (result.status) return res.status(result.status).json({ message: result.message });
    res.json(result);
  } catch (error) {
    next(error);
  }
});
// Registration admin: take a participant out of their team for an event (they stay registered as a solo entrant).
router.post('/external/events/:eventId/teams/remove', requireBridge, async (req, res, next) => {
  try {
    const eventId = String(req.params.eventId || '');
    const participantId = String(req.body?.participantId || '');
    if (!/^[a-f0-9]{24}$/i.test(participantId)) return res.status(400).json({ message: 'Invalid participant.' });
    const updated = await Registration.findOneAndUpdate(
      { _id: participantId, ...activeAccounts, eventTeams: { $elemMatch: { eventId } } },
      { $pull: { eventTeams: { eventId } } }, { new: true }
    );
    if (!updated) return res.status(404).json({ message: 'This participant is not in a team for this event.' });
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});
// Registration admin: set an event's seat limit (number of students; 0 = no limit).
router.put('/external/event-seats', requireBridge, async (req, res, next) => {
  try {
    const eventId = String(req.body?.eventId || '');
    const seats = Number(req.body?.seats);
    const seatMode = req.body?.seatMode;
    if (seatMode !== undefined && !['students', 'entries'].includes(seatMode)) return res.status(400).json({ message: 'Choose how seats are counted.' });
    if (!Number.isInteger(seats) || seats < 0 || seats > 100000) return res.status(400).json({ message: 'Enter a whole number of seats (0 for no limit).' });
    const c = await config();
    const event = (await siteEvents(c)).find(e => e.id === eventId);
    if (!event) return res.status(404).json({ message: 'Event not found.' });
    c.eventSeats = { ...(c.eventSeats || {}), [eventId]: seats };
    c.markModified('eventSeats');
    if (seatMode) {
      c.eventSeatModes = { ...(c.eventSeatModes || {}), [eventId]: seatMode };
      c.markModified('eventSeatModes');
    }
    await c.save();
    eventSeatsCache = { at: 0, data: null };
    const mode = c.eventSeatModes?.[eventId] === 'entries' ? 'entries' : 'students';
    res.json({ eventId, seats, seatMode: mode, taken: await eventSeatsUsed({ ...event, seatMode: mode }) });
  } catch (error) {
    next(error);
  }
});
router.put('/external/payments', requireBridge, async (req, res, next) => {
  try {
    const { paused, message } = req.body || {};
    if (typeof paused !== 'boolean') return res.status(400).json({ message: 'Choose whether payments are paused.' });
    const c = await config();
    c.paymentsPaused = paused;
    if (message !== undefined) c.paymentsPausedMessage = String(message || '').trim().slice(0, 300);
    await c.save();
    res.json({ payments: { paused: !!c.paymentsPaused, message: c.paymentsPausedMessage || '' } });
  } catch (error) {
    next(error);
  }
});
router.put('/external/registrations-state', requireBridge, async (req, res, next) => {
  try {
    const { paused, message } = req.body || {};
    if (typeof paused !== 'boolean') return res.status(400).json({ message: 'Choose whether registrations are paused.' });
    const c = await config();
    c.registrationsPaused = paused;
    if (message !== undefined) c.registrationsPausedMessage = String(message || '').trim().slice(0, 300);
    await c.save();
    res.json({ registrations: { paused: !!c.registrationsPaused, message: c.registrationsPausedMessage || '' } });
  } catch (error) {
    next(error);
  }
});
// Fixes a mistyped email: saves the new address, issues a fresh temporary password and sends the welcome email again.
// (The old password can't be resent because only its hash is stored.)
router.patch('/external/participants/:id/email', requireBridge, async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!/^[a-z0-9_%+'-]+(?:[.][a-z0-9_%+'-]+)*@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:[.][a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*[.][a-z]{2,}$/i.test(email) || email.length > 180) {
      return res.status(400).json({ message: 'Enter a valid email address.' });
    }
    if (!/^[a-f\d]{24}$/i.test(req.params.id)) return res.status(404).json({ message: 'Participant not found.' });
    const rec = await Registration.findOne({ _id: req.params.id, ...activeAccounts });
    if (!rec) return res.status(404).json({ message: 'Participant not found.' });
    if (await Registration.exists({ ...activeAccounts, email, _id: { $ne: rec._id } })) {
      return res.status(409).json({ message: 'Another participant already uses this email.' });
    }
    const tempPassword = crypto.randomBytes(9).toString('base64url');
    rec.email = email;
    rec.passwordHash = await bcrypt.hash(tempPassword, 12);
    rec.welcomeEmailSent = false;
    rec.emailDeliveryStatus = 'pending';
    await rec.save();
    await sendWelcomeEmail(rec, tempPassword, registrationFee());
    const fresh = await Registration.findById(rec._id).select('emailDeliveryStatus').lean();
    res.json({ email, emailSent: fresh?.emailDeliveryStatus === 'sent' });
  } catch (error) {
    next(error);
  }
});
router.put('/external/blocked-contacts', requireBridge, async (req, res, next) => {
  try {
    const c = await config();
    c.blockedContacts = cleanBlockedContacts(req.body?.contacts);
    await c.save();
    res.json({ blockedContacts: c.blockedContacts });
  } catch (error) {
    next(error);
  }
});
router.put('/external/accommodation-requests', requireBridge, async (req, res, next) => {
  try {
    const { closed, message } = req.body || {};
    if (typeof closed !== 'boolean') return res.status(400).json({ message: 'Choose whether accommodation requests are closed.' });
    const c = await config();
    c.accommodationClosed = closed;
    if (message !== undefined) c.accommodationClosedMessage = String(message || '').trim().slice(0, 300);
    await c.save();
    res.json({ accommodationRequests: { closed: !!c.accommodationClosed, message: c.accommodationClosedMessage || '' } });
  } catch (error) {
    next(error);
  }
});
router.put('/external/accommodation-capacity', requireBridge, async (req, res, next) => {
  try {
    const c = await config();
    await setGenderCaps(c, req.body || {});
    const counters = await CapacityCounter.find({ key: { $in: ['gender:male', 'gender:female'] } }).lean();
    const counter = key => { const x = counters.find(y => y.key === key); return { cap: x?.cap || 0, reserved: x?.reserved || 0 }; };
    res.json({ accommodationCapacity: { male: counter('gender:male'), female: counter('gender:female') } });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ message: error.message });
    next(error);
  }
});
// Announcements, managed from the registration admin (same records as the main site's Announcements tab).
const ANNOUNCEMENT_FIELDS = ['title', 'description', 'category', 'publishDate', 'pinned', 'linkLabel', 'linkUrl'];
const announcementBody = body => Object.fromEntries(ANNOUNCEMENT_FIELDS.filter(k => body?.[k] !== undefined).map(k => [k, body[k]]));
const validId = id => /^[a-f\d]{24}$/i.test(String(id || ''));
router.get('/external/announcements', requireBridge, async (_req, res, next) => {
  try {
    res.json({ announcements: await Announcement.find().sort({ pinned: -1, publishDate: -1, createdAt: -1 }).lean() });
  } catch (error) { next(error); }
});
router.post('/external/announcements', requireBridge, async (req, res) => {
  try {
    res.status(201).json({ announcement: await Announcement.create(announcementBody(req.body)) });
  } catch (error) { res.status(400).json({ message: error.message }); }
});
router.put('/external/announcements/:id', requireBridge, async (req, res) => {
  if (!validId(req.params.id)) return res.status(400).json({ message: 'Invalid announcement.' });
  try {
    const announcement = await Announcement.findByIdAndUpdate(req.params.id, announcementBody(req.body), { new: true, runValidators: true });
    if (!announcement) return res.status(404).json({ message: 'Announcement not found.' });
    res.json({ announcement });
  } catch (error) { res.status(400).json({ message: error.message }); }
});
router.delete('/external/announcements/:id', requireBridge, async (req, res, next) => {
  if (!validId(req.params.id)) return res.status(400).json({ message: 'Invalid announcement.' });
  try {
    const announcement = await Announcement.findByIdAndDelete(req.params.id);
    if (!announcement) return res.status(404).json({ message: 'Announcement not found.' });
    res.json({ ok: true });
  } catch (error) { next(error); }
});
// Nearby stay and food list, managed from the registration admin.
// ---------- Event-day check-in (registration admin: event accounts and Tech) ----------
router.get('/external/attendance', requireBridge, async (req, res, next) => {
  try {
    const eventId = String(req.query.eventId || '').trim();
    if (!eventId) return res.status(400).json({ message: 'Choose an event.' });
    const rows = await EventAttendance.find({ eventId }).select('participant by createdAt').lean();
    res.json({ present: rows.map(r => ({ participantId: String(r.participant), by: r.by || '', at: r.createdAt })) });
  } catch (e) { next(e); }
});
router.put('/external/attendance', requireBridge, async (req, res, next) => {
  try {
    const eventId = String(req.body?.eventId || '').trim();
    const ids = Array.isArray(req.body?.participantIds) ? req.body.participantIds.filter(id => /^[a-f\d]{24}$/i.test(String(id))).slice(0, 200) : [];
    const present = req.body?.present !== false, by = String(req.body?.by || '').slice(0, 120);
    if (!eventId || !ids.length) return res.status(400).json({ message: 'Choose an event and at least one participant.' });
    if (present) {
      // only students registered for this event can be checked in
      const ok = (await Registration.find({ _id: { $in: ids }, events: eventId }).select('_id').lean()).map(r => String(r._id));
      if (!ok.length) return res.status(400).json({ message: 'These students are not registered for this event.' });
      await EventAttendance.bulkWrite(ok.map(id => ({ updateOne: { filter: { eventId, participant: id }, update: { $setOnInsert: { eventId, participant: id, by } }, upsert: true } })));
    } else {
      await EventAttendance.deleteMany({ eventId, participant: { $in: ids } });
    }
    const rows = await EventAttendance.find({ eventId }).select('participant by createdAt').lean();
    res.json({ present: rows.map(r => ({ participantId: String(r.participant), by: r.by || '', at: r.createdAt })) });
  } catch (e) { next(e); }
});

// ---------- Registration admin accounts (each with a role), used only by the registration site ----------
const ADMIN_ROLES = ['oc', 'hospitality', 'event', 'tech', 'labvisit'];
const publicAdminUser = u => ({ id: String(u._id), email: u.email, name: u.name || '', role: u.role, eventId: u.eventId || '', active: u.active !== false, lastLoginAt: u.lastLoginAt || null, createdAt: u.createdAt });
function readAdminUserInput(body, creating) {
  const out = {};
  if (creating || body.email !== undefined) {
    const email = String(body.email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: 'Enter a valid email address.' };
    out.email = email;
  }
  if (body.name !== undefined) out.name = String(body.name || '').trim().slice(0, 80);
  if (creating || body.role !== undefined) {
    if (!ADMIN_ROLES.includes(body.role)) return { error: 'Choose a role.' };
    out.role = body.role;
  }
  if (body.eventId !== undefined || creating) out.eventId = String(body.eventId || '').trim().slice(0, 80);
  if (out.role === 'event' && !out.eventId) return { error: 'Choose the event this account manages.' };
  if (out.role && out.role !== 'event') out.eventId = '';
  if (body.active !== undefined) out.active = !!body.active;
  if (creating || body.password) {
    const password = String(body.password || '');
    if (password.length < 8) return { error: 'The password must be at least 8 characters.' };
    out.password = password;
  }
  return { value: out };
}
router.post('/external/admin-users/login', requireBridge, async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase(), password = String(req.body?.password || '');
    const user = email && await AdminUser.findOne({ email });
    // compare even when the account is missing, so the reply takes the same time either way
    const ok = await bcrypt.compare(password, user?.passwordHash || '$2a$10$abcdefghijklmnopqrstuv1234567890abcdefghijklmnopqrstu');
    if (!user || !ok || user.active === false) return res.status(401).json({ message: 'Invalid admin credentials.' });
    user.lastLoginAt = new Date(); await user.save();
    res.json({ user: publicAdminUser(user) });
  } catch (e) { next(e); }
});
router.get('/external/admin-users/:id/check', requireBridge, async (req, res, next) => {
  try {
    const user = /^[a-f\d]{24}$/i.test(req.params.id) && await AdminUser.findById(req.params.id);
    if (!user || user.active === false) return res.status(404).json({ message: 'Account not found.' });
    res.json({ user: publicAdminUser(user) });
  } catch (e) { next(e); }
});
router.get('/external/admin-users', requireBridge, async (_req, res, next) => {
  try { res.json({ users: (await AdminUser.find().sort({ role: 1, email: 1 })).map(publicAdminUser) }); } catch (e) { next(e); }
});
router.post('/external/admin-users', requireBridge, async (req, res, next) => {
  try {
    const { value, error } = readAdminUserInput(req.body || {}, true);
    if (error) return res.status(400).json({ message: error });
    if (await AdminUser.exists({ email: value.email })) return res.status(409).json({ message: 'An account with this email already exists.' });
    const { password, ...rest } = value;
    const user = await AdminUser.create({ ...rest, passwordHash: await bcrypt.hash(password, 10) });
    res.status(201).json({ user: publicAdminUser(user) });
  } catch (e) { next(e); }
});
router.patch('/external/admin-users/:id', requireBridge, async (req, res, next) => {
  try {
    if (!/^[a-f\d]{24}$/i.test(req.params.id)) return res.status(400).json({ message: 'Invalid account.' });
    const user = await AdminUser.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'Account not found.' });
    const { value, error } = readAdminUserInput({ ...req.body, role: req.body?.role ?? user.role, eventId: req.body?.eventId ?? user.eventId }, false);
    if (error) return res.status(400).json({ message: error });
    if (value.email && value.email !== user.email && await AdminUser.exists({ email: value.email })) return res.status(409).json({ message: 'An account with this email already exists.' });
    const { password, ...rest } = value;
    Object.assign(user, rest);
    if (password) user.passwordHash = await bcrypt.hash(password, 10);
    await user.save();
    res.json({ user: publicAdminUser(user) });
  } catch (e) { next(e); }
});
router.delete('/external/admin-users/:id', requireBridge, async (req, res, next) => {
  try {
    if (!/^[a-f\d]{24}$/i.test(req.params.id)) return res.status(400).json({ message: 'Invalid account.' });
    const gone = await AdminUser.findByIdAndDelete(req.params.id);
    if (!gone) return res.status(404).json({ message: 'Account not found.' });
    res.json({ ok: true });
  } catch (e) { next(e); }
});

router.get('/external/nearby', requireBridge, async (_req, res, next) => {
  try {
    const saved = await SiteContent.findOne({ key: NEARBY_KEY }).lean();
    res.json({ nearby: saved?.content?.items ? { mealsNote: nearbyDefaults.mealsNote, ...saved.content } : nearbyDefaults, saved: !!saved?.content?.items });
  } catch (error) { next(error); }
});
router.put('/external/nearby', requireBridge, async (req, res, next) => {
  try {
    res.json({ nearby: await saveNearby(SiteContent, req.body), saved: true });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ message: error.message });
    next(error);
  }
});
router.post('/admin/participants/:id/resend-welcome',requireAdmin,async(req,res)=>{const r=await Registration.findOne({ _id: req.params.id, ...activeAccounts }).select('+passwordHash');if(!r)return res.status(404).json({message:'Participant not found.'});return res.status(400).json({message:'For security, passwords cannot be retrieved or resent. Use the password reset workflow.'});});
router.post('/admin/broadcast',requireAdmin,async(req,res)=>{const {subject,html}=req.body||{};if(!subject||!html)return res.status(400).json({message:'Subject and message are required.'});const rows=await Registration.find(activeAccounts,'email name').lean();let sent=0,failed=0;for(let i=0;i<rows.length;i+=20){const batch=rows.slice(i,i+20);const outcomes=await Promise.allSettled(batch.map(p=>sendMail({to:p.email,subject,html:`<p>Dear ${p.name},</p>${html}<p>Genvision 2027 Team</p>`})));sent+=outcomes.filter(x=>x.status==='fulfilled').length;failed+=outcomes.filter(x=>x.status==='rejected').length;}res.json({total:rows.length,sent,failed});});
export default router;
