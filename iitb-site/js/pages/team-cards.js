/*
 * Team page as a collectible card set: "The Genvision 2027 set".
 * Every member is a holographic trading card (tilt + foil that follow the pointer, click to flip).
 * Each team is a booster pack; Overall Coordinators are Legendary, Managers Rare, Coordinators Common.
 * Alternative Team page (team-cards.html). The live Team page is js/pages/team.js (constellations).
 */
(function () {
    'use strict';
    const { esc, img, D } = window.GV;

    // Same grouping as before: Overall Coordinators first, then each team.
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
        return [...groups.values()].filter(group => group.people.length).map(group => ({ ...group, people: group.people.sort(byTeam) }));
    }
    const COLORS = ['#f2c14e', '#ff5c7a', '#5ce1e6', '#8b7bff', '#3ddc84', '#ff9a2e', '#4da3ff', '#ff7ad9', '#c4e83c', '#f25f5c', '#9be15d', '#6a8cff', '#ffb36b', '#45d3b0'];
    const rarity = person => ['legendary', 'rare', 'common', 'common'][D.teamRank(person.role)];
    const RARITY_MARK = { legendary: '★★★', rare: '★★', common: '★' };
    const roleLine = person => String(person.role || '').split(' · ').map(p => p.trim()).filter(Boolean).join(' · ');

    window.GV.start(data => {
        const groups = teamGroups(data);
        const everyone = [...new Set(groups.flatMap(g => g.people))];
        const total = everyone.length;
        const numberOf = person => String(everyone.indexOf(person) + 1).padStart(2, '0');
        const logo = img(data.brand?.logo || D.initial.brand.logo);

        const card = (person, i, group, color) => {
            const r = rarity(person);
            return `
            <button type="button" class="gv-tc is-${r}" style="--team:${color};--i:${i}" aria-label="${esc(person.name)}, ${esc(roleLine(person))}. Flip card">
                <span class="gv-tc-inner">
                    <span class="gv-tc-face gv-tc-front">
                        <span class="gv-tc-top"><b>${esc(person.name.trim())}</b><i title="${r}">${RARITY_MARK[r]}</i></span>
                        <span class="gv-tc-art">${person.img ? `<img src="${esc(img(person.img))}" alt="" loading="lazy">` : `<em>${esc(D.initials(person.name))}</em>`}</span>
                        <span class="gv-tc-type">${esc(roleLine(person) || group.title)}</span>
                        <span class="gv-tc-foot"><small>GV27 · ${r}</small><small>${numberOf(person)}/${total}</small></span>
                        <span class="gv-tc-holo" aria-hidden="true"></span><span class="gv-tc-glare" aria-hidden="true"></span>
                    </span>
                    <span class="gv-tc-face gv-tc-back">
                        <span class="gv-tc-back-logo"><img src="${esc(logo)}" alt=""></span>
                        <b>${esc(person.name.trim())}</b>
                        <span>${esc(roleLine(person) || group.title)}</span>
                        ${person.contact ? `<small>${esc(person.contact)}</small>` : ''}
                        <i>Genvision 2027 · ${numberOf(person)}/${total}</i>
                    </span>
                </span>
            </button>`;
        };
        const packs = groups.map((g, i) => `
            <button type="button" class="gv-pack${i === 0 ? ' is-open' : ''}" data-pack="${esc(g.key)}" style="--team:${COLORS[i % COLORS.length]}" aria-pressed="${i === 0}">
                <span class="gv-pack-foil" aria-hidden="true"></span>
                <b>${esc(g.title).replace(/\//g, '/<wbr>')}</b><small>${g.people.length} card${g.people.length > 1 ? 's' : ''}</small>
            </button>`).join('');
        const deck = g => {
            const color = COLORS[groups.indexOf(g) % COLORS.length];
            return `<div class="gv-deck" data-deck="${esc(g.key)}">${g.people.map((p, i) => card(p, i, g, color)).join('')}</div>`;
        };

        const html = `
            <section class="gv-set">
                <header class="gv-set-head">
                    <h1>${esc(data.team.title || 'Our Team')}</h1>
                    <p>The Genvision 2027 collector's set · ${total} cards · ${groups.length} packs</p>
                    <ul class="gv-set-key" aria-label="Rarity"><li class="is-legendary">★★★ Legendary · Overall Coordinators</li><li class="is-rare">★★ Rare · Managers</li><li class="is-common">★ Common · Coordinators</li></ul>
                </header>
                ${total ? `<div class="gv-packs" role="group" aria-label="Teams">${packs}</div><div class="gv-table">${groups[0] ? deck(groups[0]) : ''}</div><p class="gv-set-hint">Tilt a card to catch the foil · tap it to flip</p>`
                    : `<p class="gv-coming-soon">${esc(data.team.emptyText || 'Our coordinators will be announced soon. Stay tuned!')}</p>`}
            </section>`;

        return {
            html,
            title: data.team.title || 'Team',
            after(main) {
                const table = main.querySelector('.gv-table');
                if (!table) return;
                const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
                const wire = () => table.querySelectorAll('.gv-tc').forEach(el => {
                    el.addEventListener('click', () => el.classList.toggle('is-flipped'));
                    if (!fine) return;
                    el.addEventListener('pointermove', e => {
                        const b = el.getBoundingClientRect(), x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height;
                        el.classList.add('is-tilting');
                        el.style.setProperty('--rx', `${((.5 - y) * 18).toFixed(1)}deg`);
                        el.style.setProperty('--ry', `${((x - .5) * 22).toFixed(1)}deg`);
                        el.style.setProperty('--px', `${(x * 100).toFixed(1)}%`);
                        el.style.setProperty('--py', `${(y * 100).toFixed(1)}%`);
                    });
                    el.addEventListener('pointerleave', () => { el.classList.remove('is-tilting'); ['--rx', '--ry'].forEach(k => el.style.setProperty(k, '0deg')); });
                });
                wire();
                main.querySelectorAll('[data-pack]').forEach(btn => btn.addEventListener('click', () => {
                    const g = groups.find(x => x.key === btn.dataset.pack);
                    if (!g) return;
                    main.querySelectorAll('[data-pack]').forEach(b => { const on = b === btn; b.classList.toggle('is-open', on); b.setAttribute('aria-pressed', String(on)); });
                    table.innerHTML = deck(g); // re-dealt with the deal-in animation
                    wire();
                }));
            }
        };
    });
})();
