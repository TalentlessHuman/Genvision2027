/* Home page: microscope, launch countdown and DNA helix.
   1. Under the microscope: the top of the page is a field of nature's structures (honeycomb, cells, leaf veins,
      scales), soft and dim. A glowing lens follows the cursor (or finger) and magnifies what is under it,
      revealing the engineering each structure inspired. When nobody moves it, the lens drifts by itself.
   2. Launch sequence: a big flip-clock countdown and a checklist that ticks itself off from the live content.
   3. The helix: a double helix runs down the rest of the page and twists as you scroll; each rung carries a
      section (about, announcements, events, speakers, dates), and the rung you are reading glows.
   */
(function () {
    'use strict';
    const { esc, icon, img, cloudImg, eventHref, getJSON, openAnnouncement, REGISTRATION_URL, D, speakerSlugs, speakerHref } = window.GV;
    const text = v => String(v ?? '').trim();
    const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const publicEvents = data => data.events.items.filter(event =>
        event.active !== false &&
        (!D.starterEventDescriptions.has(event.name) || event.img || event.img2 || event.img3 || event.img4 || event.videoUrl ||
            D.starterEventDescriptions.get(event.name) !== event.desc));

    // A sponsor's bottle label takes the logo's own background colour (read from its corners),
    // so a logo on black sits on a black label instead of a black box on white.
    function wireSponsorTiles(main) {
        main.querySelectorAll('.gv-b3.is-sponsor').forEach(bottle => {
            const shown = bottle.querySelector('.b3-label img');
            if (!shown) return;
            const probe = new Image();
            probe.crossOrigin = 'anonymous';
            probe.onload = () => {
                try {
                    const canvas = document.createElement('canvas');
                    canvas.width = canvas.height = 16;
                    const ctx = canvas.getContext('2d', { willReadFrequently: true });
                    ctx.drawImage(probe, 0, 0, 16, 16);
                    const corners = [[0, 0], [15, 0], [0, 15], [15, 15]].map(([x, y]) => ctx.getImageData(x, y, 1, 1).data);
                    if (corners.some(c => c[3] < 230)) return; // transparent logo: keep the white label
                    const spread = Math.max(...[0, 1, 2].map(i => Math.max(...corners.map(c => c[i])) - Math.min(...corners.map(c => c[i]))));
                    if (spread > 40) return;
                    const avg = i => Math.round(corners.reduce((sum, c) => sum + c[i], 0) / 4);
                    const [r, g, b] = [avg(0), avg(1), avg(2)];
                    bottle.querySelectorAll('.b3-label').forEach(label => {
                        label.style.backgroundColor = `rgb(${r}, ${g}, ${b})`;
                        label.classList.toggle('is-dark', (r * 299 + g * 587 + b * 114) / 1000 < 128);
                    });
                } catch (e) { /* keep the white label */ }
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
    // Labels for the specimens; they sit in the lens layer only, so they can be read only under the lens.
    function labelSVG() {
        const lines = note => note.split(' ').reduce((acc, w) => { const last = acc[acc.length - 1]; if (last && (last + ' ' + w).length <= 24) acc[acc.length - 1] = last + ' ' + w; else acc.push(w); return acc; }, []);
        const out = SPECIMENS.map(sp => `<g class="sp-label" transform="translate(${sp.x} ${sp.y})"><circle r="5"/><text x="12" y="-8">${sp.label}</text><text class="sp-note" x="12" y="10">${lines('→ ' + sp.note).map((l, i) => `<tspan x="12" dy="${i ? 15 : 0}">${l}</tspan>`).join('')}</text></g>`).join('');
        return `<svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${out}</svg>`;
    }
    // Paint the slide once, then show it twice: sharp under the lens, blurred around it.
    // the loading screen in index.html stays up until the microscope slide is on screen
    function bootDone() {
        window.dispatchEvent(new Event('gv:home-painted'));
        const boot = document.getElementById('gv-boot');
        if (!boot || boot.classList.contains('is-focused')) return;
        // the logo snaps into sharp focus, then the page appears
        boot.classList.add('is-focused');
        const msg = boot.querySelector('.msg'); if (msg) msg.textContent = 'In focus';
        setTimeout(() => boot.classList.add('is-done'), 900);
    }
    function paintScope(main) {
        if (!window.GVArt || !main.querySelector('.gv-scope-lens canvas')) return bootDone();
        const small = window.innerWidth < 860;
        GVArt.fieldImage(small ? 1.1 : 1.5).then(img => {
            // look the canvases up now: the page may have re-rendered while painting
            const lens = main.querySelector('.gv-scope-lens canvas'), blur = main.querySelector('.gv-scope-blur canvas');
            if (!lens || lens.dataset.painted) return;
            lens.dataset.painted = '1';
            lens.width = img.width; lens.height = img.height;
            lens.getContext('2d').drawImage(img, 0, 0);
            blur.width = img.width / 2; blur.height = img.height / 2;
            blur.getContext('2d').drawImage(img, 0, 0, blur.width, blur.height);
            main.querySelector('.gv-scope').classList.add('is-painted');
            bootDone();
        }).catch(bootDone);
        GVArt.ambientURL().then(url => {
            const deep = main.querySelector('.gv-deep');
            if (!deep || deep.classList.contains('is-painted')) return;
            deep.style.backgroundImage = `url(${url})`;
            deep.classList.add('is-painted');
            if (reduced() || window.__gvDrift) return;
            window.__gvDrift = true;
            const drift = () => { const d = document.querySelector('.gv-deep'); if (d) d.style.backgroundPositionY = `${(-(window.scrollY || 0) * .25).toFixed(1)}px`; };
            drift(); window.addEventListener('scroll', () => requestAnimationFrame(drift), { passive: true });
        });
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
                const phone = w <= 860;
                // on phones the lens stays in the band above the heading
                const lr = phone ? 110 : 160, top = parseFloat(getComputedStyle(field).paddingTop) || h, maxY = phone ? Math.max(lr + 10, top - lr - 18) : h - 40;
                const stops = SPECIMENS.map(sp => [ox + (sp.x + 70) * sc, oy + (sp.y + 8) * sc]).filter(([px, py]) => px > w * (phone ? .1 : .42) && px < w - 40 && py > 40 && py < (phone ? h : maxY));
                const list = stops.length ? stops : [[w * .66, h * .45]];
                const k = Math.max(0, Math.floor((now - t0) / 3200)) % list.length;
                [tx, ty] = list[k];
                if (phone) { tx = Math.min(Math.max(tx, lr + 8), w - lr - 8); ty = Math.min(Math.max(ty, lr + 10), maxY); }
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
        x = tx = field.clientWidth * .66; y = ty = field.clientWidth <= 860 ? 130 : field.clientHeight * .45; set();
        if (reduced()) return;
        raf = requestAnimationFrame(loop);
        if ('IntersectionObserver' in window) new IntersectionObserver(([en]) => {
            cancelAnimationFrame(raf); if (en.isIntersecting) raf = requestAnimationFrame(loop);
        }).observe(field);
    }

    // ---------- 2. Launch countdown (flip clock) ----------
    function flipClock() {
        const unit = label => `<div class="gv-flip-unit"><div class="gv-flip" data-part="${label}" data-v="00">${flapHTML('00', '00', false)}</div><small>${label}</small></div>`;
        return `<div class="gv-flipclock">${unit('Days')}${unit('Hours')}${unit('Minutes')}${unit('Seconds')}</div>`;
    }
    // a split-flap card: the new number shows on the upper half, the old one on the lower half,
    // while the old upper flap falls and the new lower flap swings down onto it
    function flapHTML(now, old, moving) {
        const half = (cls, v) => `<span class="fh ${cls}"><b>${v}</b></span>`;
        return moving ? half('t', now) + half('d', old) + half('ft', old).replace('fh ft', 'fh t ft') + half('fd', now).replace('fh fd', 'fh d fd')
            : half('t', now) + half('d', now);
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
                const box = el.querySelector(`[data-part="${label}"]`), v = pad(value), old = box.dataset.v;
                if (old === v) continue;
                box.dataset.v = v;
                box.innerHTML = flapHTML(v, old, !reduced());
                clearTimeout(box._t);
                box._t = setTimeout(() => { if (box.dataset.v === v) box.innerHTML = flapHTML(v, v, false); }, 650);
            }
        };
        tick();
        setInterval(tick, 1000);
    }

    // ---------- 3. The helix ----------
    function wireHelix(main) {
        const wrap = main.querySelector('.gv-helix');
        const col = wrap?.querySelector('.gv-helix-col'), cv = col?.querySelector('canvas');
        if (!cv || !window.GVArt) return;
        const nodes = [...wrap.querySelectorAll('.gv-hx-node')];
        let raf = 0;
        const draw = () => {
            raf = 0;
            const cb = col.getBoundingClientRect(), vh = window.innerHeight;
            if (cb.bottom < -50 || cb.top > vh + 50) return;
            // keep the canvas in view while the section scrolls past
            const top = Math.max(0, Math.min(-cb.top, col.clientHeight - vh));
            cv.style.transform = `translateY(${top}px)`;
            const phase = reduced() ? 0 : (window.scrollY || 0) / 160;
            // a section opens while it is near the middle of the screen; the helix unwinds there
            // only the one section nearest the middle of the screen is open; the rest of the helix stays zipped
            let moving = false, current = null, bestD = Infinity;
            nodes.forEach(n => {
                const b = n.getBoundingClientRect();
                if (b.bottom < vh * .15 || b.top > vh * .85) return; // off screen (or nearly): stays closed
                const line = vh * .45, d = b.top <= line && b.bottom >= line ? 0 : Math.min(Math.abs(b.top - line), Math.abs(b.bottom - line)); // the section crossing the reading line wins
                if (d < bestD) { bestD = d; current = n; }
            });
            const zones = nodes.map(n => {
                const want = reduced() || n === current ? 1 : 0;
                n.classList.toggle('is-open', want === 1);
                n._k = n._k ?? 0; n._k += (want - n._k) * .12;
                if (Math.abs(want - n._k) > .01) moving = true; else n._k = want;
                const card = n.querySelector('.gv-hx-card');
                return { y: n.offsetTop + Math.min(card.offsetHeight, 260) / 2, k: n._k };
            }).filter(z => z.k > .01);
            GVArt.drawHelix(cv, top, col.clientHeight, phase, zones);
            if (moving) queue();
        };
        const queue = () => { if (!raf) raf = requestAnimationFrame(draw); };
        window.addEventListener('scroll', queue, { passive: true });
        window.addEventListener('resize', queue);
        if ('ResizeObserver' in window) new ResizeObserver(queue).observe(wrap);
        draw();
    }

    // a black steel binder clip with folded silver wire handles
    const CLIP = `<svg class="gv-lb-clip" viewBox="0 0 60 44" aria-hidden="true">
        <defs><linearGradient id="gvClipBody" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a4f57"/><stop offset=".18" stop-color="#202328"/><stop offset=".55" stop-color="#0c0d10"/><stop offset="1" stop-color="#2a2e34"/></linearGradient>
        <linearGradient id="gvClipWire" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8d949c"/><stop offset=".35" stop-color="#f7f9fb"/><stop offset=".6" stop-color="#a7aeb6"/><stop offset="1" stop-color="#6c737b"/></linearGradient></defs>
        <path d="M16 20 L12 4 Q12 1 15 1 L22 1 Q24 1 24 4 L23 20" fill="none" stroke="url(#gvClipWire)" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M44 20 L48 4 Q48 1 45 1 L38 1 Q36 1 36 4 L37 20" fill="none" stroke="url(#gvClipWire)" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M8 22 Q8 18 12 18 L48 18 Q52 18 52 22 L56 40 Q56 43 52 43 L8 43 Q4 43 4 40 Z" fill="url(#gvClipBody)"/>
        <path d="M10 20.5 L50 20.5" stroke="rgba(255,255,255,.35)" stroke-width="1"/>
        <path d="M6.5 39 L53.5 39" stroke="rgba(255,255,255,.12)" stroke-width="1"/>
        <circle cx="15.5" cy="21" r="2.2" fill="#0a0b0d" stroke="#9aa1a8" stroke-width=".8"/><circle cx="44.5" cy="21" r="2.2" fill="#0a0b0d" stroke="#9aa1a8" stroke-width=".8"/>
    </svg>`;

    // lanyard hardware: crimp end, split ring, lobster clip and a clear vinyl strap that goes through the card's slot
    // The whole lanyard is one drawing (woven straps, crimp, ring, lobster clip, clear vinyl strap), so no part can
    // come apart when the card swings or lifts. 1 unit = 1 px; the bottom lines up with the card's slot.
    const LANYARD_CLIP = `<svg class="gv-idc-clip" viewBox="0 0 60 104" aria-hidden="true">
        <defs>
            <linearGradient id="gvMetal" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7d848c"/><stop offset=".35" stop-color="#f4f6f8"/><stop offset=".55" stop-color="#b9c0c7"/><stop offset="1" stop-color="#5f666e"/></linearGradient>
            <linearGradient id="gvVinyl" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="rgba(200,225,240,.55)"/><stop offset=".3" stop-color="rgba(255,255,255,.85)"/><stop offset="1" stop-color="rgba(170,200,220,.55)"/></linearGradient>
            <pattern id="gvWeave" width="2" height="3" patternUnits="userSpaceOnUse"><rect width="2" height="3" fill="#12839f"/><rect width="1" height="3" fill="#0f7590"/><rect y="0" width="2" height="1" fill="rgba(255,255,255,.12)"/></pattern>
            <linearGradient id="gvStrapShade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="rgba(0,0,0,.35)"/><stop offset=".5" stop-color="rgba(255,255,255,.12)"/><stop offset="1" stop-color="rgba(0,0,0,.35)"/></linearGradient>
        </defs>
        <g>
            <path d="M0 0 H13 L32 46 H23 Z" fill="url(#gvWeave)"/><path d="M0 0 H13 L32 46 H23 Z" fill="url(#gvStrapShade)"/>
            <text transform="translate(15.5 22) rotate(67.5)" text-anchor="middle" dominant-baseline="middle" font-family="Oswald, sans-serif" font-weight="700" font-size="5.2" letter-spacing="1" fill="rgba(255,255,255,.88)">GENVISION</text>
            <path d="M60 0 H47 L28 46 H37 Z" fill="url(#gvWeave)"/><path d="M60 0 H47 L28 46 H37 Z" fill="url(#gvStrapShade)"/>
            <text transform="translate(44.5 22) rotate(-67.5)" text-anchor="middle" dominant-baseline="middle" font-family="Oswald, sans-serif" font-weight="700" font-size="5.2" letter-spacing="1" fill="rgba(255,255,255,.88)">GENVISION</text>
        </g>
        <g transform="translate(10 44)">
            <rect x="12" y="0" width="16" height="9" rx="2" fill="url(#gvMetal)"/><rect x="12" y="3.5" width="16" height="1" fill="rgba(0,0,0,.25)"/>
            <circle cx="20" cy="13" r="4.5" fill="none" stroke="url(#gvMetal)" stroke-width="2"/>
            <path d="M16.5 17.5 h7 v5 q0 2 -2 2 h-3 q-2 0 -2 -2 z" fill="url(#gvMetal)"/>
            <path d="M15 37 q0 -3 3 -3 h4 q3 0 3 3 v20 h-10 z" fill="url(#gvVinyl)" stroke="rgba(255,255,255,.8)" stroke-width=".7"/>
            <rect x="16.4" y="36" width="1.6" height="20" rx=".8" fill="rgba(255,255,255,.75)"/>
            <circle cx="20" cy="45" r="2.4" fill="url(#gvMetal)" stroke="rgba(0,0,0,.3)" stroke-width=".4"/>
            <path d="M20 24 q-7 1.5 -7 8.5 q0 6.5 7 7.5 q6 -1 7 -6 l-2.6 -.8 q-.9 3.4 -4.4 3.6 q-4.4 -.8 -4.4 -4.3 q0 -5.2 4.4 -6 z" fill="url(#gvMetal)" stroke="rgba(0,0,0,.28)" stroke-width=".5"/>
            <rect x="3" y="53" width="34" height="6" rx="3" fill="#0a1528"/>
            <path d="M15 53.6 h10 v2.4 h-10 z" fill="url(#gvVinyl)" opacity=".9"/>
        </g>
    </svg>`;

    // ---------- 3D: instruments rest at an angle, lean toward the cursor, and rock gently with scroll ----------
    function wire3D(main) {
        const items = [...main.querySelectorAll('.gv-inst > .gv-uv, .gv-inst > .gv-nb, .gv-inst > .gv-lb, .gv-inst > .gv-pcr')]; // speaker cards tilt one by one (wireCards)
        if (!items.length || reduced()) return;
        const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
        const state = new Map(items.map(el => [el, { px: 0, py: 0 }]));
        const apply = el => {
            const st = state.get(el), b = el.getBoundingClientRect(), vh = window.innerHeight;
            const ry0 = parseFloat(getComputedStyle(el).getPropertyValue('--ry0')) || 0;
            const scroll = Math.max(-1, Math.min(1, ((b.top + b.height / 2) - vh / 2) / vh)); // -1 above centre .. 1 below
            el.style.setProperty('--rx', `${(fine ? 7 + scroll * 6 - st.py * 9 : 5 + scroll * 4).toFixed(2)}deg`);
            el.style.setProperty('--ry', `${(fine ? ry0 * .6 + st.px * 12 : 0).toFixed(2)}deg`);
        };
        let raf = 0;
        const all = () => { raf = 0; items.forEach(apply); };
        if (!fine) { phoneMotion(main, items); return; }
        window.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(all); }, { passive: true });
        all();
        items.forEach(el => {
            const card = el.closest('.gv-hx-node') || el;
            card.addEventListener('pointermove', e => {
                const b = el.getBoundingClientRect(), st = state.get(el);
                st.px = Math.max(-1, Math.min(1, (e.clientX - b.left) / b.width * 2 - 1));
                st.py = Math.max(-1, Math.min(1, (e.clientY - b.top) / b.height * 2 - 1));
                apply(el);
            });
            card.addEventListener('pointerleave', () => { const st = state.get(el); st.px = st.py = 0; apply(el); });
        });
    }

    // Phones have no cursor, so the 3D pieces follow the phone itself: tilt the phone and the instruments and
    // speaker cards turn with it (Android, and iPhones where motion access is on); otherwise they sway gently on
    // their own and lean as they scroll past, so they never sit flat.
    function phoneMotion(main, items) {
        const cards = [...main.querySelectorAll('.gv-idc')];
        const m = { x: 0, y: 0, gyro: false, base: null };
        window.addEventListener('deviceorientation', e => {
            if (e.beta == null || e.gamma == null) return;
            if (!m.base) m.base = { b: e.beta, g: e.gamma };
            m.base.b += (e.beta - m.base.b) * .01; m.base.g += (e.gamma - m.base.g) * .01; // drifts back to "level"
            m.x = Math.max(-1, Math.min(1, (e.gamma - m.base.g) / 18));
            m.y = Math.max(-1, Math.min(1, (e.beta - m.base.b) / 18));
            m.gyro = true;
        }, { passive: true });
        cards.forEach(c => c.classList.add('is-tilt'));
        items.forEach(el => el.classList.add('is-tilt'));
        const t0 = performance.now(), vh = () => window.innerHeight;
        let sx = 0, sy = 0;
        const loop = now => {
            const t = (now - t0) / 1000;
            sx += (m.x - sx) * .12; sy += (m.y - sy) * .12; // smooth the sensor
            items.forEach((el, i) => {
                const b = el.getBoundingClientRect();
                if (b.bottom < -50 || b.top > vh() + 50) return;
                const scroll = Math.max(-1, Math.min(1, ((b.top + b.height / 2) - vh() / 2) / vh()));
                const rx = 6 + scroll * 9 + (m.gyro ? sy * 10 : Math.sin(t * .7 + i * 1.3) * 3.5);
                const ry = m.gyro ? sx * 16 : Math.sin(t * .5 + i * 2.1) * 9 + scroll * 4;
                el.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
                el.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
            });
            cards.forEach((c, i) => {
                const ty = m.gyro ? sx * 24 + Math.sin(t * .9 + i) * 4 : Math.sin(t * .9 + i * 1.7) * 16;
                const tx = m.gyro ? -sy * 12 : Math.cos(t * .7 + i * 1.3) * 6;
                c.style.setProperty('--ty', `${ty.toFixed(1)}deg`);
                c.style.setProperty('--tx', `${tx.toFixed(1)}deg`);
                c.style.setProperty('--tz', `${(Math.sin(t * .9 + i * 1.7) * 1.6).toFixed(2)}deg`);
            });
            if (document.body.contains(main)) requestAnimationFrame(loop);
        };
        requestAnimationFrame(loop);
    }

    // ---------- Sponsor shelf: bottles built as real 3D glass cylinders ----------
    // The body is a ring of N thin faces (a faceted cylinder); the label is cut into strips over the
    // front faces, so it wraps round the glass and turns with the bottle. Neck and cap are smaller rings.
    const ring = (n, cls, inner = () => '') => Array.from({ length: n }, (_, k) => `<i class="b3-f ${cls}" style="--k:${k}">${inner(k)}</i>`).join('');
    function bottle3d({ label, glass, liquid, cls, name = '', url = '', hidden = false, data = {} }) {
        const N = 24, LABEL = 3; // label covers faces -3..3 (105° of the round)
        const strip = k => {
            const j = k > N / 2 ? k - N : k; // -11..12, 0 faces front
            return Math.abs(j) <= LABEL ? `<span class="b3-label${cls.includes('sponsor') ? ' is-sponsor' : ''}" style="--j:${j + LABEL}"><span class="b3-label-in">${label}</span></span>` : '';
        };
        const body = `<span class="b3-body">${ring(N, 'b3-glass', strip)}<i class="b3-disc b3-top"></i><i class="b3-disc b3-liq"></i><i class="b3-disc b3-base"></i></span>`;
        const neck = `<span class="b3-neck">${ring(12, 'b3-neckf')}</span>`;
        const cap = `<span class="b3-cap">${ring(16, 'b3-capf')}<i class="b3-disc b3-captop"></i></span>`;
        const inner = `<span class="b3" aria-hidden="true">${cap}${neck}${body}</span><i class="b3-shine" aria-hidden="true"></i><i class="b3-shadow" aria-hidden="true"></i>${name ? `<span class="gv-sr">${esc(name)}</span>` : ''}`;
        const attrs = Object.entries({ glass, liquid, ...data }).map(([k, v]) => ` data-${k}="${esc(String(v ?? ''))}"`).join('');
        return `<li class="gv-b3 ${cls} is-${glass}" style="--liquid:${liquid}"${attrs}${hidden ? ' aria-hidden="true"' : ''}>${url ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${inner}</a>` : inner}</li>`;
    }
    // bottles turn slowly on their own; the one under the cursor turns its label to you
    function wireBottles(main) {
        const row = main.querySelector('.gv-shelf-row');
        if (!row || reduced()) return;
        const bottles = [...row.querySelectorAll('.gv-b3')];
        const t0 = performance.now();
        let hover = null, mx = 0, raf = 0, visible = true;
        bottles.forEach((b, i) => { b._a = 0; b._p = i * 1.7; });
        row.addEventListener('pointermove', e => {
            hover = e.target.closest('.gv-b3');
            if (hover) { const r = hover.getBoundingClientRect(); mx = (e.clientX - r.left) / r.width * 2 - 1; }
        });
        row.addEventListener('pointerleave', () => { hover = null; });
        const loop = now => {
            const t = (now - t0) / 1000;
            bottles.forEach(b => {
                const want = b === hover ? mx * 25 : Math.sin(t * .45 + b._p) * 38;
                b._a += (want - b._a) * (b === hover ? .15 : .05);
                b.style.setProperty('--spin', `${b._a.toFixed(2)}deg`);
            });
            raf = visible ? requestAnimationFrame(loop) : 0;
        };
        raf = requestAnimationFrame(loop);
        if ('IntersectionObserver' in window) new IntersectionObserver(([en]) => {
            visible = en.isIntersecting; if (visible && !raf) raf = requestAnimationFrame(loop);
        }).observe(row);
    }

    // each speaker card is its own 3D object: it swings on its lanyard and, under the cursor, turns toward it
    function wireCards(main) {
        if (reduced() || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
        main.querySelectorAll('.gv-idc').forEach(card => {
            card.addEventListener('pointermove', e => {
                const b = card.getBoundingClientRect();
                const x = Math.max(-1, Math.min(1, (e.clientX - b.left) / b.width * 2 - 1)), y = Math.max(-1, Math.min(1, (e.clientY - b.top) / b.height * 2 - 1));
                card.style.setProperty('--ty', `${(x * 18).toFixed(1)}deg`);
                card.style.setProperty('--tx', `${(-y * 10).toFixed(1)}deg`);
            });
            card.addEventListener('pointerleave', () => { card.style.removeProperty('--ty'); card.style.removeProperty('--tx'); });
        });
    }

    // a copy of the source flies out of the screen toward the viewer, then the page at href opens
    function flyOut(href, source, opts = {}) {
        const r = source.getBoundingClientRect();
        const stage = document.createElement('div');
        stage.className = 'gv-popout';
        stage.innerHTML = '<i class="gv-popout-dim"></i>';
        // the copy rides in a plain wrapper, so no page style on the card or poster can hold it still
        const copy = source.cloneNode(true);
        if (opts.strip) copy.querySelectorAll(opts.strip).forEach(n => n.remove());
        const clone = document.createElement('div');
        clone.className = 'gv-popout-item';
        Object.assign(clone.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, borderRadius: getComputedStyle(source).borderRadius });
        clone.appendChild(copy);
        stage.appendChild(clone);
        document.body.appendChild(stage);
        source.style.visibility = 'hidden';
        if (opts.hideAlso) opts.hideAlso.style.visibility = 'hidden';
        const vw = window.innerWidth, vh = window.innerHeight;
        const dx = vw / 2 - (r.left + r.width / 2), dy = vh / 2 - (r.top + r.height / 2);
        const fit = Math.min(vw * .7 / r.width, vh * .78 / r.height); // size when it faces you in the middle of the screen
        const tilt = opts.tilt || 0;
        clone.animate([
            { transform: `translate3d(0, 0, 0) rotateZ(${tilt}deg) rotateX(0deg) scale(1)`, boxShadow: '0 10px 20px rgba(0,0,0,.4)' },
            { offset: .18, transform: `translate3d(${dx * .08}px, ${dy * .08 - 18}px, 60px) rotateZ(${tilt * .5}deg) rotateX(14deg) scale(1.04)`, boxShadow: '0 30px 40px rgba(0,0,0,.5)' },
            { offset: .55, transform: `translate3d(${dx}px, ${dy}px, 120px) rotateZ(0deg) rotateX(0deg) scale(${fit})`, boxShadow: '0 60px 90px rgba(0,0,0,.6)' },
            { offset: .72, transform: `translate3d(${dx}px, ${dy}px, 160px) rotateX(-4deg) scale(${fit * 1.04})`, boxShadow: '0 70px 100px rgba(0,0,0,.6)', opacity: 1 },
            { transform: `translate3d(${dx}px, ${dy}px, 900px) rotateX(0deg) scale(${fit * 1.25})`, boxShadow: '0 90px 120px rgba(0,0,0,0)', opacity: 0 }
        ], { duration: 1150, easing: 'cubic-bezier(.55,.05,.25,1)', fill: 'forwards' });
        stage.querySelector('.gv-popout-dim').animate([{ opacity: 0 }, { opacity: 1, offset: .5 }, { opacity: 1 }], { duration: 1150, fill: 'forwards' });
        if (opts.back) { // coming back: the card flies back into its place
            window.GV.navReverse(stage).then(() => { stage.remove(); source.style.visibility = ''; if (opts.hideAlso) opts.hideAlso.style.visibility = ''; opts.onBack?.(); });
            return;
        }
        window.GV.markBack('popout', { href, kind: opts.kind || '' });
        setTimeout(() => { window.location.href = href; }, 1080);
    }

    // ---------- "View all feedback": the quote carousel speeds up to a blur and the screen zooms into it ----------
    function wireFeedbackBoard(main) {
        const link = main.querySelector('.gv-home-voices .gv-hx-kicker a');
        const sec = main.querySelector('.gv-home-voices'), lanes = sec?.querySelector('.gv-lanes'), track = sec?.querySelector('.gv-lane-track');
        if (!link || !lanes || !track || reduced()) return;
        // horizontal motion blur, made stronger as the carousel speeds up
        if (!document.getElementById('gvWarpBlur')) document.body.insertAdjacentHTML('beforeend',
            '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="gvWarpBlur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="0 0"/></filter></svg>');
        const blur = document.querySelector('#gvWarpBlur feGaussianBlur');
        link.addEventListener('click', e => {
            if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !Element.prototype.animate) return;
            e.preventDefault();
            const anims = track.getAnimations();
            // phones: no SVG blur filter and a shorter zoom (both are heavy on mobile GPUs and made it stutter)
            const lite = window.matchMedia('(max-width: 860px), (pointer: coarse)').matches;
            sec.classList.toggle('is-lite', lite);
            document.documentElement.classList.add('gv-warping');
            sec.classList.add('is-warp');
            const RAMP = 2400, clock = sec.animate([{}, {}], { duration: RAMP, fill: 'forwards' }); // drives the speed-up
            const step = () => {
                const p = Math.max(0, Math.min(1, (Number(clock.currentTime) || 0) / RAMP));
                anims.forEach(a => { a.playbackRate = 1 + 46 * Math.pow(p, 3); }); // gentle at first, then faster and faster
                if (!lite) blur.setAttribute('stdDeviation', `${(Math.pow(p, 3) * 26).toFixed(1)} 0`);
                sec.style.setProperty('--warp', p.toFixed(3));
                if (sec.classList.contains('is-warp')) requestAnimationFrame(step);
            };
            requestAnimationFrame(step);
            // zoom into the middle of the carousel
            // the whole page zooms, like a camera pushing into the carousel
            const lr = lanes.getBoundingClientRect(), mr = main.getBoundingClientRect();
            main.style.transformOrigin = `${lr.left + lr.width / 2 - mr.left}px ${lr.top + lr.height / 2 - mr.top}px`;
            main.animate(lite
                ? [{ transform: 'scale(1)' }, { transform: 'scale(1.08)', offset: .5 }, { transform: 'scale(1.4)', offset: .78 }, { transform: 'scale(3.2)' }]
                : [{ transform: 'scale(1)' }, { transform: 'scale(1.12)', offset: .45 }, { transform: 'scale(1.6)', offset: .72 }, { transform: 'scale(14)' }],
                { duration: 2300, delay: 500, easing: 'cubic-bezier(.5,0,.8,.3)', fill: 'forwards' });
            const flash = document.createElement('div');
            flash.className = 'gv-warp-flash';
            document.body.appendChild(flash);
            flash.animate([{ opacity: 0 }, { opacity: 0, offset: lite ? .66 : .72 }, { opacity: 1 }], { duration: 2800, easing: 'ease-in', fill: 'forwards' });
            window.GV.markBack('warp', { href: link.href });
            setTimeout(() => { window.location.href = link.href; }, 2850);
        });
        // Back button: out of the white, the page pulls back out of the carousel, which slows down again
        window.GV.backHandlers.warp = entry => {
            const m = document.querySelector('main'), lanesNow = m?.querySelector('.gv-home-voices .gv-lanes');
            if (!m || !lanesNow) return;
            window.scrollTo(0, entry.scroll || 0);
            requestAnimationFrame(() => {
                const lite = window.matchMedia('(max-width: 860px), (pointer: coarse)').matches;
                const lr = lanesNow.getBoundingClientRect(), mr = m.getBoundingClientRect();
                m.style.transformOrigin = `${lr.left + lr.width / 2 - mr.left}px ${lr.top + lr.height / 2 - mr.top}px`;
                const flash = document.createElement('div');
                flash.className = 'gv-warp-flash';
                document.body.appendChild(flash);
                flash.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 650, easing: 'ease-out', fill: 'forwards' }).onfinish = () => flash.remove();
                const z = m.animate(lite
                    ? [{ transform: 'scale(3.2)' }, { transform: 'scale(1.4)', offset: .3 }, { transform: 'scale(1.08)', offset: .6 }, { transform: 'scale(1)' }]
                    : [{ transform: 'scale(14)' }, { transform: 'scale(1.6)', offset: .3 }, { transform: 'scale(1.12)', offset: .6 }, { transform: 'scale(1)' }],
                    { duration: 1700, easing: 'cubic-bezier(.2,.7,.5,1)' });
                z.onfinish = () => { m.style.transformOrigin = ''; };
                // the carousel spins fast at first and settles back to its normal pace
                const trackNow = m.querySelector('.gv-home-voices .gv-lane-track'), anims = trackNow ? trackNow.getAnimations() : [];
                const t0 = performance.now(), slow = now => { const p = Math.min(1, (now - t0) / 1700); anims.forEach(a => { a.playbackRate = 1 + 30 * Math.pow(1 - p, 3); }); if (p < 1) requestAnimationFrame(slow); };
                requestAnimationFrame(slow);
            });
        };
        window.addEventListener('pageshow', ev => {
            if (!ev.persisted) return;
            document.documentElement.classList.remove('gv-warping');
            sec.classList.remove('is-warp', 'is-lite'); sec.style.removeProperty('--warp');
            sec.getAnimations().forEach(a => a.cancel());
            main.getAnimations().forEach(a => a.cancel());
            track.getAnimations().forEach(a => { a.playbackRate = 1; });
            blur.setAttribute('stdDeviation', '0 0');
            document.querySelectorAll('.gv-warp-flash').forEach(n => n.remove());
        });
    }

    // ---------- Click: the speaker card or event poster comes out of the screen, then the page opens ----------
    function wirePopOut(main) {
        if (reduced()) return;
        const go = (link, source, opts = {}) => e => {
            if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || link.target === '_blank') return;
            if (!source.getBoundingClientRect().width || !Element.prototype.animate) return;
            e.preventDefault();
            flyOut(link.href, source, opts);
        };
        const cardOpts = a => ({ strip: '.gv-idc-clip', tilt: 0, kind: 'card' });
        const filmOpts = a => ({ tilt: parseFloat(a.style.getPropertyValue('--r')) || 0, hideAlso: a.querySelector('.gv-lb-clip'), kind: 'film' });
        main.querySelectorAll('a.gv-idc').forEach(a => { const card = a.querySelector('.gv-idc-card'); if (card) a.addEventListener('click', go(a, card, cardOpts(a))); });
        main.querySelectorAll('a.gv-lb-film').forEach(a => { const sheet = a.querySelector('.gv-lb-sheet'); if (sheet) a.addEventListener('click', go(a, sheet, filmOpts(a))); });
        // Back button: the card, poster or notebook flies back into its place (and the notebook page turns back)
        window.GV.backHandlers.popout = entry => {
            const m = document.querySelector('main'), href = entry.data?.href;
            if (!m || !href) return;
            window.scrollTo(0, entry.scroll || 0);
            const same = a => a.href === href;
            requestAnimationFrame(() => {
                const card = [...m.querySelectorAll('a.gv-idc')].find(same), film = [...m.querySelectorAll('a.gv-lb-film')].find(same), nb = m.querySelector('.gv-nb'), more = nb?.querySelector('.gv-nb-link');
                if (card) flyOut(href, card.querySelector('.gv-idc-card'), { ...cardOpts(card), back: true });
                else if (film) flyOut(href, film.querySelector('.gv-lb-sheet'), { ...filmOpts(film), back: true });
                else if (nb && more && more.href === href) { nb.classList.add('is-turning'); flyOut(href, nb, { tilt: 0, back: true, onBack: () => nb.classList.remove('is-turning') }); }
            });
        };
        // About: "Read more" uses the site's About transition (the lab notebook opens), wired in common.js
        // coming back with the Back button: put everything back
        window.addEventListener('pageshow', ev => { if (!ev.persisted) return;
            document.querySelectorAll('.gv-popout').forEach(n => n.remove());
            main.querySelectorAll('.gv-idc-card, .gv-lb-sheet, .gv-lb-clip, .gv-nb').forEach(n => { n.style.visibility = ''; });
            main.querySelector('.gv-nb')?.classList.remove('is-turning');
        });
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

        // the theme, in three steps (words come from the tagline, e.g. "Observe. Mimic. Engineer.")
        const themeWords = (text(h.tagline) || 'Observe. Mimic. Engineer.').split(/[.·|]/).map(w => w.trim()).filter(Boolean).slice(0, 3);
        const themeLines = ['Look closely at how living things solve problems.', 'Borrow the designs that evolution has already tested.', 'Turn them into technology for human health.'];

        const hero = `
            <section class="gv-scope" aria-label="Genvision 2027">
                <div class="gv-scope-blur" aria-hidden="true"><canvas></canvas></div>
                <div class="gv-scope-lens" aria-hidden="true"><canvas></canvas>${labelSVG()}</div>
                <i class="gv-scope-ring" aria-hidden="true"></i>
                <div class="gv-scope-copy">
                    <p class="gv-scope-kicker">${esc(h.presenter)}</p>
                    <h1>${esc(h.title)} <em>${esc(h.year)}</em></h1>
                    ${h.tagline ? `<p class="gv-scope-theme">${esc(h.tagline)}</p>` : ''}
                    ${when ? `<p class="gv-scope-when"><span>${icon('CalendarDays', 17)} ${esc(when)}</span>${h.location ? `<span>${icon('MapPin', 17)} ${esc(h.location)}</span>` : ''}</p>` : ''}
                    <div class="gv-scope-actions">
                        <a class="gv-scope-button" href="${esc(REGISTRATION_URL)}">${register} ${icon('ArrowUpRight', 17)}</a>
                        <a class="gv-scope-link" href="schedule.html">${esc(data.navigation.schedule)} →</a>
                    </div>
                </div>
            </section>`;

        const launch = hasCountdown ? `
            <section class="gv-launch">
                <div class="gv-launch-inner is-solo">${flipClock()}</div>
            </section>` : '';

        // Each section is a lab instrument; the helix unzips to release it as it reaches the middle of the screen.
        const node = (side, section, cls, body) => `
            <div class="gv-hx-node is-${side}">
                <div class="gv-hx-card gv-inst ${cls}">
                    <h2 class="gv-sr">${esc(section)}</h2>
                    ${body}
                </div>
            </div>`;
        // About: a page of a lab notebook
        const notebook = () => `
            <div class="gv-nb-rings" aria-hidden="true">${'<i></i>'.repeat(7)}</div>
            <div class="gv-nb-block">
                <i class="gv-nb-cover" aria-hidden="true"></i>
                <i class="gv-nb-edge is-r" aria-hidden="true"></i><i class="gv-nb-edge is-b" aria-hidden="true"></i><i class="gv-nb-edge is-t" aria-hidden="true"></i>
                <div class="gv-nb-under" aria-hidden="true"><span>Our story continues…</span></div>
                <div class="gv-nb-page">
                    <div class="gv-nb-front">
                        ${D.splitParagraphs(h.aboutText).slice(0, 1).map(line => `<p>${esc(line)}</p>`).join('')}
                        <a class="gv-nb-link" href="about.html">${esc(h.aboutLink || 'Read more')} →</a>
                        <i class="gv-nb-curl" aria-hidden="true"></i>
                    </div>
                    <i class="gv-nb-pageback" aria-hidden="true"></i>
                </div>
            </div>`;
        // Announcements: bands in an agarose gel, on a UV transilluminator
        const gel = items => `
            <div class="gv-uv">
                <div class="gv-gel">
                    <span class="gv-gel-pole is-neg" aria-hidden="true">−</span>
                    <div class="gv-gel-ladder" aria-hidden="true"><i class="gv-gel-well"></i>${[14, 24, 33, 45, 58, 72, 86].map(t => `<b style="top:${t}%"></b>`).join('')}</div>
                    <ul class="gv-gel-lane"><li class="gv-gel-wellrow" aria-hidden="true"><i class="gv-gel-well"></i></li>${items.map((item, i) => `<li><button type="button" data-announcement="${i}" style="--k:${(1 - i / Math.max(4, items.length) * .6).toFixed(2)}"><i class="gv-gel-band" aria-hidden="true"></i><span class="gv-gel-text">${newsDate(item) ? `<small>${esc(newsDate(item))}</small>` : ''}<span>${esc(item.title)}</span></span></button></li>`).join('')}</ul>
                    <span class="gv-gel-pole is-pos" aria-hidden="true">+</span>
                </div>
            </div>`;
        // Events: posters clipped to a glowing lab light box
        const lightbox = list => `
            <div class="gv-lb">
                <div class="gv-lb-panel" style="--cols:${Math.min(list.length, 4) === 4 ? 2 : Math.min(list.length, 3)}">${list.slice(0, 4).map((e, i) => {
                    const pic = text(e.poster) ? cloudImg(e.poster, 'w_420') : window.GV.cardImage(e);
                    const info = seats?.[e.portalId || e.name];
                    return `<a class="gv-lb-film" href="${esc(eventHref(e))}" style="--r:${[-1.2, .8, -.5, 1.1][i % 4]}deg">${CLIP}<span class="gv-lb-sheet">${pic ? `<img src="${esc(pic)}" alt="${esc(text(e.name))}" loading="lazy">` : `<b>${esc(text(e.name))}</b>`}</span><em>${esc(text(e.name))}<small>${e.registrationClosed === true ? 'Registration closed' : info ? (info.full ? 'Seats full' : `${esc(String(info.seatsLeft))} seats left`) : esc(text(e.eligibility))}</small></em></a>`;
                }).join('')}</div>
                <i class="gv-lb-screw s1" aria-hidden="true"></i><i class="gv-lb-screw s2" aria-hidden="true"></i><i class="gv-lb-screw s3" aria-hidden="true"></i><i class="gv-lb-screw s4" aria-hidden="true"></i>
                <span class="gv-lb-plate" aria-hidden="true">LB-4 · 5000 K</span>
                <i class="gv-lb-switch" aria-hidden="true"><i></i></i>
            </div>
            <a class="gv-hx-link" href="events.html">${esc(h.eventsLink || 'View all events')} →</a>`;
        // Speakers: lab access badges hanging from lanyards
        const badges = list => `
            <div class="gv-badges">${list.map((sp, i) => {
                const words = text(sp.name).replace(/^(dr|prof|mr|ms|mrs)\.?\s+/i, '').split(/\s+/);
                const code = `SPK-${String(i + 1).padStart(2, '0')}${(words[0]?.[0] || '').toUpperCase()}${(words[words.length - 1]?.[0] || '').toUpperCase()}`;
                const day = (text(sp.talkDate).match(/Day\s*\d/i) || [''])[0].toUpperCase();
                return `<a class="gv-idc" href="${esc(speakerHref(slugs[i]))}" style="--d:${(i * .37 % 1.6).toFixed(2)}s">
                    <span class="gv-idc-card">
                        <span class="gv-idc-face">
                        <span class="gv-idc-head"><b>GENVISION</b><small>2027 · IIT BOMBAY</small></span>
                        <span class="gv-idc-role-tag">SPEAKER</span>
                        <span class="gv-idc-photo">${sp.img ? `<img src="${esc(cloudImg(img(sp.img), 'w_300'))}" alt="" loading="lazy">` : `<b>${esc((words[0]?.[0] || '') + (words[words.length - 1]?.[0] || ''))}</b>`}</span>
                        <b class="gv-idc-name">${esc(sp.name)}</b>
                        <span class="gv-idc-org">${esc(text(sp.role) || text(sp.org))}</span>
                        <span class="gv-idc-foot"><small>${code}${day ? ` · ${esc(day)}` : ''}</small></span>
                        <i class="gv-idc-holo" aria-hidden="true"></i>
                        </span>
                        ${LANYARD_CLIP}
                    </span>
                </a>`;
            }).join('')}</div>
            <a class="gv-hx-link" href="speakers.html">Meet all speakers →</a>`;
        // Dates: a PCR thermal cycler running the Genvision programme
        const steps = [['95 °C', 'Denature'], ['60 °C', 'Anneal'], ['72 °C', 'Extend']];
        const daysLeft = hasCountdown ? Math.max(0, Math.ceil((Date.parse(h.countdownDate) - Date.now()) / 864e5)) : null;
        const cycler = list => `
            <div class="gv-pcr">
                <div class="gv-pcr-screen">
                    <div class="gv-pcr-head"><span>GENVISION-27</span></div>
                    <ol>${list.map((dt, i) => `<li><b>${esc(dt.day)} ${esc(dt.month)}</b><span>${esc(dt.label)}${text(dt.description) ? ` · ${esc(dt.description)}` : ''}</span><em>${steps[i % 3][0]}<small>${steps[i % 3][1]}</small></em></li>`).join('')}</ol>
                </div>
                <div class="gv-pcr-keys"><i aria-hidden="true"></i><i aria-hidden="true"></i><a class="gv-pcr-run" href="${esc(REGISTRATION_URL)}">▶ ${register}</a></div>
            </div>`;
        const helixNodes = [
            announcements.length ? node('l', h.announcementsTitle || 'Announcements', 'gv-uvbox', gel(announcements)) : '',
            node('r', aboutTitle || 'About', 'gv-nb', notebook()),
            featured.length ? node('l', h.featuredTitle || 'Events', 'gv-lbbox', lightbox(featured)) : '',
            speakers.length ? node('r', 'Speakers', 'gv-badgebox', badges(speakers.slice(0, 3))) : '',
            dates.length ? node('l', 'Mark the dates', 'gv-pcrbox', cycler(dates)) : ''
        ].filter(Boolean);
        const helix = `
            <section class="gv-helix">
                <div class="gv-helix-col" aria-hidden="true"><canvas class="gv-helix-canvas"></canvas></div>
                ${helixNodes.join('')}
            </section>`;

        const voicesStrip = voices.length ? `
            <section class="gv-home-voices">
                <p class="gv-hx-kicker">${esc(data.testimonials?.title || 'Voices')} · <a href="feedback.html">${esc(h.feedbackLink || 'View all feedback')} →</a></p>
                <div class="gv-lanes"><div class="gv-lane" style="--dur:${Math.max(40, Math.round(voices.reduce((a, v) => a + text(v.quote).length, 0) / 9))}s">
                    <div class="gv-lane-track">${[0, 1].map(copy => voices.map(item => `<figure class="gv-lane-item"${copy ? ' aria-hidden="true"' : ''}><blockquote>${esc(text(item.quote))}</blockquote><figcaption>${text(item.name) ? `<b>${esc(text(item.name))}</b>` : ''}${text(item.institute) ? `<span>${esc(text(item.institute))}</span>` : ''}</figcaption></figure>`).join('')).join('')}</div>
                </div></div>
            </section>` : '';

        // sponsors as labelled reagent bottles on a lab shelf, between everyday reagents
        const fillers = [['PBS 1×', 'pH 7.4', 'clear', '#7fc8ff'], ['AGAR', 'Bacto · 500 g', 'amber', '#d9a441'], ['ETHANOL', '70% v/v', 'clear', '#bfe6ff'], ['TRIS-HCl', '1 M · pH 8.0', 'amber', '#c98a2f']];
        const fillerBottle = ([name, sub, glass, liquid], i) => bottle3d({ label: `<b>${name}</b><small>${sub}</small>`, glass, liquid, cls: `is-filler f${i}`, hidden: true, data: { kind: 'filler', name, sub } });
        // sponsor category (1, 2 or 3; never shown): 1 is the biggest bottle, in the middle; 2 and 3 get smaller toward the ends
        const sponsorCat = item => { const n = parseInt(String(item.category ?? '').replace(/[^0-9]/g, ''), 10) || ({ i: 1, ii: 2, iii: 3 })[String(item.category || '').trim().toLowerCase()]; return n >= 1 && n <= 3 ? n : 3; };
        const byCat = sponsors.map((item, i) => ({ item, i, cat: sponsorCat(item) })).sort((a, b) => a.cat - b.cat || a.i - b.i);
        const arranged = [];
        byCat.forEach((s, k) => (k % 2 ? arranged.unshift(s) : arranged.push(s)));
        const sponsorBottles = arranged.map(({ item, cat }) => {
            const logo = D.siteImage(item.logo);
            const label = `${logo ? `<img src="${esc(img(logo))}" alt="" loading="lazy">` : `<b>${esc(item.name)}</b>`}${item.tier?.trim() ? `<small>${esc(item.tier.trim())}</small>` : ''}`;
            return bottle3d({ label, glass: 'clear', liquid: '#5ce1e6', cls: `is-sponsor is-cat${cat}`, name: item.name || 'Sponsor', data: { kind: 'sponsor', name: item.name || '', tier: item.tier?.trim() || '', logo: logo ? img(logo) : '' }, url: /^https?:\/\//.test(item.url || '') ? item.url : '' });
        });
        const sponsorTiles = [fillerBottle(fillers[0], 0), fillerBottle(fillers[1], 1), ...sponsorBottles, fillerBottle(fillers[2], 2), fillerBottle(fillers[3], 3)].join('');
        const sponsorSection = `
            <section class="gv-shelf-sec" aria-labelledby="home-sponsors-title">
                <h2 id="home-sponsors-title">${esc(data.sponsors?.title || 'Our Sponsors')}</h2>
                ${data.sponsors?.sub ? `<p class="gv-shelf-sub">${esc(data.sponsors.sub)}</p>` : ''}
                ${sponsors.length ? `<div class="gv-shelf"><ul class="gv-shelf-row">${sponsorTiles}</ul><i class="gv-shelf-board" aria-hidden="true"></i></div>`
                    : `<p class="gv-shelf-sub">${esc(data.sponsors?.soonText || 'Our sponsors for Genvision 2027 will be announced soon.')}</p>`}
                <p class="gv-shelf-cta">Your label could be on the next bottle · <a href="contact.html">Sponsor Genvision →</a></p>
            </section>`;
        return {
            html: `<div class="gv-lab">${hero}<div class="gv-deep">${launch}${helix}${voicesStrip}</div></div>${sponsorSection}`,
            after(main) {
                paintScope(main);
                wireLens(main);
                if (hasCountdown) wireClock(main, h.countdownDate);
                wireHelix(main);
                wire3D(main);
                wireCards(main);
                wirePopOut(main);
                wireFeedbackBoard(main);
                wireSponsorTiles(main);
                wireBottles(main);
                // real 3D bottles (WebGL); the CSS bottles stay if WebGL or the 3D scripts are unavailable
                const shelf = main.querySelector('.gv-shelf');
                // started only when the shelf is close to the screen: setting up WebGL briefly freezes the page,
                // so it must not happen while the first screen is appearing
                if (shelf && !shelf.dataset.gl) {
                    shelf.dataset.gl = '1';
                    const mount = () => window.GV.loadScripts(['js/vendor/three.min.js', 'js/pages/shelf3d.js'])
                        .then(() => document.fonts.ready.then(() => { if (shelf.isConnected && window.GvShelf3d) window.GvShelf3d.mountShelf3D(shelf); }))
                        .catch(() => {});
                    const idle = window.requestIdleCallback || (f => setTimeout(f, 200));
                    if ('IntersectionObserver' in window) {
                        const io3 = new IntersectionObserver(es => { if (es.some(en => en.isIntersecting)) { io3.disconnect(); idle(mount, { timeout: 600 }); } }, { rootMargin: '900px 0px' });
                        io3.observe(shelf);
                    } else idle(mount, { timeout: 3000 });
                }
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
