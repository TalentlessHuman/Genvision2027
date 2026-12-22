/* Speakers page: every speaker as a card (like the Events page) linking to their own page. */
(function () {
    'use strict';
    const { esc, img, icon, pageHeader, speakerSlugs, speakerHref } = window.GV;

    window.GV.start(data => {
        const items = (data.speakers.items || []).filter(item => String(item.name || '').trim());
        const slugs = speakerSlugs(items);
        const html = `
            <section class="page-section">
                ${pageHeader(data, 'speakers')}
                ${items.length ? '' : `<p class="gv-coming-soon">${esc(data.speakers.emptyText || 'Speakers will be announced soon. Stay tuned!')}</p>`}
                <div class="grid gv-speaker-grid">
                    ${items.map((s, i) => {
                        const line = [s.role, s.organisation].map(v => String(v || '').trim()).filter(Boolean).join(' · ');
                        const when = [s.talkDate, s.talkTime].map(v => String(v || '').trim()).filter(Boolean).join(' · ');
                        return `
                        <a class="card color-card c${i % 4} interactive-card gv-card-link gv-speaker-card" href="${esc(speakerHref(slugs[i]))}">
                            <span class="gv-speaker-photo">${s.img ? `<img src="${esc(img(s.img))}" alt="" loading="lazy">` : `<span class="gv-speaker-initials">${esc(String(s.name).trim().replace(/^(?:(?:prof|dr|mr|mrs|ms|miss|shri|smt)\.?\s+)+/i, '').split(/\s+/).slice(0, 2).map(w => w[0] || '').join('').toUpperCase())}</span>`}</span>
                            <div class="card-body">
                                <h3>${esc(s.name)}</h3>
                                ${line ? `<p class="gv-speaker-line">${esc(line)}</p>` : ''}
                                ${s.talkTitle ? `<p class="gv-speaker-talk">${icon('Mic', 15)} ${esc(s.talkTitle)}</p>` : ''}
                                ${when ? `<p class="gv-icon-line">${icon('CalendarDays', 15)} ${esc(when)}</p>` : ''}
                                <span class="card-open-hint">View speaker ↗</span>
                            </div>
                        </a>`;
                    }).join('')}
                </div>
            </section>`;
        return { html };
    });
})();
