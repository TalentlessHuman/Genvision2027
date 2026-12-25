/*
 * Team page as a night sky: every member is a star, every team a constellation.
 * Overall Coordinators are the golden guiding stars; Managers shine brighter than Coordinators.
 * Hover or tap a star to see the person's portrait (face-centred crop), name and role.
 * Backup of the original page: team-classic.html (js/pages/team-classic.js).
 */
(function () {
    'use strict';
    const { esc, img, cloudImg, D } = window.GV;

    function teamGroups(data) {
        const people = (data.team.items || []).filter(person => person.name && person.name !== 'Name');
        const rankOf = person => { const n = parseFloat(person.order); return Number.isFinite(n) ? n : Infinity; };
        const byTeam = (a, b) => (D.teamRank(a.role) - D.teamRank(b.role)) || (rankOf(a) - rankOf(b) || 0) || b.name.trim().localeCompare(a.name.trim(), undefined, { sensitivity: 'base' });
        const groups = new Map([['oc', { key: 'oc', title: 'Overall Coordinators', people: [] }]]);
        const add = (title, person) => {
            const key = title.toLowerCase();
            if (!groups.has(key)) groups.set(key, { key, title, people: [] });
            if (!groups.get(key).people.includes(person)) groups.get(key).people.push(person);
        };
        const teamName = person => D.teamOf(person.role).split(' · ')[0].trim();
        const singleTeams = new Set(people.map(teamName).filter(name => name && !name.includes('/')).map(name => name.toLowerCase()));
        for (const person of people) {
            if (D.teamRank(person.role) === 0) { groups.get('oc').people.push(person); continue; }
            const team = teamName(person);
            const parts = team ? team.split('/').map(name => name.trim()).filter(Boolean) : [];
            const names = parts.length > 1 && parts.every(name => singleTeams.has(name.toLowerCase())) ? parts : team ? [team] : [];
            if (!names.length) add('Team', person);
            names.forEach(name => add(name, person));
        }
        // after the Overall Coordinators: Technical team, then Events, then Finance, then the rest as listed
        const lead = key => key === 'oc' ? 0 : /tech/.test(key) ? 1 : /^event/.test(key) ? 2 : /financ/.test(key) ? 3 : 4;
        return [...groups.values()].filter(group => group.people.length).map((group, i) => ({ ...group, i, people: group.people.sort(byTeam) }))
            .sort((a, b) => lead(a.key) - lead(b.key) || a.i - b.i);
    }

    // seeded random, so each constellation keeps its shape between visits
    const rng = seed => { let a = 0; for (const ch of seed) a = (a * 31 + ch.charCodeAt(0)) | 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
    const TINTS = ['#ffd27a', '#ff9ab8', '#9ff3ff', '#b9a8ff', '#8ff0b8', '#ffc08a', '#9cc8ff', '#ffa8ec', '#e3f59a', '#ffb0a8', '#bff2a0', '#a8b8ff'];
    const roleLine = person => String(person.role || '').split(' · ').map(p => p.trim()).filter(Boolean).join(' · ');

    // Star positions (in % of the constellation's box) and the lines joining them (a minimum spanning tree).
    function layout(group) {
        const R = rng(group.key), n = group.people.length, pts = [];
        const minD = Math.max(9, 30 - n * 1.2);
        for (let i = 0; i < n; i++) {
            let best = null;
            for (let tries = 0; tries < 300; tries++) {
                const p = i === 0 ? [50 + (R() - .5) * 10, 40 + (R() - .5) * 10] : [8 + R() * 84, 8 + R() * 80];
                if (pts.every(q => Math.hypot(q[0] - p[0], (q[1] - p[1]) * .8) >= minD)) { best = p; break; }
                if (!best) best = p;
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

        const constellation = (g, gi) => {
            const { pts, edges } = layout(g), tint = gi === 0 ? '#ffd27a' : TINTS[gi % TINTS.length];
            const h = g.key === 'oc' ? 300 : Math.round(260 + g.people.length * 12);
            return `
            <figure class="gv-const${g.key === 'oc' ? ' is-guiding' : ''}" style="--tint:${tint};--h:${h}px">
                <div class="gv-const-field">
                <svg class="gv-const-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${edges.map(([a, b]) => `<line x1="${pts[a][0].toFixed(1)}" y1="${pts[a][1].toFixed(1)}" x2="${pts[b][0].toFixed(1)}" y2="${pts[b][1].toFixed(1)}"/>`).join('')}</svg>
                ${g.people.map((p, i) => {
                    const rank = D.teamRank(p.role), size = [28, 22, 10, 10][rank];
                    const below = pts[i][1] < 38; // near the top: open the portrait downwards
                    return `
                    <button type="button" class="gv-star r${rank}${below ? ' is-below' : ''}${pts[i][0] > 70 ? ' is-left' : pts[i][0] < 30 ? ' is-right' : ''}" style="left:${pts[i][0].toFixed(1)}%;top:${pts[i][1].toFixed(1)}%;--s:${size}px;--d:${(i * .53 % 3).toFixed(2)}s" aria-label="${esc(p.name.trim())}, ${esc(roleLine(p))}">
                        ${rank <= 1 ? '<i class="gv-star-halo" aria-hidden="true"></i>' : ''}<i class="gv-star-core" aria-hidden="true"></i>${rank <= 1 ? '<i class="gv-star-diag" aria-hidden="true"></i>' : ''}
                        <span class="gv-star-card" aria-hidden="true">
                            ${face(p) ? `<img src="${esc(face(p))}" alt="" loading="lazy">` : `<em>${esc(D.initials(p.name))}</em>`}
                            <b>${esc(p.name.trim())}</b><small>${esc(roleLine(p) || g.title)}</small>
                        </span>
                    </button>`;
                }).join('')}
                </div>
                <figcaption><b>${esc(g.title)}</b></figcaption>
            </figure>`;
        };

        const html = `
            <section class="gv-sky">
                <canvas class="gv-sky-stars" aria-hidden="true"></canvas>
                <header class="gv-sky-head">
                    <h1>${esc(data.team.title || 'Our Team')}</h1>
                    <p>Hover or tap a star</p>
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
