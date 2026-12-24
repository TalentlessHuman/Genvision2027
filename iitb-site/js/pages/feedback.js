/* Voices page: a sound stage.
   1. On air: a glowing audio equaliser pulses behind one big quote at a time, cycling through the voices.
   2. The wall of voices: every quote as type on the wall — short ones big in poster lettering, longer ones
      smaller — filtered by event with plain text tabs. On phones only the first few show until "Hear all voices". */
(function () {
    'use strict';
    const { esc, icon } = window.GV;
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

        // Featured quotes for the stage: the ones short enough to read at a glance.
        const featured = all.filter(i => text(i.quote).length <= 190);
        const stageList = featured.length ? featured : all;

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
                    <figure class="gv-onair-quote" aria-live="polite">
                        <blockquote data-q>${esc(text(stageList[0].quote))}</blockquote>
                        <figcaption data-w>${who(stageList[0])}</figcaption>
                    </figure>
                    ${stageList.length > 1 ? `<div class="gv-onair-nav">
                        <button type="button" data-step="-1" aria-label="Previous voice">${icon('ChevronLeft', 20)}</button>
                        <span data-count>1 / ${stageList.length}</span>
                        <button type="button" data-step="1" aria-label="Next voice">${icon('ChevronRight', 20)}</button>
                    </div>` : ''}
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
                // Stage: cycle through the featured quotes.
                const q = main.querySelector('[data-q]'), w = main.querySelector('[data-w]'), count = main.querySelector('[data-count]');
                const box = main.querySelector('.gv-onair-quote');
                let at = 0, timer;
                const show = n => {
                    at = (n + stageList.length) % stageList.length;
                    box.classList.add('is-out');
                    setTimeout(() => {
                        q.textContent = text(stageList[at].quote);
                        w.innerHTML = who(stageList[at]);
                        if (count) count.textContent = `${at + 1} / ${stageList.length}`;
                        box.classList.remove('is-out');
                    }, 350);
                };
                const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
                const play = () => { clearInterval(timer); if (!reduce && stageList.length > 1) timer = setInterval(() => show(at + 1), 6500); };
                main.querySelectorAll('[data-step]').forEach(b => b.addEventListener('click', () => { show(at + Number(b.dataset.step)); play(); }));
                play();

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
