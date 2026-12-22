/* Feedback page: a General tab plus one tab per event that has feedback. */
(function () {
    'use strict';
    const { esc, pageHeader, wireTabs } = window.GV;

    function groupsOf(data) {
        const items = (data.testimonials?.items || []).filter(item => item.quote?.trim());
        const groups = [{ key: 'general', title: 'General', items: items.filter(item => !item.event?.trim()) }];
        const order = data.events.items.map(event => event.name.trim().toLowerCase());
        const tagged = items.filter(item => item.event?.trim());
        const keys = [...new Set(tagged.map(item => item.event.trim().toLowerCase()))]
            .sort((a, b) => (order.indexOf(a) + 1 || 999) - (order.indexOf(b) + 1 || 999));
        for (const key of keys) {
            const named = data.events.items.find(event => event.name.trim().toLowerCase() === key);
            groups.push({ key, title: named ? named.name.trim() : tagged.find(item => item.event.trim().toLowerCase() === key).event.trim(), items: tagged.filter(item => item.event.trim().toLowerCase() === key) });
        }
        return groups.filter(group => group.items.length);
    }

    window.GV.start(data => {
        const groups = groupsOf(data);
        const list = group => group.items.map(item => `
            <figure>
                <blockquote>${esc(item.quote.trim())}</blockquote>
                <figcaption>${item.name ? `<b>${esc(item.name)}</b>` : ''}${item.institute ? `<span>${esc(item.institute)}</span>` : ''}</figcaption>
            </figure>`).join('');
        const html = `
            <section class="page-section">
                ${pageHeader(data, 'testimonials')}
                ${groups.length ? '' : '<p class="gv-coming-soon">Feedback will be shared soon.</p>'}
                ${groups.length > 1 ? `<div class="tabs gv-team-tabs" role="tablist" aria-label="Feedback by event">
                    ${groups.map((g, i) => `<button type="button" role="tab" data-tab="${esc(g.key)}" aria-selected="${i === 0}" class="${i === 0 ? 'selected' : ''}">${esc(g.title)}</button>`).join('')}
                </div>` : ''}
                ${groups.length ? `<div class="botanical-testimonial-list gv-feedback-list" role="tabpanel" data-panel>${list(groups[0])}</div>` : ''}
            </section>`;
        return {
            html,
            after(main) {
                wireTabs(main, key => {
                    const group = groups.find(g => g.key === key) || groups[0];
                    main.querySelector('[data-panel]').innerHTML = list(group);
                    main.querySelectorAll('[data-tab]').forEach(b => {
                        const on = b.dataset.tab === group.key;
                        b.classList.toggle('selected', on);
                        b.setAttribute('aria-selected', String(on));
                    });
                });
            }
        };
    });
})();
