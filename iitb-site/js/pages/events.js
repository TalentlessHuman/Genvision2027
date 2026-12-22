/* Events page: every published event as a card linking to its own page. */
(function () {
    'use strict';
    const { esc, img, eventHref, pageHeader, publicEvents, eventFacts, loadSeats, sponsorBadge } = window.GV;

    window.GV.start((data, { seats }) => {
        const events = publicEvents(data);
        const html = `
            <section class="page-section">
                ${pageHeader(data, 'events')}
                ${events.length ? '' : '<p class="botanical-empty" role="status">No events have been published yet.</p>'}
                <div class="grid">
                    ${events.map((e, i) => `
                        <a class="card color-card c${i % 4} interactive-card gv-card-link" href="${esc(eventHref(e))}">
                            ${e.img ? `<img src="${esc(img(e.img))}" alt="" loading="lazy">` : ''}
                            <div class="card-body">
                                <h3>${esc(e.name)}</h3>
                                <p>${esc(e.desc)}</p>
                                <ul class="botanical-event-facts">${eventFacts(e, seats).map(f => `<li>${esc(f)}</li>`).join('')}</ul>
                                ${sponsorBadge(data, e)}
                                <span class="card-open-hint">${esc(data.navigation.eventDetails)} ↗</span>
                            </div>
                        </a>`).join('')}
                </div>
            </section>`;
        return { html };
    }, { load: async () => ({ seats: await loadSeats() }) });
})();
