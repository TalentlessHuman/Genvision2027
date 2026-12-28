(function () {
    'use strict';

    const { esc, icon, img, D, speakerSlugs, speakerHref, eventHref, MAIN_SITE } = window.GV;
    const STORAGE_KEY = 'gv_contact_chat_v6';
    // The AI assistant on the main site; it answers only from the website's content. Used when the quick answers below don't fit.
    const AI_ENDPOINT = MAIN_SITE ? `${MAIN_SITE}/api/chat` : '';

    const QUICK_TOPICS = [
        'Events & registration',
        'Stay & food',
        'Reach the venue',
        'Sponsorship',
        'Overall coordinators',
        'Follow us'
    ];

    const ROUTES = {
        events: 'events.html',
        event: 'event.html',
        schedule: 'schedule.html',
        speakers: 'speakers.html',
        speaker: 'speaker.html',
        team: 'team.html',
        gallery: 'gallery.html',
        feedback: 'feedback.html',
        stayFood: 'stay-food.html',
        registration: 'https://genvision-registration.onrender.com',
        maps: 'https://www.google.com/maps/search/?api=1&query=IIT+Bombay+Powai+Mumbai'
    };

    const FALLBACK_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 2 11 13"></path><path d="M22 2 15 22 11 13 2 9l20-7z"></path></svg>';

    const text = v => String(v ?? '').trim();

    const slugify = v =>
        text(v)
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '');

    const isSafeHref = href => {
        const u = text(href);
        return /^(https?:\/\/|mailto:|[a-z0-9._-]+\.html([?#].*)?$)/i.test(u);
    };

    const pickEmail = data => {
        const list = [data?.contact?.email, data?.site?.email, data?.contactEmail].map(text).filter(Boolean);
        return list.find(e => !/example\.com|your-email/i.test(e)) || 'genvisioniitb@gmail.com';
    };

    const getItems = (data, key) => (Array.isArray(data?.[key]?.items) ? data[key].items : []);

    const wantsEmail = q =>
        /\b(send\s+(an?\s+)?(e-?mail|mail)|draft\s+(an?\s+)?(e-?mail|mail)|open\s+(mail|email)|write\s+(an?\s+)?(e-?mail|mail))\b/i.test(q);

    const buildMailto = (email, subject, body) =>
        `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

    const getSendIcon = () => {
        const raw = typeof icon === 'function' ? icon('Send', 18) : '';
        return /<svg\b/i.test(raw) ? raw : FALLBACK_SVG;
    };

    function detectIntent(q) {
        if (wantsEmail(q)) return 'email';
        if (/\b(overall\s*coordinator|coordinator|coordinators|talk\s*to\s*a\s*coordinator|organis\w+|organiz\w+|committee|\boc\b|team)\b/i.test(q)) return 'coordinators';
        if (/\b(speaker|speakers|keynote|who\s+is\s+speaking|dr\.|prof\.)\b/i.test(q)) return 'speakers';
        if (/\b(schedule|timing|timings|time|day\s*1|day\s*2|when|hall)\b/i.test(q)) return 'schedule';
        if (/\b(stay|accommodation|accomodation|hostel|food|fodd|breakfast|lunch|dinner|mess|meal|eat|free\s*(food|breakfast|meal))\b/i.test(q)) return 'stay';
        if (/\b(reach|venue|location|direction|directions|map|iit\s*bombay|powai|gate|metro|airport|station)\b/i.test(q)) return 'venue';
        if (/\b(sponsor|sponsorship|partner|stall|exhibit|brochure)\b/i.test(q)) return 'sponsor';
        if (/\b(follow|social|instagram|linkedin|youtube|gallery|voices|feedback)\b/i.test(q)) return 'social';
        if (/\b(event|events|workshop|hackathon|competition)\b/i.test(q) && !/\b(fee|fees|cost|price|refund\w*|pay|payment|ticket|tickets)\b/i.test(q)) return 'events';
        return 'unknown';
    }

    function matchByTerms(items, q, fields) {
        const stop = new Set(['the', 'and', 'for', 'with', 'about', 'talk', 'coordinator', 'coordinators', 'event', 'events', 'speaker', 'speakers', 'schedule', 'register', 'registration']);
        const terms = q
            .toLowerCase()
            .replace(/[^a-z0-9\s]/g, ' ')
            .split(/\s+/)
            .filter(w => w.length >= 3 && !stop.has(w));
        if (!terms.length) return [];
        return items.filter(item => {
            const blob = fields.map(f => text(item[f])).join(' ').toLowerCase();
            return terms.some(t => new RegExp(`\\b${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i').test(blob));
        });
    }

    function eventLink(ev) {
        const slug = text(ev.slug || ev.id || slugify(ev.title || ev.name));
        return slug ? `${ROUTES.event}?e=${encodeURIComponent(slug)}` : ROUTES.events;
    }

    // ---------- live status (registration, payments, fee, stay, full events) from the main site ----------
    let LIVE = null;
    const liveReady = MAIN_SITE ? fetch(`${MAIN_SITE}/api/chat/status`, { cache: 'no-store' }).then(r => (r.ok ? r.json() : null)).then(d => { LIVE = d; return d; }).catch(() => null) : Promise.resolve(null);
    const LIVE_Q = /\b(availab\w*|full|vacan\w*|rooms?|hostel|accommodation|accomodation|stay|waitlist\w*|open|opened|closed|close|paused|left|seats?|status|fee|fees|cost|price|charges?|payment|pay)\b/i;
    function liveAnswer(q, events) {
        if (!LIVE) return null;
        const reg = 'https://genvision-registration.onrender.com';
        if (/\b(rooms?|hostel|accommodation|accomodation|stay|waitlist\w*)\b/i.test(q)) {
            const t = {
                available: 'Yes — on-campus accommodation is available. Request it on the registration form; your room is confirmed after payment and allotment.',
                'full-men': 'On-campus rooms for men are full right now — new requests from men go on the waitlist. Rooms for women are still available.',
                'full-women': 'On-campus rooms for women are full right now — new requests from women go on the waitlist. Rooms for men are still available.',
                full: 'On-campus rooms are full right now. New requests go on the waitlist and get a room only if one frees up.',
                closed: `On-campus accommodation is closed — we are not taking new requests.${LIVE.stayMessage ? ` ${LIVE.stayMessage}` : ''}`
            }[LIVE.stay];
            if (t) return { text: `${t}${LIVE.stay !== 'available' ? '\nThe Stay & Food page lists places to stay and eat near IIT Bombay.' : ''}`, links: [{ label: 'Stay & Food', href: ROUTES.stayFood }, ...(LIVE.stay !== 'closed' ? [{ label: 'Registration form', href: reg }] : [])] };
        }
        if (/\b(fee|fees|cost|price|charges?)\b/i.test(q) && !/refund/i.test(q) && LIVE.fee) {
            return { text: `The registration fee is ₹${LIVE.fee}${LIVE.platformCharge ? ` (₹${LIVE.baseFee} + ₹${LIVE.platformCharge} platform charge)` : ''}, paid online on the registration form.${LIVE.paymentsPaused ? `\nPayments are paused right now. ${LIVE.paymentsMessage}` : ''}`, links: [{ label: 'Registration form', href: reg }] };
        }
        if (/\b(payment|pay)\b/i.test(q) && /\b(open|closed|paused|working|stopped|can)\b/i.test(q)) {
            return { text: LIVE.paymentsPaused ? `Payments are paused right now. ${LIVE.paymentsMessage}` : 'Payments are open — you can pay on the registration form.', links: [{ label: 'Registration form', href: reg }] };
        }
        const ev = namedEvent(q, events);
        if (ev && /\b(seats?|full|left|available|availab\w*|space|slots?)\b/i.test(q)) {
            const isFull = (LIVE.fullEvents || []).some(n => n.toLowerCase() === text(ev.name).toLowerCase());
            return { text: isFull ? `${text(ev.name)} is full right now.` : `Yes, ${text(ev.name)} still has seats. Register soon to get one.`, links: [{ label: `About ${text(ev.name)}`, href: typeof eventHref === 'function' ? eventHref(ev) : eventLink(ev) }, ...(isFull ? [] : [{ label: 'Register', href: reg }])] };
        }
        if (/\b(seats?|full)\b/i.test(q) && /\bevents?\b/i.test(q)) {
            return { text: (LIVE.fullEvents || []).length ? `These events are full right now: ${LIVE.fullEvents.join(', ')}. The others still have seats.` : 'All events still have seats right now.', links: [{ label: 'Events', href: ROUTES.events }] };
        }
        if (/\b(registration|register|regsitration)\b/i.test(q) && /\b(open|opened|closed|close|paused|still|started|start|last\s+date|deadline)\b/i.test(q)) {
            return { text: LIVE.registrationOpen ? `Yes — registration is open. Register on the registration form.` : `Registration is closed right now. ${LIVE.registrationMessage}`, links: LIVE.registrationOpen ? [{ label: 'Registration form', href: reg }] : [] };
        }
        return null;
    }

    // ---------- quick answers that come straight from the website's content ----------
    const STOP = new Set(['the', 'and', 'for', 'with', 'about', 'what', 'when', 'where', 'which', 'who', 'how', 'can', 'will', 'are', 'is', 'there', 'does', 'any', 'this', 'that',
        'you', 'your', 'tell', 'me', 'please', 'genvision', 'event', 'events', 'get', 'have', 'need', 'want', 'know', 'i', 'my', 'do', 'to', 'of', 'in', 'on', 'a', 'an', 'it', 'be', 'we']);
    const words = v => text(v).toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(w => w.length >= 3 && !STOP.has(w));
    const stem = w => w.replace(/(ing|es|s)$/, '');
    // all schedule rows with their day
    function scheduleRows(data) {
        const rows = [];
        (Array.isArray(data?.schedule?.days) ? data.schedule.days : []).forEach(d => (d.items || []).forEach(i => rows.push({ ...i, day: text(d.name) })));
        getItems(data, 'schedule').forEach(i => rows.push({ ...i, day: text(i.day) }));
        return rows;
    }
    const rowLine = r => `• ${text(r.title)} — ${[r.day.split('·')[0].trim(), [text(r.start), text(r.end)].filter(Boolean).join('–'), text(r.venue)].filter(Boolean).join(' · ')}`;
    function eventDates(data) {
        const d = Array.isArray(data?.home?.dates) ? data.home.dates : [];
        return d.map(x => [String(Number(text(x.day)) || text(x.day)), text(x.month), text(x.year)].filter(Boolean).join(' '));
    }
    // the event a question names ("quiz", "treasure hunt", "event x", "poster presentation phase 2")
    function namedEvent(q, events) {
        const lower = ` ${q.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ')} `;
        let best = null, bestLen = 0;
        events.forEach(ev => {
            const name = text(ev.name || ev.title).toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
            if (!name) return;
            // the whole name, or every telling word of it ("event" alone never names an event)
            const telling = name.split(' ').filter(w => w.length >= 3 && !/^(event|events|competition|round|the|and)$/.test(w));
            const hit = lower.includes(` ${name} `) || lower.includes(` ${name.replace(/\s+/g, '')} `)
                || (telling.length > 0 && telling.every(w => lower.includes(` ${w}`)) && name.split(' ').filter(w => /^\d+$/.test(w)).every(n => lower.includes(` ${n} `)));
            if (hit && name.length > bestLen) { best = ev; bestLen = name.length; }
        });
        return best;
    }
    function quickAnswer(prompt, data, email) {
        const q = text(prompt).toLowerCase();
        const events = getItems(data, 'events').filter(e => e.active !== false);
        if (/^(hi|hii+|hello|hey|hola|namaste|good\s+(morning|afternoon|evening))\b[\s!.]*$/i.test(q)) {
            return { text: 'Hello! Ask me anything about Genvision 2027 — events, dates, registration, stay and food, or how to reach IIT Bombay.' };
        }
        if (/^(thanks|thank\s*you|thx|ok|okay|great|cool)\b/i.test(q) && q.length < 30) return { text: "You're welcome! Anything else you'd like to know?" };
        const ev = namedEvent(q, events);
        if (ev) {
            const rows = scheduleRows(data).filter(r => text(r.title).toLowerCase().includes(text(ev.name).toLowerCase().split(' ')[0]));
            const team = Number(ev.maxGroupSize) > 1 ? (Number(ev.minGroupSize) === Number(ev.maxGroupSize) ? `teams of ${ev.maxGroupSize}` : `teams of ${ev.minGroupSize || 1}–${ev.maxGroupSize}`) : '';
            const facts = [
                [text(ev.date), text(ev.time)].filter(Boolean).join(', '),
                text(ev.venue),
                team,
                ev.fee ? `fee: ${text(ev.fee)}` : '',
                ev.eligibility ? `eligibility: ${text(ev.eligibility)}` : ''
            ].filter(Boolean);
            const desc = text(ev.desc).split(/(?<=[.!?])\s+/).slice(0, 2).join(' ');
            return {
                text: `${text(ev.name)}${facts.length ? ` — ${facts.join(' · ')}` : ''}${desc ? `\n${desc}` : ''}${rows.length ? `\nOn the schedule:\n${rows.slice(0, 4).map(rowLine).join('\n')}` : ''}`,
                links: [{ label: `About ${text(ev.name)}`, href: typeof eventHref === 'function' ? eventHref(ev) : eventLink(ev) }, { label: 'Register', href: ROUTES.registration }]
            };
        }
        if (/\b(when|date|dates|day\s*\d|which day|start|starts|begin|timing|timings|time|schedule)\b/i.test(q)) {
            const rows = scheduleRows(data);
            const asked = words(q).filter(w => !/^(date|dates|start|starts|begin|timing|timings|time|schedule|day)$/.test(w));
            const dayNo = (q.match(/day\s*0?(\d)/) || [])[1];
            let pick = rows.filter(r => asked.some(w => text(r.title).toLowerCase().includes(w)));
            if (!pick.length && dayNo) pick = rows.filter(r => new RegExp(`day\\s*0?${dayNo}\\b`, 'i').test(r.day));
            const dates = eventDates(data);
            if (pick.length) return { text: `${pick.length > 1 ? 'Here is what I found:' : ''}\n${pick.slice(0, 8).map(rowLine).join('\n')}`.trim(), links: [{ label: 'Full schedule', href: ROUTES.schedule }] };
            return { text: `${dates.length ? `Genvision 2027 is on ${dates.join(' and ')} at IIT Bombay.` : 'The dates are on the Schedule page.'}${rows.length ? ` Day 1 starts with ${text(rows[0].title)} at ${text(rows[0].start)}.` : ''}`, links: [{ label: 'Full schedule', href: ROUTES.schedule }] };
        }
        if (/\b(register|registration|sign\s*up|enrol|enroll|apply)\b/i.test(q) && !/\b(fee|fees|cost|price|refund\w*|pay|payment|ticket|tickets|deadline|last\s+date|close|closed)\b/i.test(q)) {
            const paid = events.filter(e => text(e.fee));
            return {
                text: `Register on the Genvision registration form: fill in your details, pick your events and complete the payment.${paid.length ? `\nFees: ${paid.map(e => `${text(e.name)} – ${text(e.fee)}`).join(', ')}.` : ''}`,
                links: [{ label: 'Registration form', href: ROUTES.registration }, { label: 'Events', href: ROUTES.events }]
            };
        }
        if (/\b(contact|phone|number|call|whatsapp|email|mail|reach\s+you|helpline)\b/i.test(q) && !/\b(venue|campus|gate)\b/i.test(q)) {
            return { text: `You can email the Genvision team at ${email}. The organising team is on the Team page.`, links: [{ label: `Email ${email}`, href: buildMailto(email, 'Genvision 2027 question', 'Hi Genvision team,\n\n') }, { label: 'Team page', href: ROUTES.team }] };
        }
        return null;
    }
    function solveLocally(prompt, data, email, history) {
        const live = LIVE_Q.test(prompt) ? liveAnswer(prompt, getItems(data, 'events').filter(e => e.active !== false)) : null;
        if (live) return live;
        const quick = quickAnswer(prompt, data, email);
        if (quick) return quick;
        const q = text(prompt).toLowerCase();
        const intent = detectIntent(q);

        const speakers = getItems(data, 'speakers');
        const events = getItems(data, 'events');
        const schedule = getItems(data, 'schedule');
        const team = getItems(data, 'team');

        if (intent === 'email') {
            const prev = [...history].reverse().find(m => m.role === 'user' && text(m.text).toLowerCase() !== q)?.text || prompt;
            return {
                text: `Draft ready for ${email}. Nothing is sent automatically.`,
                links: [{ label: `Open mail to ${email}`, href: buildMailto(email, 'Genvision 2027 Inquiry', `Hi Genvision 2027 Team,\n\n${prev}`) }]
            };
        }

        if (intent === 'coordinators') {
            const links = [
                { label: 'Team page', href: ROUTES.team },
                { label: `Mail ${email}`, href: buildMailto(email, 'Genvision 2027 — Coordinator Inquiry', 'Hi Team,\n\n') }
            ];
            if (!team.length) return { text: 'Team details are not loaded on this page.', links };

            const overall = team.filter(m =>
                /\b(overall|oc|convenor|convener|head|chair)\b/i.test(
                    [m.role, m.por, m.designation, m.domain, m.category].map(text).join(' ')
                )
            );
            const matched = matchByTerms(team, q, ['name', 'role', 'por', 'designation', 'domain']);
            const rows = matched.length ? matched : (overall.length ? overall : team.slice(0, 5));
            const heading = matched.length ? 'Matching team members:' : (overall.length ? 'Overall Coordinators:' : 'Organising team:');

            return {
                text: `${heading}\n` + rows.slice(0, 6).map(m => {
                    const role = text(m.role || m.por || m.designation || m.domain);
                    const contact = [text(m.phone), text(m.email)].filter(Boolean).join(' · ');
                    return `• ${text(m.name)}${role ? ` — ${role}` : ''}${contact ? ` (${contact})` : ''}`;
                }).join('\n'),
                links
            };
        }

        if (intent === 'speakers') {
            const matched = matchByTerms(speakers, q, ['name', 'role', 'organisation', 'topics', 'talkTitle']);
            const rows = (matched.length ? matched : speakers).slice(0, 5);
            const slugs = typeof speakerSlugs === 'function' ? speakerSlugs(speakers) : [];
            const links = [{ label: 'All speakers', href: ROUTES.speakers }];

            if (matched.length === 1 && typeof speakerHref === 'function') {
                const idx = speakers.indexOf(matched[0]);
                if (idx >= 0 && slugs[idx]) {
                    links.unshift({ label: text(matched[0].name), href: speakerHref(slugs[idx]) });
                }
            }

            return {
                text: (rows.length ? (matched.length ? 'Matching speakers:\n' : 'Featured speakers:\n') : 'Speaker details are not loaded here.\n') +
                    rows.map(s => {
                        const org = [text(s.role), text(s.organisation)].filter(Boolean).join(', ');
                        return `• ${text(s.name)}${org ? ` (${org})` : ''}`;
                    }).join('\n'),
                links
            };
        }

        if (intent === 'schedule') {
            const matched = matchByTerms(schedule, q, ['title', 'session', 'day', 'time', 'venue']);
            const rows = (matched.length ? matched : schedule).slice(0, 6);
            return {
                text: (rows.length ? (matched.length ? 'Matching schedule:\n' : 'Schedule highlights:\n') : 'Schedule items are not loaded here.\n') +
                    rows.map(item => {
                        const meta = [text(item.day), text(item.time), text(item.venue)].filter(Boolean).join(' · ');
                        return `• ${text(item.title || item.session)}${meta ? ` — ${meta}` : ''}`;
                    }).join('\n'),
                links: [{ label: 'Schedule page', href: ROUTES.schedule }]
            };
        }

        if (intent === 'events') {
            const asksClosed = /\b(not\s+taking|closed|close|stopped|ended|unavailable|sold\s*out|waitlist)\b/i.test(q);
            const asksOpen = /\b(open|taking\s+registration|available|can\s+i\s+register)\b/i.test(q);

            const isClosed = ev => {
                if (ev.registrationOpen === false || ev.regOpen === false || ev.open === false || ev.seatsFull === true || ev.isFull === true) {
                    return true;
                }

                const cap = Number(ev.capacity ?? ev.maxSeats ?? ev.totalSeats ?? ev.seatsTotal);
                const booked = Number(ev.booked ?? ev.registered ?? ev.seatsBooked ?? ev.filled ?? ev.seatsFilled);
                const left = ev.seatsLeft ?? ev.remainingSeats ?? ev.availableSeats;
                if (left !== undefined && left !== null && Number(left) <= 0) return true;
                if (Number.isFinite(cap) && cap > 0 && Number.isFinite(booked) && booked >= cap) return true;

                const blob = [
                    ev.status, ev.registrationStatus, ev.regStatus, ev.state,
                    ev.seats, ev.seatStatus, ev.ticketText, ev.badge, ev.note
                ].map(text).join(' ').toLowerCase();

                return /\b(closed|close|ended|full|seats\s*full|sold\s*out|paused|unavailable|not\s+open)\b/.test(blob);
            };

            const links = [
                { label: 'Events page', href: ROUTES.events },
                { label: 'Registration portal', href: ROUTES.registration }
            ];

            if (asksClosed || asksOpen) {
                if (!events.length) {
                    return {
                        text: 'Event registration status is not included in the loaded site data. Check the Events page or registration portal.',
                        links
                    };
                }
                const filtered = events.filter(ev => (asksClosed ? isClosed(ev) : !isClosed(ev)));
                if (!filtered.length) {
                    return {
                        text: asksClosed
                            ? 'No events are marked as closed/not taking registration in the loaded data (or status flags are not set per event).'
                            : 'No events are explicitly marked open in the loaded data. Check the registration portal.',
                        links
                    };
                }
                const heading = asksClosed ? 'Events not taking registration:' : 'Events open for registration:';
                return {
                    text: `${heading}\n` + filtered.map(e => {
                        const status = text(e.status || e.registrationStatus || (isClosed(e) ? 'Closed' : 'Open'));
                        return `• ${text(e.title || e.name)} (${status})`;
                    }).join('\n'),
                    links
                };
            }

            const matched = matchByTerms(events, q, ['title', 'name', 'category', 'track', 'venue']);
            const rows = (matched.length ? matched : events).slice(0, 6);
            if (matched.length === 1) {
                links.unshift({ label: `Open ${text(matched[0].title || matched[0].name)}`, href: eventLink(matched[0]) });
            }
            return {
                text: (rows.length ? (matched.length ? 'Matching events:\n' : 'Events:\n') : 'See Events for tracks and the registration portal for passes.\n') +
                    rows.map(e => {
                        const venue = text(e.venue);
                        return `• ${text(e.title || e.name)}${venue ? ` (${venue})` : ''}`;
                    }).join('\n'),
                links
            };
        }

        if (intent === 'stay') {
            return {
                text: 'Accommodation and dining details are on the Stay & Food page. Carry a valid government photo ID.',
                links: [{ label: 'Stay & Food', href: ROUTES.stayFood }]
            };
        }

        if (intent === 'venue') {
            return {
                text: 'Venue: IIT Bombay, Powai, Mumbai. Non-IIT visitors need valid photo ID at the gate.',
                links: [{ label: 'Google Maps', href: ROUTES.maps }]
            };
        }

        if (intent === 'sponsor') {
            return {
                text: `For sponsorships or stalls, use the mail draft below to contact ${email}.`,
                links: [{ label: `Mail ${email}`, href: buildMailto(email, 'Genvision 2027 Sponsorship', 'Hi Team,\n\n') }]
            };
        }

        if (intent === 'social') {
            return {
                text: 'Photos and attendee voices are on Gallery and Feedback.',
                links: [
                    { label: 'Gallery', href: ROUTES.gallery },
                    { label: 'Feedback / Voices', href: ROUTES.feedback }
                ]
            };
        }

        return {
            unknown: true,
            text: `I'm not sure about that one. Try a button below, or email the team at ${email}.`,
            links: [{ label: `Email ${email}`, href: buildMailto(email, 'Genvision 2027 question', `Hi Genvision team,\n\n${prompt}`) }]
        };
    }

    async function solvePrompt(prompt, data, email, history) {
        if (!LIVE && LIVE_Q.test(prompt)) await Promise.race([liveReady, new Promise(r => setTimeout(r, 1500))]);
        const local = solveLocally(prompt, data, email, history);
        // a built-in answer that fits goes first (instant, no AI quota); the assistant handles the rest,
        // and live-status questions when the live status could not be loaded
        const needsLive = !LIVE && LIVE_Q.test(prompt);
        if ((!local.unknown && !needsLive) || !AI_ENDPOINT) return local;
        // not a quick one: ask the AI assistant (it answers only from the website's content)
        try {
            const res = await fetch(AI_ENDPOINT, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ message: prompt, history: history.slice(-8, -2).map(m => ({ role: m.role, text: m.text })) })
            });
            const out = await res.json().catch(() => ({}));
            if (res.ok && out?.reply) return { text: String(out.reply), links: local.unknown ? [] : (local.links || []) };
            if (res.status === 429 && out?.message) return { text: String(out.message), links: local.links };
        } catch (_) { /* fall back to the built-in answer */ }
        return local;
    }

    // e-mail, phone, address, social links and the overall coordinators, for anyone who would rather not chat
    function contactDetails(data) {
        const isPlaceholder = v => !v || /example\.com|your-email/i.test(v) || /^[+\d\s-]*$/.test(v) && !/[1-9]/.test(v.replace(/^\+91/, ''));
        const c = data.contact || {}, f = data.footer || {};
        const mail = !isPlaceholder(c.email) ? c.email : !isPlaceholder(f.email) ? f.email : '';
        const phone = !isPlaceholder(c.phone) ? c.phone : !isPlaceholder(f.phone) ? f.phone : '';
        const address = c.address || f.address || '';
        const mapQuery = f.mapQuery || address;
        const socials = [
            [f.instagram, 'Instagram', 'Instagram'],
            [f.linkedin, 'Linkedin', 'LinkedIn'],
            [f.youtube, 'Youtube', 'YouTube'],
            [c.link1, 'Globe', c.link1Label || 'Link'],
            [c.link2, 'Globe', c.link2Label || 'Website']
        ].filter(([url], i, all) => url && all.findIndex(([u]) => u === url) === i);
        const people = ((data.team && data.team.items) || []).filter(p => p.name && p.name !== 'Name' && D.teamRank(p.role) === 0)
            .sort((a, b) => b.name.trim().localeCompare(a.name.trim(), undefined, { sensitivity: 'base' }));
        const card = (url, iconName, label, value, external) => `
            <a class="gv-contact-card" href="${esc(url)}"${external ? ' target="_blank" rel="noreferrer"' : ''}>
                <span class="gv-contact-icon">${icon(iconName)}</span>
                <span class="gv-contact-text"><small>${label}</small><b>${esc(value)}</b></span>
                ${icon('ArrowUpRight', 24, 'gv-contact-go')}
            </a>`;
        const contactLine = p => !p.contact ? ''
            : /@/.test(p.contact) ? `<a href="mailto:${esc(p.contact)}">${esc(p.contact)}</a>`
            : /\d{5,}/.test(p.contact.replace(/\s/g, '')) ? `<a href="tel:${esc(p.contact.replace(/\s+/g, ''))}">${esc(p.contact)}</a>`
            : `<span>${esc(p.contact)}</span>`;
        if (!mail && !phone && !address && !socials.length && !people.length) return '';
        return `
            <section class="gv-contact-direct" aria-label="Contact details">
                <h2>Reach us directly</h2>
                <div class="gv-contact-cards">
                    ${mail ? card(`mailto:${mail}`, 'Mail', 'Email us', mail) : ''}
                    ${phone ? card(`tel:${phone.replace(/\s+/g, '')}`, 'Phone', 'Call us', phone) : ''}
                    ${address ? card(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`, 'MapPin', 'Visit us', address, true) : ''}
                    ${socials.length ? `<div class="gv-contact-socials"><small>Follow Genvision</small><div>
                        ${socials.map(([url, iconName, label]) => `<a href="${esc(url)}" target="_blank" rel="noreferrer" aria-label="${esc(label)}">${icon(iconName)}<span>${esc(label)}</span></a>`).join('')}
                    </div></div>` : ''}
                </div>
                ${people.length ? `<div class="gv-contact-people"><h2>Overall Coordinators</h2><div class="gv-contact-people-grid">
                    ${people.map(p => `<div class="gv-contact-person">
                        ${p.img ? `<img src="${esc(img(p.img))}" alt="">` : `<span class="gv-contact-avatar">${esc(p.name.trim().charAt(0))}</span>`}
                        <div><b>${esc(p.name)}</b>${p.role ? `<small>${esc(p.role)}</small>` : ''}${contactLine(p)}</div>
                    </div>`).join('')}
                </div></div>` : ''}
            </section>`;
    }

    window.GV.start(data => {
        const email = pickEmail(data);

        const html = `
            <main class="gv-chat-wrap">
                <section class="gv-chat" aria-label="Genvision 2027 assistant">
                    <header class="gv-chat-head">
                        <img src="https://res.cloudinary.com/nlzahcrj/image/upload/w_120/v1796513057/genvision2027/hpmilqzmw0ipouybpvds.png" alt="Genvision 2027">
                        <div>
                            <strong>Genvision Team</strong>
                            <div class="gv-chat-status">Ask anything about Genvision 2027</div>
                        </div>
                        <button type="button" class="gv-chat-clear">Clear</button>
                    </header>
                    <div class="gv-chat-log" role="log" aria-live="polite"></div>
                    <div class="gv-chips">
                        ${QUICK_TOPICS.map(label => `<button type="button" class="gv-chip">${esc(label)}</button>`).join('')}
                    </div>
                    <div class="gv-chat-form" role="group" aria-label="Ask a question">
                        <input type="text" name="msg" placeholder="Ask about events, dates, registration, stay…" autocomplete="off" enterkeyhint="send" aria-label="Your question">
                        <button type="button" class="gv-chat-send" aria-label="Send">${getSendIcon()}</button>
                    </div>
                </section>
                ${contactDetails(data)}
            </main>
        `;

        return {
            html,
            title: 'Contact',
            after(main) {
                const logEl = main.querySelector('.gv-chat-log');
                const chipsEl = main.querySelector('.gv-chips');
                const clearEl = main.querySelector('.gv-chat-clear');
                const formEl = main.querySelector('.gv-chat-form');
                const inputEl = formEl.querySelector('input');

                const defaultHistory = () => ([
                    { role: 'bot', text: 'Hi there! Welcome to Genvision 2027.' },
                    { role: 'bot', text: 'What can we help you with?' }
                ]);

                let history = (() => {
                    try {
                        const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || 'null');
                        return Array.isArray(saved) && saved.length ? saved : defaultHistory();
                    } catch (_) {
                        return defaultHistory();
                    }
                })();

                function render() {
                    logEl.innerHTML = history.map(m => {
                        const links = Array.isArray(m.links) ? m.links.filter(l => l && isSafeHref(l.href)) : [];
                        const actionHtml = links.length
                            ? `<div class="gv-actions">${links.map(l => {
                                const ext = /^https?:\/\//i.test(l.href) ? ' target="_blank" rel="noreferrer"' : '';
                                return `<a class="gv-mail-btn" href="${esc(l.href)}"${ext}>${esc(l.label)}</a>`;
                            }).join('')}</div>`
                            : '';
                        return `<div class="gv-msg ${m.role === 'user' ? 'user' : 'bot'}">${esc(m.text)}${actionHtml}</div>`;
                    }).join('');
                    logEl.scrollTop = logEl.scrollHeight;
                    try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(history.slice(-30))); } catch (_) {}
                }

                async function sendMessage(msgText) {
                    const clean = text(msgText);
                    if (!clean) return;
                    history.push({ role: 'user', text: clean });
                    render();
                    history.push({ role: 'bot', text: 'Thinking…' });
                    render();
                    const res = await solvePrompt(clean, data, email, history);
                    history[history.length - 1] = { role: 'bot', text: res.text, links: res.links || [] };
                    render();
                }

                clearEl.addEventListener('click', () => {
                    history = defaultHistory();
                    try { sessionStorage.removeItem(STORAGE_KEY); } catch (_) {}
                    render();
                });

                chipsEl.addEventListener('click', e => {
                    const btn = e.target.closest('.gv-chip');
                    if (btn) sendMessage(btn.textContent);
                });

                // no form element: the message is sent by the Send button or the Enter key
                const sendTyped = () => {
                    const val = inputEl.value;
                    if (!text(val)) { inputEl.focus(); return; }
                    inputEl.value = '';
                    sendMessage(val);
                };
                formEl.querySelector('.gv-chat-send').addEventListener('click', sendTyped);
                inputEl.addEventListener('keydown', e => {
                    if (e.key === 'Enter' && !e.isComposing && !e.shiftKey) { e.preventDefault(); sendTyped(); }
                });

                render();
            }
        };
    });
})();