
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
    LogOut,
    Save,
    RotateCcw,
    Upload,
    Download,
    ChevronDown,
    ArrowUpRight,

    // Hero navigation icons
    CalendarDays,
    Users,
    Clock,
    SquarePen

} from 'lucide-react';

import api from './api';
import Portal from './Portal';
import PortalAdmin from './PortalAdmin';

const REGISTRATION_URL =
    import.meta.env.VITE_REGISTRATION_URL ||
    'https://genvision-registration.onrender.com/';
import AnnouncementAdmin from './AnnouncementAdmin';
import Countdown from "./Countdown";

const SECTIONS = [
    'home',
    'events',
    'schedule',
    'team',
    'speakers',
    'gallery',
];

const ROUTES = {
    home: '/',
    about: '/about',
    events: '/events',
    schedule: '/schedule',
    team: '/team',
    speakers: '/speakers',
    gallery: '/gallery',
    game: '/game'
};

const pageFromPath = () =>
    Object.keys(ROUTES).find(
        k => ROUTES[k] === window.location.pathname
    ) || 'home';


const initial = {
    brand: {
        name: 'Genvision 2027',
        tagline: 'Nature’s solutions for human health:medical outreach event by BSBE, IIT Bombay',
        theme: 'Biomimicry',
        ticker: 'Biomimicry,Nature-inspired medicine,Biomedical engineering,Genvision 2027',
        date: 'Dates to be announced',
        venue: 'IIT Bombay, Powai, Mumbai',
        logo: '',
        hero: '',
        btnText: 'Register now'
    },



    events: {
        title: 'Events',
        sub: 'Explore workshops, talks and interactive experiences at Genvision 2027',

        items: [
            {
                name: 'Expert Talks',
                category: 'Talk',
                desc: 'Meet researchers and industry experts exploring nature-inspired biomedical innovation.',
                details: 'A focused session featuring invited experts, followed by an interactive audience discussion.',
                date: 'To be announced',
                time: 'To be announced',
                venue: 'IIT Bombay',
                duration: '60 minutes',
                eligibility: 'Open to all registered participants',
                capacity: 'Limited seats',
                fee: 'Included in event registration',
                img: '',
                active: true,

                questionnaire: [
                    {
                        question: 'What is your current degree / programme?',
                        type: 'text',
                        required: true,
                        options: ''
                    },
                    {
                        question: 'What do you hope to learn from this session?',
                        type: 'textarea',
                        required: false,
                        options: ''
                    }
                ]
            },

            {
                name: 'Panel Discussion',
                category: 'Discussion',
                desc: 'A cross-disciplinary conversation on emerging biomedical technologies.',
                details: 'Panelists from academia, healthcare and industry discuss challenges and opportunities.',
                date: 'To be announced',
                time: 'To be announced',
                venue: 'IIT Bombay',
                duration: '60 minutes',
                eligibility: 'Open to all registered participants',
                capacity: 'Limited seats',
                fee: 'Included in event registration',
                img: '',
                active: true,
                questionnaire: []
            },

            {
                name: 'Interactive Sessions',
                category: 'Interactive',
                desc: 'Participate in hands-on activities and collaborative learning.',
                details: 'More details will be announced soon.',
                date: 'To be announced',
                time: 'To be announced',
                venue: 'IIT Bombay',
                duration: 'To be announced',
                eligibility: 'Open to all registered participants',
                capacity: 'Limited seats',
                fee: 'Included in event registration',
                img: '',
                active: true,
                questionnaire: []
            },

            {
                name: 'Workshops',
                category: 'Workshop',
                desc: 'Explore practical applications through guided workshops.',
                details: 'Workshop topics and prerequisites will be announced soon.',
                date: 'To be announced',
                time: 'To be announced',
                venue: 'IIT Bombay',
                duration: 'To be announced',
                eligibility: 'See workshop-specific requirements',
                capacity: 'Limited seats',
                fee: 'Included in event registration',
                img: '',
                active: true,
                questionnaire: []
            }
        ]
    },

    schedule: {
        title: 'Schedule',
        sub: 'Explore the Genvision 2027 programme',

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
        title: 'Coordinators',
        sub: 'The people behind Genvision 2027',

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
        sub: 'Play, score and climb the leaderboard'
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
        text: '© Genvision 2027, BSBE, IIT Bombay'
    }
};


const games = [
    {
        id: 'cat',
        name: 'Cell Catcher',
        unit: '',
        high: true
    },
    {
        id: 'mem',
        name: 'Memory Match',
        unit: ' moves',
        high: false
    },
    {
        id: 'quiz',
        name: 'Nature Quiz',
        unit: '/5',
        high: true
    },
    {
        id: 'rx',
        name: 'Reflex',
        unit: ' ms',
        high: false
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


function App() {

    const [data, setData] = useState(initial);
    const [announcements, setAnnouncements] = useState([]);
    useEffect(() => {
    const fetchAnnouncements = async () => {
        try {
            const res = await api.get('/announcements');
           console.log('API ANNOUNCEMENTS:', res.data);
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
    const [menu, setMenu] = useState(false);
    const [regOpen, setRegOpen] = useState(false);
    const [portalOpen, setPortalOpen] = useState(false);
    const [adminOpen, setAdminOpen] = useState(false);
    const [activeCard, setActiveCard] = useState(null);
    const [admin, setAdmin] = useState(
        !!localStorage.getItem('gv_admin_token')
    
    );

    const [adminTab, setAdminTab] = useState('content');
    const [message, setMessage] = useState('');

    const [crawlerEnabled, setCrawlerEnabled] = useState(
        () => localStorage.getItem('gv_cursor_crawler') === 'on'
    
    );


    const brandClickTimes = useRef([]);


    const toggleCrawler = () => setCrawlerEnabled(v => {

        const next = !v;

        localStorage.setItem(
            'gv_cursor_crawler',
            next ? 'on' : 'off'
        );

        return next;
    });


    const handleBrandClick = () => {

        navigate('home');

        const now = Date.now();

        brandClickTimes.current = brandClickTimes.current.filter(
            t => now - t <= 3000
        );

        brandClickTimes.current.push(now);

        if (brandClickTimes.current.length >= 5) {

            brandClickTimes.current = [];

            setAdminOpen(true);
            setMenu(false);
        }
    };


    useEffect(() => {

        api.get('/content')

            .then(r => setData(d => ({

                ...copy(initial),
                ...r.data,

                events: {
                    ...initial.events,
                    ...r.data.events,

                    items: (
                        r.data.events?.items || initial.events.items
                    ).map(e => ({

                        ...{
                            category: '',
                            details: '',
                            date: 'To be announced',
                            time: 'To be announced',
                            venue: 'IIT Bombay',
                            duration: '',
                            eligibility: '',
                            capacity: '',
                            fee: '',
                            active: true,
                            questionnaire: []
                        },

                        ...e,

                        questionnaire: Array.isArray(e.questionnaire)
                            ? e.questionnaire
                            : []

                    }))
                },

                schedule: normalizeSchedule(
                    r.data.schedule || initial.schedule
                ),

                brand: {
                    ...initial.brand,
                    ...r.data.brand,

                    name: 'Genvision 2027',

                    ticker: (
                        r.data.brand?.ticker || initial.brand.ticker
                    ).replaceAll('Genvision 27', 'Genvision 2027')
                },

                register: {
                    ...initial.register,
                    ...r.data.register,

                    title: (
                        r.data.register?.title || initial.register.title
                    ).replaceAll('Genvision 27', 'Genvision 2027')
                }

            })))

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

            window.scrollTo(0, 0);
        };

        window.addEventListener('popstate', onPop);

        return () => window.removeEventListener('popstate', onPop);

    }, []);


    const navigate = (key) => {

        const path = ROUTES[key] || '/';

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


    useEffect(() => {

        const onKey = e => {

            if (e.key === 'Escape') {

                setMenu(false);
                setRegOpen(false);
                setPortalOpen(false);
                setAdminOpen(false);
                setActiveCard(null);
            }
        };

        window.addEventListener('keydown', onKey);

        return () => window.removeEventListener('keydown', onKey);

    }, []);


    const saveContent = async () => {

        try {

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


    const sectionTitle = (key) => data[key]?.title || key;


    const navLabel = key => ({
        home: 'Home',
        events: 'Events',
        schedule: 'Schedule',
        team: 'Team',
        speakers: 'Speakers',
        gallery: 'Gallery'
    }[key]);


    const pageHeader = key => (

        <div className="page-heading">

            <span className="eyebrow">
    
            </span>

            <h1>{sectionTitle(key)}</h1>

            <p>{data[key]?.sub || 'Explore Genvision 2027'}</p>

            <div className="heading-rule">
                <span />
            </div>

        </div>
    );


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

            {crawlerEnabled && !adminOpen && <CursorCrawler />}

            <div className="hex-bg" />

            <header className="header">

                <div className="nav">

                    <button
                        className="brand"
                        onClick={handleBrandClick}
                        title="Genvision 2027"
                    >

                       <img
    src="/genvision-logo.png"
    alt="Genvision 2027"
    className="navbar-logo"
/>

                        <span>{data.brand.name}</span>

                    </button>


                    <nav className="desktop-nav">

                        {SECTIONS.filter(s => s !== 'home').map(s => (

                            <button
                                className={page === s ? 'active' : ''}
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
                            onClick={() => setPortalOpen(true)}
                        >
                            Join us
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


                        <button
                            className="menu-register"
                            onClick={() => {
                                setMenu(false);
                                window.location.assign(REGISTRATION_URL);
                            }}
                        >
                            Register now
                        </button>


                        {SECTIONS.map((s, i) => (

                            <button
                                key={s}
                                className={`menu-link c${i % 4} ${page === s ? 'active' : ''}`}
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
                                ? 'Switch to day mode'
                                : 'Switch to night mode'
                            }

                        </button>


                        {admin && (

                            <button
                                className="theme-toggle"
                                onClick={() => {
                                    setMenu(false);
                                    setAdminOpen(true);
                                }}
                            >
                                Admin panel
                            </button>

                        )}

                    </nav>

                </>

            )}


            <main key={page}>

                {page === 'home' && (

                    <>

                

                        <section className="hero hero-editorial"
  style={{
  backgroundImage: "url('/background.png')",
  backgroundSize: "100% auto",
  backgroundPosition: "top center",
  backgroundRepeat: "no-repeat"
}}
>

    <div className="gv-hero-content">

        <span className="gv-presented">
            Symbiotek Presents
        </span>

        <div className="gv-title-wrapper">

        

            <h1 className="gv-main-title">GENVISION</h1>

            <h2 className="gv-year">2027</h2>

        </div>
        <div className="gv-institute">
    <span className="gv-institute-line"></span>
    <p>BSBE, IIT BOMBAY</p>
    <span className="gv-institute-line"></span>
</div>
   <div className="gv-theme-title">
    <img
        src="/DNA.png"
        alt="DNA"
        className="gv-dna-image"
    />

    <h3>B I O V I N C I</h3>

    <img
        src="/DNA.png"
        alt="DNA"
        className="gv-dna-image"
    />
</div>

        

        <p className="gv-tagline">
            Nature's Solutions for Human Health
        </p>
        <Countdown />

        <div className="gv-hero-buttons">

    <button onClick={() => navigate('events')}>
        <CalendarDays />
        <span>Events</span>
    </button>

    <button onClick={() => navigate('speakers')}>
        <Users />
        <span>Speakers</span>
    </button>

    <button onClick={() => navigate('schedule')}>
        <Clock />
        <span>Schedule</span>
    </button>

    <button onClick={() => setPortalOpen(true)}>
        <SquarePen />
        <span>Join us for free</span>
    </button>

</div>

    </div>

</section>

        


{/* ANNOUNCEMENTS BAR */}
{announcements.length > 0 && (
    <section className="latest-announcements">
        <div className="announcement-panel">

            <h2>ANNOUNCEMENTS</h2>

            <div className="announcement-divider" />

            <div className="announcement-ticker">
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
{/* BIOVINCI ABOUT BANNER */}

<section className="biovinci-banner"
 style={{
  backgroundImage: "url('backgroundbiovinci.png')",
  backgroundSize: "100% auto",
  backgroundPosition: "top center",
  backgroundRepeat: "no-repeat"
}}>
    

    <div className="biovinci-banner-left">

        <h2>
            <span>About</span>
            BIOVINCI
        </h2>

        <div className="biovinci-theme">
            The <strong>Biomimicry</strong> Theme
        </div>

    </div>

    <div className="biovinci-banner-right">

        <div className="biovinci-point">

            <div className="biovinci-point-icon">🌱</div>

            <p>
                Nature has spent millions of years evolving solutions
                to complex problems — from how cells communicate and
                tissues regenerate to how organisms move, adapt, and
                survive. Biomimicry asks a compelling question:
                <strong> What if we could learn from these biological
                solutions to develop better technologies for human health?</strong>
            </p>

        </div>

        <div className="biovinci-point">

            <div className="biovinci-point-icon">💡</div>

            <p>
                <strong>Biovinci</strong> is an interdisciplinary technical
                outreach event that explores how principles observed
                in nature inspire innovations in biomedical engineering.
                Through talks and interactions with experts from academia,
                industry, healthcare, and research, the event connects
                biological inspiration to practical applications in
                robotics, tissue engineering, artificial intelligence,
                drug discovery, diagnostics, and clinical medicine.
            </p>

        </div>

        <div className="biovinci-point">

            <div className="biovinci-point-icon">👥</div>

            <p>
                By bringing together diverse perspectives,
                <strong> Biovinci </strong> aims to help students
                understand how ideas drawn from living systems can
                translate into technologies that address real-world
                healthcare challenges.
            </p>

        </div>

    </div>

</section>

{/* =========================================
    FEATURED EVENTS
========================================= */}

<section className="gv-featured-events">

    <div className="gv-section-heading">
        <span></span>
        <h2>Featured Events</h2>
        <span></span>
    </div>

    <div className="gv-event-grid">

        {/* EVENT 1 - TREASURE HUNT */}

        <article className="gv-event-card">

            <div className="gv-event-visual treasure-visual">
                <span>🧭</span>
            </div>

            <div className="gv-event-info">

                <span className="gv-event-category">
                    Campus Challenge
                </span>

                <h3>GenVision Treasure Hunt</h3>

            </div>

        </article>


        {/* EVENT 2 - DEBATE */}

        <article className="gv-event-card">

            <div className="gv-event-visual debate-visual">
                <span>⚖️</span>
            </div>

            <div className="gv-event-info">

                <span className="gv-event-category">
                    Debate Competition
                </span>

                <h3>Debate</h3>

            </div>

        </article>


        {/* EVENT 3 - QUIZ */}

        <article className="gv-event-card">

            <div className="gv-event-visual quiz-visual">
                <span>💡</span>
            </div>

            <div className="gv-event-info">

                <span className="gv-event-category">
                    Knowledge Challenge
                </span>

                <h3>Quiz</h3>

            </div>

        </article>


        {/* EVENT 4 - EVENT X */}

        <article className="gv-event-card">

            <div className="gv-event-visual eventx-visual">
                <span>❔</span>
            </div>

            <div className="gv-event-info">

                <span className="gv-event-category">
                    Special Event
                </span>

                <h3>Event X</h3>

            </div>

        </article>


        {/* EVENT 5 - POSTER AND PPT */}

        <article className="gv-event-card">

            <div className="gv-event-visual poster-visual">
                <span>🧬</span>
            </div>

            <div className="gv-event-info">

                <span className="gv-event-category">
                    Research Showcase
                </span>

                <h3>Poster Presentation</h3>

            </div>

        </article>


        {/* EVENT 6 - LAB VISIT */}

        <article className="gv-event-card">

            <div className="gv-event-visual lab-visual">
                <span>🔬</span>
            </div>

            <div className="gv-event-info">

                <span className="gv-event-category">
                    Laboratory Experience
                </span>

                <h3>Lab Visit</h3>

            </div>

        </article>

    </div>

</section>


{/* =====================================
    GEN VISION EVENT SCHEDULE
===================================== */}

<section className="gv-home-schedule">

    <div className="gv-section-heading">
        <span></span>
        <h2>Event Schedule</h2>
        <span></span>
    </div>

    

    <div className="gv-schedule-container">

        {/* DAY 1 */}

        <div className="gv-schedule-card">

            <div className="gv-schedule-top">
                <span className="gv-day-label">DAY 01</span>
                <span className="gv-schedule-status">GENVISION 2027</span>
            </div>

            <div className="gv-schedule-main">

                <div className="gv-date-number">09</div>

                <div className="gv-date-details">
                    <h3>Janurary</h3>
                    <p>2027</p>
                </div>

            </div>

            <div className="gv-schedule-bottom">
                <span className="gv-calendar-icon">▦</span>
                <span>Events & Activities</span>
            </div>

        </div>


        {/* CENTER TIMELINE */}

        <div className="gv-schedule-timeline">
            <div className="gv-timeline-dot"></div>
            <div className="gv-timeline-line"></div>
            <div className="gv-timeline-dot"></div>
        </div>


        {/* DAY 2 */}

        <div className="gv-schedule-card">

            <div className="gv-schedule-top">
                <span className="gv-day-label">DAY 02</span>
                <span className="gv-schedule-status">GENVISION 2027</span>
            </div>

            <div className="gv-schedule-main">

                <div className="gv-date-number">10</div>

                <div className="gv-date-details">
                    <h3>Janurary</h3>
                    <p>2027</p>
                </div>

            </div>

            <div className="gv-schedule-bottom">
                <span className="gv-calendar-icon">▦</span>
                <span>Events & Activities</span>
            </div>

        </div>

    </div>


    <a href="/schedule" className="gv-full-schedule-btn">
        View Full Schedule <span>↗</span>
    </a>

</section>

{/* ABOUT SECTION */}

<section className="home-intro">

    <div>

        <span className="eyebrow">
            
        </span>

        <h2>
        
            <br />
            <em></em>
        </h2>

    </div>

    <p>
        {(data.about?.text || '').split('\n\n')[0]}
    </p>

</section>

</>
)}



                {page === 'events' && (

                    <section className="page-section">

                        {pageHeader('events')}

                        <div className="grid">

                            {(data.events.items || [])
                                .filter(e => e.active !== false)
                                .map((e, i) => (

                                    <article
                                        className={`card color-card c${i % 4} interactive-card`}
                                        key={i}
                                        role="button"
                                        tabIndex={0}
                                        onClick={() => setActiveCard({
                                            kind: 'Event',
                                            item: e
                                        })}
                                        onKeyDown={ev => {
                                            if (ev.key === 'Enter' || ev.key === ' ') {
                                                ev.preventDefault();

                                                setActiveCard({
                                                    kind: 'Event',
                                                    item: e
                                                });
                                            }
                                        }}
                                    >

                                        <Image src={e.img} />

                                        <div className="card-body">

                                            <h3>{e.name}</h3>

                                            <p>{e.desc}</p>

                                            <span className="card-open-hint">
                                                View details ↗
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

                        <div className="grid people-grid">

                            {(data.team.items || []).map((e, i) => (

                                <article
                                    className={`person-card c${i % 4} interactive-card`}
                                    key={i}
                                    role="button"
                                    tabIndex={0}
                                    onClick={() => setActiveCard({
                                        kind: 'Team member',
                                        item: e
                                    })}
                                    onKeyDown={ev => {
                                        if (ev.key === 'Enter' || ev.key === ' ') {
                                            ev.preventDefault();

                                            setActiveCard({
                                                kind: 'Team member',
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

                                    <p>{e.contact || ''}</p>

                                    <span className="card-open-hint">
                                        View profile ↗
                                    </span>

                                </article>

                            ))}

                        </div>

                    </section>

                )}


                {page === 'speakers' && (

                    <section className="page-section">

                        {pageHeader('speakers')}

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
                                        View profile ↗
                                    </span>

                                </article>

                            ))}

                        </div>

                    </section>

                )}


                {page === 'gallery' && (

                    <section className="page-section">

                        {pageHeader('gallery')}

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

                                    <figcaption>
                                        {e.caption}
                                        <span> ↗</span>
                                    </figcaption>

                                </figure>

                            ))}

                        </div>

                    </section>

                )}


                {page === 'game' && (

                    <section className="page-section">

                        {pageHeader('game')}

                        <Games />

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


                {page === 'contact' && (

                    <section className="page-section">

                        {pageHeader('contact')}

                        <div className="contact-info">

                            <p>
                                <Mail size={18} />

                                <a href={`mailto:${data.contact.email}`}>
                                    {data.contact.email}
                                </a>
                            </p>

                            <p>
                                <Phone size={18} />
                                {data.contact.phone}
                            </p>

                            <p>
                                <MapPin size={18} />
                                {data.contact.address}
                            </p>

                        </div>


                        <div className="socials">

                            {data.contact.link1 && (

                                <a
                                    href={data.contact.link1}
                                    target="_blank"
                                    rel="noreferrer"
                                >
                                    <Instagram size={17} />
                                    {data.contact.link1Label}
                                </a>

                            )}


                            {data.contact.link2 && (

                                <a
                                    href={data.contact.link2}
                                    target="_blank"
                                    rel="noreferrer"
                                >
                                    <Globe size={17} />
                                    {data.contact.link2Label}
                                </a>

                            )}

                        </div>

                    </section>

                )}

            </main>

<footer className="gv-footer-image">

    {/* Background Image */}
    <img
        src="/footer-bg.png"
        alt="Genvision 2027 Footer"
        className="footer-background"
    />

    {/* Footer Overlay */}
    <div className="footer-overlay">

        <div className="footer-content">

            {/* Social Media Icons */}
            <div className="footer-social">

                <a
                    href="https://www.linkedin.com/in/symbiotek-iit-bombay/"
                    target="_blank"
                    rel="noreferrer"
                    aria-label="LinkedIn"
                >
                    <Linkedin />
                </a>

                <a
                    href="https://www.youtube.com/@SymbiotekIITB"
                    target="_blank"
                    rel="noreferrer"
                    aria-label="YouTube"
                >
                    <Youtube />
                </a>

                <a
                    href="https://www.instagram.com/genvision_iitb/"
                    target="_blank"
                    rel="noreferrer"
                    aria-label="Instagram"
                >
                    <Instagram />
                </a>

                <a
                    href="mailto:genvisioniitb@gmail.com"
                    aria-label="Email"
                >
                    <Mail />
                </a>

            </div>

            {/* Address and Map */}
            <div className="footer-right">

                {/* IIT Bombay Address */}
                <div className="footer-address">

                    <MapPin className="footer-location-icon" />

                    <div>
                        <h3>
                            Indian Institute of Technology Bombay
                        </h3>

                        <p>
                            Powai, Mumbai – 400076,
                            <br />
                            Maharashtra, India
                        </p>
                    </div>

                </div>

                {/* Google Map */}
                <div className="footer-map">

                    <iframe
                        title="IIT Bombay Location"
                        src="https://www.google.com/maps?q=IIT+Bombay,+Powai,+Mumbai&output=embed"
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
                            {activeCard.item.category || 'GENVISION UPDATE'}
                        </span>
                        <h2>{activeCard.item.title || 'Announcement'}</h2>
                        <div className="gv-announcement-drawer-rule" />
                        <p>{activeCard.item.description || activeCard.item.desc || 'More information will be announced soon.'}</p>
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

                                        <span>GENVISION 2027</span>

                                    </div>

                                )}

                        </div>


                        <div className="card-focus-content">

                            <span className="eyebrow">
                                {activeCard.kind.toUpperCase()} · GENVISION 2027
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
                                        ['Capacity', activeCard.item.capacity],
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


            {portalOpen && (

                <Portal
                    onClose={() => setPortalOpen(false)}
                    onMessage={setMessage}
                />

            )}


            {adminOpen && (

                <div
                    className="modal-backdrop"
                    onMouseDown={e => {
                        if (e.target === e.currentTarget) {
                            setAdminOpen(false);
                        }
                    }}
                >

                    <div className="admin-modal">

                        <div className="modal-head">

                            <b>Genvision 2027 · Admin</b>

                            <button
                                className="icon-btn"
                                onClick={() => setAdminOpen(false)}
                            >
                                <X />
                            </button>

                        </div>


                        {!admin

                            ? (

                                <form
                                    className="admin-login"
                                    onSubmit={login}
                                >

                                    <p>
                                        Sign in to manage website content and registrations.
                                    </p>


                                    <label>
                                        Email
                                        <input
                                            name="email"
                                            type="email"
                                            required
                                        />
                                    </label>


                                    <label>
                                        Password
                                        <input
                                            name="password"
                                            type="password"
                                            required
                                        />
                                    </label>


                                    <button className="btn">
                                        Unlock admin panel
                                    </button>

                                </form>

                            )

                            : (

                                <>

                                    <div className="admin-toolbar">

                                        <button
                                            className={adminTab === 'content' ? 'active' : ''}
                                            onClick={() => setAdminTab('content')}
                                        >
                                            Content editor
                                        </button>
                                        <button
    className={adminTab === 'announcements' ? 'active' : ''}
    onClick={() => setAdminTab('announcements')}
>
    Announcements
</button>
                            


                                        <button
                                            className={adminTab === 'registrations' ? 'active' : ''}
                                            onClick={() => setAdminTab('registrations')}
                                        >
                                            Registrations
                                        </button>


                                        <button
                                            className={adminTab === 'portal' ? 'active' : ''}
                                            onClick={() => setAdminTab('portal')}
                                        >
                                            Participant portal
                                        </button>


                                        <button
                                            type="button"
                                            className={`crawler-admin-toggle ${crawlerEnabled ? 'active' : ''}`}
                                            aria-pressed={crawlerEnabled}
                                            onClick={toggleCrawler}
                                        >
                                            Cursor crawler · {crawlerEnabled ? 'ON' : 'OFF'}
                                        </button>


                                        <button onClick={logout}>
                                            <LogOut size={15} />
                                            Sign out
                                        </button>

                                    </div>
{adminTab === 'content' ? (

    <AdminEditor
        data={data}
        setData={setData}
        onSave={saveContent}
        onMessage={setMessage}
    />

) : adminTab === 'announcements' ? (

    <AnnouncementAdmin />

) : adminTab === 'registrations' ? (

    <RegistrationAdmin />

) : (

    <PortalAdmin />

)}

                                </>

                            )}

                    </div>

                </div>

            )}

        </>

    );
}



function CursorCrawler() {

    const ref = useRef(null);

    useEffect(() => {

        const node = ref.current;

        if (!node) return;

        let raf = 0;

        let x = innerWidth * .5;
        let y = innerHeight * .5;

        let tx = x;
        let ty = y;

        let px = x;
        let py = y;


        const move = e => {

            tx = e.clientX;
            ty = e.clientY;

            if (!raf) {
                raf = requestAnimationFrame(tick);
            }
        };


        const tick = () => {

            px = x;
            py = y;

            x += (tx - x) * .105;
            y += (ty - y) * .105;

            const dx = x - px;
            const dy = y - py;

            node.style.transform =
                `translate3d(${x + 18}px,${y + 10}px,0) rotate(${Math.max(-18, Math.min(18, dx * .35 + dy * .7))}deg)`;

            node.style.setProperty(
                '--drift',
                `${Math.max(-8, Math.min(8, dx * .9))}px`
            );

            raf = 0;

            if (Math.abs(tx - x) + Math.abs(ty - y) > .25) {
                raf = requestAnimationFrame(tick);
            }
        };


        window.addEventListener(
            'pointermove',
            move,
            { passive: true }
        );


        return () => {

            window.removeEventListener('pointermove', move);

            if (raf) {
                cancelAnimationFrame(raf);
            }

        };

    }, []);


    return (

        <div
            className="cursor-crawler jelly-crawler"
            ref={ref}
            aria-hidden="true"
        >

            <svg viewBox="0 0 120 142">

                <defs>

                    <radialGradient
                        id="jellyBell"
                        cx="36%"
                        cy="20%"
                        r="80%"
                    >
                        <stop
                            stopColor="#e5ffff"
                            stopOpacity=".95"
                        />

                        <stop
                            offset=".22"
                            stopColor="#54caff"
                            stopOpacity=".78"
                        />

                        <stop
                            offset=".62"
                            stopColor="#1558C9"
                            stopOpacity=".62"
                        />

                        <stop
                            offset="1"
                            stopColor="#07172d"
                            stopOpacity=".92"
                        />

                    </radialGradient>


                    <linearGradient
                        id="jellyEdge"
                        x1="0"
                        y1="0"
                        x2="1"
                        y2="1"
                    >
                        <stop stopColor="#D4FF24" />
                        <stop offset=".45" stopColor="#57eaff" />
                        <stop offset="1" stopColor="#1558C9" />
                    </linearGradient>


                    <linearGradient
                        id="jellyTentacle"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                    >
                        <stop
                            stopColor="#b7faff"
                            stopOpacity=".9"
                        />

                        <stop
                            offset=".45"
                            stopColor="#36bfff"
                            stopOpacity=".72"
                        />

                        <stop
                            offset="1"
                            stopColor="#D4FF24"
                            stopOpacity=".06"
                        />

                    </linearGradient>


                    <filter id="jellyGlow">

                        <feGaussianBlur
                            stdDeviation="3"
                            result="b"
                        />

                        <feMerge>
                            <feMergeNode in="b" />
                            <feMergeNode in="SourceGraphic" />
                        </feMerge>

                    </filter>

                </defs>


                <g
                    className="jelly-tentacles"
                    fill="none"
                    strokeLinecap="round"
                >

                    <path
                        d="M35 72 C23 91 31 106 17 127 C11 136 13 139 17 136"
                        stroke="url(#jellyTentacle)"
                        strokeWidth="3.2"
                    />

                    <path
                        d="M46 75 C40 96 52 108 44 130 C40 139 43 141 47 136"
                        stroke="url(#jellyTentacle)"
                        strokeWidth="2.6"
                    />

                    <path
                        d="M57 76 C58 97 68 110 62 133 C60 140 64 142 67 136"
                        stroke="url(#jellyTentacle)"
                        strokeWidth="3.5"
                    />

                    <path
                        d="M69 75 C78 95 74 109 87 126 C92 133 91 139 87 137"
                        stroke="url(#jellyTentacle)"
                        strokeWidth="2.8"
                    />

                    <path
                        d="M80 70 C97 88 93 105 107 116 C113 122 111 129 106 126"
                        stroke="url(#jellyTentacle)"
                        strokeWidth="2.2"
                    />

                    <path
                        d="M28 70 C13 85 14 99 7 108"
                        stroke="#4dd9ff"
                        strokeOpacity=".5"
                        strokeWidth="1.5"
                    />

                </g>


                <path
                    d="M17 62 C17 33 35 12 60 10 C85 12 103 33 103 62 C103 73 91 80 60 81 C29 80 17 73 17 62Z"
                    fill="url(#jellyBell)"
                    stroke="url(#jellyEdge)"
                    strokeWidth="2.2"
                    filter="url(#jellyGlow)"
                />


                <path
                    d="M25 58 C30 33 43 22 60 21 C76 22 89 34 95 57"
                    fill="none"
                    stroke="#e9ffff"
                    strokeOpacity=".78"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                />


                <path
                    d="M31 67 C43 77 77 78 89 67"
                    fill="none"
                    stroke="#D4FF24"
                    strokeOpacity=".9"
                    strokeWidth="2.2"
                />


                <ellipse
                    cx="60"
                    cy="55"
                    rx="7"
                    ry="14"
                    fill="#D4FF24"
                    opacity=".62"
                    filter="url(#jellyGlow)"
                />


                <path
                    d="M60 43 C53 50 54 61 60 68 C66 61 67 50 60 43Z"
                    fill="#eaffff"
                    opacity=".68"
                />


                <g fill="#e8ffff" opacity=".78">

                    <circle cx="39" cy="39" r="2" />

                    <circle cx="82" cy="34" r="1.5" />

                    <circle cx="60" cy="29" r="1.5" />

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


function Games() {

    const [game, setGame] = useState('cat');

    const [name, setName] = useState(
        localStorage.getItem('gv_player') || ''
    );

    const [scores, setScores] = useState([]);


    useEffect(() => {

        api.get(`/scores/${game}`)
            .then(r => setScores(r.data))
            .catch(() => setScores([]));

    }, [game]);


    const post = async score => {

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

            <input
                className="player-name"
                maxLength="16"
                placeholder="Your name for the leaderboard"
                value={name}
                onChange={e => setName(e.target.value)}
            />


            <div className="tabs">

                {games.map(g => (

                    <button
                        className={game === g.id ? 'selected' : ''}
                        key={g.id}
                        onClick={() => setGame(g.id)}
                    >
                        {g.name}
                    </button>

                ))}

            </div>


            {game === 'cat'

                ? <CellCatcher onScore={post} />

                : game === 'mem'

                    ? <MemoryGame onScore={post} />

                    : game === 'quiz'

                        ? <NatureQuiz onScore={post} />

                        : <ReflexGame onScore={post} />

            }


            <div className="leaderboard">

                <h3>
                    {games.find(g => g.id === game).name} leaderboard
                </h3>

                <small>Shared scores</small>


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
        'Drag to move. Eat teal, dodge outlined orange. Tap to start'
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
                : '#fff';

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
                    ? '#d99e82'
                    : '#81d8d0';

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

                    x.strokeStyle = '#1d1b1a';
                    x.lineWidth = 2;

                    x.stroke();

                }

            });


            x.fillStyle = '#ae82d9';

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


function AdminEditor({
    data,
    setData,
    onSave,
    onMessage
}) {

    const [activeSection, setActiveSection] = useState('brand');


    const sections = [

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
            'register',
            'Registration page',
            'Registration introduction and legacy payment content'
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

            const p = [...path, key];

            const label = key
                .replace(/([A-Z])/g, ' $1')
                .replace(/^./, s => s.toUpperCase());


            if (Array.isArray(val)) {

                return (

                    <fieldset
                        className="editor-array"
                        key={key}
                    >

                        <legend>{label}</legend>


                        <div className="editor-array-list">

                            {val.map((item, i) => (

                                <fieldset
                                    className="editor-item"
                                    key={i}
                                >

                                    <legend>
                                        Item {i + 1}
                                    </legend>


                                    {renderFields(item, [...p, i])}


                                    <button
                                        type="button"
                                        className="small-danger"
                                        onClick={() => update(
                                            p,
                                            val.filter((_, j) => j !== i)
                                        )}
                                    >
                                        Remove item
                                    </button>

                                </fieldset>

                            ))}

                        </div>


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

                                        : pathKey.endsWith('.questionnaire')

                                            ? {

                                                question: '',
                                                type: 'text',
                                                required: true,
                                                options: ''

                                            }

                                            : copy(val[0] || {});


                                update(p, [...val, fresh]);

                            }}
                        >
                            + Add {label.replace(/s$/, '')}
                        </button>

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


                    {String(val ?? '').length > 90 ||
                        ['text', 'bio', 'desc', 'details', 'address', 'question'].includes(key)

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


                    {['img', 'logo', 'hero', 'qr'].includes(key) && (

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

        <div className="editor-workspace">


            <div className="editor-intro">

                <div>

                    <span className="editor-kicker">
                        WEBSITE MANAGEMENT
                    </span>

                    <h2>Content editor</h2>

                    <p>
                        Edit one website section at a time. Your changes stay as drafts until you save.
                    </p>

                </div>


                <div className="editor-section-count">

                    {sections.length}

                    <small> editable sections</small>

                </div>

            </div>


            <nav
                className="content-section-tabs"
                aria-label="Website content sections"
            >

                {sections.map(([key, label, desc]) => (

                    <button
                        type="button"
                        key={key}
                        className={activeSection === key ? 'active' : ''}
                        onClick={() => setActiveSection(key)}
                    >

                        <span>{label}</span>

                    </button>

                ))}

            </nav>


            <div className="editor-section-heading">

                <div>

                    <h3>{current[1]}</h3>

                    <p>{current[2]}</p>

                </div>

                <span className="editor-draft-tag">
                    Draft editing
                </span>

            </div>


            <div className="editor-section-fields">

                {data[activeSection]

                    ? renderFields(data[activeSection], [activeSection])

                    : <p>No editable fields in this section yet.</p>

                }

            </div>


            <div className="editor-savebar">

                <span>
                    Changes are not public until saved.
                </span>


                <button
                    className="btn"
                    onClick={onSave}
                >

                    <Save size={16} />

                    Save all website changes

                </button>

            </div>

        </div>

    );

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


function RegistrationAdmin() {

    const [rows, setRows] = useState([]);
    const [error, setError] = useState('');


    useEffect(() => {

        api.get('/registrations')

            .then(r => setRows(r.data))

            .catch(e => setError(
                e.response?.data?.message ||
                'Could not load registrations.'
            ));

    }, []);


    const csv = () => {

        const keys = [
            'registrationId',
            'name',
            'email',
            'phone',
            'institute',
            'status',
            'city',
            'ticket',
            'amount',
            'events',
            'transactionId',
            'createdAt'
        ];


        const quote = v =>
            `"${String(v ?? '').replaceAll('"', '""')}"`;


        const content = [

            keys.join(','),

            ...rows.map(r =>

                keys.map(k =>

                    quote(
                        Array.isArray(r[k])
                            ? r[k].join('; ')
                            : r[k]
                    )

                ).join(',')

            )

        ].join('\n');


        const a = document.createElement('a');

        a.href = URL.createObjectURL(
            new Blob(
                [content],
                { type: 'text/csv' }
            )
        );

        a.download = 'genvision-registrations.csv';

        a.click();

        URL.revokeObjectURL(a.href);

    };


    return (

        <div className="registrations-admin">


            <div className="registration-actions">

                <b>{rows.length} registrations</b>


                <button
                    className="small-button"
                    onClick={csv}
                >

                    <Download size={15} />

                    Export CSV

                </button>

            </div>


            {error && <p>{error}</p>}


            {rows.map(r => (

                <article key={r._id}>

                    <b>{r.name}</b>

                    <small>
                        {r.registrationId}
                        {' · '}
                        {r.ticket}
                        {' · '}
                        {new Date(r.createdAt).toLocaleString()}
                    </small>

                    <p>
                        {r.email}
                        {' · '}
                        {r.phone}
                    </p>

                    <p>
                        {r.institute}
                        {' · '}
                        {r.city}
                    </p>

                </article>

            ))}

        </div>

    );

}


export default App;




