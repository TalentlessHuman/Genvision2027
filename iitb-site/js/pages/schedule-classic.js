/* BACKUP of the previous Schedule page (schedule-classic.html). The live page is js/pages/schedule.js. */
(function () {
    'use strict';
    const { esc, pageHeader, openCard } = window.GV;

    window.GV.start(data => {
        const days = data.schedule.days || [];
        const items = [];
        const html = `
            <section class="page-section schedule-page">
                ${pageHeader(data, 'schedule')}
                ${days.length ? '' : `<p class="gv-coming-soon">${esc(data.schedule.emptyText || 'The schedule will be announced soon. Stay tuned!')}</p>`}
                <div class="gv-schedule-board">
                    ${days.map((day, di) => {
                        const list = day.items || [];
                        return `<section class="gv-schedule-day">
                            <header class="gv-schedule-day-head">
                                <h3>${esc(day.name || `Day ${di + 1}`)}</h3>
                                <span>${list.length} ${list.length === 1 ? 'event' : 'events'}</span>
                            </header>
                            <div class="gv-schedule-rule"></div>
                            ${list.map(e => {
                                const index = items.push({ ...e, title: e.title || 'Schedule event' }) - 1;
                                return `<article class="gv-schedule-event">
                                    <div class="gv-schedule-time">
                                        <strong>${esc(e.start || e.time || 'Time TBA')}</strong>
                                        ${e.end ? `<span>to ${esc(e.end)}</span>` : ''}
                                    </div>
                                    <div class="gv-schedule-info">
                                        <h4>${esc(e.title || 'Event to be announced')}</h4>
                                        ${e.desc ? `<p>${esc(e.desc)}</p>` : ''}
                                        ${e.venue ? `<span class="gv-schedule-venue">${esc(e.venue)}</span>` : ''}
                                        ${e.details || e.desc ? `<button type="button" class="gv-schedule-details" data-item="${index}">View details <span aria-hidden="true">›</span></button>` : ''}
                                    </div>
                                </article>`;
                            }).join('')}
                            ${list.length ? '' : '<p class="gv-schedule-empty">Events will be announced soon.</p>'}
                        </section>`;
                    }).join('')}
                </div>
            </section>`;
        return {
            html,
            after(main) {
                main.querySelectorAll('[data-item]').forEach(button =>
                    button.addEventListener('click', () => openCard('Schedule', items[Number(button.dataset.item)])));
            }
        };
    });
})();
