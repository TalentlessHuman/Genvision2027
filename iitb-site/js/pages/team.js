/*
 * Team page as a night sky: every member is a star, every team a constellation.
 * Overall Coordinators are the golden guiding stars; Managers shine brighter than Coordinators.
 * Stars near the pointer (or, on touch screens, near the middle of the screen) turn into glowing photos with the
 * person's name; further away they are plain stars again. Hover or tap one for the full portrait and role.
 */
(function () {
    'use strict';
    const { esc, img, cloudImg, D } = window.GV;

    function teamGroups(data) {
        const people = (data.team.items || []).filter(person => person.name && person.name !== 'Name');
        const rankOf = person => { const n = parseFloat(person.order); return Number.isFinite(n) ? n : Infinity; };
        const byTeam = (a, b) => (D.teamRank(a.role) - D.teamRank(b.role)) || (rankOf(a) - rankOf(b) || 0) || b.name.trim().localeCompare(a.name.trim(), undefined, { sensitivity: 'base' });
        const groups = new Map([['oc', { key: 'oc', title: 'Overall Coordinators', people: [] }]]);
        const add = (title, person, sub = '') => {
            const key = (sub ? 'event:' : '') + title.toLowerCase();
            if (!groups.has(key)) groups.set(key, { key, title, sub, people: [] });
            if (!groups.get(key).people.includes(person)) groups.get(key).people.push(person);
        };
        const teamName = person => D.teamOf(person.role).split(' · ')[0].trim();
        const singleTeams = new Set(people.map(teamName).filter(name => name && !name.includes('/')).map(name => name.toLowerCase()));
        // each event's team is its own constellation: "Manager · Events · Quiz" joins "Quiz"
        const eventOf = person => { const parts = D.teamOf(person.role).split(' · ').map(x => x.trim()); return /^events?$/i.test(parts[0]) && parts[1] ? parts[1] : ''; };
        for (const person of people) {
            if (D.teamRank(person.role) === 0) { groups.get('oc').people.push(person); continue; }
            const ev = eventOf(person);
            if (ev) { add(ev, person, 'Event'); continue; }
            const team = teamName(person);
            const parts = team ? team.split('/').map(name => name.trim()).filter(Boolean) : [];
            const names = parts.length > 1 && parts.every(name => singleTeams.has(name.toLowerCase())) ? parts : team ? [team] : [];
            if (!names.length) add('Team', person);
            names.forEach(name => add(name, person));
        }
        // after the Overall Coordinators: Technical team, then Finance, then the event teams, then the rest as listed
        const lead = key => key === 'oc' ? 0 : /tech/.test(key) ? 1 : /financ/.test(key) ? 2 : /^event/.test(key) ? 3 : 4;
        return [...groups.values()].filter(group => group.people.length).map((group, i) => ({ ...group, i, people: group.people.sort(byTeam) }))
            .sort((a, b) => lead(a.key) - lead(b.key) || a.i - b.i);
    }

    // seeded random, so each constellation keeps its shape between visits
    const rng = seed => { let a = 0; for (const ch of seed) a = (a * 31 + ch.charCodeAt(0)) | 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
    const TINTS = ['#ffd27a', '#ff9ab8', '#9ff3ff', '#b9a8ff', '#8ff0b8', '#ffc08a', '#9cc8ff', '#ffa8ec', '#e3f59a', '#ffb0a8', '#bff2a0', '#a8b8ff'];
    const roleLine = person => String(person.role || '').split(' · ').map(p => p.trim()).filter(Boolean).join(' · ');

    // Star positions (in % of the constellation's box) and the lines joining them (a minimum spanning tree).
    // Each star has a name label under it, so stars keep a label's width apart sideways or a label's height apart
    // up and down (planned for a constellation 300 px wide, the narrowest the page makes one; wider screens only add room).
    // Big teams also get a second, wider layout (at least 640 px) for when they span two columns.
    const GAP_X = 114, GAP_Y = 96;
    function layout(group, fieldH, boxW = 300, salt = '') {
        const R = rng(group.key + salt), n = group.people.length, pts = [];
        const room = (p, q) => Math.max(Math.abs(p[0] - q[0]) * boxW / 100 / GAP_X, Math.abs(p[1] - q[1]) * fieldH / 100 / GAP_Y);
        for (let i = 0; i < n; i++) {
            let best = null, bestRoom = -1;
            for (let tries = 0; tries < 2500; tries++) {
                const side = 48 / boxW * 100 + 1, p = i === 0 ? [50 + (R() - .5) * 16, 12 + R() * 20] : [side + R() * (100 - 2 * side), 4 + R() * 78];
                const r = pts.length ? Math.min(...pts.map(q => room(p, q))) : 9;
                if (r >= 1) { best = p; break; }
                if (r > bestRoom) { bestRoom = r; best = p; }
            }
            pts.push(best);
        }
        const inTree = [0], edges = [];
        while (inTree.length < n) {
            let pick = null, d = Infinity;
            for (const a of inTree) for (let b = 0; b < n; b++) if (!inTree.includes(b)) {
                const dd = Math.hypot(pts[a][0] - pts[b][0], pts[a][1] - pts[b][1]);
                if (dd < d) { d = dd; pick = [a, b]; }
            }
            edges.push(pick); inTree.push(pick[1]);
        }
        return { pts, edges };
    }

    window.GV.start(data => {
        const groups = teamGroups(data);
        const total = new Set(groups.flatMap(g => g.people)).size;
        const face = person => person.img ? (cloudImg(img(person.img), 'c_fill,g_face,w_260,h_260') || img(person.img)) : '';
        const thumb = person => person.img ? (cloudImg(img(person.img), 'c_fill,g_face,w_120,h_120') || img(person.img)) : '';

        const constellation = (g, gi) => {
            const n = g.people.length, tint = gi === 0 ? '#ffd27a' : TINTS[gi % TINTS.length];
            // lay the stars out in a generous box, then shrink the box to end just under the lowest name label,
            // so the constellation's title sits close to its stars
            const CAP = g.sub ? 52 : 34, GAP = 18;
            // how far each star's lit label reaches below its centre: photo, one or two lines of name, title line
            const reach = g.people.map(p => { const r = D.teamRank(p.role), lines = p.name.trim().length > 15 ? 2 : 1;
                return (r === 0 ? 34 : r === 1 ? 31 : 24) + lines * 13.5 + (r <= 1 ? 11 : 0); });
            const fit = (L, fieldH) => {
                const low = Math.max(...L.pts.map((q, i) => q[1] * fieldH / 100 + reach[i])), newH = Math.max(110, Math.ceil(low + GAP));
                return { edges: L.edges, pts: L.pts.map(q => [q[0], q[1] * fieldH / newH]), h: newH + CAP };
            };
            const n0 = g.key === 'oc' ? 320 : Math.round(Math.max(300, 130 + n * 66));
            const N = fit(layout(g, n0 - CAP), n0 - CAP), pts = N.pts, edges = N.edges, h = N.h;
            const wide = g.key !== 'oc' && n >= 10, hw0 = Math.round(Math.max(300, 150 + n * 34));
            const W = wide ? fit(layout(g, hw0 - CAP, 640, ':wide'), hw0 - CAP) : null, hw = W ? W.h : 0;
            const lines = (L, cls) => `<svg class="gv-const-lines${cls}" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${L.edges.map(([a, b]) => `<line x1="${L.pts[a][0].toFixed(1)}" y1="${L.pts[a][1].toFixed(1)}" x2="${L.pts[b][0].toFixed(1)}" y2="${L.pts[b][1].toFixed(1)}"/>`).join('')}</svg>`;
            return `
            <figure class="gv-const${g.key === 'oc' ? ' is-guiding' : ''}${wide ? ' is-wide' : ''}" style="--tint:${tint};--h:${h}px;--cap:${CAP}px${wide ? `;--hw:${hw}px` : ''}">
                <div class="gv-const-field">
                ${lines({ pts, edges }, wide ? ' for-narrow' : '')}${wide ? lines(W, ' for-wide') : ''}
                ${g.people.map((p, i) => {
                    const rank = D.teamRank(p.role), size = [28, 22, 10, 10][rank];
                    const below = pts[i][1] < 38; // near the top: open the portrait downwards
                    return `
                    <button type="button" class="gv-star r${rank}${below ? ' is-below' : ''}${pts[i][0] > 70 ? ' is-left' : pts[i][0] < 30 ? ' is-right' : ''}" style="--x:${pts[i][0].toFixed(1)}%;--y:${pts[i][1].toFixed(1)}%;${wide ? `--xw:${W.pts[i][0].toFixed(1)}%;--yw:${W.pts[i][1].toFixed(1)}%;` : ''}--s:${size}px;--d:${(i * .53 % 3).toFixed(2)}s" aria-label="${esc(p.name.trim())}, ${esc(roleLine(p))}">
                        <span class="gv-star-glyph" aria-hidden="true">${rank <= 1 ? '<i class="gv-star-halo"></i>' : ''}<i class="gv-star-core"></i>${rank <= 1 ? '<i class="gv-star-diag"></i>' : ''}</span>
                        ${rank <= 1 ? '<span class="gv-star-rays" aria-hidden="true"></span>' : ''}
                        <span class="gv-star-face" aria-hidden="true">${thumb(p) ? `<img src="${esc(thumb(p))}" alt="" loading="lazy">` : `<em>${esc(D.initials(p.name))}</em>`}</span>
                        <span class="gv-star-label" aria-hidden="true"><span class="gv-star-name">${esc(p.name.trim())}</span>${rank === 0 ? '<span class="gv-star-rank">Overall Coordinator</span>' : rank === 1 ? '<span class="gv-star-rank">Manager</span>' : ''}</span>
                        <span class="gv-star-card" aria-hidden="true">
                            ${face(p) ? `<img src="${esc(face(p))}" alt="" loading="lazy">` : `<em>${esc(D.initials(p.name))}</em>`}
                            <b>${esc(p.name.trim())}</b><small>${esc(roleLine(p) || g.title)}</small>
                        </span>
                    </button>`;
                }).join('')}
                </div>
                <figcaption><b>${esc(g.title)}</b>${g.sub ? `<small>${esc(g.sub)}</small>` : ''}</figcaption>
            </figure>`;
        };

        const html = `
            <section class="gv-sky">
                <canvas class="gv-sky-stars" aria-hidden="true"></canvas>
                <header class="gv-sky-head">
                    <h1>${esc(data.team.title || 'Our Team')}</h1>
                    <p class="gv-sky-hint">Move across the sky to light up the team</p>
                    <ul class="gv-sky-key" aria-label="Star key"><li class="k0"><i></i>Overall Coordinators</li><li class="k1"><i></i>Managers</li><li class="k2"><i></i>Coordinators</li></ul>
                </header>
                ${total ? `<div class="gv-sky-map">${groups.map(constellation).join('')}</div>`
                    : `<p class="gv-coming-soon">${esc(data.team.emptyText || 'Our coordinators will be announced soon. Stay tuned!')}</p>`}
            </section>`;

        return {
            html,
            title: data.team.title || 'Team',
            after(main) {
                // the background sky: thousands of faint stars and a soft band of the Milky Way
                const cv = main.querySelector('.gv-sky-stars'), sky = main.querySelector('.gv-sky');
                const paint = () => {
                    const w = sky.clientWidth, h = sky.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
                    cv.width = w * dpr; cv.height = h * dpr;
                    const g = cv.getContext('2d'); g.scale(dpr, dpr);
                    const R = rng('genvision-sky');
                    const band = g.createLinearGradient(0, h * .1, w, h * .7);
                    band.addColorStop(0, 'rgba(120,110,255,0)'); band.addColorStop(.45, 'rgba(150,140,255,.10)'); band.addColorStop(.55, 'rgba(120,200,255,.08)'); band.addColorStop(1, 'rgba(120,110,255,0)');
                    g.fillStyle = band; g.fillRect(0, 0, w, h);
                    const count = Math.round(w * h / 900);
                    for (let i = 0; i < count; i++) {
                        const x = R() * w, y = R() * h, r = Math.pow(R(), 4) * 1.6 + .25, a = .25 + R() * .6;
                        g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = `rgba(${220 + R() * 35 | 0},${225 + R() * 30 | 0},255,${a})`; g.fill();
                    }
                };
                paint();
                let t; window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(paint, 200); });
                // the light: stars within reach of the pointer (mouse) or of the middle of the screen (touch, or before
                // the mouse moves) show their photo and name; the effect fades smoothly towards the edge of the reach
                const stars = [...main.querySelectorAll('.gv-star')];
                const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
                const hint = main.querySelector('.gv-sky-hint');
                if (hint && !fine) hint.textContent = 'Scroll to light up the team · tap a photo for more';
                let spots = [], mouse = null, queued = false;
                const measure = () => { spots = stars.map(s => { const r = s.getBoundingClientRect(); return [r.left + r.width / 2 + scrollX, r.top + r.height / 2 + scrollY]; }); queue(); };
                const light = () => {
                    queued = false;
                    const band = !mouse, R = band ? Math.max(160, innerHeight * .3) : 290, mid = innerHeight * .5;
                    stars.forEach((s, i) => {
                        if (!spots[i]) return;
                        const x = spots[i][0] - scrollX, y = spots[i][1] - scrollY;
                        const d = band ? Math.abs(y - mid) : Math.hypot(x - mouse[0], y - mouse[1]);
                        const p = Math.max(0, Math.min(1, (R - d) / (R * .35)));
                        const v = p.toFixed(2);
                        if (s.style.getPropertyValue('--p') !== v) s.style.setProperty('--p', v);
                    });
                };
                const queue = () => { if (!queued) { queued = true; requestAnimationFrame(light); } };
                if (fine) {
                    window.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mouse = [e.clientX, e.clientY]; queue(); } }, { passive: true });
                    document.documentElement.addEventListener('mouseleave', () => { mouse = null; queue(); });
                }
                window.addEventListener('scroll', queue, { passive: true });
                window.addEventListener('resize', () => setTimeout(measure, 120));
                measure(); setTimeout(measure, 400);
                if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
                // touch: tapping a star shows its portrait; tapping elsewhere hides it
                main.querySelectorAll('.gv-star').forEach(s => s.addEventListener('click', e => {
                    e.stopPropagation();
                    main.querySelectorAll('.gv-star.is-on').forEach(o => o !== s && o.classList.remove('is-on'));
                    s.classList.toggle('is-on');
                }));
                main.addEventListener('click', () => main.querySelectorAll('.gv-star.is-on').forEach(o => o.classList.remove('is-on')));
            }
        };
    });
})();
