
import React, {
    useEffect,
    useMemo,
    useRef,
    useState
} from 'react';

import {
    Menu,
    X,
    Sun,
    Moon,
    HeartPulse,
    Instagram,
    Linkedin,
    Youtube,
    Globe,
    Mail,
    Phone,
    MapPin,
    Lock,
    Save,
    RotateCcw,
    Upload,
    ArrowUpRight,
    ChevronLeft,
    ChevronRight,

    // Hero navigation icons
    CalendarDays,
    Users,
    Clock,
    SquarePen

} from 'lucide-react';

import api from './api';
import Portal from './Portal';
import BioArcade from './arcade';
import { publicUrl } from './publicSite';
import EventPage, { eventSlug } from './EventPage';
import PortalAdmin from './PortalAdmin';

const REGISTRATION_URL =
    import.meta.env.VITE_REGISTRATION_URL ||
    'https://genvision-registration.onrender.com/';
import AnnouncementAdmin from './AnnouncementAdmin';
import NearbyEditor from './NearbyEditor';
import Countdown from "./Countdown";

// Home page helpers (dates line, About paragraphs, event card facts).
const formatEventDates = dates => {
    const valid = (dates || []).filter(d => d?.day && d?.month && d?.year);
    if (!valid.length) return '';
    const first = valid[0], last = valid[valid.length - 1];
    const day = d => String(Number(d.day) || d.day);
    if (valid.length === 1) return `${day(first)} ${first.month} ${first.year}`;
    if (first.month === last.month && first.year === last.year) return `${day(first)}–${day(last)} ${first.month} ${first.year}`;
    return `${day(first)} ${first.month} – ${day(last)} ${last.month} ${last.year}`;
};
// Keeps the editor's own line breaks; a long single block is split into short paragraphs at sentence ends.
const splitParagraphs = text => {
    const clean = String(text || '').trim();
    if (!clean) return [];
    const lines = clean.split(/\n\s*\n|\n/).map(line => line.trim()).filter(Boolean);
    if (lines.length > 1 || clean.length < 420) return lines;
    const sentences = clean.match(/[^.!?]+(?:[.!?]+["'”’)]*|$)\s*/g) || [clean];
    const paragraphs = [];
    let current = '';
    for (const sentence of sentences) {
        if (current && (current + sentence).length > 340) { paragraphs.push(current.trim()); current = ''; }
        current += sentence;
    }
    if (current.trim()) paragraphs.push(current.trim());
    return paragraphs;
};
const eventSummaryLine = event => {
    const text = String(event.desc || event.details || '').replace(/\s+/g, ' ').trim();
    if (!text) return '';
    const sentence = text.match(/^.+?[.!?](?=\s|$)/)?.[0] || text;
    return sentence.length > 150 ? `${sentence.slice(0, 147).trimEnd()}…` : sentence;
};

// Team size and seats shown on event cards.
const teamSizeLabel = event => {
    const max = Math.max(1, Number.parseInt(event.maxGroupSize, 10) || 1);
    const min = Math.min(max, Math.max(1, Number.parseInt(event.minGroupSize, 10) || 1));
    return max === 1 ? 'Individual' : min === max ? `Team of ${max}` : `${min}–${max} members`;
};
const seatsLabel = info => !info ? '' : info.full ? 'Full' : `${info.seatsLeft} seat${info.seatsLeft === 1 ? '' : 's'} left`;
const BIOMIMICRY_EXAMPLES = [
    ['Gecko feet', 'Surgical adhesives that hold on wet tissue'],
    ['Mosquito mouthparts', 'Thinner, less painful microneedles'],
    ['Lotus leaf', 'Water-repellent coatings that resist germs'],
    ['Bone and nacre', 'Stronger, lighter implant scaffolds']
];

const SECTIONS = [
    'home',
    'events',
    'schedule',
    'team',
    'speakers',
    'gallery',
    'about',
    'game',
    'faq',
    'contact',
];

// Pages shown in the navbar (laptop) and in the phone menu.
const NAV_PAGES = [...SECTIONS.slice(1, 6), 'game', 'testimonials', 'nearby', 'contact'];

const ROUTES = {
    home: '/',
    about: '/about',
    events: '/events',
    schedule: '/schedule',
    team: '/team',
    speakers: '/speakers',
    gallery: '/gallery',
    game: '/game',
    faq: '/faq',
    testimonials: '/feedback',
    nearby: '/nearby',
    contact: '/contact'
};

const pageFromPath = () =>
    /^\/events\/[^/]+\/?$/.test(window.location.pathname)
        ? 'event'
        : Object.keys(ROUTES).find(
            k => ROUTES[k] === window.location.pathname.replace(/\/$/, '') || ROUTES[k] === window.location.pathname
        ) || 'home';

const currentEventSlug = () =>
    (window.location.pathname.match(/^\/events\/([^/]+)/) || [])[1] || '';


const decorativeArtwork = new Set([
    'background.png', 'backgroundbiovinci.png', 'DNA.png', 'footer-bg.png',
    'header-bg.png', 'genvision-heart-hero.png', 'genvision-heart-hero.webp'
]);
function siteImage(url) {
    return url && !decorativeArtwork.has(url.replace(/^\//, '')) ? url : '';
}

// Older installations may still have the original sample cards saved in site content.
const starterEventDescriptions = new Map([
    ['Expert Talks', 'Meet researchers and industry experts exploring nature-inspired biomedical innovation.'],
    ['Panel Discussion', 'A cross-disciplinary conversation on emerging biomedical technologies.'],
    ['Interactive Sessions', 'Participate in hands-on activities and collaborative learning.'],
    ['Workshops', 'Explore practical applications through guided workshops.'],
]);

const homeDefaults = {
    presenter: 'Symbiotek Presents',
    heroLogo: '/biovinci-logo.svg',
    location: 'IIT Bombay, Mumbai',
    aboutLink: 'Read more',
    eventsLink: 'View all events',
    feedbackLink: 'View all feedback',
    title: 'Genvision',
    year: '2027',
    institute: 'BSBE, IIT BOMBAY',
    theme: 'B I O V I N C I',
    themeImage: '',
    announcementsTitle: 'Announcements',
    tagline: "Nature's Solutions for Human Health",
    hero: '',
    countdownDate: '2027-01-09T00:00:00+05:30',
    joinButton: 'Participant dashboard',
    intro: 'Meet researchers, join hands-on sessions, and explore how nature inspires better healthcare.',
    aboutTitle: 'About Genvision',
    aboutTheme: 'The Biomimicry Theme',
    aboutImage: '',
    aboutText: 'Nature has spent millions of years evolving solutions to complex problems — from how cells communicate and tissues regenerate to how organisms move, adapt, and survive. Biomimicry asks a compelling question: What if we could learn from these biological solutions to develop better technologies for human health?',
    researchText: 'Biovinci is an interdisciplinary technical outreach event that explores how principles observed in nature inspire innovations in biomedical engineering. Through talks and interactions with experts from academia, industry, healthcare, and research, the event connects biological inspiration to practical applications in robotics, tissue engineering, artificial intelligence, drug discovery, diagnostics, and clinical medicine.',
    audienceText: 'By bringing together diverse perspectives, Biovinci aims to help students understand how ideas drawn from living systems can translate into technologies that address real-world healthcare challenges.',
    featuredTitle: 'Featured Events',
    scheduleTitle: 'Event Schedule',
    scheduleLink: 'View Full Schedule',
    dates: [
        { label: 'Day 01', day: '09', month: 'January', year: '2027', description: 'Events & Activities' },
        { label: 'Day 02', day: '10', month: 'January', year: '2027', description: 'Events & Activities' }
    ]
};

const initial = {
    home: homeDefaults,
    navigation: {
        home: 'Home', events: 'Events', schedule: 'Schedule', team: 'Team', speakers: 'Speakers',
        gallery: 'Gallery', about: 'About', game: 'Play Station', testimonials: 'Feedback', nearby: 'Stay & Food', faq: 'FAQs', contact: 'Contact',
        join: 'Join us', register: 'Register now', registerEvent: 'Register for this event',
        eventDetails: 'View event details', profile: 'View profile', galleryDetails: 'View photo',
        dayMode: 'Switch to day mode', nightMode: 'Switch to night mode'
    },
    about: {
        title: 'About', sub: 'Theme: Biomimicry', text: homeDefaults.aboutText, topics: '', img: '',
        eventKicker: 'The event',
        eventTitle: 'Genvision',
        facts: [
            { label: 'When', value: '' },
            { label: 'Where', value: 'IIT Bombay, Mumbai' },
            { label: 'Organised by', value: 'Symbiotek Council, Department of Biosciences and Bioengineering' }
        ],
        biovinciKicker: 'Genvision 2027',
        biovinciLogo: '/biovinci-logo.svg',
        biovinciText: [homeDefaults.aboutText, homeDefaults.researchText, homeDefaults.audienceText].join('\n\n'),
        themeLabel: 'Theme: BioVinci',
        themeItems: BIOMIMICRY_EXAMPLES.map(([title, text]) => ({ title, text })),
        eventsButton: 'View events'
    },
    contact: { title: 'Contact', sub: 'Reach the Genvision team', email: '', phone: '', address: '', link1Label: '', link1: '', link2Label: '', link2: '' },
    brand: {
        name: 'Genvision 2027',
        tagline: 'Nature’s solutions for human health:medical outreach event by BSBE, IIT Bombay',
        theme: 'Biomimicry',
        ticker: 'Biomimicry,Nature-inspired medicine,Biomedical engineering,Genvision 2027',
        date: 'Dates to be announced',
        venue: 'IIT Bombay, Powai, Mumbai',
        logo: 'https://res.cloudinary.com/nlzahcrj/image/upload/w_320/v1796513057/genvision2027/hpmilqzmw0ipouybpvds.png',
        hero: '',
        btnText: 'Register now'
    },



    events: {
        title: 'Events',
        sub: 'Explore workshops, talks and interactive experiences at Genvision 2027',

        items: []
    },

    schedule: {
        title: 'Schedule',
        sub: 'Explore the Genvision 2027 programme',
        emptyText: 'The schedule will be announced soon. Stay tuned!',

        days: [
            {
                name: 'Day 1',
                items: [
                    {
                        start: '09:30 AM',
                        end: '11:00 AM',
                        title: 'Event title',
                        desc: 'Add a short event description.',
                        venue: 'IIT Bombay campus',
                        details: ''
                    }
                ]
            },

            {
                name: 'Day 2',
                items: [
                    {
                        start: '09:30 AM',
                        end: '11:00 AM',
                        title: 'Event title',
                        desc: 'Add a short event description.',
                        venue: 'IIT Bombay campus',
                        details: ''
                    }
                ]
            },

            {
                name: 'Day 3',
                items: [
                    {
                        start: '09:30 AM',
                        end: '11:00 AM',
                        title: 'Event title',
                        desc: 'Add a short event description.',
                        venue: 'IIT Bombay campus',
                        details: ''
                    }
                ]
            }
        ]
    },

    team: {
        title: 'Our Team',
        sub: 'The people behind Genvision 2027',
        emptyText: 'Our coordinators will be announced soon. Stay tuned!',

        items: [
            {
                name: 'Name',
                role: 'Overall Coordinator',
                contact: 'email or phone',
                img: ''
            },
            {
                name: 'Name',
                role: 'Events Coordinator',
                contact: 'email or phone',
                img: ''
            },
            {
                name: 'Name',
                role: 'Design Coordinator',
                contact: 'email or phone',
                img: ''
            },
            {
                name: 'Name',
                role: 'Sponsorship Coordinator',
                contact: 'email or phone',
                img: ''
            }
        ]
    },

    speakers: {
        title: 'Speakers',
        sub: 'Experts from academia, industry, healthcare and research',
        emptyText: 'Speakers will be announced soon. Stay tuned!',

        items: [
            {
                name: 'To be announced',
                role: 'Designation, Organisation',
                bio: 'Speaker details coming soon.',
                img: ''
            }
        ]
    },

    gallery: {
        title: 'Gallery',
        sub: 'Moments from past editions',
        emptyText: 'Photos will be announced soon. Stay tuned!',

        items: [
            { img: '', caption: 'Photo 1' },
            { img: '', caption: 'Photo 2' },
            { img: '', caption: 'Photo 3' },
            { img: '', caption: 'Photo 4' },
            { img: '', caption: 'Photo 5' },
            { img: '', caption: 'Photo 6' }
        ]
    },

    game: {
        title: 'Game Corner',
        sub: 'Play, score and climb the leaderboard',
        catName: 'Cell Catcher',
        memName: 'Memory Match',
        quizName: 'Nature Quiz',
        rxName: 'Reflex',
        playerPlaceholder: 'Your name for the leaderboard',
        leaderboardLabel: 'leaderboard',
        scoresLabel: 'Shared scores'
    },

    // Sponsors: shown on the home page. Add each sponsor's name, logo, level (e.g. Title sponsor) and website link.
    sponsors: {
        title: 'Our Sponsors',
        sub: 'Partners who make Genvision 2027 possible',
        soonText: 'Our sponsors for Genvision 2027 will be announced soon.',
        items: []
    },

    testimonials: {
        title: 'Feedback',
        sub: 'What participants said about Genvision 2026',

        // Leave "event" empty for general feedback (home page and the General tab), or enter the event name exactly.
        items: [
            {
                quote: "Genvision 2026 was such a vibe! What I loved most was the perfect blend of innovation and learning. Every event felt fresh and inspiring, and the coordinators were dedicated throughout.",
                name: "Liza",
                institute: "The Institute of Science, Mumbai",
                event: ""
            },
            {
                quote: "The best part was the Genvision team and coordinators. They were calm, humble and supportive, and solved our problems without any complaints. For me, it was the best event of the new year.",
                name: "Taniya",
                institute: "The Institute of Science, Mumbai",
                event: ""
            },
            {
                quote: "Genvision is the best event I've ever attended. Amazing management, food and events, and every volunteer helped us a lot.",
                name: "Swasti",
                institute: "School of Applied Science and Technology, GTU",
                event: ""
            },
            {
                quote: "All the lectures and talks were well conducted, and the overall coordination was excellent. As my first visit to IIT Bombay, the whole experience was truly memorable and inspiring.",
                name: "Piyusha",
                institute: "Amity University, Mumbai",
                event: ""
            },
            {
                quote: "I'm thankful to every coordinator for answering all our questions about events, IIT and internships. Each team member was down to earth. I really want to attend Genvision again.",
                name: "Khushi",
                institute: "School of Applied Science and Technology, GTU",
                event: ""
            },
            {
                quote: "I liked every single thing about the event: the talks, the activities and the management. The whole Genvision team was amazing, and the campus tour was one of my favourite parts. Would love to come again!",
                name: "Jayshree",
                institute: "Gujarat Biotechnology University",
                event: ""
            },
            {
                quote: "My favourite moment from Genvision 2026 was Event X. I loved the way everything was planned!",
                name: "Liza",
                institute: "The Institute of Science, Mumbai",
                event: "Event X"
            },
            {
                quote: "I liked that it wasn't only about the intellectual part but also had fun elements. The murder mystery in Event X part 1 was very interesting.",
                name: "Shreeteeka",
                institute: "The Institute of Science, Mumbai",
                event: "Event X"
            },
            {
                quote: "Our spontaneous participation in Event X, and unexpectedly winning first prize in it!",
                name: "Piyusha",
                institute: "Amity University, Mumbai",
                event: "Event X"
            },
            {
                quote: "My favourite moment was Event X, where I got the chance to connect with so many minds.",
                name: "Khushi",
                institute: "School of Applied Science and Technology, GTU",
                event: "Event X"
            },
            {
                quote: "Event X was fun and we enjoyed it a lot. The quiz was also interesting.",
                name: "Shree",
                institute: "Gujarat Biotechnology University",
                event: "Quiz"
            },
            {
                quote: "Treasure Hunt was the most fun event to enjoy with friends, along with all the activities during the search.",
                name: "Prapti",
                institute: "Gujarat Biotechnology University",
                event: "Treasure Hunt"
            },
            {
                quote: "Winning first prize in the treasure hunt, and learning so many new things.",
                name: "Sameera",
                institute: "ZVM Unani Medical College",
                event: "Treasure Hunt"
            },
            {
                quote: "I really liked the concept of the treasure hunt.",
                name: "Rea",
                institute: "Reena Mehta College, Mumbai",
                event: "Treasure Hunt"
            },
            {
                quote: "One of our students won second place in the debate, which was a proud moment for us.",
                name: "Dr. Preetha Achary",
                institute: "Reena Mehta College, Mumbai",
                event: "Debate Competition"
            },
            {
                quote: "I liked the poster presentation because it gave us a platform to share our ideas, and it encouraged us.",
                name: "Nikita",
                institute: "The Institute of Science, Mumbai",
                event: "Poster Presentation"
            },
            {
                quote: "The best moment was when I presented my poster and my work was appreciated by Dr. Ram Karan.",
                name: "Rea",
                institute: "Reena Mehta College, Mumbai",
                event: "Poster Presentation"
            },
            {
                quote: "I really liked the poster presentation. The best moment was the prize distribution, because my group won second place.",
                name: "Taniya",
                institute: "The Institute of Science, Mumbai",
                event: "Poster Presentation"
            },
            {
                quote: "The lab visits were organised very systematically, and the interaction with PhD scholars was a learning experience. The talks by experts were excellent too.",
                name: "Dr. Preetha Achary",
                institute: "Reena Mehta College, Mumbai",
                event: "Lab visit"
            },
            {
                quote: "My favourite part was the lab visit, where I learned a lot of new things and we discussed research.",
                name: "Aaliya",
                institute: "Bhavan's College, Mumbai",
                event: "Lab visit"
            },
            {
                quote: "The lab visits and the talk sessions gave great insights!",
                name: "Pratiksha",
                institute: "Ramniranjan Jhunjhunwala College",
                event: "Lab visit"
            }
        ]
    },

    faq: {
        title: 'FAQs',
        sub: '',

        items: [
            {
                q: 'Who can attend?',
                a: 'To be announced.'
            },
            {
                q: 'How do I register?',
                a: 'Tap the Register button at the top of the page, fill in the form and complete the payment.'
            },
            {
                q: 'Is there a registration fee?',
                a: 'See the ticket options in the registration form.'
            },
            {
                q: 'Where is the venue?',
                a: 'IIT Bombay, Powai, Mumbai.'
            }
        ]
    },

    register: {
        title: 'Register for Genvision 2027',
        intro: 'Fill in your details, complete the payment and submit.',

        tickets: [
            {
                name: 'Student',
                price: '0',
                desc: ''
            },
            {
                name: 'Professional / Faculty',
                price: '0',
                desc: ''
            }
        ],

        upi: 'yourupi@bank',
        payee: 'Payee name',
        qr: '',
        payLink: '',
        terms: 'I confirm that the details above are correct.',
        successText: 'Thank you for registering! We will confirm your registration by email after verifying the payment.'
    },

    footer: {
        text: '© Genvision 2027, BSBE, IIT Bombay',
        backgroundImage: '',
        institution: 'Indian Institute of Technology Bombay',
        address: 'Powai, Mumbai – 400076, Maharashtra, India',
        linkedin: 'https://www.linkedin.com/in/symbiotek-iit-bombay/',
        youtube: 'https://www.youtube.com/@SymbiotekIITB',
        instagram: 'https://www.instagram.com/genvision_iitb/',
        email: 'genvisioniitb@gmail.com',
        mapQuery: 'IIT Bombay, Powai, Mumbai'
    }
};


const contentItemTemplates = {
    'events.items': { name: '', category: '', desc: '', details: '', date: '', time: '', venue: '', duration: '', eligibility: '', capacity: '', minGroupSize: 1, maxGroupSize: 1, fee: '', img: '', img2: '', img3: '', img4: '', videoUrl: '', documentUrl: '', poster: '', sponsor: '', active: true, registrationClosed: false, featured: true, questionnaire: [] },
    'team.items': { name: '', role: '', contact: '', bio: '', img: '', order: '' },
    'speakers.items': { name: '', role: '', organisation: '', img: '', talkTitle: '', talkDate: '', talkTime: '', talkVenue: '', talkAbstract: '', bio: '', topics: '', linkedin: '', website: '', contact: '', img2: '', img3: '', img4: '', videoUrl: '', documentUrl: '' },
    'gallery.items': { img: '', caption: '' },
    'faq.items': { q: '', a: '' },
    'testimonials.items': { quote: '', name: '', institute: '', event: '' },
    'sponsors.items': { name: '', category: '', tier: '', logo: '', url: '' },
    'about.facts': { label: '', value: '' },
    'about.themeItems': { title: '', text: '' },
    'home.dates': { label: '', day: '', month: '', year: '', description: '' }
};

function editableContent(saved) {
    const content = copy(initial);
    for (const key of Object.keys(content)) content[key] = { ...content[key], ...saved[key] };
    for (const [path, template] of Object.entries(contentItemTemplates)) {
        const [section, list] = path.split('.');
        content[section][list] = content[section][list].map(item => ({ ...copy(template), ...item, ...(Object.hasOwn(template, 'img') && { img: siteImage(item.img) }), ...(Object.hasOwn(template, 'img2') && { img2: siteImage(item.img2), img3: siteImage(item.img3), img4: siteImage(item.img4) }) }));
    }
    content.schedule = { ...initial.schedule, ...normalizeSchedule(saved.schedule || initial.schedule) };
    return content;
}

const games = [
    {
        id: 'cat',
        name: 'Cell Catcher',
        unit: '',
        high: true,
        rules: 'Drag your cell to eat the green dots (+1 each) and dodge the outlined amber ones. You have 3 lives, and the dots speed up as your score grows.'
    },
    {
        id: 'mem',
        name: 'Memory Match',
        unit: ' moves',
        high: false,
        rules: 'Flip two cards at a time to find all 6 matching pairs. Fewest moves wins.'
    },
    {
        id: 'quiz',
        name: 'Nature Quiz',
        unit: '/5',
        high: true,
        rules: 'Answer 5 questions on nature-inspired science. One try per question; most correct answers wins.'
    },
    {
        id: 'rx',
        name: 'Reflex',
        unit: ' ms',
        high: false,
        rules: 'Tap to start, wait for the box to turn green, then tap as fast as you can. Tapping early doesn\'t count. Lowest time wins.'
    }
];


const copy = o => JSON.parse(JSON.stringify(o));


function normalizeSchedule(schedule = {}) {

    if (Array.isArray(schedule.days)) return schedule;

    const days = [];

    (schedule.items || []).forEach(item => {

        const raw = String(item.time || '');

        const match = raw.match(
            /^\s*(Day\s*\d+)\s*[·|,-]?\s*(.*)$/i
        );

        const dayName = match ? match[1] : 'Day 1';
        const time = match ? match[2] : raw;

        let day = days.find(
            d => d.name.toLowerCase() === dayName.toLowerCase()
        );

        if (!day) {
            day = {
                name: dayName,
                items: []
            };

            days.push(day);
        }

        day.items.push({
            start: time,
            end: '',
            title: item.title || '',
            desc: item.desc || '',
            venue: item.venue || 'IIT Bombay campus',
            details: item.details || ''
        });

    });

    return {
        ...schedule,
        days: days.length
            ? days
            : [
                { name: 'Day 1', items: [] },
                { name: 'Day 2', items: [] },
                { name: 'Day 3', items: [] }
            ]
    };
}


// Team hierarchy: roles start with "Overall Coordinator", "Manager" or "Coordinator", optionally followed by " · <team>".
const teamRank = role => /^\s*(overall|oc\b)/i.test(role || '') ? 0 : /^\s*manager/i.test(role || '') ? 1 : /^\s*coordinator/i.test(role || '') ? 2 : 3;
const teamOf = role => String(role || '').split(' · ').slice(1).join(' · ');
const initials = name => String(name || '').trim().split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase() || '').join('');

// Sponsor tiles take the colour of the logo's own background (read from its corners), so a logo on black
// sits in a black tile instead of a black box on cream. Transparent logos, or images we can't read, keep the cream tile.
function logoBackground(url, done) {
    if (!url || typeof document === 'undefined') return;
    const probe = new window.Image();
    probe.crossOrigin = 'anonymous';
    probe.onload = () => {
        try {
            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = 16;
            const ctx = canvas.getContext('2d', { willReadFrequently: true });
            ctx.drawImage(probe, 0, 0, 16, 16);
            const corners = [[0, 0], [15, 0], [0, 15], [15, 15]].map(([x, y]) => ctx.getImageData(x, y, 1, 1).data);
            if (corners.some(c => c[3] < 230)) return;
            const avg = i => Math.round(corners.reduce((sum, c) => sum + c[i], 0) / 4);
            const spread = Math.max(...[0, 1, 2].map(i => Math.max(...corners.map(c => c[i])) - Math.min(...corners.map(c => c[i]))));
            if (spread > 40) return;
            done(`rgb(${avg(0)}, ${avg(1)}, ${avg(2)})`);
        } catch { /* image not readable: keep the default tile */ }
    };
    probe.src = url;
}

function SponsorLogo({ logo, name }) {
    const [background, setBackground] = useState('');
    useEffect(() => { setBackground(''); logoBackground(logo, setBackground); }, [logo]);
    return (
        <span className={`botanical-sponsor-logo${background ? ' has-logo-bg' : ''}`} style={background ? { background } : undefined}>
            {logo ? <img src={logo} alt={name || 'Sponsor'} loading="lazy" /> : <b>{name}</b>}
        </span>
    );
}

function GallerySlideshow({ photos }) {
    const [index, setIndex] = useState(0);
    const [playing] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    // Direction of the last change, so the new photo slides in from the right (next) or the left (previous).
    const [direction, setDirection] = useState(1);
    const touchStart = useRef(null);
    const current = index % photos.length;
    const photo = photos[current];
    const move = step => { setDirection(step); setIndex(value => (value + step + photos.length) % photos.length); };
    // Phones: swipe left or right on the photo to change it.
    const onTouchStart = event => { const t = event.touches[0]; touchStart.current = { x: t.clientX, y: t.clientY }; };
    const onTouchEnd = event => {
        const start = touchStart.current;
        touchStart.current = null;
        if (!start || photos.length < 2) return;
        const t = event.changedTouches[0];
        const dx = t.clientX - start.x;
        if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(t.clientY - start.y)) move(dx < 0 ? 1 : -1);
    };

    // Auto-play every 5 seconds. It keeps running while the mouse is over the photo or after an arrow is clicked;
    // a manual change just restarts the 5-second wait.
    useEffect(() => {
        if (!playing || photos.length < 2) return;
        const timer = window.setTimeout(() => { setDirection(1); setIndex(value => (value + 1) % photos.length); }, 5000);
        return () => window.clearTimeout(timer);
    }, [index, playing, photos.length]);

    return (
        <figure className="botanical-slideshow" aria-label="Photos from the Genvision gallery">
            <div className="botanical-slide-frame" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
                <img key={photo.img} className={direction < 0 ? 'slide-prev' : 'slide-next'} src={photo.img} alt={photo.caption || 'Photo from the Genvision gallery'} fetchPriority={current === 0 ? 'high' : 'auto'} draggable="false" />
                {photos.length > 1 && <>
                    {/* Laptops: arrow buttons on each side. Phones swipe instead, so the arrows are hidden there. */}
                    <button type="button" className="botanical-slide-arrow prev" aria-label="Previous gallery photo" onClick={() => move(-1)}><ChevronLeft size={22} /></button>
                    <button type="button" className="botanical-slide-arrow next" aria-label="Next gallery photo" onClick={() => move(1)}><ChevronRight size={22} /></button>
                </>}
            </div>
            <figcaption>
                <a href="/gallery">View gallery <ArrowUpRight size={16} aria-hidden="true" /></a>
            </figcaption>
        </figure>
    );
}

function App() {

    // Show the last saved website content straight away (kept in this browser) instead of the starter
    // placeholders, then replace it with fresh content from the server. On a first visit with nothing saved yet,
    // the page body stays hidden until the content arrives, so placeholders never flash.
    const [data, setData] = useState(() => {
        try {
            const cached = JSON.parse(localStorage.getItem('gv_content_cache') || 'null');
            if (cached && typeof cached === 'object') return editableContent(cached);
        } catch { /* ignore a broken cache */ }
        return editableContent({});
    });
    const [hadCachedContent] = useState(() => { try { return !!localStorage.getItem('gv_content_cache'); } catch { return false; } });
    const [contentReady, setContentReady] = useState(false);
    const publicEvents = data.events.items.filter(event =>
        event.active !== false &&
        (!starterEventDescriptions.has(event.name) || event.img || event.img2 || event.img3 || event.img4 || event.videoUrl ||
            starterEventDescriptions.get(event.name) !== event.desc)
    );
    const featuredEvents = publicEvents.filter(event => event.featured !== false).slice(0, 6);
    // Feedback: general quotes (no event) show on the home page (first 3) and the General tab of the Feedback page;
    // quotes tagged with an event name get that event's tab.
    const feedbackItems = (data.testimonials?.items || []).filter(item => item.quote?.trim());
    const homeFeedback = feedbackItems.filter(item => !item.event?.trim()).slice(0, 3);
    const feedbackGroups = (() => {
        const groups = [{ key: 'general', title: 'General', items: feedbackItems.filter(item => !item.event?.trim()) }];
        const eventOrder = data.events.items.map(event => event.name.trim().toLowerCase());
        const tagged = feedbackItems.filter(item => item.event?.trim());
        const keys = [...new Set(tagged.map(item => item.event.trim().toLowerCase()))]
            .sort((a, b) => (eventOrder.indexOf(a) + 1 || 999) - (eventOrder.indexOf(b) + 1 || 999));
        for (const key of keys) {
            const named = data.events.items.find(event => event.name.trim().toLowerCase() === key);
            groups.push({ key, title: named ? named.name.trim() : tagged.find(item => item.event.trim().toLowerCase() === key).event.trim(), items: tagged.filter(item => item.event.trim().toLowerCase() === key) });
        }
        return groups.filter(group => group.items.length);
    })();
    const [feedbackTab, setFeedbackTab] = useState('general');
    const [nearby, setNearby] = useState(null);
    const [nearbyTab, setNearbyTab] = useState('stay');

    const activeFeedback = feedbackGroups.find(group => group.key === feedbackTab) || feedbackGroups[0];
    // Phones show the first paragraph of the About text, with Read more for the rest.
    const [aboutOpen, setAboutOpen] = useState(false);
    // About page on phones: each card shows its first paragraph until Read more is tapped.
    const [aboutMore, setAboutMore] = useState({});
    const heroWhen = formatEventDates(data.home?.dates);
    const galleryPhotos = data.gallery.items.filter(photo => photo.img);
    const aboutPhoto = siteImage(data.home.aboutImage);
    const [announcements, setAnnouncements] = useState([]);
    useEffect(() => {
    const fetchAnnouncements = async () => {
        try {
            const res = await api.get('/announcements');
setAnnouncements(res.data);
        } catch (error) {
            console.error('Failed to load announcements:', error);
        }
    };

    fetchAnnouncements();
}, []);
    const [loading, setLoading] = useState(true);

    const [dark, setDark] = useState(
        () => localStorage.getItem('gv_theme') === 'dark'
    );

    const [page, setPage] = useState(pageFromPath);

    // Nearby stay and food list, loaded when its page is opened.
    useEffect(() => {
        if (page !== 'nearby' || nearby) return;
        api.get('/content/nearby')
            .then(r => setNearby(r.data))
            .catch(() => setNearby({ failed: true, items: [] }));
    }, [page, nearby]);

    // Seats left per event, loaded for the event cards on the home and events pages.
    const [eventSeats, setEventSeats] = useState(null);
    useEffect(() => {
        if ((page !== 'home' && page !== 'events') || eventSeats) return;
        api.get('/portal/event-seats')
            .then(r => setEventSeats(Object.fromEntries((r.data.events || []).map(item => [item.id, item]))))
            .catch(() => setEventSeats({}));
    }, [page, eventSeats]);
    const eventFacts = event => [teamSizeLabel(event), seatsLabel(eventSeats?.[event.portalId || event.name]), event.eligibility?.trim()].filter(Boolean);
    const [eventSlugState, setEventSlugState] = useState(currentEventSlug);
    // Our Team page: one group per team (all event teams together under "Events"), plus a group for the Overall
    // Coordinators. Only one group is shown at a time. In each group, managers come first, then coordinators.
    const teamGroups = useMemo(() => {
        const people = (data?.team?.items || []).filter(person => person.name && person.name !== 'Name');
        // Members with an Order number come first (lowest first); everyone else is listed Z to A.
        const rankOf = person => { const n = parseFloat(person.order); return Number.isFinite(n) ? n : Infinity; };
        const byTeam = (a, b) => (teamRank(a.role) - teamRank(b.role)) || (rankOf(a) - rankOf(b) || 0) || b.name.trim().localeCompare(a.name.trim(), undefined, { sensitivity: 'base' });
        const groups = new Map([['oc', { key: 'oc', title: 'Overall Coordinators', people: [] }]]);
        const add = (title, person) => {
            const key = title.toLowerCase();
            if (!groups.has(key)) groups.set(key, { key, title, people: [] });
            if (!groups.get(key).people.includes(person)) groups.get(key).people.push(person);
        };
        const teamName = person => teamOf(person.role).split(' · ')[0].trim();
        const singleTeams = new Set(people.map(teamName).filter(name => name && !name.includes('/')).map(name => name.toLowerCase()));
        for (const person of people) {
            if (teamRank(person.role) === 0) { groups.get('oc').people.push(person); continue; }
            const team = teamName(person);
            // "Design/Social Media" puts the person in both the Design and the Social Media group, because both teams
            // exist on their own. A name like "Web/Technical" whose parts aren't separate teams stays one group.
            const parts = team ? team.split('/').map(name => name.trim()).filter(Boolean) : [];
            const names = parts.length > 1 && parts.every(name => singleTeams.has(name.toLowerCase())) ? parts : team ? [team] : [];
            if (!names.length) add('Team', person);
            names.forEach(name => add(name, person));
        }
        return [...groups.values()].filter(group => group.people.length).map(group => ({ ...group, people: group.people.sort(byTeam) }));
    }, [data?.team?.items]);
    const [teamTab, setTeamTab] = useState('oc');
    const activeTeam = teamGroups.find(group => group.key === teamTab) || teamGroups[0];
    // Card label: "Overall Coordinator", or "Manager" / "Coordinator", plus the event for event teams.
    const teamCardRole = person => {
        const parts = String(person.role || '').split(' · ').map(part => part.trim()).filter(Boolean);
        return [parts[0], ...parts.slice(2)].filter(Boolean).join(' · ');
    };
    const [menu, setMenu] = useState(false);
    const [regOpen, setRegOpen] = useState(false);
    const [activeCard, setActiveCard] = useState(null);
    const [participantLoggedIn, setParticipantLoggedIn] = useState(
        () => !!localStorage.getItem('gv_participant_token')
    );

    useEffect(() => {
        const token = localStorage.getItem('gv_participant_token');
        if (!token) return;
        api.get('/portal/me', { headers: { Authorization: `Bearer ${token}` } })
            .then(() => setParticipantLoggedIn(true))
            .catch(err => {
                if (err.response?.status === 401 || err.response?.status === 403) {
                    localStorage.removeItem('gv_participant_token');
                    setParticipantLoggedIn(false);
                }
            });
    }, []);

    const participantLabel = participantLoggedIn ? 'Dashboard' : 'Register/Login';

    const [admin, setAdmin] = useState(
        !!localStorage.getItem('gv_admin_token')
    
    );

    const [adminTab, setAdminTab] = useState('content');
    const [message, setMessage] = useState('');

    const onAdminPage = window.location.pathname === '/admin';
    const [crawlerEnabled, setCrawlerEnabled] = useState(null);
    const [savingCrawler, setSavingCrawler] = useState(false);

    useEffect(() => {
        if (onAdminPage && !admin) return;
        const controller = new AbortController();
        let loadingSetting = false;
        async function refreshCrawler() {
            if (loadingSetting || document.hidden) return;
            loadingSetting = true;
            try {
                const { data } = await api.get('/content/crawler', { signal: controller.signal });
                if (!controller.signal.aborted) setCrawlerEnabled(data.enabled === true);
            } catch {
                // The public cursor stays off if the setting cannot be loaded.
            } finally {
                loadingSetting = false;
            }
        }
        refreshCrawler();
        const interval = onAdminPage ? null : window.setInterval(refreshCrawler, 30000);
        if (!onAdminPage) document.addEventListener('visibilitychange', refreshCrawler);
        return () => {
            controller.abort();
            if (interval !== null) window.clearInterval(interval);
            document.removeEventListener('visibilitychange', refreshCrawler);
        };
    }, [onAdminPage, admin]);

    async function updateCrawler(enabled) {
        setSavingCrawler(true);
        try {
            const { data } = await api.put('/content/crawler', { enabled });
            setCrawlerEnabled(data.enabled === true);
            setMessage(data.enabled ? 'Jellyfish cursor enabled site-wide.' : 'Jellyfish cursor disabled site-wide.');
        } catch (error) {
            setMessage(error.response?.data?.message || 'The jellyfish cursor setting could not be saved.');
        } finally {
            setSavingCrawler(false);
        }
    }



    // The header logo just goes to the home page (the admin is opened at /admin).
    const handleBrandClick = () => {

        navigate('home');

    };


    useEffect(() => {

        api.get('/content')

            .then(r => {
                setData(editableContent(r.data));
                setContentReady(true);
                try { localStorage.setItem('gv_content_cache', JSON.stringify(r.data)); } catch { /* storage full or blocked */ }
            })

            .catch(() => setMessage(
                'API unavailable — showing the starter content. Start the Express server to enable database features.'
            ))

            .finally(() => setLoading(false));

    }, []);


    useEffect(() => {

        document.documentElement.dataset.theme = dark
            ? 'dark'
            : 'light';

        localStorage.setItem(
            'gv_theme',
            dark ? 'dark' : 'light'
        );

    }, [dark]);


    useEffect(() => {

        const onPop = () => {

            setPage(pageFromPath());
            setEventSlugState(currentEventSlug());

            window.scrollTo(0, 0);
        };

        window.addEventListener('popstate', onPop);

        return () => window.removeEventListener('popstate', onPop);

    }, []);


    const navigate = (key) => {

        const path = ROUTES[key] || '/';

        // Public pages live on the IITB site; only Bio-Arcade stays in this app.
        const external = publicUrl(path);
        if (external) { window.location.assign(external); return; }

        if (window.location.pathname !== path) {
            window.history.pushState({}, '', path);
        }

        setPage(key);
        setMenu(false);

        window.scrollTo({
            top: 0,
            behavior: 'smooth'
        });
    };


    const openEvent = event => {
        const path = `/events/${eventSlug(event)}`;
        const external = publicUrl(path);
        if (external) { window.location.assign(external); return; }
        if (window.location.pathname !== path) window.history.pushState({}, '', path);
        setActiveCard(null);
        setEventSlugState(eventSlug(event));
        setPage('event');
        setMenu(false);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };


    useEffect(() => {

        const onKey = e => {

            if (e.key === 'Escape') {

                setMenu(false);
                setRegOpen(false);
                setActiveCard(null);
            }
        };

        window.addEventListener('keydown', onKey);

        return () => window.removeEventListener('keydown', onKey);

    }, []);


    const saveContent = async () => {

        try {

            if (data.home.countdownDate && !Number.isFinite(Date.parse(data.home.countdownDate))) {
                setMessage('Enter a valid countdown date and time, such as 2027-01-09T00:00:00+05:30.');
                return;
            }
            const r = await api.put('/content', data);

            if (r.data?.content) {
                setData(d => ({
                    ...d,
                    ...r.data.content
                }));
            }

            setMessage(
                'Saved successfully. Public pages now use the saved content.'
            );

        } catch (e) {

            setMessage(
                e.response?.data?.message ||
                'Save failed. Check your admin login and API connection.'
            );
        }
    };


    const login = async (e) => {

        e.preventDefault();

        const f = new FormData(e.currentTarget);

        try {

            await api.post('/auth/login', {
                email: f.get('email'),
                password: f.get('password')
            }).then(r => localStorage.setItem(
                'gv_admin_token',
                r.data.token
            ));

            setAdmin(true);
            setMessage('Admin access granted.');

        } catch (e) {

            setMessage(
                e.response?.data?.message || 'Login failed.'
            );
        }
    };


    const logout = () => {

        localStorage.removeItem('gv_admin_token');

        setAdmin(false);
        setAdminTab('content');
    };


    const sectionTitle = (key) => data[key]?.title || data.navigation?.[key] || key;


    const navLabel = key => data.navigation[key];


    const pageHeader = key => (

        <div className="page-heading">

            <span className="eyebrow">
    
            </span>

            <h1>{sectionTitle(key)}</h1>

            {data[key]?.sub && <p>{data[key].sub}</p>}

            <div className="heading-rule">
                <span />
            </div>

        </div>
    );


    if (window.location.pathname === '/participant') {
        return <>
            <Portal onClose={() => window.location.assign(publicUrl('/') || '/')} />
            {crawlerEnabled && <CursorCrawler />}
        </>;
    }
    if (window.location.pathname === '/admin') {
        return (
            <main className="admin-page">
                <header className="admin-page-header">
                    <h1>Genvision admin</h1>
                    <div>
                        <a href="/">View website</a>
                        {admin && <button type="button" onClick={logout}>Sign out</button>}
                    </div>
                </header>
                {admin ? (
                    <>
                        <nav className="admin-toolbar" aria-label="Admin sections">
                            {[
                                ['content', 'Website content'],
                                ['portal', 'Participants'],
                                ['announcements', 'Announcements']
                            ].map(([key, label]) => (
                                <button key={key} type="button" aria-pressed={adminTab === key}
                                    className={adminTab === key ? 'active' : ''} onClick={() => setAdminTab(key)}>
                                    {label}
                                </button>
                            ))}
                        </nav>
                        {adminTab === 'content' && (contentReady ? (
                            <AdminEditor data={data} setData={setData} onSave={saveContent} onMessage={setMessage} siteEffects={(
                                <div className="admin-crawler-setting">
                                    <label>
                                        <input type="checkbox" checked={crawlerEnabled === true}
                                            disabled={crawlerEnabled === null || savingCrawler}
                                            onChange={event => updateCrawler(event.target.checked)} />
                                        Jellyfish cursor
                                    </label>
                                    <p>Applies site-wide on mouse and trackpad devices when reduced motion is off. Changes save immediately.</p>
                                </div>
                            )} />
                        ) : <p>{loading ? 'Loading website content…' : 'Could not load website content. Reload before editing.'}</p>)}
                        {adminTab === 'portal' && <PortalAdmin />}
                        {adminTab === 'announcements' && <AnnouncementAdmin />}
                    </>
                ) : (
                    <form className="admin-login" onSubmit={login}>
                        <h2>Sign in</h2>
                        <label>Email<input name="email" type="email" required autoComplete="username" /></label>
                        <label>Password<input name="password" type="password" required autoComplete="current-password" /></label>
                        <button className="btn">Sign in</button>
                    </form>
                )}
                {message && <p className="admin-page-message" role="status">{message} <button onClick={() => setMessage('')}>Dismiss</button></p>}
            </main>
        );
    }

    return (

        <>
            <style>{`
                .announcement-row {
                    width: 100%;
                    border: 0;
                    background: transparent;
                    color: inherit;
                    text-align: left;
                    cursor: pointer;
                    font: inherit;
                }
                .announcement-row:hover .announcement-title { color: #75F0D2 !important; }
                .gv-announcement-backdrop {
                    position: fixed; inset: 0; z-index: 3000;
                    background: rgba(0, 12, 17, .68);
                    backdrop-filter: blur(7px);
                    display: flex; justify-content: flex-end;
                }
                .gv-announcement-drawer {
                    position: relative; width: min(480px, 100%);
                    height: 100%; overflow-y: auto; box-sizing: border-box;
                    padding: 76px 42px 42px;
                    color: #e8fff8;
                    background: linear-gradient(145deg, #063b37, #071d25 75%);
                    border-left: 1px solid rgba(32,205,176,.45);
                    box-shadow: -18px 0 60px rgba(0,0,0,.35);
                    animation: gvDrawerIn .28s ease-out;
                }
                .gv-announcement-close {
                    position: absolute; top: 22px; right: 22px;
                    width: 42px; height: 42px; display: grid; place-items: center;
                    border: 1px solid rgba(117,240,210,.35); border-radius: 50%;
                    background: rgba(255,255,255,.06); color: #e8fff8; cursor: pointer;
                }
                .gv-announcement-kicker {
                    display: inline-block; color: #75f0d2; font-size: 11px;
                    font-weight: 800; letter-spacing: 2px; text-transform: uppercase;
                    margin-bottom: 18px;
                }
                .gv-announcement-drawer h2 {
                    margin: 0; font-size: clamp(26px, 4vw, 36px);
                    line-height: 1.2; color: #f1fffb;
                }
                .gv-announcement-drawer-rule {
                    width: 64px; height: 3px; margin: 26px 0;
                    background: #20cdb0; border-radius: 5px;
                }
                .gv-announcement-drawer p {
                    color: rgba(232,255,248,.86); font-size: 16px; line-height: 1.8;
                    white-space: pre-wrap;
                }
                .gv-announcement-drawer time {
                    display: block; margin-top: 28px; color: #75f0d2;
                    font-size: 13px;
                }
                @keyframes gvDrawerIn { from { transform: translateX(35px); opacity: .5; } to { transform: translateX(0); opacity: 1; } }
                @media (max-width: 600px) {
                    .latest-announcements { padding: 18px 5% !important; }
                    .latest-announcements .announcement-panel { width: 100% !important; }
                    .gv-announcement-backdrop { align-items: flex-end; }
                    .gv-announcement-drawer {
                        width: 100%; height: auto; max-height: 82vh;
                        border-left: 0; border-top: 1px solid rgba(32,205,176,.45);
                        border-radius: 22px 22px 0 0; padding: 68px 25px 32px;
                        animation: gvDrawerUp .28s ease-out;
                    }
                    @keyframes gvDrawerUp { from { transform: translateY(35px); opacity: .5; } to { transform: translateY(0); opacity: 1; } }
                }
            `}</style>

            {crawlerEnabled && <CursorCrawler />}

            {/* Branded loading screen on a first visit, until the website content arrives (styles in index.html). */}
            {loading && !hadCachedContent && (
                <div className="gv-loader" role="status" aria-label="Loading Genvision 2027">
                    <img src={data.brand.logo || initial.brand.logo} alt="" />
                </div>
            )}

            <div className="hex-bg" />

            <header className="header botanical-header">

                <div className="nav">

                    <button
                        className="brand"
                        onClick={handleBrandClick}
                        title={data.brand.name}
                    >

                       <img
    src={data.brand.logo || initial.brand.logo}
    alt=""
    className="navbar-logo"
/>

                        <span>{data.brand.name}</span>

                    </button>


                    <nav className="desktop-nav">

                        {NAV_PAGES.map(s => (

                            <button
                                className={page === s || (page === 'event' && s === 'events') ? 'active' : ''}
                                key={s}
                                onClick={() => navigate(s)}
                            >
                                {navLabel(s)}
                            </button>

                        ))}

                    </nav>


                    <div className="nav-actions">

                        


                        <button
                            className="btn register-top"
                            onClick={() => window.location.assign('/participant')}
                        >
                            {participantLabel}
                        </button>


                        <button
                            className="icon-btn"
                            aria-label="Open menu"
                            onClick={() => setMenu(true)}
                        >
                            <Menu />
                        </button>

                    </div>

                </div>

            </header>


            {menu && (

                <>

                    <div
                        className="backdrop"
                        onClick={() => setMenu(false)}
                    />

                    <nav className="side-menu">

                        <button
                            className="icon-btn close-menu"
                            onClick={() => setMenu(false)}
                        >
                            <X />
                        </button>


                        {/* Same pages as the laptop navbar (Login / Dashboard stays in the header) */}
                        {NAV_PAGES.map((s, i) => (

                            <button
                                key={s}
                                className={`menu-link c${i % 4} ${page === s || (page === 'event' && s === 'events') ? 'active' : ''}`}
                                onClick={() => navigate(s)}
                            >
                                {navLabel(s)}
                            </button>

                        ))}


                        <button
                            className="theme-toggle"
                            onClick={() => setDark(v => !v)}
                        >

                            {dark
                                ? <Sun size={18} />
                                : <Moon size={18} />
                            }

                            {dark
                                ? data.navigation.dayMode
                                : data.navigation.nightMode
                            }

                        </button>


                        {admin && (

                            <button
                                className="theme-toggle"
                                onClick={() => {
                                    setMenu(false);
                                    window.location.assign('/admin');
                                }}
                            >
                                Admin panel
                            </button>

                        )}

                    </nav>

                </>

            )}


            <main className={page === 'home' ? 'botanical-home' : 'botanical-page'}
                key={page === 'event' ? `event-${eventSlugState}` : page}
                style={loading && !hadCachedContent ? { visibility: 'hidden' } : undefined}>

                {page === 'home' && (

                    <>

                

                        <section className="botanical-hero">
                            <div className={`botanical-inner botanical-hero-layout${galleryPhotos.length ? ' has-gallery' : ''}`}>
                                <div className="botanical-hero-copy">
                                    <p className="botanical-kicker">{data.home.presenter}</p>
                                    {data.home.heroLogo && <img className="botanical-hero-logo" src={data.home.heroLogo} alt="BioVinci" width="756" height="244" />}
                                    <h1>{data.home.title} <span>{data.home.year}</span></h1>
                                    <p className="botanical-tagline">{data.home.tagline}</p>
                                    {heroWhen && (
                                        <p className="botanical-when">
                                            <span><CalendarDays size={17} aria-hidden="true" /> {heroWhen}</span>
                                            {data.home.location && <span><MapPin size={17} aria-hidden="true" /> {data.home.location}</span>}
                                        </p>
                                    )}
                                    <div className="botanical-hero-actions">
                                        <a className="botanical-button" href={participantLoggedIn ? '/participant' : REGISTRATION_URL}>
                                            {participantLoggedIn ? data.home.joinButton : 'Register now'} <ArrowUpRight size={17} aria-hidden="true" />
                                        </a>
                                        <a className="botanical-text-link" href="/schedule">
                                            {data.navigation.schedule} <ArrowUpRight size={16} aria-hidden="true" />
                                        </a>
                                    </div>
                                    {Number.isFinite(Date.parse(data.home.countdownDate)) && (
                                        <div className="botanical-countdown">
                                            <p className="botanical-countdown-label">Countdown to {data.home.title ? `${data.home.title.charAt(0)}${data.home.title.slice(1).toLowerCase()}` : 'Genvision'} {data.home.year}</p>
                                            <Countdown key={data.home.countdownDate} date={data.home.countdownDate} />
                                        </div>
                                    )}
                                </div>
                                {galleryPhotos.length > 0 && <GallerySlideshow photos={galleryPhotos} />}
                            </div>
                        </section>

{/* ANNOUNCEMENTS BAR */}
{announcements.length > 0 && (
    <section className="latest-announcements">
        <div className="announcement-panel">

            <h2>{data.home.announcementsTitle}</h2>

            <div className="announcement-divider" />

            <div className={`announcement-ticker${announcements.length === 1 ? ' is-static' : ''}`}>
                <div className="announcement-track">

                    {announcements.map((item, index) => (
                        <button
                            type="button"
                            className="announcement-item"
                            key={`${item._id || index}-${index}`}
                            onClick={() =>
                                setActiveCard({ kind: 'Announcement', item })
                            }
                        >
                            {item.title}
                            <span className="announcement-arrow">›</span>
                        </button>
                    ))}

                </div>
            </div>

        </div>
    </section>
)}
                        <section className="botanical-about">
                            <div className={`botanical-inner botanical-about-grid${aboutPhoto ? ' has-photo' : ''}`}>
                                {aboutPhoto && <img src={aboutPhoto} alt="" loading="lazy" />}
                                {/* Short intro on the home page; the full story of Genvision and BioVinci is on the About page. */}
                                <div className="botanical-about-copy is-open">
                                    <h2>{/^about biovinci$/i.test(data.home.aboutTitle?.trim()) ? homeDefaults.aboutTitle : data.home.aboutTitle}</h2>
                                    {splitParagraphs(data.home.aboutText).slice(0, 1).map((line, index) => <p key={index}>{line}</p>)}
                                    <a className="botanical-text-link botanical-about-more" href="/about"
                                        onClick={event => { event.preventDefault(); navigate('about'); }}>
                                        {data.home.aboutLink || 'Read more'} <ArrowUpRight size={16} aria-hidden="true" />
                                    </a>
                                </div>
                            </div>
                        </section>

                        {featuredEvents.length > 0 && <section className="botanical-events">
                            <div className="botanical-inner">
                                <div className="botanical-section-heading">
                                    <h2>{data.home.featuredTitle}</h2>
                                    <a className="botanical-text-link" href="/events">
                                        {data.home.eventsLink || 'View all events'} <ArrowUpRight size={16} aria-hidden="true" />
                                    </a>
                                </div>
                                <div className="botanical-event-grid">
                                    {featuredEvents.map(event => (
                                        <article key={event.portalId || event.name}>
                                            {event.img && <Image src={event.img} className="botanical-event-image" />}
                                            <div className="botanical-event-info">
                                                {event.category && <span className="botanical-kicker">{event.category}</span>}
                                                <h3><button type="button" onClick={() => openEvent(event)}>
                                                    {event.name} <ArrowUpRight size={17} aria-hidden="true" />
                                                </button></h3>
                                                {eventSummaryLine(event) && <p className="botanical-event-summary">{eventSummaryLine(event)}</p>}
                                                <ul className="botanical-event-facts">
                                                    {eventFacts(event).map(fact => <li key={fact}>{fact}</li>)}
                                                </ul>
                                            </div>
                                        </article>
                                    ))}
                                </div>
                            </div>
                        </section>}

                        <section className="botanical-schedule">
                            <div className="botanical-inner botanical-schedule-grid">
                                <div>
                                    <h2>{data.home.scheduleTitle}</h2>
                                    <a href="/schedule" className="botanical-button">{data.home.scheduleLink} <ArrowUpRight size={17} aria-hidden="true" /></a>
                                </div>
                                <div className="botanical-dates">
                                    {data.home.dates.map((date, index) => (
                                        <article key={index}>
                                            <CalendarDays size={24} aria-hidden="true" />
                                            <div>
                                                <span className="botanical-kicker">{date.label}</span>
                                                <h3>{date.day} {date.month} {date.year}</h3>
                                                <p>{date.description}</p>
                                            </div>
                                        </article>
                                    ))}
                                </div>
                            </div>
                        </section>

                        {homeFeedback.length > 0 && (
                            <section className="botanical-testimonials">
                                <div className="botanical-inner">
                                    <div className="botanical-section-heading">
                                        <h2>{data.testimonials.title}</h2>
                                        <a className="botanical-text-link" href={ROUTES.testimonials} onClick={event => { event.preventDefault(); navigate('testimonials'); }}>
                                            {data.home.feedbackLink || 'View all feedback'} <ArrowUpRight size={16} aria-hidden="true" />
                                        </a>
                                    </div>
                                    <div className="botanical-testimonial-list">
                                        {homeFeedback.map((item, index) => (
                                            <figure key={index}>
                                                <blockquote>{item.quote.trim()}</blockquote>
                                                <figcaption>
                                                    {item.name && <b>{item.name}</b>}
                                                    {item.institute && <span>{item.institute}</span>}
                                                </figcaption>
                                            </figure>
                                        ))}
                                    </div>
                                </div>
                            </section>
                        )}

                        {(() => {
                            // Sponsors: logo tiles (or names if no logo yet); until any are added, a short note.
                            const sponsors = (data.sponsors?.items || []).filter(item => item.name?.trim() || siteImage(item.logo));
                            return (
                                <section className="botanical-sponsors" aria-labelledby="home-sponsors-title">
                                    <div className="botanical-inner">
                                        <h2 id="home-sponsors-title">{data.sponsors?.title || 'Our Sponsors'}</h2>
                                        {data.sponsors?.sub && <p className="botanical-sponsors-sub">{data.sponsors.sub}</p>}
                                        {sponsors.length ? (
                                            <ul className="botanical-sponsor-grid">
                                                {sponsors.map((item, index) => {
                                                    const logo = siteImage(item.logo);
                                                    const body = <>
                                                        <SponsorLogo logo={logo} name={item.name} />
                                                        {item.tier?.trim() && <small>{item.tier.trim()}</small>}
                                                    </>;
                                                    return (
                                                        <li key={`${item.name}-${index}`}>
                                                            {/^https?:\/\//.test(item.url || '')
                                                                ? <a href={item.url} target="_blank" rel="noopener noreferrer">{body}</a>
                                                                : <div>{body}</div>}
                                                        </li>
                                                    );
                                                })}
                                            </ul>
                                        ) : (
                                            <p className="botanical-sponsors-soon">{data.sponsors?.soonText || 'Our sponsors for Genvision 2027 will be announced soon.'}</p>
                                        )}
                                    </div>
                                </section>
                            );
                        })()}
                    </>
                )}

                {page === 'about' && (() => {
                    // About page: Genvision (the annual event) and BioVinci (this year's edition and its theme).
                    const genvisionText = [data.home.aboutText, data.about.text].flatMap(text => splitParagraphs(text));
                    const biovinciText = splitParagraphs(data.about.biovinciText);
                    // "When" with no value uses the event dates from the Home page.
                    const facts = (data.about.facts || []).map(fact => ({ label: fact.label?.trim(), value: fact.value?.trim() || (/^when$/i.test(fact.label?.trim() || '') ? heroWhen : '') })).filter(fact => fact.label && fact.value);
                    const themeItems = (data.about.themeItems || []).filter(item => item.title?.trim());
                    const aboutImage = siteImage(data.about.img) || siteImage(data.home.aboutImage);
                    return (
                        <section className="page-section gv-about-page">
                            {pageHeader('about')}

                            <div className={`gv-about-block${aboutImage ? ' has-photo' : ''}${aboutMore.genvision ? ' is-open' : ''}`}>
                                <div className="gv-about-copy">
                                    {data.about.eventKicker && <span className="botanical-kicker">{data.about.eventKicker}</span>}
                                    {data.about.eventTitle && <h2>{data.about.eventTitle}</h2>}
                                    {genvisionText.map((line, index) => <p key={index}>{line}</p>)}
                                    {data.about.topics && <p>{data.about.topics}</p>}
                                    {genvisionText.length > 1 && (
                                        <button type="button" className="gv-about-toggle" aria-expanded={!!aboutMore.genvision}
                                            onClick={() => setAboutMore(open => ({ ...open, genvision: !open.genvision }))}>
                                            {aboutMore.genvision ? 'Read less' : 'Read more'}
                                        </button>
                                    )}
                                </div>
                                {aboutImage && <img className="gv-about-photo" src={aboutImage} alt="" loading="lazy" />}
                            </div>

                            {facts.length > 0 && (
                                <dl className="gv-about-facts">
                                    {facts.map(fact => <div key={fact.label}><dt>{fact.label}</dt><dd>{fact.value}</dd></div>)}
                                </dl>
                            )}

                            <div className={`gv-about-block gv-about-biovinci${aboutMore.biovinci ? ' is-open' : ''}`}>
                                <div className="gv-about-copy">
                                    {data.about.biovinciKicker && <span className="botanical-kicker">{data.about.biovinciKicker}</span>}
                                    {data.about.biovinciLogo && <img className="gv-about-logo" src={data.about.biovinciLogo} alt="BioVinci" width="756" height="244" />}
                                    {biovinciText.map((line, index) => <p key={index}>{line}</p>)}
                                </div>
                                {themeItems.length > 0 && (
                                    <div className="gv-about-theme">
                                        {data.about.themeLabel && <span className="botanical-kicker">{data.about.themeLabel}</span>}
                                        <ul className="botanical-theme-list">
                                            {themeItems.map(item => (
                                                <li key={item.title}><b>{item.title}</b>{item.text && <span>{item.text}</span>}</li>
                                            ))}
                                        </ul>
                                    </div>
                                )}
                                <button type="button" className="gv-about-toggle" aria-expanded={!!aboutMore.biovinci}
                                    onClick={() => setAboutMore(open => ({ ...open, biovinci: !open.biovinci }))}>
                                    {aboutMore.biovinci ? 'Read less' : 'Read more'}
                                </button>
                            </div>

                            <div className="gv-about-cta">
                                <a className="botanical-button" href={participantLoggedIn ? '/participant' : REGISTRATION_URL}>
                                    {participantLoggedIn ? data.home.joinButton : (data.navigation.register || 'Register now')} <ArrowUpRight size={17} aria-hidden="true" />
                                </a>
                                <a className="botanical-text-link" href="/events" onClick={event => { event.preventDefault(); navigate('events'); }}>
                                    {data.about.eventsButton || 'View events'} <ArrowUpRight size={16} aria-hidden="true" />
                                </a>
                            </div>
                        </section>
                    );
                })()}

                {page === 'event' && (
                    <EventPage
                        events={publicEvents}
                        slug={eventSlugState}
                        registerLabel={data.navigation.registerEvent}
                        loading={loading}
                        onBack={() => navigate('events')}
                        onOpenEvent={openEvent}
                    />
                )}

                {page === 'events' && (

                    <section className="page-section">

                        {pageHeader('events')}

                        {!publicEvents.length && (
                            <p className="botanical-empty" role="status">
                                {loading ? 'Loading events…' : contentReady ? 'No events have been published yet.' : 'Events could not be loaded.'}
                            </p>
                        )}
                        <div className="grid">

                            {publicEvents.map((e, i) => (

                                    <article
                                        className={`card color-card c${i % 4} interactive-card`}
                                        key={i}
                                        role="button"
                                        tabIndex={0}
                                        onClick={() => openEvent(e)}
                                        onKeyDown={ev => {
                                            if (ev.key === 'Enter' || ev.key === ' ') {
                                                ev.preventDefault();
                                                openEvent(e);
                                            }
                                        }}
                                    >

                                        {e.img && <Image src={e.img} />}

                                        <div className="card-body">

                                            <h3>{e.name}</h3>

                                            <p>{e.desc}</p>

                                            <ul className="botanical-event-facts">
                                                {eventFacts(e).map(fact => <li key={fact}>{fact}</li>)}
                                            </ul>

                                            <span className="card-open-hint">
                                                {data.navigation.eventDetails} ↗
                                            </span>

                                        </div>

                                    </article>

                                ))}

                        </div>

                    </section>

                )}


                {page === 'schedule' && (

                    <section className="page-section schedule-page">

                        {pageHeader('schedule')}

                        {!(data.schedule.days || []).length && <p className="gv-coming-soon">{data.schedule.emptyText || 'The schedule will be announced soon. Stay tuned!'}</p>}
                        <div className="gv-schedule-board">

                            {(data.schedule.days || []).map((day, di) => (

                                <section
                                    className="gv-schedule-day"
                                    key={`${day.name}-${di}`}
                                >

                                    <header className="gv-schedule-day-head">

                                        <h3>
                                            {day.name || `Day ${di + 1}`}
                                        </h3>

                                        <span>
                                            {(day.items || []).length}
                                            {' '}
                                            {(day.items || []).length === 1
                                                ? 'event'
                                                : 'events'
                                            }
                                        </span>

                                    </header>


                                    <div className="gv-schedule-rule" />


                                    {(day.items || []).map((e, i) => (

                                        <article
                                            className="gv-schedule-event"
                                            key={i}
                                        >

                                            <div className="gv-schedule-time">

                                                <strong>
                                                    {e.start || e.time || 'Time TBA'}
                                                </strong>

                                                {e.end && (
                                                    <span>to {e.end}</span>
                                                )}

                                            </div>


                                            <div className="gv-schedule-info">

                                                <h4>
                                                    {e.title || 'Event to be announced'}
                                                </h4>

                                                {e.desc && (
                                                    <p>{e.desc}</p>
                                                )}

                                                {e.venue && (
                                                    <span className="gv-schedule-venue">
                                                        {e.venue}
                                                    </span>
                                                )}

                                                {(e.details || e.desc) && (

                                                    <button
                                                        type="button"
                                                        className="gv-schedule-details"
                                                        onClick={() => setActiveCard({
                                                            kind: 'Schedule',
                                                            item: {
                                                                ...e,
                                                                title: e.title || 'Schedule event'
                                                            }
                                                        })}
                                                    >
                                                        View details
                                                        <span aria-hidden="true">›</span>
                                                    </button>

                                                )}

                                            </div>

                                        </article>

                                    ))}


                                    {!(day.items || []).length && (

                                        <p className="gv-schedule-empty">
                                            Events will be announced soon.
                                        </p>

                                    )}

                                </section>

                            ))}

                        </div>

                    </section>

                )}


                {page === 'team' && (

                    <section className="page-section">

                        {pageHeader('team')}

                        {!(data.team.items || []).length && <p className="gv-coming-soon">{data.team.emptyText || 'Our coordinators will be announced soon. Stay tuned!'}</p>}
                        {teamGroups.length > 1 && (
                            <div className="tabs gv-team-tabs" role="tablist" aria-label="Teams">
                                {teamGroups.map(group => (
                                    <button type="button" role="tab" key={group.key}
                                        aria-selected={group.key === activeTeam?.key}
                                        className={group.key === activeTeam?.key ? 'selected' : ''}
                                        onClick={() => setTeamTab(group.key)}>
                                        {group.title}
                                    </button>
                                ))}
                            </div>
                        )}
                        {activeTeam && [activeTeam].map(({ key, title, people }) => (
                            <div className={`gv-team-group gv-team-level-${key === 'oc' ? 0 : 1}`} key={key} role="tabpanel">
                                <h2 className="gv-team-group-title">{title} <span>{people.length}</span></h2>
                                <div className="grid people-grid">
                                    {people.map((e, i) => (
                                        <article
                                            className="person-card gv-team-card interactive-card"
                                            key={`${e.name}-${i}`}
                                            role="button"
                                            tabIndex={0}
                                            onClick={() => setActiveCard({ kind: 'Team member', item: e })}
                                            onKeyDown={ev => {
                                                if (ev.key === 'Enter' || ev.key === ' ') {
                                                    ev.preventDefault();
                                                    setActiveCard({ kind: 'Team member', item: e });
                                                }
                                            }}
                                        >
                                            {e.img
                                                ? <Image src={e.img} className="avatar" />
                                                : <span className="avatar gv-avatar-initials" aria-hidden="true">{initials(e.name)}</span>}
                                            <h3>{e.name}</h3>
                                            <b>{teamCardRole(e)}</b>
                                            <p>{e.contact || ''}</p>
                                            <span className="card-open-hint">
                                                {data.navigation.profile} ↗
                                            </span>
                                        </article>
                                    ))}
                                </div>
                            </div>
                        ))}

                    </section>

                )}


                {page === 'speakers' && (

                    <section className="page-section">

                        {pageHeader('speakers')}

                        {!(data.speakers.items || []).length && <p className="gv-coming-soon">{data.speakers.emptyText || 'Speakers will be announced soon. Stay tuned!'}</p>}
                        <div className="grid people-grid">

                            {(data.speakers.items || []).map((e, i) => (

                                <article
                                    className={`person-card c${i % 4} interactive-card`}
                                    key={i}
                                    role="button"
                                    tabIndex={0}
                                    onClick={() => setActiveCard({
                                        kind: 'Speaker',
                                        item: e
                                    })}
                                    onKeyDown={ev => {
                                        if (ev.key === 'Enter' || ev.key === ' ') {
                                            ev.preventDefault();

                                            setActiveCard({
                                                kind: 'Speaker',
                                                item: e
                                            });
                                        }
                                    }}
                                >

                                    <Image
                                        src={e.img}
                                        className="avatar"
                                    />

                                    <h3>{e.name}</h3>

                                    <b>{e.role}</b>

                                    <p>{e.bio || ''}</p>

                                    <span className="card-open-hint">
                                        {data.navigation.profile} ↗
                                    </span>

                                </article>

                            ))}

                        </div>

                    </section>

                )}


                {page === 'gallery' && (

                    <section className="page-section">

                        {pageHeader('gallery')}

                        {!(data.gallery.items || []).length && <p className="gv-coming-soon">{data.gallery.emptyText || 'Photos will be announced soon. Stay tuned!'}</p>}
                        <div className="gallery">

                            {(data.gallery.items || []).map((e, i) => (

                                <figure
                                    key={i}
                                    className="interactive-card"
                                    role="button"
                                    tabIndex={0}
                                    onClick={() => setActiveCard({
                                        kind: 'Gallery image',
                                        item: e
                                    })}
                                    onKeyDown={ev => {
                                        if (ev.key === 'Enter' || ev.key === ' ') {
                                            ev.preventDefault();

                                            setActiveCard({
                                                kind: 'Gallery image',
                                                item: e
                                            });
                                        }
                                    }}
                                >

                                    <Image src={e.img} />

                                    {/* The caption bar shows only for photos that have a caption; the whole photo is still clickable. */}
                                    {e.caption?.trim() && (
                                        <figcaption>
                                            {e.caption}
                                            <span> ↗</span>
                                        </figcaption>
                                    )}

                                </figure>

                            ))}

                        </div>

                    </section>

                )}


                {page === 'game' && (

                    // Bio-Arcade cabinet; the previous Game Corner stays available at /game?classic
                    new URLSearchParams(window.location.search).has('classic')
                        ? (
                            <section className="page-section">

                                {pageHeader('game')}

                                <Games content={data.game} />

                            </section>
                        )
                        : <BioArcade content={data.game} api={api} games={games} title={data.navigation?.game} />

                )}


                {page === 'testimonials' && (

                    <section className="page-section">

                        {pageHeader('testimonials')}

                        {!feedbackGroups.length && <p className="gv-coming-soon">Feedback will be shared soon.</p>}
                        {feedbackGroups.length > 1 && (
                            <div className="tabs gv-team-tabs" role="tablist" aria-label="Feedback by event">
                                {feedbackGroups.map(group => (
                                    <button type="button" role="tab" key={group.key}
                                        aria-selected={group.key === activeFeedback?.key}
                                        className={group.key === activeFeedback?.key ? 'selected' : ''}
                                        onClick={() => setFeedbackTab(group.key)}>
                                        {group.title}
                                    </button>
                                ))}
                            </div>
                        )}
                        {activeFeedback && (
                            <div className="botanical-testimonial-list gv-feedback-list" role="tabpanel">
                                {activeFeedback.items.map((item, index) => (
                                    <figure key={`${activeFeedback.key}-${index}`}>
                                        <blockquote>{item.quote.trim()}</blockquote>
                                        <figcaption>
                                            {item.name && <b>{item.name}</b>}
                                            {item.institute && <span>{item.institute}</span>}
                                        </figcaption>
                                    </figure>
                                ))}
                            </div>
                        )}

                    </section>

                )}


                {page === 'nearby' && (

                    <section className="page-section gv-nearby">

                        <div className="page-heading">
                            <span className="eyebrow" />
                            <h1>{nearby?.title || navLabel('nearby')}</h1>
                            {nearby?.intro && <p>{nearby.intro}</p>}
                            <div className="heading-rule"><span /></div>
                        </div>

                        {!nearby && <p className="gv-coming-soon">Loading places…</p>}
                        {nearby?.failed && <p className="gv-coming-soon">Could not load the list. Please try again in a moment.</p>}
                        {nearby && !nearby.failed && (
                            <>
                                <div className="tabs gv-team-tabs" role="tablist" aria-label="Stay or food">
                                    {[['stay', 'Places to stay'], ['food', 'Places to eat']].map(([key, label]) => (
                                        <button type="button" role="tab" key={key} aria-selected={nearbyTab === key}
                                            className={nearbyTab === key ? 'selected' : ''} onClick={() => setNearbyTab(key)}>
                                            {label} ({(nearby.items || []).filter(item => item.kind === key).length})
                                        </button>
                                    ))}
                                </div>
                                {nearbyTab === 'food' && (
                                    (() => {
                                        // The meals note's first sentence is shown in bold.
                                        const note = String(nearby.mealsNote ?? 'Paid participants get breakfast, lunch and high tea on both event days. The places below are for dinner and anything extra.').trim();
                                        if (!note) return null;
                                        const [, first = note, rest = ''] = note.match(/^(.+?[.!?])\s+([\s\S]*)$/) || [];
                                        return <p className="gv-nearby-meals"><strong>{first}</strong>{rest && ` ${rest}`}</p>;
                                    })()
                                )}
                                <div className="gv-nearby-list" role="tabpanel">
                                    {(nearby.items || []).filter(item => item.kind === nearbyTab).map((item, index) => (
                                        <article className="gv-nearby-card" key={`${nearbyTab}-${index}`}>
                                            <div className="gv-nearby-head">
                                                <h3>{item.name}</h3>
                                                {item.price && <span className="gv-nearby-price">{item.price}</span>}
                                            </div>
                                            {item.distance && <p className="gv-nearby-distance">{item.distance}</p>}
                                            {item.details && <p>{item.details}</p>}
                                            {item.address && <p className="gv-nearby-address"><MapPin size={16} aria-hidden="true" /> {item.address}</p>}
                                            <div className="gv-nearby-actions">
                                                <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${item.name}, ${item.address || 'Powai, Mumbai'}`)}`} target="_blank" rel="noreferrer">
                                                    Open in Maps <ArrowUpRight size={15} aria-hidden="true" />
                                                </a>
                                                {item.phone && <a href={`tel:${item.phone.replace(/[^+\d]/g, '')}`}><Phone size={15} aria-hidden="true" /> {item.phone}</a>}
                                                {item.link && <a href={item.link} target="_blank" rel="noreferrer">Website <ArrowUpRight size={15} aria-hidden="true" /></a>}
                                            </div>
                                        </article>
                                    ))}
                                    {!(nearby.items || []).some(item => item.kind === nearbyTab) && <p className="gv-coming-soon">No places listed yet.</p>}
                                </div>
                            </>
                        )}

                    </section>

                )}


                {page === 'faq' && (

                    <section className="page-section">

                        {pageHeader('faq')}

                        {(data.faq.items || []).map((e, i) => (

                            <details className="faq" key={i}>

                                <summary>{e.q}</summary>

                                <p>{e.a}</p>

                            </details>

                        ))}

                    </section>

                )}


                {page === 'contact' && (() => {
                    const isPlaceholder = v => !v || /example\.com|your-email/i.test(v) || /^[+\d\s-]*$/.test(v) && !/[1-9]/.test(v.replace(/^\+91/, ''));
                    const email = !isPlaceholder(data.contact.email) ? data.contact.email : data.footer.email;
                    const phone = !isPlaceholder(data.contact.phone) ? data.contact.phone : '';
                    const address = data.contact.address || data.footer.address;
                    const mapQuery = data.footer.mapQuery || address;
                    const socials = [
                        [data.footer.instagram, Instagram, 'Instagram'],
                        [data.footer.linkedin, Linkedin, 'LinkedIn'],
                        [data.footer.youtube, Youtube, 'YouTube'],
                        [data.contact.link1, Globe, data.contact.link1Label || 'Link'],
                        [data.contact.link2, Globe, data.contact.link2Label || 'Website']
                    ].filter(([href], i, all) => href && all.findIndex(([h]) => h === href) === i);
                    const people = (data.team.items || []).filter(p => p.name && p.name !== 'Name' && teamRank(p.role) === 0).sort((a, b) => b.name.trim().localeCompare(a.name.trim(), undefined, { sensitivity: 'base' }));
                    return (
                        <section className="page-section gv-contact-page">

                            {pageHeader('contact')}

                            <div className="gv-contact-grid">
                                <div className="gv-contact-cards">
                                    {email && (
                                        <a className="gv-contact-card" href={`mailto:${email}`}>
                                            <span className="gv-contact-icon"><Mail /></span>
                                            <span className="gv-contact-text"><small>Email us</small><b>{email}</b></span>
                                            <ArrowUpRight className="gv-contact-go" />
                                        </a>
                                    )}
                                    {phone && (
                                        <a className="gv-contact-card" href={`tel:${phone.replace(/\s+/g, '')}`}>
                                            <span className="gv-contact-icon"><Phone /></span>
                                            <span className="gv-contact-text"><small>Call us</small><b>{phone}</b></span>
                                            <ArrowUpRight className="gv-contact-go" />
                                        </a>
                                    )}
                                    {address && (
                                        <a className="gv-contact-card" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`} target="_blank" rel="noreferrer">
                                            <span className="gv-contact-icon"><MapPin /></span>
                                            <span className="gv-contact-text"><small>Visit us</small><b>{address}</b></span>
                                            <ArrowUpRight className="gv-contact-go" />
                                        </a>
                                    )}
                                    {socials.length > 0 && (
                                        <div className="gv-contact-socials">
                                            <small>Follow Genvision</small>
                                            <div>
                                                {socials.map(([href, Icon, label]) => (
                                                    <a key={href} href={href} target="_blank" rel="noreferrer" aria-label={label}>
                                                        <Icon /><span>{label}</span>
                                                    </a>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>

                                <div className="gv-contact-map">
                                    <iframe
                                        title="Genvision 2027 venue map"
                                        src={`https://www.google.com/maps?q=${encodeURIComponent(mapQuery)}&output=embed`}
                                        loading="lazy"
                                        referrerPolicy="no-referrer-when-downgrade"
                                        allowFullScreen
                                    />
                                </div>
                            </div>

                            {people.length > 0 && (
                                <div className="gv-contact-people">
                                    <h2>Overall Coordinators</h2>
                                    <div className="gv-contact-people-grid">
                                        {people.map((p, i) => (
                                            <div className="gv-contact-person" key={i}>
                                                {p.img ? <img src={p.img} alt="" /> : <span className="gv-contact-avatar">{p.name.trim().charAt(0)}</span>}
                                                <div>
                                                    <b>{p.name}</b>
                                                    {p.role && <small>{p.role}</small>}
                                                    {p.contact && (/@/.test(p.contact)
                                                        ? <a href={`mailto:${p.contact}`}>{p.contact}</a>
                                                        : /\d{5,}/.test(p.contact.replace(/\s/g, ''))
                                                            ? <a href={`tel:${p.contact.replace(/\s+/g, '')}`}>{p.contact}</a>
                                                            : <span>{p.contact}</span>)}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                        </section>
                    );
                })()}

            </main>

<footer className="gv-footer-image botanical-footer">

    {siteImage(data.footer.backgroundImage) && <img src={siteImage(data.footer.backgroundImage)} alt="" className="footer-background" />}

    {/* Footer Overlay */}
    <div className="footer-overlay">

        <div className="footer-content">
            <a href="/" className="botanical-footer-brand">
                <svg viewBox="0 0 443 175" role="img" aria-label="Symbiotek Council presents Genvision 2027 BioVinci">
                    <defs>
                        <filter id="genvision-logo-cutout" colorInterpolationFilters="sRGB">
                            <feColorMatrix in="SourceGraphic" type="luminanceToAlpha" />
                            <feComponentTransfer result="logoAlpha">
                                <feFuncA type="table" tableValues="0 0 .38 1 1" />
                            </feComponentTransfer>
                            <feComposite in="SourceGraphic" in2="logoAlpha" operator="in" />
                        </filter>
                        <clipPath id="genvision-logo-trim">
                            <path d="M0 0h443v156H340v11H0Z" />
                        </clipPath>
                    </defs>
                    <image href="/genvision-footer-logo.png" width="443" height="175"
                        filter="url(#genvision-logo-cutout)" clipPath="url(#genvision-logo-trim)" />
                </svg>
            </a>

            {/* Social Media Icons */}
            <div className="footer-social">

                <a
                    href={data.footer.linkedin}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="LinkedIn"
                >
                    <Linkedin />
                </a>

                <a
                    href={data.footer.youtube}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="YouTube"
                >
                    <Youtube />
                </a>

                <a
                    href={data.footer.instagram}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="Instagram"
                >
                    <Instagram />
                </a>

                <a
                    href={`mailto:${data.footer.email}`}
                    aria-label="Email"
                >
                    <Mail />
                </a>

            </div>

            {/* Institute and department logos */}
            <div className="botanical-footer-logos">
                <a href="https://www.iitb.ac.in/" target="_blank" rel="noreferrer" className="botanical-footer-iitb" aria-label="IIT Bombay">
                    <img src="https://res.cloudinary.com/nlzahcrj/image/upload/w_240/v1796517370/genvision2027/yicur45rhv1ymfytmjty.png" alt="IIT Bombay" loading="lazy" />
                </a>
                <a href="https://www.bio.iitb.ac.in/" target="_blank" rel="noreferrer" className="botanical-footer-bsbe" aria-label="Department of Biosciences and Bioengineering, IIT Bombay">
                    <img src="https://res.cloudinary.com/nlzahcrj/image/upload/w_400/v1796517260/genvision2027/x6mxocgmd7kfjdwcpktd.png" alt="BSBE, IIT Bombay" loading="lazy" />
                </a>
            </div>

            {/* Address and Map */}
            <div className="footer-right">

                {/* IIT Bombay Address */}
                <div className="footer-address">

                    <MapPin className="footer-location-icon" />

                    <div>
                        <h3>
                            {data.footer.institution}
                        </h3>

                        <p>
                            {data.footer.address}
                        </p>
                        <small>{data.footer.text}</small>
                    </div>

                </div>

                {/* Google Map */}
                <div className="footer-map">

                    <iframe
                        title={data.footer.institution}
                        src={`https://www.google.com/maps?q=${encodeURIComponent(data.footer.mapQuery)}&output=embed`}
                        loading="lazy"
                        referrerPolicy="no-referrer-when-downgrade"
                        allowFullScreen
                    ></iframe>

                </div>

            </div>

        </div>

    </div>

</footer>

            {activeCard?.kind === 'Announcement' && (
                <div
                    className="gv-announcement-backdrop"
                    onMouseDown={e => {
                        if (e.target === e.currentTarget) setActiveCard(null);
                    }}
                >
                    <article className="gv-announcement-drawer" role="dialog" aria-modal="true" aria-label="Announcement details">
                        <button
                            className="gv-announcement-close"
                            onClick={() => setActiveCard(null)}
                            aria-label="Close announcement"
                        >
                            <X />
                        </button>
                        <span className="gv-announcement-kicker">
                            {activeCard.item.category || 'Genvision update'}
                        </span>
                        <h2>{activeCard.item.title || 'Announcement'}</h2>
                        <div className="gv-announcement-drawer-rule" />
                        <p>{activeCard.item.description || activeCard.item.desc || 'More information will be announced soon.'}</p>
                        {activeCard.item.linkUrl && (
                            <a className="gv-announcement-link" href={activeCard.item.linkUrl}
                                {...(/^https?:/i.test(activeCard.item.linkUrl) && !activeCard.item.linkUrl.startsWith(window.location.origin) ? { target: '_blank', rel: 'noreferrer' } : {})}>
                                {activeCard.item.linkLabel || 'Open link'} <ArrowUpRight size={16} aria-hidden="true" />
                            </a>
                        )}
                        {(activeCard.item.publishDate || activeCard.item.createdAt) && (
                            <time>
                                {new Date(activeCard.item.publishDate || activeCard.item.createdAt).toLocaleDateString('en-IN', {
                                    day: 'numeric', month: 'long', year: 'numeric'
                                })}
                            </time>
                        )}
                    </article>
                </div>
            )}

            {activeCard && activeCard.kind !== 'Announcement' && (

                <div
                    className="card-focus-backdrop"
                    onMouseDown={e => {
                        if (e.target === e.currentTarget) {
                            setActiveCard(null);
                        }
                    }}
                >

                    <article
                        className="card-focus"
                        role="dialog"
                        aria-modal="true"
                        aria-label={`${activeCard.kind} details`}
                    >

                        <button
                            className="card-focus-close"
                            onClick={() => setActiveCard(null)}
                            aria-label="Close details"
                        >
                            <X />
                        </button>


                        <div className="card-focus-media">

                            {activeCard.item.img

                                ? (

                                    <img
                                        src={activeCard.item.img}
                                        alt={
                                            activeCard.item.name ||
                                            activeCard.item.caption ||
                                            activeCard.kind
                                        }
                                    />

                                )

                                : (

                                    <div className="card-focus-placeholder">

                                        <HeartPulse size={54} />

                                        <span>Genvision 2027</span>

                                    </div>

                                )}

                        </div>


                        <div className="card-focus-content">

                            <span className="eyebrow">
                                {activeCard.kind} · Genvision 2027
                            </span>


                            <h2>
                                {activeCard.item.name ||
                                    activeCard.item.caption ||
                                    activeCard.item.title ||
                                    activeCard.kind}
                            </h2>


                            {activeCard.item.role && (
                                <b>{activeCard.item.role}</b>
                            )}


                            {activeCard.kind === 'Schedule' && (

                                <p className="schedule-modal-time">

                                    {[
                                        activeCard.item.start,
                                        activeCard.item.end
                                    ].filter(Boolean).join(' – ')}

                                </p>

                            )}


                            {activeCard.kind === 'Schedule' &&
                                activeCard.item.venue && (

                                    <p>{activeCard.item.venue}</p>

                                )}


                            {activeCard.item.desc && (
                                <p>{activeCard.item.desc}</p>
                            )}


                            {activeCard.kind === 'Event' &&
                                activeCard.item.details && (

                                    <p>{activeCard.item.details}</p>

                                )}


                            {activeCard.kind === 'Event' && (

                                <div className="event-detail-facts">

                                    {[
                                        ['Category', activeCard.item.category],
                                        ['Date', activeCard.item.date],
                                        ['Time', activeCard.item.time],
                                        ['Venue', activeCard.item.venue],
                                        ['Duration', activeCard.item.duration],
                                        ['Eligibility', activeCard.item.eligibility],
                                        ['Fee', activeCard.item.fee]
                                    ]

                                        .filter(([, v]) => v)

                                        .map(([k, v]) => (

                                            <p key={k}>
                                                <b>{k}:</b> {v}
                                            </p>

                                        ))}

                                </div>

                            )}


                            {activeCard.kind === 'Event' &&
                                activeCard.item.questionnaire?.length > 0 && (

                                    <section className="event-questionnaire-preview">

                                        <h3>Registration questionnaire</h3>

                                        <p>
                                            Questions configured by the event team.
                                        </p>


                                        {activeCard.item.questionnaire.map((q, i) => (

                                            <p key={i}>

                                                <b>
                                                    {i + 1}. {q.question || 'Question'}
                                                </b>

                                                {' '}

                                                <small>
                                                    ({q.type || 'text'}
                                                    {q.required
                                                        ? ' · Required'
                                                        : ' · Optional'
                                                    })
                                                </small>

                                                {q.options && (
                                                    <span> — {q.options}</span>
                                                )}

                                            </p>

                                        ))}

                                    </section>

                                )}


                            {activeCard.kind === 'Event' && activeCard.item.videoUrl && (
                                <video className="gv-event-video" src={activeCard.item.videoUrl} controls playsInline preload="metadata" />
                            )}
                            {activeCard.kind === 'Event' && activeCard.item.documentUrl && (
                                <p><a href={activeCard.item.documentUrl} target="_blank" rel="noreferrer">Event information (PDF)</a></p>
                            )}

                            {activeCard.kind === 'Event' && (
                                <a className="btn event-register-link"
                                    href={`/participant?event=${encodeURIComponent(activeCard.item.portalId || activeCard.item.name)}`}>
                                    {data.navigation.registerEvent}
                                </a>
                            )}

                            {activeCard.item.bio && (
                                <p>{activeCard.item.bio}</p>
                            )}


                            {activeCard.item.contact && (
                                <p>{activeCard.item.contact}</p>
                            )}


                            {activeCard.item.caption &&
                                activeCard.kind === 'Gallery image' && (

                                    <p>{activeCard.item.caption}</p>

                                )}

                        </div>

                    </article>

                </div>

            )}


            {message && (

                <div className="toast" role="status">

                    {message}

                    <button onClick={() => setMessage('')}>
                        <X size={15} />
                    </button>

                </div>

            )}


            {regOpen && (

                <Registration
                    data={data}
                    onClose={() => setRegOpen(false)}
                    onMessage={setMessage}
                />

            )}



        </>

    );
}



function CursorCrawler() {
    const ref = useRef(null);

    useEffect(() => {
        const jelly = ref.current;
        const media = window.matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
        let frame = 0;
        let x, y, targetX, targetY;
        let lastTime = 0;

        function tick(time) {
            const elapsed = lastTime ? Math.min(40, time - lastTime) : 16;
            lastTime = time;
            const ease = 1 - Math.exp(-elapsed / 26);
            const dx = targetX - x;
            x += dx * ease;
            y += (targetY - y) * ease;
            const tilt = Math.max(-20, Math.min(20, dx * .42));
            jelly.style.transform = `translate3d(${x}px,${y}px,0) rotate(${tilt}deg)`;
            frame = Math.abs(targetX - x) + Math.abs(targetY - y) > .3 ? requestAnimationFrame(tick) : 0;
        }

        function hide() {
            cancelAnimationFrame(frame);
            frame = 0;
            lastTime = 0;
            x = undefined;
            jelly.removeAttribute('data-visible');
        }

        function follow(event) {
            if (!media.matches || event.pointerType === 'touch') return;
            targetX = Math.max(0, Math.min(window.innerWidth - 52, event.clientX + (event.clientX > window.innerWidth - 64 ? -57 : 8)));
            targetY = Math.max(0, Math.min(window.innerHeight - 68, event.clientY + (event.clientY > window.innerHeight - 75 ? -70 : 7)));
            if (x === undefined) {
                x = targetX;
                y = targetY;
                jelly.dataset.visible = '';
            }
            if (!frame) frame = requestAnimationFrame(tick);
        }

        window.addEventListener('pointermove', follow, { passive: true });
        document.documentElement.addEventListener('pointerleave', hide);
        window.addEventListener('blur', hide);
        media.addEventListener('change', hide);
        return () => {
            hide();
            window.removeEventListener('pointermove', follow);
            document.documentElement.removeEventListener('pointerleave', hide);
            window.removeEventListener('blur', hide);
            media.removeEventListener('change', hide);
        };
    }, []);

    return (
        <div className="botanical-jellyfish" ref={ref} aria-hidden="true">
            <svg viewBox="0 0 64 80" fill="none">
                <defs>
                    <radialGradient id="jelly-mantle" cx="35%" cy="23%" r="78%">
                        <stop stopColor="#e7eee1" />
                        <stop offset=".54" stopColor="#8cb6a4" />
                        <stop offset="1" stopColor="#385e57" />
                    </radialGradient>
                    <linearGradient id="jelly-tendrils" x2="0" y2="80" gradientUnits="userSpaceOnUse">
                        <stop offset=".4" stopColor="#a4c0aa" />
                        <stop offset="1" stopColor="#ded3a0" stopOpacity=".52" />
                    </linearGradient>
                </defs>
                <g className="botanical-jelly-tentacles" strokeLinecap="round">
                    <path stroke="url(#jelly-tendrils)" d="M13 33c2 10-10 12-6 23s-2 12-3 14M21 36c-7 11 3 16-1 26s-5 11-3 15M31 38c-7 10 7 15 4 24s-5 10-2 16M42 37c-1 10 10 13 7 22s-3 11 2 15M51 33c0 11 10 13 9 25" />
                    <path stroke="#dbdfba" opacity=".6" strokeWidth="1.2" d="M25 37q-6 9 0 17t-1 16m13-33q-4 10 3 15t0 19" />
                </g>
                <g className="botanical-jelly-bell">
                    <path d="M4 30C3 19 12 9 21 6c7-3 18-3 26 2 11 6 15 17 13 23-3 7-10 10-17 9-6-1-8 3-14 2-5-1-6-3-11-3C11 40 5 36 4 30Z" fill="url(#jelly-mantle)" stroke="#355e51" strokeWidth="1.8" />
                    <path d="M6 31q10-8 25-7 18-1 27 7c-4 5-10 9-17 8-5 0-8 3-13 1-5-2-8-2-12-2-4-1-8-3-10-7Z" fill="#4b766a" stroke="#bad0b9" strokeWidth="1.3" />
                    <path d="M13 22q4-9 13-12m7-1h3" stroke="#f7efdc" strokeWidth="2.3" strokeLinecap="round" opacity=".85" />
                    <path d="M19 29q4-5 8 0t8 0 8 0" stroke="#f1e5bf" strokeWidth="1.6" strokeLinecap="round" opacity=".85" />
                    <ellipse cx="25" cy="20" rx="1.5" ry="2" fill="#f1e5bf" opacity=".65" />
                    <ellipse cx="39" cy="19" rx="2" ry="2.6" fill="#f1e5bf" opacity=".55" />
                </g>
            </svg>
        </div>
    );
}

function Logo({ src }) {

    return src

        ? (

            <img
                src={src}
                alt="Genvision logo"
            />

        )

        : (

            <svg
                viewBox="0 0 64 64"
                aria-label="Genvision"
            >

                <path
                    d="M32 3 57 17.5v29L32 61 7 46.5v-29z"
                    fill="#81d8d0"
                />

                <path
                    d="M32 49C20 41 20 24 32 13c12 11 12 28 0 36z"
                    fill="#1d1b1a"
                />

                <path
                    d="M32 47V19m0 11-6-5m6 12 7-6m-7-6 5-4"
                    stroke="#d7d982"
                    strokeWidth="1.8"
                    fill="none"
                    strokeLinecap="round"
                />

            </svg>

        );

}


function Image({ src, className = '' }) {

    return src

        ? (

            <img
                className={className}
                src={src}
                alt=""
                loading="lazy"
            />

        )

        : (

            <div className={`placeholder ${className}`} />

        );

}


function SectionHead({ item }) {

    return (

        <>

            <h2 className="section-title">
                {item.title}
            </h2>

            {item.sub && (

                <p className="section-sub">
                    {item.sub}
                </p>

            )}

        </>

    );

}


function PeopleSection({ item }) {

    const id = item === null
        ? ''
        : item.title === 'Coordinators'
            ? 'team'
            : 'speakers';

    return (

        <section id={id}>

            <SectionHead item={item} />

            <div className="grid people-grid">

                {(item.items || []).map((e, i) => (

                    <article
                        className={`person-card c${i % 4}`}
                        key={i}
                    >

                        <Image
                            src={e.img}
                            className="avatar"
                        />

                        <h3>{e.name}</h3>

                        <b>{e.role}</b>

                        <p>{e.contact || e.bio || ''}</p>

                    </article>

                ))}

            </div>

        </section>

    );

}


function Registration({ data, onClose, onMessage }) {

    const [ticket, setTicket] = useState('0');
    const [busy, setBusy] = useState(false);
    const [result, setResult] = useState(null);

    const selected = data.register.tickets[Number(ticket)] || {};

    const price = Number(selected.price) || 0;


    const submit = async e => {

        e.preventDefault();

        const f = new FormData(e.currentTarget);

        const body = {

            name: f.get('name'),
            email: f.get('email'),
            phone: f.get('phone'),
            institute: f.get('institute'),
            status: f.get('status'),
            city: f.get('city'),

            ticket: selected.name,
            amount: price,

            events: f.getAll('events'),

            transactionId: f.get('transactionId'),

            termsAccepted: f.get('terms') === 'on'

        };


        setBusy(true);

        try {

            const r = await api.post('/registrations', body);

            setResult(r.data.registrationId);

        } catch (err) {

            onMessage(
                err.response?.data?.message ||
                'Could not submit registration. Please try again.'
            );

        } finally {

            setBusy(false);

        }

    };


    if (result) {

        return (

            <div className="modal-backdrop">

                <div className="registration-modal success">

                    <button
                        className="modal-close"
                        onClick={onClose}
                    >
                        <X />
                    </button>

                    <h2>You’re registered!</h2>

                    <p>{data.register.successText}</p>

                    <p>
                        Your registration ID:
                        {' '}
                        <b>{result}</b>
                    </p>

                    <button
                        className="btn"
                        onClick={onClose}
                    >
                        Close
                    </button>

                </div>

            </div>

        );

    }


    return (

        <div
            className="modal-backdrop"
            onMouseDown={e => {
                if (e.target === e.currentTarget) {
                    onClose();
                }
            }}
        >

            <div className="registration-modal">

                <button
                    className="modal-close"
                    onClick={onClose}
                >
                    <X />
                </button>


                <h2>{data.register.title}</h2>

                <p className="section-sub">
                    {data.register.intro}
                </p>


                <form
                    onSubmit={submit}
                    className="form-grid"
                >

                    <label>
                        Full name *

                        <input
                            name="name"
                            autoComplete="name"
                            required
                        />
                    </label>


                    <div className="two-col">

                        <label>
                            Email *

                            <input
                                name="email"
                                type="email"
                                autoComplete="email"
                                required
                            />
                        </label>


                        <label>
                            Phone *

                            <input
                                name="phone"
                                type="tel"
                                required
                            />
                        </label>

                    </div>


                    <label>
                        College / Institute / Organisation *

                        <input
                            name="institute"
                            required
                        />
                    </label>


                    <div className="two-col">

                        <label>
                            I am a

                            <select name="status">

                                <option>Undergraduate student</option>
                                <option>Postgraduate student</option>
                                <option>PhD / Research scholar</option>
                                <option>Faculty</option>
                                <option>Industry professional</option>
                                <option>Other</option>

                            </select>

                        </label>


                        <label>
                            City

                            <input name="city" />
                        </label>

                    </div>


                    <label>
                        Ticket *

                        <select
                            name="ticket"
                            value={ticket}
                            onChange={e => setTicket(e.target.value)}
                        >

                            {data.register.tickets.map((t, i) => (

                                <option
                                    value={i}
                                    key={i}
                                >
                                    {t.name}
                                    {' · '}
                                    {Number(t.price) > 0
                                        ? `₹${t.price}`
                                        : 'Free'
                                    }
                                </option>

                            ))}

                        </select>

                    </label>


                    <fieldset>

                        <legend>
                            Events you’re interested in
                        </legend>

                        {(data.events.items || []).map((e, i) => (

                            <label
                                className="check-row"
                                key={i}
                            >

                                <input
                                    type="checkbox"
                                    name="events"
                                    value={e.name}
                                />

                                {e.name}

                            </label>

                        ))}

                    </fieldset>


                    {price > 0

                        ? (

                            <div className="payment-box">

                                <b>
                                    Amount to pay: ₹{price}
                                </b>

                                <p>
                                    Pay by UPI to
                                    {' '}
                                    <b>{data.register.upi}</b>
                                    {' '}
                                    ({data.register.payee})
                                </p>


                                {data.register.qr && (

                                    <img
                                        src={data.register.qr}
                                        alt="UPI QR code"
                                    />

                                )}


                                {data.register.payLink && (

                                    <a
                                        className="btn"
                                        href={data.register.payLink}
                                        target="_blank"
                                        rel="noreferrer"
                                    >
                                        Pay online
                                    </a>

                                )}


                                <label>
                                    Transaction / UTR ID *

                                    <input
                                        name="transactionId"
                                        required
                                    />

                                </label>

                            </div>

                        )

                        : (

                            <div className="payment-box">
                                No payment needed for this ticket.
                            </div>

                        )}


                    <label className="check-row terms">

                        <input
                            type="checkbox"
                            name="terms"
                            required
                        />

                        {data.register.terms}

                    </label>


                    <button
                        className="btn submit-btn"
                        disabled={busy}
                    >

                        {busy
                            ? 'Submitting…'
                            : 'Submit registration'
                        }

                    </button>

                </form>

            </div>

        </div>

    );

}


function Games({ content }) {

    const [game, setGame] = useState('cat');

    const [name, setName] = useState(
        localStorage.getItem('gv_player') || ''
    );

    const [scores, setScores] = useState([]);

    // After each game over, the player is asked for their name before the score is saved and the game restarts.
    const [pendingScore, setPendingScore] = useState(null);


    useEffect(() => {

        setPendingScore(null);

        api.get(`/scores/${game}`)
            .then(r => setScores(r.data))
            .catch(() => setScores([]));

    }, [game]);


    const saveScore = async event => {

        event.preventDefault();

        const score = pendingScore;

        setPendingScore(null);

        if (score === null) return;

        const player = (name.trim() || 'Player').slice(0, 16);

        localStorage.setItem('gv_player', player);

        try {

            await api.post('/scores', {
                game,
                name: player,
                score
            });

            const r = await api.get(`/scores/${game}`);

            setScores(r.data);

        } catch { }

    };


    return (

        <div className="game-wrap">

            <div className="tabs">

                {games.map(g => (

                    <button
                        className={game === g.id ? 'selected' : ''}
                        key={g.id}
                        onClick={() => setGame(g.id)}
                    >
                        {content[`${g.id}Name`] || g.name}
                    </button>

                ))}

            </div>


            <p className="game-rules"><b>How to play:</b> {games.find(g => g.id === game).rules}</p>

            <div className="game-stage">

            {game === 'cat'

                ? <CellCatcher onScore={setPendingScore} />

                : game === 'mem'

                    ? <MemoryGame onScore={setPendingScore} />

                    : game === 'quiz'

                        ? <NatureQuiz onScore={setPendingScore} />

                        : <ReflexGame onScore={setPendingScore} />

            }

            {pendingScore !== null && (

                <form className="game-name-prompt" onSubmit={saveScore}>

                    <b>Game over · {pendingScore}{games.find(g => g.id === game).unit}</b>

                    <label>
                        Your name for the leaderboard
                        <input
                            className="player-name"
                            maxLength="16"
                            autoFocus
                            required
                            placeholder={content.playerPlaceholder}
                            value={name}
                            onFocus={e => e.target.select()}
                            onChange={e => setName(e.target.value)}
                        />
                    </label>

                    <button className="btn" type="submit">Save score</button>

                    <button className="text-button" type="button" onClick={() => setPendingScore(null)}>Skip</button>

                </form>

            )}

            </div>


            <div className="leaderboard">

                <h3>
                    {content[`${game}Name`] || games.find(g => g.id === game).name} {content.leaderboardLabel}
                </h3>

                <small>{content.scoresLabel}</small>


                {scores.length

                    ? (

                        <ol>

                            {scores.map((s, i) => (

                                <li key={s._id || i}>

                                    <b>{s.name}</b>
                                    {' · '}
                                    {s.score}
                                    {games.find(g => g.id === game).unit}

                                </li>

                            ))}

                        </ol>

                    )

                    : (

                        <p>No scores yet. Be the first!</p>

                    )}

            </div>

        </div>

    );

}


function CellCatcher({ onScore }) {

    const ref = useRef(null);

    const [status, setStatus] = useState(
        'Drag to move. Eat green, dodge outlined amber. Tap to start'
    );


    useEffect(() => {

        const c = ref.current;
        const x = c.getContext('2d');

        const W = 360;
        const H = 420;

        let player = {
            x: 180,
            y: 360
        };

        let items = [];

        let score = 0;
        let lives = 3;
        let running = false;
        let frame = 0;
        let raf;


        const move = e => {

            const r = c.getBoundingClientRect();

            player.x = (e.clientX - r.left) * W / r.width;
            player.y = (e.clientY - r.top) * H / r.height;

        };


        const down = e => {

            move(e);

            if (!running) {

                running = true;

                score = 0;
                lives = 3;
                items = [];

                setStatus('Score 0 · Lives 3');

            }

        };


        c.addEventListener('pointermove', move);
        c.addEventListener('pointerdown', down);


        const loop = () => {

            frame++;

            x.fillStyle = document.documentElement.dataset.theme === 'dark'
                ? '#0b101b'
                : '#f3f6f9';

            x.fillRect(0, 0, W, H);


            if (running) {

                if (frame % 22 === 0) {

                    items.push({
                        x: Math.random() * W,
                        y: -10,
                        v: 1.6 + score / 25,
                        bad: Math.random() < .3
                    });

                }


                items.forEach(q => {

                    q.y += q.v;

                    if (Math.hypot(
                        q.x - player.x,
                        q.y - player.y
                    ) < 27) {

                        q.hit = true;

                        q.bad
                            ? lives--
                            : score++;

                    } else if (q.y > H) {

                        q.hit = true;

                    }

                });


                items = items.filter(q => !q.hit);


                if (lives <= 0) {

                    running = false;

                    setStatus(
                        `Game over: ${score}. Tap to play again`
                    );

                    if (score > 0) {
                        onScore(score);
                    }

                } else {

                    setStatus(
                        `Score ${score} · Lives ${lives}`
                    );

                }

            }


            items.forEach(q => {

                x.fillStyle = q.bad
                    ? '#e7a12d'
                    : '#3f8f5f';

                x.beginPath();

                x.arc(
                    q.x,
                    q.y,
                    q.bad ? 10 : 7,
                    0,
                    7
                );

                x.fill();


                if (q.bad) {

                    x.strokeStyle = '#030912';
                    x.lineWidth = 2;

                    x.stroke();

                }

            });


            x.fillStyle = '#003c87';

            x.beginPath();

            for (let a = 0; a <= 6.4; a += .2) {

                const r = 21 + 3 * Math.sin(a * 5 + frame / 6);

                x.lineTo(
                    player.x + r * Math.cos(a),
                    player.y + r * Math.sin(a)
                );

            }

            x.fill();


            raf = requestAnimationFrame(loop);

        };


        loop();


        return () => {

            cancelAnimationFrame(raf);

            c.removeEventListener('pointermove', move);
            c.removeEventListener('pointerdown', down);

        };

    }, []);


    return (

        <>

            <canvas
                ref={ref}
                className="catcher"
                width="360"
                height="420"
            />

            <p className="game-status">
                {status}
            </p>

        </>

    );

}


function MemoryGame({ onScore }) {

    const icons = [
        '🧬',
        '🔬',
        '🧫',
        '💉',
        '🦠',
        '🧪'
    ];


    const [cards, setCards] = useState(
        () => shuffle([...icons, ...icons])
    );

    const [open, setOpen] = useState([]);
    const [matched, setMatched] = useState([]);
    const [moves, setMoves] = useState(0);


    useEffect(() => {

        if (open.length === 2) {

            const [a, b] = open;

            if (cards[a] === cards[b]) {

                setMatched(m => {

                    const n = [...m, a, b];

                    if (n.length === 12) {
                        onScore(moves + 1);
                    }

                    return n;

                });

                setOpen([]);

            } else {

                const t = setTimeout(
                    () => setOpen([]),
                    700
                );

                return () => clearTimeout(t);

            }

        }

    }, [open]);


    const restart = () => {

        setCards(shuffle([...icons, ...icons]));

        setOpen([]);
        setMatched([]);
        setMoves(0);

    };


    return (

        <>

            <div className="memory-grid">

                {cards.map((c, i) => (

                    <button
                        key={i}
                        className={`memory-card ${open.includes(i) || matched.includes(i) ? 'flipped' : ''} ${matched.includes(i) ? 'matched' : ''}`}
                        onClick={() => {

                            if (
                                open.length < 2 &&
                                !open.includes(i) &&
                                !matched.includes(i)
                            ) {

                                setOpen(v => [...v, i]);

                                if (open.length === 1) {
                                    setMoves(m => m + 1);
                                }

                            }

                        }}
                    >

                        <span>{c}</span>

                    </button>

                ))}

            </div>


            <p className="game-status">

                {matched.length === 12
                    ? `You won in ${moves} moves!`
                    : 'Find all the pairs'
                }

                {' '}

                <button
                    className="text-button"
                    onClick={restart}
                >
                    Restart
                </button>

            </p>

        </>

    );

}


function shuffle(a) {

    return a.sort(() => Math.random() - .5);

}


function NatureQuiz({ onScore }) {

    const Q = [

        [
            'Which plant inspired Velcro?',
            ['Burdock', 'Lotus', 'Bamboo', 'Ivy'],
            0
        ],

        [
            'Which bird’s beak inspired a bullet train nose?',
            ['Owl', 'Kingfisher', 'Pelican', 'Eagle'],
            1
        ],

        [
            'Lotus leaves inspired which kind of surface?',
            ['Self-cleaning', 'Glowing', 'Magnetic', 'Soft'],
            0
        ],

        [
            'Gecko feet inspired which technology?',
            ['Solar panels', 'Dry adhesives', 'Batteries', 'Drones'],
            1
        ],

        [
            'Termite mounds inspired ideas for which design?',
            ['Phone screens', 'Car tyres', 'Building ventilation', 'Water bottles'],
            2
        ]

    ];


    const [index, setIndex] = useState(0);
    const [score, setScore] = useState(0);
    const [choice, setChoice] = useState(null);


    const next = () => {

        if (index === 4) {

            onScore(score);

            return;

        }

        setIndex(i => i + 1);
        setChoice(null);

    };


    return (

        index >= 5

            ? (

                <div className="quiz">

                    <h3>You scored {score}/5</h3>

                    <button
                        className="btn"
                        onClick={() => {
                            setIndex(0);
                            setScore(0);
                            setChoice(null);
                        }}
                    >
                        Play again
                    </button>

                </div>

            )

            : (

                <div className="quiz">

                    <h3>
                        {index + 1}. {Q[index][0]}
                    </h3>


                    {Q[index][1].map((v, i) => (

                        <button
                            key={v}
                            disabled={choice !== null}
                            className={
                                choice === ''
                                    ? ''
                                    : choice === null
                                        ? ''
                                        : i === Q[index][2]
                                            ? 'correct'
                                            : choice === i
                                                ? 'incorrect'
                                                : ''
                            }
                            onClick={() => {

                                setChoice(i);

                                const nextScore = score + (
                                    i === Q[index][2] ? 1 : 0
                                );

                                if (i === Q[index][2]) {
                                    setScore(nextScore);
                                }

                                if (index === 4) {

                                    setTimeout(() => {

                                        setIndex(5);

                                        onScore(nextScore);

                                    }, 850);

                                } else {

                                    setTimeout(next, 850);

                                }

                            }}
                        >
                            {v}
                        </button>

                    ))}

                </div>

            )

    );

}


function ReflexGame({ onScore }) {

    const [state, setState] = useState('idle');
    const [time, setTime] = useState(null);

    const timer = useRef(null);
    const start = useRef(0);


    useEffect(() => {

        return () => clearTimeout(timer.current);

    }, []);


    const tap = () => {

        if (state === 'idle') {

            setState('wait');

            timer.current = setTimeout(() => {

                start.current = performance.now();

                setState('go');

            }, 1000 + Math.random() * 2200);

        } else if (state === 'wait') {

            clearTimeout(timer.current);

            setState('early');

        } else if (state === 'go') {

            const ms = Math.round(
                performance.now() - start.current
            );

            setTime(ms);

            setState('done');

            onScore(ms);

        } else {

            setTime(null);

            setState('idle');

        }

    };


    return (

        <button
            className={`reflex ${state}`}
            onClick={tap}
        >

            {state === 'idle'
                ? 'Tap to start'

                : state === 'wait'
                    ? 'Wait for green…'

                    : state === 'go'
                        ? 'TAP!'

                        : state === 'early'
                            ? 'Too early! Tap to retry'

                            : `${time} ms · tap to retry`
            }

        </button>

    );

}


// Admin: how the content sections are grouped in the side list.
const ADMIN_GROUPS = [
    ['Home page', ['home', 'sponsors', 'testimonials']],
    ['Pages', ['about', 'events', 'schedule', 'team', 'speakers', 'gallery', 'game', 'nearby', 'faq', 'contact']],
    ['Site-wide', ['brand', 'navigation', 'footer', 'effects']]
];
// Old fields the website no longer shows; hidden in the admin so they don't confuse anyone (saved values are kept).
const ADMIN_HIDDEN = {
    home: ['institute', 'theme', 'themeImage', 'hero', 'intro', 'aboutTheme', 'researchText', 'audienceText'],
    brand: ['tagline', 'theme', 'ticker', 'date', 'venue', 'hero', 'btnText']
};
// Clearer names for fields, by "section.field" (or just "field").
const ADMIN_LABELS = {
    'events.items.labChoices': 'Labs students rank (Lab visit): students registered for this event rank every lab in their dashboard',
    'events.items.labChoices.name': 'Lab name',
    'events.items.labChoices.pi': 'Professor (PI)',
    'events.items.labChoices.floor': 'Floor',
    'events.items.labChoices.room': 'Room',
    'events.items.labChoices.use': 'Show this lab to students',
    'sponsors.items.category': 'Category: 1, 2 or 3 (1 = biggest and in the middle; not shown on the site)',
    'sponsors.items.tier': 'Title line under the logo (optional, e.g. Quiz Sponsor)',
    'events.items.preferenceDeadline': 'Last day to rank labs (YYYY-MM-DD, or YYYY-MM-DD HH:MM, India time; empty = no deadline)',
    'events.items.registrationClosed': 'Registration closed (the event stays on the website; nobody new can sign up)',
    'home.presenter': 'Line above the title', 'home.heroLogo': 'BioVinci logo in the hero', 'home.title': 'Event name', 'home.year': 'Year',
    'home.tagline': 'Tagline', 'home.location': 'Venue line in the hero', 'home.countdownDate': 'Countdown date',
    'home.joinButton': 'Dashboard button (for logged-in students)', 'home.announcementsTitle': 'Announcements heading',
    'home.aboutTitle': 'About heading', 'home.aboutImage': 'About photo', 'home.aboutText': 'About Genvision text',
    'home.aboutLink': 'About "Read more" link', 'home.featuredTitle': 'Featured events heading', 'home.eventsLink': '"View all events" link',
    'home.scheduleTitle': 'Schedule heading', 'home.scheduleLink': 'Schedule button', 'home.feedbackLink': '"View all feedback" link', 'home.dates': 'Event days',
    'about.title': 'Page title', 'about.sub': 'Page subtitle', 'about.text': 'More Genvision text (optional)', 'about.topics': 'Extra line (optional)',
    'about.img': 'Photo beside the Genvision text', 'about.eventKicker': 'Small line above "Genvision"', 'about.eventTitle': 'Genvision heading',
    'about.facts': 'Quick facts', 'about.biovinciKicker': 'Small line above the BioVinci logo', 'about.biovinciLogo': 'BioVinci logo',
    'about.biovinciText': 'BioVinci text', 'about.themeLabel': 'Theme heading', 'about.themeItems': 'Theme examples', 'about.eventsButton': '"View events" link',
    'about.facts.label': 'Label', 'about.facts.value': 'Value', 'about.themeItems.title': 'Example (e.g. Gecko feet)', 'about.themeItems.text': 'What it inspired',
    'sponsors.soonText': 'Message before sponsors are added', emptyText: 'Message when the list is empty',
    'brand.name': 'Site name (header)', 'brand.logo': 'Header logo',
    'speakers.items.name': 'Name', 'speakers.items.role': 'Designation', 'speakers.items.organisation': 'Organisation', 'speakers.items.img': 'Photo',
    'speakers.items.talkTitle': 'Talk title', 'speakers.items.talkDate': 'Talk date', 'speakers.items.talkTime': 'Talk time', 'speakers.items.talkVenue': 'Talk venue',
    'speakers.items.talkAbstract': 'About the talk (abstract)', 'speakers.items.bio': 'About the speaker (bio)', 'speakers.items.topics': 'Research areas',
    'speakers.items.linkedin': 'LinkedIn link', 'speakers.items.website': 'Website or Google Scholar link', 'speakers.items.contact': 'Email',
    'speakers.items.img2': 'Extra photo 1', 'speakers.items.img3': 'Extra photo 2', 'speakers.items.img4': 'Extra photo 3',
    'speakers.items.videoUrl': 'Video', 'speakers.items.documentUrl': 'Slides (PDF)',
    'events.items.sponsor': 'Sponsored by',
    'events.items.poster': 'Official poster'
};
// Short help shown under some fields.
const ADMIN_HELP = {
    'home.aboutText': 'The first paragraph shows on the home page; all of it shows on the About page. Leave a blank line between paragraphs.',
    'home.heroLogo': 'Leave empty to hide the logo.',
    'about.facts': 'Leave the "When" value empty to use the event days from the Home page.',
    'about.biovinciText': 'Leave a blank line between paragraphs. On phones only the first paragraph shows until "Read more".',
    'about.text': 'Added after the About Genvision text from the Home page.',
    'speakers.items.topics': 'Separate with commas, e.g. Biomaterials, Tissue engineering.',
    'speakers.items.talkAbstract': 'Every speaker detail is optional: empty fields are not shown on the speaker page. Leave a blank line between paragraphs.',
    'events.items.poster': 'Upload the event poster (portrait). It shows on the event page, on the poster wall of the Events page, and as the card picture if the event has no photo.',
    'events.items.sponsor': 'Pick a sponsor from the Sponsors list. Their logo shows as "Sponsored by" on this event\'s card and page. Leave as "No sponsor" to hide it.'
};

function AdminEditor({
    data,
    setData,
    onSave,
    onMessage,
    siteEffects
}) {

    const [activeSection, setActiveSection] = useState('home');
    const [saving, setSaving] = useState(false);
    async function save() {
        setSaving(true);
        try {
            await onSave();
        } finally {
            setSaving(false);
        }
    }


    const sections = [
        ['home', 'Home page', 'Hero, countdown, introduction and schedule highlights'],
        ['navigation', 'Navigation & buttons', 'Menu labels and public calls to action'],

        [
            'brand',
            'Brand & identity',
            'Logo, title, theme, venue and event date'
        ],

        [
            'about',
            'About',
            'Theme description and event overview'
        ],

        [
            'events',
            'Events',
            'Event cards and descriptions'
        ],

        [
            'schedule',
            'Schedule',
            'Sessions, timings and programme'
        ],

        [
            'team',
            'Team',
            'Coordinators and contact details'
        ],

        [
            'speakers',
            'Speakers',
            'Speaker profiles and portraits'
        ],

        [
            'gallery',
            'Gallery',
            'Images and captions'
        ],

        [
            'game',
            'Bio-Arcade',
            'Game corner content'
        ],

        [
            'testimonials',
            'Testimonials',
            'Participant feedback shown on the home page'
        ],

        [
            'sponsors',
            'Sponsors',
            'Sponsor names, logos and links on the home page'
        ],

        [
            'nearby',
            'Stay & Food',
            'Places to stay and eat near IIT Bombay. This list has its own Save button and goes live straight away.'
        ],

        [
            'effects',
            'Site effects',
            'Jellyfish cursor. Changes save straight away.'
        ],

        [
            'faq',
            'FAQs',
            'Frequently asked questions'
        ],

        [
            'contact',
            'Contact',
            'Email, phone, address and links'
        ],

        [
            'footer',
            'Footer',
            'Footer text'
        ]

    ];


    const update = (path, value) => setData(prev => {

        const n = copy(prev);

        let o = n;

        path.slice(0, -1).forEach(k => o = o[k]);

        o[path.at(-1)] = value;

        return n;

    });


    const renderFields = (obj, path = []) =>

        Object.entries(obj || {}).map(([key, val]) => {
            if (key === 'portalId' || key === 'paymentRequired' || (path.join('.') === 'events' && key === 'retired')) return null;
            if (path.length === 1 && ADMIN_HIDDEN[path[0]]?.includes(key)) return null;
            // Field name for labels and help: "section.field", or "section.list.field" inside a list.
            const fieldKey = [...path.filter(part => typeof part === 'string'), key].join('.');

            const p = [...path, key];

            const label = ADMIN_LABELS[fieldKey] || (path.length === 1 && ADMIN_LABELS[key]) || ({ img: 'Image', tier: 'Level (e.g. Title sponsor)', url: 'Website link', img2: 'Extra image 1', img3: 'Extra image 2', img4: 'Extra image 3', desc: 'Summary (tagline)', details: 'Description', videoUrl: 'Video', documentUrl: 'Brochure (PDF)', minGroupSize: 'Min group size', maxGroupSize: 'Max group size', sub: 'Subtitle', q: 'Question', a: 'Answer', items: 'Items' })[key] || key
                .replace(/([A-Z])/g, ' $1')
                .replace(/^./, s => s.toUpperCase());


            if (Array.isArray(val)) {

                return (

                    <fieldset
                        className="editor-array"
                        key={key}
                    >

                        <legend>{label}</legend>


                        <button
                            type="button"
                            className="small-button"
                            onClick={() => {

                                const pathKey = p.join('.');

                                const fresh = pathKey === 'schedule.days'

                                    ? {

                                        name: `Day ${val.length + 1}`,

                                        items: [
                                            {
                                                start: '',
                                                end: '',
                                                title: '',
                                                desc: '',
                                                venue: 'IIT Bombay campus',
                                                details: ''
                                            }
                                        ]

                                    }

                                    : (

                                        pathKey.startsWith('schedule.days.') &&
                                        pathKey.endsWith('.items')

                                    )

                                        ? {

                                            start: '',
                                            end: '',
                                            title: '',
                                            desc: '',
                                            venue: 'IIT Bombay campus',
                                            details: ''

                                        }

                                        : pathKey.endsWith('.labChoices')

                                            ? { name: '', pi: '', floor: '', room: '', use: true }

                                        : pathKey.endsWith('.questionnaire')

                                            ? {

                                                question: '',
                                                type: 'text',
                                                required: true,
                                                options: ''

                                            }

                                            : {
                                                ...copy(contentItemTemplates[pathKey] || {}),
                                                ...(pathKey === 'events.items' && { portalId: crypto.randomUUID() })
                                            };

                                update(p, [...val, fresh]);

                            }}
                        >
                            Add {({ 'events.items': 'event', 'team.items': 'team member', 'speakers.items': 'speaker', 'gallery.items': 'photo', 'faq.items': 'question', 'sponsors.items': 'sponsor' })[p.join('.')] || label.replace(/s$/, '').toLowerCase()}
                        </button>

                        <div className="editor-array-list">

                            {val.map((item, i) => (

                                <fieldset
                                    className="editor-item"
                                    key={i}
                                >

                                    <legend>{item.name || item.label || item.title || `Item ${i + 1}`}</legend>


                                    {renderFields(item, [...p, i])}


                                    <button
                                        type="button"
                                        className="small-danger"
                                        onClick={() => {
                                            const event = p.join('.') === 'events.items';
                                            if (event && !window.confirm(`Delete ${item.name || 'this event'} and its registrations when you save?`)) return;
                                            update(p, val.filter((_, j) => j !== i));
                                        }}
                                    >
                                        {p.join('.') === 'events.items' ? 'Delete event' : 'Remove item'}
                                    </button>

                                </fieldset>

                            ))}

                        </div>


                    </fieldset>

                );

            }


            if (val && typeof val === 'object') {

                return (

                    <fieldset
                        className="editor-group"
                        key={key}
                    >

                        <legend>{label}</legend>

                        {renderFields(val, p)}

                    </fieldset>

                );

            }


            if (key === 'maxGroupSize' || key === 'minGroupSize') {

                return (

                    <label
                        className="editor-field"
                        key={key}
                    >

                        {label}

                        <input
                            type="number"
                            min="1"
                            max="20"
                            value={val ?? 1}
                            onChange={e => update(p, Math.max(1, Math.min(20, Number.parseInt(e.target.value, 10) || 1)))}
                        />

                        <small>{key === 'maxGroupSize'
                            ? 'Largest team allowed. 1 = individual only.'
                            : 'Smallest team a participant can create. Individuals can always register; if this is 2 or more, solo entries are paired into teams by the organisers.'}</small>

                    </label>

                );

            }


            if (typeof val === 'boolean') {

                return (

                    <label
                        className="editor-field editor-check-field"
                        key={key}
                    >

                        <input
                            type="checkbox"
                            checked={val}
                            onChange={e => update(p, e.target.checked)}
                        />

                        {label}

                    </label>

                );

            }


            if (key === 'type' && path.includes('questionnaire')) {

                return (

                    <label
                        className="editor-field"
                        key={key}
                    >

                        {label}

                        <select
                            value={val || 'text'}
                            onChange={e => update(p, e.target.value)}
                        >

                            <option value="text">Short text</option>
                            <option value="textarea">Long answer</option>
                            <option value="email">Email</option>
                            <option value="number">Number</option>
                            <option value="select">Dropdown</option>
                            <option value="radio">Single choice</option>

                        </select>

                    </label>

                );

            }


            return (

                <label
                    className="editor-field"
                    key={key}
                >

                    {label}


                    {fieldKey === 'events.items.sponsor'

                        ? (

                            <select value={val ?? ''} onChange={e => update(p, e.target.value)}>
                                <option value="">No sponsor</option>
                                {[...new Set([...(data.sponsors?.items || []).map(s => String(s.name || '').trim()).filter(Boolean), ...(val ? [val] : [])])].map(name => (
                                    <option key={name} value={name}>{name}</option>
                                ))}
                            </select>

                        )

                        : String(val ?? '').length > 90 ||
                        ['text', 'bio', 'desc', 'details', 'address', 'question', 'quote', 'talkAbstract'].includes(key)

                        ? (

                            <textarea
                                rows={4}
                                value={val ?? ''}
                                onChange={e => update(p, e.target.value)}
                            />

                        )

                        : (

                            <input
                                value={val ?? ''}
                                onChange={e => update(p, e.target.value)}
                            />

                        )
                    }


                    {['videoUrl', 'documentUrl'].includes(key) && (
                        <EventMediaUpload kind={key} onUploaded={url => update(p, url)} onMessage={onMessage} />
                    )}
                    {key === 'countdownDate' && <small>Enter an ISO date with a time zone, or leave blank to hide the countdown.</small>}
                    {ADMIN_HELP[fieldKey] && <small className="editor-help">{ADMIN_HELP[fieldKey]}</small>}
                    {['img', 'img2', 'img3', 'img4', 'poster', 'logo', 'hero', 'aboutImage', 'themeImage', 'backgroundImage', 'heroLogo', 'biovinciLogo'].includes(key) && (

                        <ImageUploadEditor
                            preserveTransparency={key === 'logo'}
                            current={val}
                            onUploaded={url => {

                                update(p, url);

                                onMessage(
                                    'Image uploaded. Save website changes to publish it.'
                                );

                            }}
                        />

                    )}

                </label>

            );

        });


    const current = sections.find(
        s => s[0] === activeSection
    ) || sections[0];


    return (

        <div className="editor-workspace has-groups">
            <nav
                className="content-section-tabs"
                aria-label="Website content sections"
            >
                {ADMIN_GROUPS.map(([group, keys]) => (
                    <div className="admin-section-group" key={group}>
                        <h4>{group}</h4>
                        {keys.map(key => sections.find(section => section[0] === key)).filter(Boolean).map(([key, label]) => (
                            <button
                                type="button"
                                key={key}
                                className={activeSection === key ? 'active' : ''}
                                aria-current={activeSection === key ? 'page' : undefined}
                                onClick={() => setActiveSection(key)}
                            >
                                <span>{label}</span>
                            </button>
                        ))}
                    </div>
                ))}
            </nav>


            <div className="editor-section-heading">

                <div>

                    <h3>{current[1]}</h3>

                    <p>{current[2]}</p>

                </div>

            </div>


            <div className="editor-section-fields">
                {activeSection === 'nearby' ? <NearbyEditor onMessage={onMessage} />
                    : activeSection === 'effects' ? siteEffects
                    : data[activeSection]
                    ? renderFields(data[activeSection], [activeSection])
                    : <p>No editable fields in this section yet.</p>
                }
            </div>
            {!['nearby', 'effects'].includes(activeSection) && <div className="editor-savebar">

                <span>
                    Changes are not public until saved.
                </span>


                <button
                    className="btn"
                    onClick={save}
                    disabled={saving}
                >

                    <Save size={16} />

                    {saving ? "Saving…" : "Publish website changes"}
                </button>
            </div>}

        </div>

    );

}


function EventMediaUpload({ kind, onUploaded, onMessage }) {
    const [uploading, setUploading] = useState(false);
    const isVideo = kind === 'videoUrl';
    async function upload(event) {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file) return;
        const form = new FormData();
        form.append('file', file);
        setUploading(true);
        try {
            const response = await api.post('/uploads', form);
            onUploaded(response.data.url);
            onMessage('File uploaded. Publish website changes to make it visible.');
        } catch (error) {
            onMessage(error.response?.data?.message || 'Could not upload the file.');
        } finally {
            setUploading(false);
        }
    }
    return <input type="file" aria-label={isVideo ? 'Upload event video' : 'Upload event PDF'}
        accept={isVideo ? 'video/mp4,video/webm,video/quicktime' : 'application/pdf'}
        disabled={uploading} onChange={upload} />;
}

function ImageUploadEditor({
    current,
    onUploaded,
    preserveTransparency = false
}) {

    const [open, setOpen] = useState(false);
    const [file, setFile] = useState(null);
    const [preview, setPreview] = useState('');

    const [width, setWidth] = useState(1200);
    const [height, setHeight] = useState(800);

    const [ratio, setRatio] = useState('original');
    const [lock, setLock] = useState(true);

    const [fit, setFit] = useState(
        preserveTransparency ? 'contain' : 'cover'
    );

    const [busy, setBusy] = useState(false);


    const imageRef = useRef(null);
    const ratioRef = useRef(1.5);


    useEffect(() => {

        return () => {

            if (preview) {
                URL.revokeObjectURL(preview);
            }

        };

    }, [preview]);


    const choose = e => {

        const f = e.target.files?.[0];

        if (!f) return;

        if (preview) {
            URL.revokeObjectURL(preview);
        }

        const u = URL.createObjectURL(f);

        setFile(f);
        setPreview(u);

        const im = new window.Image();

        im.onload = () => {

            imageRef.current = im;

            ratioRef.current = im.width / im.height;

            setWidth(im.width);
            setHeight(im.height);

            setRatio('original');

        };

        im.src = u;

        setOpen(true);

    };


    const changeRatio = v => {

        setRatio(v);

        const r = v === '16:9'
            ? 16 / 9
            : v === '4:3'
                ? 4 / 3
                : v === '1:1'
                    ? 1
                    : v === '3:4'
                        ? 3 / 4
                        : ratioRef.current;

        setHeight(Math.max(1, Math.round(width / r)));

    };


    const changeWidth = v => {

        const n = Math.max(
            1,
            Math.min(5000, Number(v) || 1)
        );

        setWidth(n);

        if (lock) {

            const r = ratio === 'original'
                ? ratioRef.current
                : ratio === '16:9'
                    ? 16 / 9
                    : ratio === '4:3'
                        ? 4 / 3
                        : ratio === '1:1'
                            ? 1
                            : 3 / 4;

            setHeight(Math.round(n / r));

        }

    };


    const changeHeight = v => {

        const n = Math.max(
            1,
            Math.min(5000, Number(v) || 1)
        );

        setHeight(n);

        if (lock) {

            const r = ratio === 'original'
                ? ratioRef.current
                : ratio === '16:9'
                    ? 16 / 9
                    : ratio === '4:3'
                        ? 4 / 3
                        : ratio === '1:1'
                            ? 1
                            : 3 / 4;

            setWidth(Math.round(n * r));

        }

    };


    const upload = async () => {

        if (!imageRef.current) return;

        setBusy(true);

        try {

            const im = imageRef.current;

            const canvas = document.createElement('canvas');

            canvas.width = width;
            canvas.height = height;

            const ctx = canvas.getContext('2d');


            if (fit === 'contain') {

                const scale = Math.min(
                    width / im.width,
                    height / im.height
                );

                const w = im.width * scale;
                const h = im.height * scale;


                if (!preserveTransparency) {

                    ctx.fillStyle = '#07101f';

                    ctx.fillRect(0, 0, width, height);

                }


                ctx.drawImage(
                    im,
                    (width - w) / 2,
                    (height - h) / 2,
                    w,
                    h
                );

            } else {

                const scale = Math.max(
                    width / im.width,
                    height / im.height
                );

                const w = im.width * scale;
                const h = im.height * scale;


                ctx.drawImage(
                    im,
                    (width - w) / 2,
                    (height - h) / 2,
                    w,
                    h
                );

            }


            const outputType = preserveTransparency
                ? 'image/png'
                : 'image/jpeg';

            const outputExt = preserveTransparency
                ? 'png'
                : 'jpg';


            const blob = await new Promise(resolve =>
                canvas.toBlob(
                    resolve,
                    outputType,
                    preserveTransparency ? undefined : .9
                )
            );


            const form = new FormData();

            form.append(
                'image',
                blob,
                `${(file?.name || 'image').replace(/\.[^.]+$/, '')}-resized.${outputExt}`
            );


            const r = await api.post(
                '/uploads',
                form,
                {
                    headers: {
                        'Content-Type': 'multipart/form-data'
                    }
                }
            );


            onUploaded(r.data.url);

            setOpen(false);
            setFile(null);

        } catch (err) {

            onUploaded('');

            alert(
                err.response?.data?.message ||
                'Image resize/upload failed.'
            );

        } finally {

            setBusy(false);

        }

    };


    return (

        <>

            <div className="image-upload-control">

                <input
                    type="text"
                    readOnly
                    value={current || 'No image uploaded'}
                    title={current || ''}
                />


                <button
                    type="button"
                    className="small-button"
                    onClick={() => setOpen(true)}
                >

                    <Upload size={14} />

                    Upload / resize

                </button>

            </div>


            {open && (

                <div
                    className="image-editor-backdrop"
                    onMouseDown={e => {
                        if (e.target === e.currentTarget) {
                            setOpen(false);
                        }
                    }}
                >

                    <section className="image-editor-modal">


                        <header>

                            <div>

                                <b>Image resize studio</b>

                                <small>
                                    Prepare images to fit the website layout
                                </small>

                            </div>


                            <button
                                type="button"
                                className="icon-btn"
                                onClick={() => setOpen(false)}
                            >
                                <X />
                            </button>

                        </header>


                        <div className="image-editor-body">


                            <div
                                className="image-preview-stage"
                                style={{
                                    aspectRatio: `${width}/${height}`
                                }}
                            >

                                {preview

                                    ? (

                                        <img
                                            src={preview}
                                            alt="Selected image preview"
                                            style={{
                                                objectFit: fit
                                            }}
                                        />

                                    )

                                    : (

                                        <div className="image-preview-empty">

                                            <Upload />

                                            <b>Select an image to begin</b>

                                            <small>
                                                JPG, PNG or WEBP · up to 10 MB
                                            </small>

                                        </div>

                                    )}

                            </div>


                            <div className="image-editor-controls">


                                <label className="image-file-pick">

                                    Choose image

                                    <input
                                        type="file"
                                        accept="image/png,image/jpeg,image/webp"
                                        onChange={choose}
                                    />

                                </label>


                                <label>

                                    Preset aspect ratio

                                    <select
                                        value={ratio}
                                        onChange={e => changeRatio(e.target.value)}
                                    >

                                        <option value="original">
                                            Original image
                                        </option>

                                        <option value="16:9">
                                            16:9 · Landscape
                                        </option>

                                        <option value="4:3">
                                            4:3 · Standard
                                        </option>

                                        <option value="1:1">
                                            1:1 · Square
                                        </option>

                                        <option value="3:4">
                                            3:4 · Portrait
                                        </option>

                                    </select>

                                </label>


                                <div className="image-dimensions">


                                    <label>

                                        Width (px)

                                        <input
                                            type="number"
                                            min="1"
                                            max="5000"
                                            value={width}
                                            onChange={e => changeWidth(e.target.value)}
                                        />

                                    </label>


                                    <button
                                        type="button"
                                        className={`ratio-lock ${lock ? 'on' : ''}`}
                                        onClick={() => setLock(v => !v)}
                                        title="Maintain aspect ratio"
                                    >
                                        {lock ? '🔒' : '🔓'}
                                    </button>


                                    <label>

                                        Height (px)

                                        <input
                                            type="number"
                                            min="1"
                                            max="5000"
                                            value={height}
                                            onChange={e => changeHeight(e.target.value)}
                                        />

                                    </label>

                                </div>


                                <label>

                                    Image fitting

                                    <select
                                        value={fit}
                                        onChange={e => setFit(e.target.value)}
                                    >

                                        <option value="cover">
                                            Fill frame · crop edges
                                        </option>

                                        <option value="contain">
                                            Fit entire image · add padding
                                        </option>

                                    </select>

                                </label>


                                <p className="image-editor-note">

                                    The original image is not changed. A resized copy is uploaded to permanent Cloudinary storage.

                                </p>


                                <div className="image-editor-actions">


                                    <button
                                        type="button"
                                        className="small-button"
                                        onClick={() => {

                                            setFile(null);
                                            setPreview('');
                                            imageRef.current = null;

                                        }}
                                    >
                                        Reset
                                    </button>


                                    <button
                                        type="button"
                                        className="btn"
                                        disabled={!file || busy}
                                        onClick={upload}
                                    >

                                        {busy
                                            ? 'Processing…'
                                            : 'Apply & upload'
                                        }

                                    </button>

                                </div>

                            </div>

                        </div>

                    </section>

                </div>

            )}

        </>

    );

}


export default App;
