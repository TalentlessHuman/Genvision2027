import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import SiteContent from '../models/SiteContent.js';
import Registration from '../models/Registration.js';
import PortalConfig from '../models/PortalConfig.js';
import requireAdmin from '../middleware/auth.js';
const router = Router();
const defaults = {
 brand:{name:'Genvision 2027',tagline:'Nature’s solutions for human health: an interdisciplinary biomedical outreach event by BSBE, IIT Bombay',theme:'Biomimicry',ticker:'Biomimicry,Nature-inspired medicine,Biomedical engineering,Genvision 2027',date:'Dates to be announced',venue:'IIT Bombay, Powai, Mumbai',logo:'',hero:'',btnText:'Register now'},
 about:{title:'About',sub:'Theme: Biomimicry',text:'Nature has spent millions of years evolving solutions to complex problems: from how cells communicate and tissues regenerate to how organisms move, adapt, and survive. Biomimicry asks a compelling question: What if we could learn from these biological solutions to develop better technologies for human health?\n\nGenvision 2027 is an interdisciplinary technical outreach event that explores how principles observed in nature inspire innovations in biomedical engineering. Through talks and interactions with experts from academia, industry, healthcare, and research, the event will connect biological inspiration to practical applications in robotics, tissue engineering, artificial intelligence, drug discovery, pharmaceutical development, diagnostics, and clinical medicine.\n\nBy bringing together diverse perspectives, Genvision 2027 aims to help students understand how ideas drawn from living systems can translate into technologies that address real-world healthcare challenges.',topics:'Robotics,Tissue engineering,Artificial intelligence,Drug discovery,Pharmaceutical development,Diagnostics,Clinical medicine',img:''},
 events:{title:'Events',sub:'Explore workshops, talks and interactive experiences at Genvision 2027',items:[{name:'Expert Talks',category:'Talk',desc:'Meet researchers and industry experts exploring nature-inspired biomedical innovation.',details:'A focused session featuring invited experts, followed by an interactive audience discussion.',date:'To be announced',time:'To be announced',venue:'IIT Bombay',duration:'60 minutes',eligibility:'Open to all registered participants',capacity:'Limited seats',fee:'Included in event registration',img:'',active:true,questionnaire:[{question:'What is your current degree / programme?',type:'text',required:true,options:''},{question:'What do you hope to learn from this session?',type:'textarea',required:false,options:''}]},{name:'Panel Discussion',category:'Discussion',desc:'A cross-disciplinary conversation on emerging biomedical technologies.',details:'Panelists from academia, healthcare and industry discuss challenges and opportunities.',date:'To be announced',time:'To be announced',venue:'IIT Bombay',duration:'60 minutes',eligibility:'Open to all registered participants',capacity:'Limited seats',fee:'Included in event registration',img:'',active:true,questionnaire:[]},{name:'Interactive Sessions',category:'Interactive',desc:'Participate in hands-on activities and collaborative learning.',details:'More details will be announced soon.',date:'To be announced',time:'To be announced',venue:'IIT Bombay',duration:'To be announced',eligibility:'Open to all registered participants',capacity:'Limited seats',fee:'Included in event registration',img:'',active:true,questionnaire:[]},{name:'Workshops',category:'Workshop',desc:'Explore practical applications through guided workshops.',details:'Workshop topics and prerequisites will be announced soon.',date:'To be announced',time:'To be announced',venue:'IIT Bombay',duration:'To be announced',eligibility:'See workshop-specific requirements',capacity:'Limited seats',fee:'Included in event registration',img:'',active:true,questionnaire:[]}]},
 schedule:{title:'Schedule',sub:'Event timeline',items:[{time:'Day 1 · 10:00',title:'Inauguration',desc:'To be announced'},{time:'Day 1 · 14:00',title:'Talks begin',desc:'To be announced'},{time:'Day 2 · 10:00',title:'Sessions and closing',desc:'To be announced'}]},
 team:{title:'Coordinators',sub:'The people behind Genvision 2027',items:[{name:'Name',role:'Overall Coordinator',contact:'email or phone',img:''},{name:'Name',role:'Events Coordinator',contact:'email or phone',img:''},{name:'Name',role:'Design Coordinator',contact:'email or phone',img:''},{name:'Name',role:'Sponsorship Coordinator',contact:'email or phone',img:''}]},
 speakers:{title:'Speakers',sub:'Experts from academia, industry, healthcare and research',items:[{name:'To be announced',role:'Designation, Organisation',bio:'Speaker details coming soon.',img:''}]},
 gallery:{title:'Gallery',sub:'Moments from past editions',items:[{img:'',caption:'Photo 1'},{img:'',caption:'Photo 2'},{img:'',caption:'Photo 3'},{img:'',caption:'Photo 4'},{img:'',caption:'Photo 5'},{img:'',caption:'Photo 6'}]},
 game:{title:'Game Corner',sub:'Play, score and climb the leaderboard'},
 faq:{title:'FAQs',sub:'',items:[{q:'Who can attend?',a:'To be announced.'},{q:'How do I register?',a:'Tap the Register button at the top of the page, fill in the form and complete the payment.'},{q:'Is there a registration fee?',a:'See the ticket options in the registration form.'},{q:'Where is the venue?',a:'IIT Bombay, Powai, Mumbai.'}]},
 contact:{title:'Contact',sub:'Reach the Genvision team',email:'your-email@example.com',phone:'+91 00000 00000',address:'Department of Biosciences and Bioengineering, IIT Bombay, Powai, Mumbai 400076',link1Label:'Instagram',link1:'',link2Label:'Website',link2:''},
 register:{title:'Register for Genvision 2027',intro:'Fill in your details, complete the payment and submit.',tickets:[{name:'Student',price:'0',desc:''},{name:'Professional / Faculty',price:'0',desc:''}],upi:'yourupi@bank',payee:'Payee name',qr:'',payLink:'',terms:'I confirm that the details above are correct.',successText:'Thank you for registering! We will confirm your registration by email after verifying the payment.'}, footer:{text:'© Genvision 2027, BSBE, IIT Bombay'}
};
router.get('/', async (_req,res) => { res.set('Cache-Control','no-store, no-cache, must-revalidate, proxy-revalidate'); res.set('Pragma','no-cache'); res.set('Expires','0'); let doc = await SiteContent.findOne({key:'main'}); if (!doc) doc = await SiteContent.create({key:'main',content:defaults}); res.json(doc.content); });
router.put('/', requireAdmin, async (req, res, next) => {
  try {
    const session = await SiteContent.startSession();
    let doc;
    try {
      await session.withTransaction(async () => {
        const previous = await SiteContent.findOne({ key: 'main' }).session(session).lean();
        const before = previous?.content?.events || defaults.events;
        const content = structuredClone(req.body);
        if (Array.isArray(content.events?.items)) {
          const existing = new Map((before.items || []).map(event => [event.portalId || event.name, event.name]));
          const ids = new Set();
          for (const event of content.events.items) {
            if (typeof event?.name !== 'string' || !event.name.trim()) {
              throw Object.assign(new Error('Enter a name for each event before saving.'), { status: 400 });
            }
            const id = event.portalId || (existing.has(event.name) ? event.name : randomUUID());
            if (ids.has(id)) throw Object.assign(new Error('Each event must have a unique ID.'), { status: 400 });
            ids.add(id);
            event.portalId = id;
          }
          const deleted = [...new Set([...existing.keys(), ...Object.keys(before.retired || {})])]
            .filter(id => !ids.has(id));
          if (deleted.length) {
            const names = deleted.map(id => existing.get(id) || before.retired?.[id] || id);
            await Registration.updateMany({ events: { $in: deleted } }, { $pull: { events: { $in: deleted } } }, { session });
            await PortalConfig.updateOne({ key: 'main' }, { $pull: { events: { name: { $in: [...deleted, ...names] } } } }, { session });
          }
          delete content.events.retired;
        }
        doc = await SiteContent.findOneAndUpdate(
          { key: 'main' }, { $set: { content } }, { upsert: true, new: true, session }
        );
      });
    } finally {
      await session.endSession();
    }
    res.json({ message: 'Website content saved.', content: doc.content });
  } catch (error) {
    if (error.status === 400) return res.status(400).json({ message: error.message });
    next(error);
  }
});
export { defaults };
export default router;
