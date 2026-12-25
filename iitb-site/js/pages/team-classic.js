/* BACKUP of the previous Team page (team-classic.html). The live Team page is js/pages/team.js. */
(function () {
    'use strict';
    const { esc, img, pageHeader, wireCards, wireTabs, D } = window.GV;

    // Same grouping as the current site.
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
    const cardRole = person => {
        const parts = String(person.role || '').split(' · ').map(part => part.trim()).filter(Boolean);
        return [parts[0], ...parts.slice(2)].filter(Boolean).join(' · ');
    };

    window.GV.start(data => {
        const groups = teamGroups(data);
        const panel = group => `
            <div class="gv-team-group gv-team-level-${group.key === 'oc' ? 0 : 1}" role="tabpanel">
                <h2 class="gv-team-group-title">${esc(group.title)} <span>${group.people.length}</span></h2>
                <div class="grid people-grid">
                    ${group.people.map((e, i) => `
                        <article class="person-card gv-team-card interactive-card" role="button" tabindex="0" data-card="${i}">
                            ${e.img ? `<img class="avatar" src="${esc(img(e.img))}" alt="" loading="lazy">` : `<span class="avatar gv-avatar-initials" aria-hidden="true">${esc(D.initials(e.name))}</span>`}
                            <h3>${esc(e.name)}</h3>
                            <b>${esc(cardRole(e))}</b>
                            <p>${esc(e.contact || '')}</p>
                            <span class="card-open-hint">${esc(data.navigation.profile)} ↗</span>
                        </article>`).join('')}
                </div>
            </div>`;
        const html = `
            <section class="page-section">
                ${pageHeader(data, 'team')}
                ${(data.team.items || []).length ? '' : `<p class="gv-coming-soon">${esc(data.team.emptyText || 'Our coordinators will be announced soon. Stay tuned!')}</p>`}
                ${groups.length > 1 ? `<div class="tabs gv-team-tabs" role="tablist" aria-label="Teams">
                    ${groups.map((g, i) => `<button type="button" role="tab" data-tab="${esc(g.key)}" aria-selected="${i === 0}" class="${i === 0 ? 'selected' : ''}">${esc(g.title)}</button>`).join('')}
                </div>` : ''}
                <div data-panel>${groups[0] ? panel(groups[0]) : ''}</div>
            </section>`;
        return {
            html,
            after(main) {
                const show = key => {
                    const group = groups.find(g => g.key === key) || groups[0];
                    main.querySelector('[data-panel]').innerHTML = panel(group);
                    main.querySelectorAll('[data-tab]').forEach(b => {
                        const on = b.dataset.tab === group.key;
                        b.classList.toggle('selected', on);
                        b.setAttribute('aria-selected', String(on));
                    });
                    wireCards(main.querySelector('[data-panel]'), 'Team member', group.people);
                };
                wireTabs(main, show);
                if (groups[0]) wireCards(main.querySelector('[data-panel]'), 'Team member', groups[0].people);
            }
        };
    });
})();
