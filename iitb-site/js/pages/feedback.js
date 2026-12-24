/* Voices page: a sound stage.
   1. On air: a glowing audio equaliser pulses behind three lanes of quotes flowing across the screen
      like a live ticker (alternate lanes in opposite directions; hovering a lane pauses it).
   2. The wall of voices: every quote as type on the wall — short ones big in poster lettering, longer ones
      smaller — filtered by event with plain text tabs. On phones only the first few show until "Hear all voices". */
(function () {
    'use strict';
    const { esc } = window.GV;
    const text = v => String(v ?? '').trim();
    const MOBILE_FIRST = 8;

    window.GV.start(data => {
        const all = (data.testimonials?.items || []).filter(item => text(item.quote));
        const title = text(data.testimonials?.title) || text(data.navigation?.testimonials) || 'Voices';
        const sub = text(data.testimonials?.sub);
        const order = (data.events?.items || []).map(e => text(e.name).toLowerCase());

        // Filters: All, General, then one per event in the order of the Events page.
        const keyOf = item => text(item.event).toLowerCase() || 'general';
        const labelOf = key => key === 'general' ? 'General'
            : ((data.events?.items || []).find(e => text(e.name).toLowerCase() === key)?.name || all.find(i => keyOf(i) === key)?.event || key).trim();
        const keys = [...new Set(all.map(keyOf))].sort((a, b) => (a === 'general' ? -1 : b === 'general' ? 1 : (order.indexOf(a) + 1 || 999) - (order.indexOf(b) + 1 || 999)));
        const filters = [['all', 'All voices'], ...keys.map(k => [k, labelOf(k)])];

        // Ticker lanes on the stage: the quotes short enough to read in passing, dealt across three lanes.
        const featured = all.filter(i => text(i.quote).length <= 190);
        const pool = featured.length ? featured : all;
        const laneCount = Math.min(3, pool.length);
        const lanes = Array.from({ length: laneCount }, (_, l) => {
            const items = pool.filter((_, k) => k % laneCount === l);
            const chars = items.reduce((sum, i) => sum + text(i.quote).length, 0);
            return { items, dur: Math.max(40, Math.round(chars / 9)) };
        });

        const who = item => `${text(item.name) ? `<b>${esc(text(item.name))}</b>` : ''}${text(item.institute) ? `<span>${esc(text(item.institute))}</span>` : ''}`;
        const card = (item, i) => {
            const q = text(item.quote), size = q.length <= 95 ? 'is-big' : q.length <= 170 ? 'is-mid' : 'is-long';
            const tone = ['is-cy', 'is-gold', 'is-white'][i % 3];
            return `<figure class="gv-voice ${size} ${tone}" data-key="${esc(keyOf(item))}">
                ${text(item.event) ? `<p class="gv-voice-tag">${esc(labelOf(keyOf(item)))}</p>` : ''}
                <blockquote>${esc(q)}</blockquote>
                <figcaption>${who(item)}</figcaption>
            </figure>`;
        };
        const bars = Array.from({ length: 64 }, (_, i) => `<i style="--d:${((i * 37) % 23) / 20}s;--h:${30 + ((i * 53) % 70)}%"></i>`).join('');

        if (!all.length) {
            return { html: `<section class="page-section"><h1>${esc(title)}</h1><p class="gv-coming-soon">Feedback will be shared soon.</p></section>` };
        }

        const html = `
            <div class="gv-voices">
                <header class="gv-onair">
                    <div class="gv-eq" aria-hidden="true">${bars}</div>
                    <p class="gv-onair-kicker"><span class="gv-onair-dot"></span>On air · 29<sup>th</sup> Genvision</p>
                    <h1>${esc(title)}</h1>
                    ${sub ? `<p class="gv-onair-sub">${esc(sub)}</p>` : ''}
                    <div class="gv-lanes">
                        ${lanes.map((lane, l) => `<div class="gv-lane${l % 2 ? ' is-rev' : ''}" style="--dur:${lane.dur}s">
                            <div class="gv-lane-track">${[0, 1].map(copy => lane.items.map(item => `<figure class="gv-lane-item"${copy ? ' aria-hidden="true"' : ''}><blockquote>${esc(text(item.quote))}</blockquote><figcaption>${who(item)}</figcaption></figure>`).join('')).join('')}</div>
                        </div>`).join('')}
                    </div>
                </header>
                <section class="gv-voicewall">
                    ${filters.length > 2 ? `<div class="gv-voice-filters" role="tablist" aria-label="Voices by event">
                        ${filters.map(([k, l], i) => `<button type="button" role="tab" data-filter="${esc(k)}" aria-selected="${i === 0}">${esc(l)}</button>`).join('')}
                    </div>` : ''}
                    <div class="gv-voice-grid is-collapsed" data-grid>${all.map(card).join('')}</div>
                    ${all.length > MOBILE_FIRST ? `<button type="button" class="gv-voice-more" data-more>Hear all ${all.length} voices</button>` : ''}
                </section>
            </div>`;

        return {
            html,
            after(main) {
                // Wall: filters and "Hear all voices" on phones.
                const grid = main.querySelector('[data-grid]'), more = main.querySelector('[data-more]');
                main.querySelectorAll('[data-filter]').forEach(b => b.addEventListener('click', () => {
                    const key = b.dataset.filter;
                    main.querySelectorAll('[data-filter]').forEach(x => x.setAttribute('aria-selected', String(x === b)));
                    grid.querySelectorAll('.gv-voice').forEach(f => { f.hidden = key !== 'all' && f.dataset.key !== key; });
                    grid.classList.toggle('is-collapsed', key === 'all' && !grid.dataset.open);
                    if (more) more.hidden = key !== 'all' || !!grid.dataset.open;
                }));
                more?.addEventListener('click', () => { grid.dataset.open = '1'; grid.classList.remove('is-collapsed'); more.hidden = true; });
            }
        };
    });
})();
