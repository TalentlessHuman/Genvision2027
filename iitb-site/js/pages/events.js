/* Events page: every published event as a card linking to its own page. */
(function () {
    'use strict';
    const { esc, img, eventHref, pageHeader, publicEvents, eventFacts, loadSeats, sponsorBadge, statStrip, cardImage, cloudImg } = window.GV;

    window.GV.start((data, { seats }) => {
        const events = publicEvents(data);
        const html = `
            <section class="page-section">
                ${pageHeader(data, 'events')}
                ${events.length ? '' : '<p class="botanical-empty" role="status">No events have been published yet.</p>'}
                ${(() => {
                    // Poster wall: the official posters, pinned up at slight angles, each opening its event.
                    const posters = events.filter(e => String(e.poster || '').trim());
                    return posters.length ? `<section class="gv-poster-wall" aria-label="Official event posters">
                        <h2 class="gv-poster-wall-title">Official posters</h2>
                        <div class="gv-poster-row">
                            ${posters.map((e, i) => `<a class="gv-poster-pin" style="--tilt:${['-2.5deg', '2deg', '-1.2deg', '2.8deg', '-2deg'][i % 5]}" href="${esc(eventHref(e))}">
                                <img src="${esc(cloudImg(e.poster, 'w_520'))}" alt="${esc(e.name)} poster" loading="lazy">
                                <span>${esc(e.name)}</span>
                            </a>`).join('')}
                        </div>
                    </section>` : '';
                })()}
                <div class="grid">
                    ${events.map((e, i) => `
                        <a class="card color-card c${i % 4} interactive-card gv-card-link" href="${esc(eventHref(e))}">
                            ${cardImage(e) ? `<img src="${esc(cardImage(e))}" alt="" loading="lazy">` : ''}
                            <div class="card-body">
                                <h3>${esc(e.name)}</h3>
                                <p>${esc(e.desc)}</p>
                                ${statStrip(e, seats)}
                                ${sponsorBadge(data, e)}
                                <span class="card-open-hint">${esc(data.navigation.eventDetails)} ↗</span>
                            </div>
                        </a>`).join('')}
                </div>
            </section>`;
        return { html };
    }, { load: async () => ({ seats: await loadSeats() }) });
})();
