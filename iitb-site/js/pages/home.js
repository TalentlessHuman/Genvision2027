/* Home page: BIOVINCI told as a story in three acts as you scroll.
   I.   Observe  — a page from Leonardo's notebook: a bird's wing draws itself in ink beside the title, dates,
                   Register, countdown, announcements (as notes) and the About text.
   II.  Mimic    — the page turns into a blueprint: "nature solved it first" pairs, then the featured events
                   as blueprint figures (posters in cyan until you hover).
   III. Engineer — the blueprint comes alive on a dark stage: the speakers step in, the key dates light up,
                   voices flow past, and the sponsors close the show.
   The previous home page is kept as js/pages/home-classic.js (open index-classic.html to see it). */
(function () {
    'use strict';
    const { esc, icon, img, cloudImg, eventHref, getJSON, openAnnouncement, REGISTRATION_URL, D, speakerSlugs, speakerHref } = window.GV;
    const text = v => String(v ?? '').trim();

    const publicEvents = data => data.events.items.filter(event =>
        event.active !== false &&
        (!D.starterEventDescriptions.has(event.name) || event.img || event.img2 || event.img3 || event.img4 || event.videoUrl ||
            D.starterEventDescriptions.get(event.name) !== event.desc));

    // Sponsor tiles take the colour of the logo's own background (read from its corners).
    function wireSponsorTiles(main) {
        main.querySelectorAll('.botanical-sponsor-logo img').forEach(shown => {
            const probe = new Image();
            probe.crossOrigin = 'anonymous';
            probe.onload = () => {
                try {
                    const canvas = document.createElement('canvas');
                    canvas.width = canvas.height = 16;
                    const ctx = canvas.getContext('2d', { willReadFrequently: true });
                    ctx.drawImage(probe, 0, 0, 16, 16);
                    const corners = [[0, 0], [15, 0], [0, 15], [15, 15]].map(([x, y]) => ctx.getImageData(x, y, 1, 1).data);
                    if (corners.some(c => c[3] < 230)) return;
                    const spread = Math.max(...[0, 1, 2].map(i => Math.max(...corners.map(c => c[i])) - Math.min(...corners.map(c => c[i]))));
                    if (spread > 40) return;
                    const avg = i => Math.round(corners.reduce((sum, c) => sum + c[i], 0) / 4);
                    const tile = shown.parentElement;
                    tile.style.background = `rgb(${avg(0)}, ${avg(1)}, ${avg(2)})`;
                    tile.classList.add('has-logo-bg');
                } catch (e) { /* keep the default tile */ }
            };
            probe.src = shown.currentSrc || shown.src;
        });
    }

    // A Leonardo-style study of a bird's wing, drawn as ink strokes that animate in one after another.
    function wingSketch() {
        const P = (t) => { // the wing's leading edge: shoulder → wrist → tip (quadratic Bézier)
            const [x0, y0, x1, y1, x2, y2] = [60, 250, 280, 70, 530, 110];
            const u = 1 - t;
            return [u * u * x0 + 2 * u * t * x1 + t * t * x2, u * u * y0 + 2 * u * t * y1 + t * t * y2];
        };
        let d = 0;
        const stroke = (path, w = 1.4, extra = '') => `<path d="${path}" pathLength="1" style="--d:${(d++ * 0.045).toFixed(2)}s" stroke-width="${w}" ${extra}/>`;
        let out = stroke('M60 250 Q280 70 530 110', 2.4);
        const n = 22;
        for (let i = 0; i < n; i++) {
            const t = 0.06 + i * (0.92 / (n - 1));
            const [bx, by] = P(t);
            const len = 110 + Math.pow(t, 1.3) * 250;          // primaries at the tip are longest
            const ang = (98 - t * 58) * Math.PI / 180;       // feathers sweep back towards the tip
            const ex = bx + Math.cos(ang) * len * 0.55 + t * 40, ey = by + Math.sin(ang) * len;
            const cx = bx + (ex - bx) * 0.5 + 14, cy = by + (ey - by) * 0.45;
            out += stroke(`M${bx.toFixed(1)} ${by.toFixed(1)} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`, 1.2);
            // vane: a second, looser curve beside each feather
            out += stroke(`M${(bx + 6).toFixed(1)} ${(by + 4).toFixed(1)} Q${(cx + 16).toFixed(1)} ${(cy + 6).toFixed(1)} ${(ex + 8).toFixed(1)} ${(ey - 4).toFixed(1)}`, 0.7, 'opacity=".55"');
        }
        // coverts: short scallops along the top of the wing
        for (let i = 0; i < 12; i++) {
            const [bx, by] = P(0.08 + i * 0.07);
            out += stroke(`M${bx.toFixed(1)} ${(by + 6).toFixed(1)} q14 22 30 4`, 0.9, 'opacity=".8"');
        }
        // construction lines and callouts, as in the notebooks
        out += stroke('M30 300 L590 50', 0.6, 'stroke-dasharray="4 6" class="is-guide"');
        out += `<circle cx="300" cy="230" r="205" pathLength="1" style="--d:${(d++ * 0.045).toFixed(2)}s" stroke-width=".6" class="is-guide"/>`;
        out += stroke('M300 96 L370 30', 0.8) + stroke('M500 330 L560 390', 0.8) + stroke('M100 250 L50 350', 0.8);
        return `<svg class="gv-wing" viewBox="0 0 620 440" aria-hidden="true">
            <g class="gv-wing-ink">${out}</g>
            <text x="376" y="26">the curve that lifts</text>
            <text x="470" y="412">primaries · fig. A</text>
            <text x="0" y="376">observe the shoulder</text>
        </svg>`;
    }

    // Nature solved it first: the pairs shown in act II.
    const PAIRS = [
        ['Kingfisher', 'beak', 'Bullet train', 'nose', 'Its beak enters water without a splash; the Shinkansen nose copies it to leave tunnels without a sonic boom.'],
        ['Gecko', 'foot', 'Dry adhesive', 'tape', 'Millions of tiny hairs grip by van der Waals force — the idea behind reusable, glue-free adhesives.'],
        ['Lotus', 'leaf', 'Self-cleaning', 'paint', 'Microscopic bumps make water roll off and carry dirt with it — now copied in coatings and glass.'],
        ['Burr', 'seed', 'Velcro', 'fastener', 'A walk with a dog and burrs stuck to its fur gave George de Mestral the hook-and-loop idea.'],
        ['Termite', 'mound', 'Passive', 'cooling', 'Air channels keep the mound cool; Harare’s Eastgate Centre uses the same trick instead of air-conditioning.']
    ];

    function countdown() {
        const box = label => `<div class="gv-time-box"><strong data-part="${label}">00</strong><span>${label}</span></div>`;
        return `<div class="gv-countdown">${box('Days')}${box('Hours')}${box('Minutes')}${box('Seconds')}</div>`;
    }
    function wireCountdown(main, date) {
        const target = Date.parse(date);
        const el = main.querySelector('.gv-countdown');
        if (!el || !Number.isFinite(target)) return;
        const pad = n => String(n).padStart(2, '0');
        const tick = () => {
            const diff = Math.max(0, target - Date.now());
            const parts = { Days: Math.floor(diff / 86400000), Hours: Math.floor(diff / 3600000) % 24, Minutes: Math.floor(diff / 60000) % 60, Seconds: Math.floor(diff / 1000) % 60 };
            for (const [label, value] of Object.entries(parts)) el.querySelector(`[data-part="${label}"]`).textContent = pad(value);
        };
        tick();
        setInterval(tick, 1000);
    }

    function render(data, { announcements = [], seats = {} }) {
        const h = data.home;
        const when = D.formatEventDates(h.dates);
        const featured = publicEvents(data).filter(event => event.featured !== false).slice(0, 6);
        const speakers = (data.speakers?.items || []).filter(s => text(s.name));
        const slugs = speakerSlugs(speakers);
        const voices = (data.testimonials?.items || []).filter(item => text(item.quote) && text(item.quote).length <= 190);
        const sponsors = (data.sponsors?.items || []).filter(item => item.name?.trim() || D.siteImage(item.logo));
        const aboutTitle = /^about biovinci$/i.test(h.aboutTitle?.trim()) ? D.homeDefaults.aboutTitle : h.aboutTitle;
        const titleCase = h.title ? h.title.charAt(0) + h.title.slice(1).toLowerCase() : 'Genvision';
        const hasCountdown = Number.isFinite(Date.parse(h.countdownDate));
        const register = esc(data.navigation.register || 'Register now');
        const newsDate = item => { const d = item.publishDate || item.createdAt; return d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : ''; };

        // ---------- I. Observe ----------
        const observe = `
            <section class="gv-act gv-observe">
                <span class="gv-act-mark" aria-hidden="true">I · Observe</span>
                <div class="gv-act-inner gv-observe-grid">
                    <div class="gv-observe-copy">
                        <p class="gv-ink-kicker">${esc(h.presenter)}</p>
                        <h1><span>${esc(h.title)}</span> <em>${esc(h.year)}</em></h1>
                        <p class="gv-ink-theme">B I O V I N C I</p>
                        <p class="gv-ink-tagline">${esc(h.tagline)}</p>
                        ${when ? `<p class="gv-ink-when"><span>${icon('CalendarDays', 17)} ${esc(when)}</span>${h.location ? `<span>${icon('MapPin', 17)} ${esc(h.location)}</span>` : ''}</p>` : ''}
                        <div class="gv-ink-actions">
                            <a class="gv-ink-button" href="${esc(REGISTRATION_URL)}">${register} ${icon('ArrowUpRight', 17)}</a>
                            <a class="gv-ink-link" href="schedule.html">${esc(data.navigation.schedule)} →</a>
                        </div>
                        ${hasCountdown ? `<div class="gv-ink-count"><p>Countdown to ${esc(titleCase)} ${esc(h.year)}</p>${countdown()}</div>` : ''}
                    </div>
                    <div class="gv-observe-art">${wingSketch()}</div>
                </div>
                <div class="gv-act-inner gv-observe-notes">
                    <div class="gv-ink-about">
                        <h2>${esc(aboutTitle)}</h2>
                        ${D.splitParagraphs(h.aboutText).slice(0, 1).map(line => `<p>${esc(line)}</p>`).join('')}
                        <a class="gv-ink-link" href="about.html">${esc(h.aboutLink || 'Read more')} →</a>
                    </div>
                    ${announcements.length ? `<aside class="gv-ink-news" aria-label="${esc(h.announcementsTitle)}">
                        <h2>${esc(h.announcementsTitle)}</h2>
                        <ul>${announcements.map((item, i) => `<li><button type="button" data-announcement="${i}">${newsDate(item) ? `<small>${esc(newsDate(item))}</small>` : ''}<span>${esc(item.title)}</span></button></li>`).join('')}</ul>
                    </aside>` : ''}
                </div>
            </section>`;

        // ---------- II. Mimic ----------
        const mimic = `
            <section class="gv-act gv-mimic">
                <span class="gv-act-mark" aria-hidden="true">II · Mimic</span>
                <div class="gv-act-inner">
                    <header class="gv-bp-head">
                        <p class="gv-bp-kicker">Sheet 02 · Nature solved it first</p>
                        <h2>Mimic</h2>
                    </header>
                    <ol class="gv-pairs">
                        ${PAIRS.map(([n1, n2, t1, t2, note], i) => `<li class="gv-pair" style="--i:${i}">
                            <p class="gv-pair-nature"><b>${n1}</b> ${n2}</p>
                            <span class="gv-pair-arrow" aria-hidden="true"></span>
                            <p class="gv-pair-tech"><b>${t1}</b> ${t2}</p>
                            <p class="gv-pair-note">${esc(note)}</p>
                        </li>`).join('')}
                    </ol>
                    ${featured.length ? `<header class="gv-bp-head is-sub">
                        <p class="gv-bp-kicker">Sheet 03 · ${esc(h.featuredTitle || 'Events')}</p>
                        <a class="gv-bp-link" href="events.html">${esc(h.eventsLink || 'View all events')} →</a>
                    </header>
                    <div class="gv-figs">
                        ${featured.map((e, i) => {
                            const info = seats?.[e.portalId || e.name];
                            const pic = text(e.poster) ? cloudImg(e.poster, 'w_520') : window.GV.cardImage(e);
                            return `<a class="gv-fig" href="${esc(eventHref(e))}">
                                <span class="gv-fig-frame">${pic ? `<img src="${esc(pic)}" alt="" loading="lazy">` : ''}<i class="gv-fig-dim" aria-hidden="true"></i></span>
                                <span class="gv-fig-label">Fig. ${String(i + 1).padStart(2, '0')} — ${esc(text(e.name))}</span>
                                <span class="gv-fig-spec">${info ? (info.full ? 'Seats full' : `${esc(String(info.seatsLeft))} seats left`) : ''}${info && text(e.eligibility) ? ' · ' : ''}${esc(text(e.eligibility))}</span>
                            </a>`;
                        }).join('')}
                    </div>` : ''}
                </div>
            </section>`;

        // ---------- III. Engineer ----------
        const dates = (h.dates || []).filter(d => text(d.day) || text(d.label));
        const engineer = `
            <section class="gv-act gv-engineer">
                <span class="gv-act-mark" aria-hidden="true">III · Engineer</span>
                <div class="gv-act-inner">
                    <header class="gv-en-head">
                        <p class="gv-en-kicker">The minds who build it</p>
                        <h2>Engineer</h2>
                    </header>
                </div>
                ${speakers.length ? `<div class="gv-en-crowd" style="--n:${speakers.length}">
                    ${speakers.map((s, i) => `<a class="gv-en-person" href="${esc(speakerHref(slugs[i]))}" style="--i:${i}">
                        ${s.img ? `<img src="${esc(cloudImg(img(s.img), 'w_520'))}" alt="" loading="lazy">` : ''}
                        <span>${esc(s.name)}</span>
                    </a>`).join('')}
                </div>
                <div class="gv-act-inner gv-en-row"><a class="gv-en-link" href="speakers.html">Meet all speakers →</a></div>` : ''}
                ${dates.length ? `<div class="gv-act-inner"><ol class="gv-en-dates">
                    ${dates.map(dt => `<li><span>${esc(dt.label)}</span><b>${esc(dt.day)} ${esc(dt.month)}</b><small>${esc(dt.year)}</small>${text(dt.description) ? `<p>${esc(dt.description)}</p>` : ''}</li>`).join('')}
                </ol></div>` : ''}
                <div class="gv-act-inner gv-en-cta">
                    <p>Observe. Mimic. Engineer. — your turn.</p>
                    <a class="gv-en-button" href="${esc(REGISTRATION_URL)}">${register} ${icon('ArrowUpRight', 18)}</a>
                </div>
                ${voices.length ? `<div class="gv-en-voices">
                    <p class="gv-en-kicker gv-act-inner">${esc(data.testimonials?.title || 'Voices')} · <a href="feedback.html">${esc(h.feedbackLink || 'View all feedback')} →</a></p>
                    <div class="gv-lanes"><div class="gv-lane" style="--dur:${Math.max(40, Math.round(voices.reduce((a, v) => a + text(v.quote).length, 0) / 9))}s">
                        <div class="gv-lane-track">${[0, 1].map(copy => voices.map(item => `<figure class="gv-lane-item"${copy ? ' aria-hidden="true"' : ''}><blockquote>${esc(text(item.quote))}</blockquote><figcaption>${text(item.name) ? `<b>${esc(text(item.name))}</b>` : ''}${text(item.institute) ? `<span>${esc(text(item.institute))}</span>` : ''}</figcaption></figure>`).join('')).join('')}</div>
                    </div></div>
                </div>` : ''}
            </section>`;

        const sponsorTiles = sponsors.map(item => {
            const logo = D.siteImage(item.logo);
            const body = `<span class="botanical-sponsor-logo">${logo ? `<img src="${esc(img(logo))}" alt="${esc(item.name || 'Sponsor')}" loading="lazy">` : `<b>${esc(item.name)}</b>`}</span>${item.tier?.trim() ? `<small>${esc(item.tier.trim())}</small>` : ''}`;
            return `<li>${/^https?:\/\//.test(item.url || '') ? `<a href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">${body}</a>` : `<div>${body}</div>`}</li>`;
        }).join('');
        const sponsorSection = `
            <section class="botanical-sponsors gv-home-sponsors" aria-labelledby="home-sponsors-title">
                <div class="botanical-inner">
                    <h2 id="home-sponsors-title">${esc(data.sponsors?.title || 'Our Sponsors')}</h2>
                    ${data.sponsors?.sub ? `<p class="botanical-sponsors-sub">${esc(data.sponsors.sub)}</p>` : ''}
                    ${sponsors.length ? `<ul class="botanical-sponsor-grid">${sponsorTiles}</ul>`
                        : `<p class="botanical-sponsors-soon">${esc(data.sponsors?.soonText || 'Our sponsors for Genvision 2027 will be announced soon.')}</p>`}
                </div>
            </section>`;

        return {
            html: `<div class="gv-story">${observe}${mimic}${engineer}</div>${sponsorSection}`,
            after(main) {
                wireSponsorTiles(main);
                if (hasCountdown) wireCountdown(main, h.countdownDate);
                main.querySelectorAll('[data-announcement]').forEach(button =>
                    button.addEventListener('click', () => openAnnouncement(announcements[Number(button.dataset.announcement)])));
                // Each act plays its entrance (ink drawing, blueprint lines, speakers stepping in) when it scrolls into view.
                const acts = main.querySelectorAll('.gv-act');
                if (!('IntersectionObserver' in window)) { acts.forEach(a => a.classList.add('is-in')); return; }
                const io = new IntersectionObserver(entries => entries.forEach(en => {
                    if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
                }), { threshold: .12 });
                acts.forEach(a => io.observe(a));
            }
        };
    }

    window.GV.start(render, {
        async load() {
            const [announcements, seats] = await Promise.all([
                getJSON('/announcements', 'announcements'),
                getJSON('/portal/event-seats', 'seats')
            ]);
            return {
                announcements: Array.isArray(announcements) ? announcements : [],
                seats: Object.fromEntries((seats?.events || []).map(item => [item.id, item]))
            };
        }
    });
})();
