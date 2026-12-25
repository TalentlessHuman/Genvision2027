/* BACKUP of the previous Stay & Food page (stay-food-classic.html). The live page is js/pages/stay-food.js. */
(function () {
    'use strict';
    const { esc, icon, getJSON, wireTabs } = window.GV;

    function mealsNote(nearby) {
        const note = String(nearby.mealsNote ?? 'Paid participants get breakfast, lunch and high tea on both event days. The places below are for dinner and anything extra.').trim();
        if (!note) return '';
        const [, first = note, rest = ''] = note.match(/^(.+?[.!?])\s+([\s\S]*)$/) || [];
        return `<p class="gv-nearby-meals"><strong>${esc(first)}</strong>${rest ? ` ${esc(rest)}` : ''}</p>`;
    }

    function list(nearby, tab) {
        const items = (nearby.items || []).filter(item => item.kind === tab);
        return (tab === 'food' ? mealsNote(nearby) : '') + `<div class="gv-nearby-list" role="tabpanel">
            ${items.map(item => `
                <article class="gv-nearby-card">
                    <div class="gv-nearby-head"><h3>${esc(item.name)}</h3>${item.price ? `<span class="gv-nearby-price">${esc(item.price)}</span>` : ''}</div>
                    ${item.distance ? `<p class="gv-nearby-distance">${esc(item.distance)}</p>` : ''}
                    ${item.details ? `<p>${esc(item.details)}</p>` : ''}
                    ${item.address ? `<p class="gv-nearby-address">${icon('MapPin', 16)} ${esc(item.address)}</p>` : ''}
                    <div class="gv-nearby-actions">
                        <a href="https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent(`${item.name}, ${item.address || 'Powai, Mumbai'}`)}" target="_blank" rel="noreferrer">Open in Maps ${icon('ArrowUpRight', 15)}</a>
                        ${item.phone ? `<a href="tel:${esc(item.phone.replace(/[^+\d]/g, ''))}">${icon('Phone', 15)} ${esc(item.phone)}</a>` : ''}
                        ${/^https?:\/\//.test(item.link || '') ? `<a href="${esc(item.link)}" target="_blank" rel="noreferrer">Website ${icon('ArrowUpRight', 15)}</a>` : ''}
                    </div>
                </article>`).join('')}
            ${items.length ? '' : '<p class="gv-coming-soon">No places listed yet.</p>'}
        </div>`;
    }

    window.GV.start((data, { nearby }) => {
        const tabs = [['stay', 'Places to stay'], ['food', 'Places to eat']];
        const html = `
            <section class="page-section gv-nearby">
                <div class="page-heading">
                    <span class="eyebrow"></span>
                    <h1>${esc(nearby?.title || data.navigation.nearby)}</h1>
                    ${nearby?.intro ? `<p>${esc(nearby.intro)}</p>` : ''}
                    <div class="heading-rule"><span></span></div>
                </div>
                ${nearby ? `
                    <div class="tabs gv-team-tabs" role="tablist" aria-label="Stay or food">
                        ${tabs.map(([key, label], i) => `<button type="button" role="tab" data-tab="${key}" aria-selected="${i === 0}" class="${i === 0 ? 'selected' : ''}">${label} (${(nearby.items || []).filter(item => item.kind === key).length})</button>`).join('')}
                    </div>
                    <div data-panel>${list(nearby, 'stay')}</div>`
                    : '<p class="gv-coming-soon">Could not load the list. Please try again in a moment.</p>'}
            </section>`;
        return {
            html,
            after(main) {
                wireTabs(main, key => {
                    main.querySelector('[data-panel]').innerHTML = list(nearby, key);
                    main.querySelectorAll('[data-tab]').forEach(b => {
                        const on = b.dataset.tab === key;
                        b.classList.toggle('selected', on);
                        b.setAttribute('aria-selected', String(on));
                    });
                });
            }
        };
    }, { load: async () => ({ nearby: await getJSON('/content/nearby', 'nearby') }) });
})();
