(function(){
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
    'events.items': { name: '', category: '', desc: '', details: '', date: '', time: '', venue: '', duration: '', eligibility: '', capacity: '', minGroupSize: 1, maxGroupSize: 1, fee: '', img: '', img2: '', img3: '', img4: '', videoUrl: '', documentUrl: '', active: true, featured: true, questionnaire: [] },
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

window.GVD={formatEventDates,splitParagraphs,eventSummaryLine,teamSizeLabel,seatsLabel,NAV_PAGES,ROUTES,siteImage,editableContent,initial,homeDefaults,starterEventDescriptions,teamRank,teamOf,initials,normalizeSchedule,games,copy};})();
