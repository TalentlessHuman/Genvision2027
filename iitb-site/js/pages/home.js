/* Home page: microscope, launch countdown and DNA helix.
   1. Under the microscope: the top of the page is a field of nature's structures (honeycomb, cells, leaf veins,
      scales), soft and dim. A glowing lens follows the cursor (or finger) and magnifies what is under it,
      revealing the engineering each structure inspired. When nobody moves it, the lens drifts by itself.
   2. Launch sequence: a big flip-clock countdown and a checklist that ticks itself off from the live content.
   3. The helix: a double helix runs down the rest of the page and twists as you scroll; each rung carries a
      section (about, announcements, events, speakers, dates), and the rung you are reading glows.
   Backups: js/pages/home-classic.js (index-classic.html) and js/pages/home-story.js (index-story.html). */
(function () {
    'use strict';
    const { esc, icon, img, cloudImg, eventHref, getJSON, openAnnouncement, REGISTRATION_URL, D, speakerSlugs, speakerHref } = window.GV;
    const text = v => String(v ?? '').trim();
    const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const publicEvents = data => data.events.items.filter(event =>
        event.active !== false &&
        (!D.starterEventDescriptions.has(event.name) || event.img || event.img2 || event.img3 || event.img4 || event.videoUrl ||
            D.starterEventDescriptions.get(event.name) !== event.desc));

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

    // ---------- 1. The specimen field (an SVG of nature's structures) ----------
    // Each specimen region has a label that only becomes readable under the lens.
    const SPECIMENS = [
        { x: 250, y: 260, label: 'Honeycomb', note: 'light, stiff panels for aircraft and implants' },
        { x: 760, y: 170, label: 'Cell membrane', note: 'liposomes that carry drugs inside the body' },
        { x: 1290, y: 300, label: 'Leaf veins', note: 'microfluidic chips that move tiny drops of blood' },
        { x: 470, y: 700, label: 'Butterfly scales', note: 'colour without dye, for sensors and screens' },
        { x: 1120, y: 720, label: 'Shark skin', note: 'denticle surfaces that stop bacteria settling on catheters' },
        { x: 1500, y: 620, label: 'Gecko setae', note: 'glue-free grips for wound dressings' }
    ];
    function specimenSVG(seed = 7) {
        let s = seed;
        const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
        let out = '';
        const hex = (cx, cy, a) => `M${[0, 1, 2, 3, 4, 5].map(k => `${(cx + a * Math.cos(Math.PI / 3 * k)).toFixed(1)} ${(cy + a * Math.sin(Math.PI / 3 * k)).toFixed(1)}`).join(' L')} Z`;
        let hp = '';
        for (let i = 0; i < 11; i++) for (let j = 0; j < 9; j++) {
            const cx = 0 + i * 51 + (j % 2) * 25.5, cy = 40 + j * 44;
            if (Math.hypot(cx - 250, cy - 260) < 260) hp += hex(cx, cy, 28);
        }
        out += `<path class="sp-honey" d="${hp}"/>`;
        for (let i = 0; i < 26; i++) {
            const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 230, cx = 760 + Math.cos(a) * d * 1.4, cy = 200 + Math.sin(a) * d * .8, rad = 22 + r() * 26;
            out += `<circle class="sp-cell" cx="${cx.toFixed(0)}" cy="${cy.toFixed(0)}" r="${rad.toFixed(0)}"/><circle class="sp-nucleus" cx="${(cx + (r() - .5) * 10).toFixed(0)}" cy="${(cy + (r() - .5) * 10).toFixed(0)}" r="${(rad * .32).toFixed(0)}"/>`;
        }
        let vp = 'M1050 520 Q1260 330 1560 90';
        for (let k = 1; k < 14; k++) {
            const t = k / 14, x = 1050 + 510 * t - 40 * Math.sin(t * Math.PI), y = 520 - 430 * t + 30 * Math.sin(t * Math.PI);
            vp += ` M${x.toFixed(0)} ${y.toFixed(0)} q${(-60 - r() * 60).toFixed(0)} ${(-30 - r() * 40).toFixed(0)} ${(-120 - r() * 50).toFixed(0)} ${(-70 - r() * 30).toFixed(0)}`;
            vp += ` M${x.toFixed(0)} ${y.toFixed(0)} q${(50 + r() * 50).toFixed(0)} ${(40 + r() * 30).toFixed(0)} ${(110 + r() * 40).toFixed(0)} ${(90 + r() * 30).toFixed(0)}`;
        }
        out += `<path class="sp-vein" d="${vp}"/>`;
        let sc = '';
        for (let j = 0; j < 9; j++) for (let i = 0; i < 14; i++) {
            const x = 160 + i * 46 + (j % 2) * 23, y = 520 + j * 34;
            if (Math.hypot((x - 470) / 1.5, y - 700) < 200) sc += `<path class="sp-scale" d="M${x} ${y} q-20 2 -20 22 q0 20 20 22 q20 -2 20 -22 q0 -20 -20 -22z"/>`;
        }
        out += sc;
        let dn = '';
        for (let j = 0; j < 8; j++) for (let i = 0; i < 12; i++) {
            const x = 830 + i * 52 + (j % 2) * 26, y = 560 + j * 42;
            if (Math.hypot((x - 1120) / 1.4, y - 720) < 180) dn += `M${x} ${y + 18} L${x + 18} ${y - 14} L${x + 36} ${y + 18} M${x + 10} ${y + 16} L${x + 18} ${y} L${x + 26} ${y + 16}`;
        }
        out += `<path class="sp-denticle" d="${dn}"/>`;
        let gs = '';
        for (let i = 0; i < 40; i++) {
            const x = 1380 + i * 6.5, y = 820;
            gs += `M${x} ${y} q${(r() * 16 - 8).toFixed(0)} -80 ${(r() * 20 - 10).toFixed(0)} -160 l-8 -16 m8 16 l8 -16`;
        }
        out += `<path class="sp-seta" d="${gs}"/>`;
        // a sprinkle of small cells everywhere, so no part of the field is empty
        for (let i = 0; i < 70; i++) {
            const cx = r() * 1600, cy = r() * 900, rad = 5 + r() * 12;
            out += `<circle class="sp-cell" cx="${cx.toFixed(0)}" cy="${cy.toFixed(0)}" r="${rad.toFixed(0)}"/>`;
        }
        const lines = note => note.split(' ').reduce((acc, w) => { const last = acc[acc.length - 1]; if (last && (last + ' ' + w).length <= 24) acc[acc.length - 1] = last + ' ' + w; else acc.push(w); return acc; }, []);
        out += SPECIMENS.map(sp => `<g class="sp-label" transform="translate(${sp.x} ${sp.y})"><circle r="5"/><text x="12" y="-8">${sp.label}</text><text class="sp-note" x="12" y="10">${lines('→ ' + sp.note).map((l, i) => `<tspan x="12" dy="${i ? 15 : 0}">${l}</tspan>`).join('')}</text></g>`).join('');
        return `<svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${out}</svg>`;
    }

    function wireLens(main) {
        const field = main.querySelector('.gv-scope');
        if (!field) return;
        let x = 0, y = 0, tx = 0, ty = 0, idle = true, idleTimer, t0 = performance.now(), raf;
        const set = () => { field.style.setProperty('--lx', `${x.toFixed(1)}px`); field.style.setProperty('--ly', `${y.toFixed(1)}px`); };
        const loop = now => {
            const w = field.clientWidth, h = field.clientHeight;
            if (idle) { // tour the specimens, pausing on each so its label can be read
                const sc = Math.max(w / 1600, h / 900), ox = (w - 1600 * sc) / 2, oy = (h - 900 * sc) / 2;
                const stops = SPECIMENS.map(sp => [ox + (sp.x + 70) * sc, oy + (sp.y + 8) * sc]).filter(([px, py]) => px > w * (w > 860 ? .42 : .1) && px < w - 40 && py > 60 && py < h - (w > 860 ? 40 : h * .45));
                const list = stops.length ? stops : [[w * .66, h * .45]];
                const k = Math.floor((now - t0) / 3200) % list.length;
                [tx, ty] = list[k];
            }
            x += (tx - x) * .06; y += (ty - y) * .06;
            set();
            raf = requestAnimationFrame(loop);
        };
        const move = (cx, cy) => {
            const b = field.getBoundingClientRect();
            tx = cx - b.left; ty = cy - b.top; idle = false;
            clearTimeout(idleTimer); idleTimer = setTimeout(() => { idle = true; }, 3500);
        };
        field.addEventListener('pointermove', e => move(e.clientX, e.clientY));
        field.addEventListener('touchmove', e => { const t = e.touches[0]; move(t.clientX, t.clientY); }, { passive: true });
        x = tx = field.clientWidth * .66; y = ty = field.clientHeight * .45; set();
        if (reduced()) return;
        raf = requestAnimationFrame(loop);
        if ('IntersectionObserver' in window) new IntersectionObserver(([en]) => {
            cancelAnimationFrame(raf); if (en.isIntersecting) raf = requestAnimationFrame(loop);
        }).observe(field);
    }

    // ---------- 2. Launch countdown (flip clock) ----------
    function flipClock() {
        const unit = label => `<div class="gv-flip-unit"><div class="gv-flip" data-part="${label}"><span>00</span></div><small>${label}</small></div>`;
        return `<div class="gv-flipclock">${unit('Days')}${unit('Hours')}${unit('Minutes')}${unit('Seconds')}</div>`;
    }
    function wireClock(main, date) {
        const target = Date.parse(date);
        const el = main.querySelector('.gv-flipclock');
        if (!el || !Number.isFinite(target)) return;
        const pad = n => String(n).padStart(2, '0');
        const tick = () => {
            const diff = Math.max(0, target - Date.now());
            const parts = { Days: Math.floor(diff / 86400000), Hours: Math.floor(diff / 3600000) % 24, Minutes: Math.floor(diff / 60000) % 60, Seconds: Math.floor(diff / 1000) % 60 };
            for (const [label, value] of Object.entries(parts)) {
                const box = el.querySelector(`[data-part="${label}"]`), v = pad(value);
                if (box.textContent === v) continue;
                box.innerHTML = `<span>${v}</span>`;
                box.classList.remove('is-flip'); void box.offsetWidth; box.classList.add('is-flip');
            }
        };
        tick();
        setInterval(tick, 1000);
    }

    // ---------- 3. The helix ----------
    function wireHelix(main) {
        const wrap = main.querySelector('.gv-helix');
        const svg = wrap?.querySelector('.gv-helix-svg');
        if (!svg) return;
        const nodes = [...wrap.querySelectorAll('.gv-hx-node')];
        let raf = 0;
        const draw = () => {
            raf = 0;
            const w = svg.clientWidth, h = wrap.clientHeight, cx = w / 2, amp = w * .36;
            const phase = reduced() ? 0 : (window.scrollY || 0) / 140;
            const lam = 260;
            const pts = sign => { let d = ''; for (let y = 0; y <= h; y += 8) { const x = cx + sign * amp * Math.sin(y / lam * Math.PI * 2 + phase); d += `${y ? 'L' : 'M'}${x.toFixed(1)} ${y}`; } return d; };
            let rungs = '';
            for (let y = 12; y < h; y += 26) {
                const a = y / lam * Math.PI * 2 + phase, sn = Math.sin(a), cs = Math.cos(a);
                rungs += `<line x1="${(cx + amp * sn).toFixed(1)}" y1="${y}" x2="${(cx - amp * sn).toFixed(1)}" y2="${y}" style="opacity:${(.18 + .5 * Math.abs(cs)).toFixed(2)}"/>`;
            }
            svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
            svg.innerHTML = `<g class="hx-rungs">${rungs}</g><path class="hx-a" d="${pts(1)}"/><path class="hx-b" d="${pts(-1)}"/>`;
            const mid = window.innerHeight * .5;
            let best = null, bd = Infinity;
            nodes.forEach(n => { const b = n.getBoundingClientRect(); const d = Math.abs(b.top + b.height / 2 - mid); if (d < bd) { bd = d; best = n; } });
            nodes.forEach(n => n.classList.toggle('is-active', n === best));
        };
        const queue = () => { if (!raf) raf = requestAnimationFrame(draw); };
        window.addEventListener('scroll', queue, { passive: true });
        window.addEventListener('resize', queue);
        if ('ResizeObserver' in window) new ResizeObserver(queue).observe(wrap);
        draw();
    }

    function render(data, { announcements = [], seats = {} }) {
        const h = data.home;
        const when = D.formatEventDates(h.dates);
        const events = publicEvents(data);
        const featured = events.filter(event => event.featured !== false).slice(0, 8);
        const speakers = (data.speakers?.items || []).filter(s => text(s.name));
        const slugs = speakerSlugs(speakers);
        const voices = (data.testimonials?.items || []).filter(item => text(item.quote) && text(item.quote).length <= 190);
        const sponsors = (data.sponsors?.items || []).filter(item => item.name?.trim() || D.siteImage(item.logo));
        const aboutTitle = /^about biovinci$/i.test(h.aboutTitle?.trim()) ? D.homeDefaults.aboutTitle : h.aboutTitle;
        const hasCountdown = Number.isFinite(Date.parse(h.countdownDate));
        const register = esc(data.navigation.register || 'Register now');
        const newsDate = item => { const d = item.publishDate || item.createdAt; return d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : ''; };
        const dates = (h.dates || []).filter(d => text(d.day) || text(d.label));

        const checks = [
            [events.length > 0, events.length ? `${events.length} events announced` : 'Events being lined up'],
            [speakers.length > 0, speakers.length ? `${speakers.length} speakers confirmed` : 'Speakers being confirmed'],
            [true, 'Registrations open'],
            [sponsors.length > 0, sponsors.length ? `${sponsors.length} sponsor${sponsors.length > 1 ? 's' : ''} on board` : 'Sponsors joining'],
            [false, `Lift-off · ${esc(when || 'January 2027')}`]
        ];

        const hero = `
            <section class="gv-scope" aria-label="Genvision 2027">
                <div class="gv-scope-blur" aria-hidden="true">${specimenSVG()}</div>
                <div class="gv-scope-lens" aria-hidden="true">${specimenSVG()}</div>
                <i class="gv-scope-ring" aria-hidden="true"></i>
                <div class="gv-scope-copy">
                    <p class="gv-scope-kicker">${esc(h.presenter)} · <span>move the lens — nature solved it first</span></p>
                    <h1>${esc(h.title)} <em>${esc(h.year)}</em></h1>
                    <p class="gv-scope-theme">BIOVINCI · ${esc(h.tagline)}</p>
                    ${when ? `<p class="gv-scope-when"><span>${icon('CalendarDays', 17)} ${esc(when)}</span>${h.location ? `<span>${icon('MapPin', 17)} ${esc(h.location)}</span>` : ''}</p>` : ''}
                    <div class="gv-scope-actions">
                        <a class="gv-scope-button" href="${esc(REGISTRATION_URL)}">${register} ${icon('ArrowUpRight', 17)}</a>
                        <a class="gv-scope-link" href="schedule.html">${esc(data.navigation.schedule)} →</a>
                    </div>
                </div>
            </section>`;

        const launch = `
            <section class="gv-launch">
                <div class="gv-launch-inner">
                    <div>
                        <p class="gv-launch-kicker">T-minus · launch sequence</p>
                        ${hasCountdown ? flipClock() : ''}
                    </div>
                    <ol class="gv-checklist">${checks.map(([done, label], i) => `<li class="${done ? 'is-done' : 'is-next'}" style="--i:${i}"><span aria-hidden="true">${done ? '✓' : '◌'}</span>${label}</li>`).join('')}</ol>
                </div>
            </section>`;

        const node = (side, kicker, title, body) => `
            <div class="gv-hx-node is-${side}">
                <span class="gv-hx-dot" aria-hidden="true"></span>
                <div class="gv-hx-card">
                    <p class="gv-hx-kicker">${kicker}</p>
                    ${title ? `<h2>${title}</h2>` : ''}
                    ${body}
                </div>
            </div>`;
        const helixNodes = [
            node('l', 'Base pair 01 · About', esc(aboutTitle), `${D.splitParagraphs(h.aboutText).slice(0, 1).map(line => `<p>${esc(line)}</p>`).join('')}<a class="gv-hx-link" href="about.html">${esc(h.aboutLink || 'Read more')} →</a>`),
            announcements.length ? node('r', 'Base pair 02 · Latest', esc(h.announcementsTitle), `<ul class="gv-hx-news">${announcements.map((item, i) => `<li><button type="button" data-announcement="${i}">${newsDate(item) ? `<small>${esc(newsDate(item))}</small>` : ''}<span>${esc(item.title)}</span></button></li>`).join('')}</ul>`) : '',
            featured.length ? node('l', 'Base pair 03 · Events', esc(h.featuredTitle || 'Events'), `<div class="gv-hx-posters">${featured.map(e => {
                const pic = text(e.poster) ? cloudImg(e.poster, 'w_360') : window.GV.cardImage(e);
                const info = seats?.[e.portalId || e.name];
                return `<a href="${esc(eventHref(e))}"><span>${pic ? `<img src="${esc(pic)}" alt="" loading="lazy">` : ''}</span><b>${esc(text(e.name))}</b><small>${info ? (info.full ? 'Seats full' : `${esc(String(info.seatsLeft))} seats left`) : esc(text(e.eligibility))}</small></a>`;
            }).join('')}</div><a class="gv-hx-link" href="events.html">${esc(h.eventsLink || 'View all events')} →</a>`) : '',
            speakers.length ? node('r', 'Base pair 04 · Speakers', 'The minds on stage', `<div class="gv-hx-speakers">${speakers.map((sp, i) => `<a href="${esc(speakerHref(slugs[i]))}" title="${esc(sp.name)}">${sp.img ? `<img src="${esc(cloudImg(img(sp.img), 'w_300'))}" alt="${esc(sp.name)}" loading="lazy">` : `<b>${esc(sp.name)}</b>`}</a>`).join('')}</div><a class="gv-hx-link" href="speakers.html">Meet all speakers →</a>`) : '',
            dates.length ? node('l', 'Base pair 05 · When', 'Mark the dates', `<ol class="gv-hx-dates">${dates.map(dt => `<li><b>${esc(dt.day)} ${esc(dt.month)}</b><span>${esc(dt.label)}${text(dt.description) ? ` · ${esc(dt.description)}` : ''}</span></li>`).join('')}</ol><a class="gv-hx-button" href="${esc(REGISTRATION_URL)}">${register} ${icon('ArrowUpRight', 17)}</a>`) : ''
        ].filter(Boolean);
        const helix = `
            <section class="gv-helix">
                <svg class="gv-helix-svg" aria-hidden="true"></svg>
                ${helixNodes.join('')}
            </section>`;

        const voicesStrip = voices.length ? `
            <section class="gv-home-voices">
                <p class="gv-hx-kicker">${esc(data.testimonials?.title || 'Voices')} · <a href="feedback.html">${esc(h.feedbackLink || 'View all feedback')} →</a></p>
                <div class="gv-lanes"><div class="gv-lane" style="--dur:${Math.max(40, Math.round(voices.reduce((a, v) => a + text(v.quote).length, 0) / 9))}s">
                    <div class="gv-lane-track">${[0, 1].map(copy => voices.map(item => `<figure class="gv-lane-item"${copy ? ' aria-hidden="true"' : ''}><blockquote>${esc(text(item.quote))}</blockquote><figcaption>${text(item.name) ? `<b>${esc(text(item.name))}</b>` : ''}${text(item.institute) ? `<span>${esc(text(item.institute))}</span>` : ''}</figcaption></figure>`).join('')).join('')}</div>
                </div></div>
            </section>` : '';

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
            html: `<div class="gv-lab">${hero}${launch}${helix}${voicesStrip}</div>${sponsorSection}`,
            after(main) {
                wireLens(main);
                if (hasCountdown) wireClock(main, h.countdownDate);
                wireHelix(main);
                wireSponsorTiles(main);
                main.querySelectorAll('[data-announcement]').forEach(button =>
                    button.addEventListener('click', () => openAnnouncement(announcements[Number(button.dataset.announcement)])));
                const io = 'IntersectionObserver' in window ? new IntersectionObserver(entries => entries.forEach(en => {
                    if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
                }), { threshold: .2 }) : null;
                main.querySelectorAll('.gv-launch, .gv-hx-node').forEach(el => io ? io.observe(el) : el.classList.add('is-in'));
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
