/* Event page (event.html?e=<event>): a premiere night, matching the cinema-lobby Events page.
   Hero: the poster in a backlit lightbox over a blurred, darkened copy of itself, the name glowing like the
   marquee, and a cinema ticket holding the details, with a perforated stub for seats left and Register.
   Below: about, video, gallery (one photo on phones until "Show all photos"), and "Also showing". */
(function () {
    'use strict';
    const { esc, icon, img, eventSlug, eventHref, publicEvents, MAIN_SITE, eventSponsor, cloudImg, loadSeats } = window.GV;
    const wanted = decodeURIComponent(new URLSearchParams(location.search).get('e') || '').toLowerCase();

    window.GV.start((data, { seats } = {}) => {
        const events = publicEvents(data);
        const event = events.find(e => eventSlug(e) === wanted || String(e.portalId || '').toLowerCase() === wanted);
        const back = `<a class="ev-back gv-pm-back" href="events.html">${icon('ArrowLeft', 18)} All events</a>`;
        if (!event) {
            return { html: `<section class="ev-page ev-missing">${back}<h1>Event not found</h1><p>This event may have been renamed or removed. Have a look at the full list of events.</p></section>`, title: 'Event not found' };
        }
        const images = [event.img, event.img2, event.img3, event.img4].filter(Boolean).map(img);
        const poster = String(event.poster || '').trim();
        // No photo of its own: the poster, softly blurred, becomes the header backdrop.
        const [cover = poster ? cloudImg(poster, 'c_fill,g_center,ar_16:9,w_1000/e_blur:1500/e_brightness:-25') : undefined, ...gallery] = images;
        const facts = [
            ['CalendarDays', 'Date', event.date], ['Clock', 'Time', event.time], ['MapPin', 'Venue', event.venue],
            ['Hourglass', 'Duration', event.duration], ['GraduationCap', 'Eligibility', event.eligibility], ['Ticket', 'Fee', event.fee]
        ].filter(([, , value]) => value && String(value).trim());
        const register = `${MAIN_SITE}/participant?event=${encodeURIComponent(event.portalId || event.name)}`;
        const label = data.navigation.registerEvent;
        const others = events.filter(e => e !== event).slice(0, 4);
        const description = event.details || '';
        const sponsor = eventSponsor(data, event);
        const info = seats?.[event.portalId || event.name];
        const closed = event.registrationClosed === true;
        const stubTop = closed ? '<p class="gv-stub-seats is-full"><span>Registration</span><b>Closed</b></p>' : info ? (info.full ? '<p class="gv-stub-seats is-full"><span>Seats</span><b>Full</b></p>'
            : `<p class="gv-stub-seats"><span>Seats left</span><b>${esc(String(info.seatsLeft))}</b></p>`) : '';
        const posterFace = poster
            ? `<img src="${esc(cloudImg(poster, 'w_760'))}" alt="${esc(event.name)} poster">`
            : `<span class="gv-poster-standin">${cover ? `<img src="${esc(cover)}" alt="">` : ''}<span><strong>${esc(event.name)}</strong></span></span>`;
        const otherPoster = o => String(o.poster || '').trim()
            ? `<img src="${esc(cloudImg(o.poster, 'w_420'))}" alt="" loading="lazy">`
            : `<span class="gv-poster-standin">${o.img ? `<img src="${esc(cloudImg(img(o.img), 'c_fill,g_auto,ar_376:531,w_420'))}" alt="" loading="lazy">` : ''}<span><strong>${esc(o.name)}</strong></span></span>`;

        const html = `
            <article class="gv-premiere">
                <header class="gv-pm-hero">
                    ${cover ? `<img class="gv-pm-bg" src="${esc(cover)}" alt="">` : ''}
                    <div class="gv-pm-inner">
                        ${back}
                        <div class="gv-pm-grid">
                            <div class="gv-pm-poster">
                                <span class="gv-lightbox-lamp" aria-hidden="true"></span>
                                ${poster ? `<button type="button" class="gv-lightbox-frame gv-poster-view" data-src="${esc(cloudImg(poster, 'w_1400'))}" aria-label="View the ${esc(event.name)} poster"><span class="gv-lightbox-glass">${posterFace}</span></button>`
                                    : `<span class="gv-lightbox-frame"><span class="gv-lightbox-glass">${posterFace}</span></span>`}
                            </div>
                            <div class="gv-pm-head">
                                ${event.category ? `<p class="gv-pm-kicker">${esc(event.category)}</p>` : ''}
                                <h1>${esc(event.name)}</h1>
                                ${event.desc ? `<p class="gv-pm-tagline">${esc(event.desc)}</p>` : ''}
                                ${sponsor ? `<${sponsor.url ? `a href="${esc(sponsor.url)}" target="_blank" rel="noreferrer"` : 'span'} class="gv-pm-sponsor"><span>Presented by</span>${sponsor.logo ? `<img src="${esc(img(sponsor.logo))}" alt="${esc(sponsor.name)}">` : `<b>${esc(sponsor.name)}</b>`}</${sponsor.url ? 'a' : 'span'}>` : ''}
                                <div class="gv-ticket">
                                    <div class="gv-ticket-main">
                                        <p class="gv-ticket-title">Genvision 2027 · BSBE, IIT Bombay</p>
                                        ${facts.length ? `<dl>${facts.map(([ic, l, v]) => `<div><dt>${icon(ic, 14)} ${l}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`
                                            : '<p class="gv-ticket-soon">Timings and venue will be announced soon.</p>'}
                                    </div>
                                    <div class="gv-ticket-stub">
                                        ${stubTop}
                                        <p class="gv-stub-admit">Admit one</p>
                                        ${closed ? '<span class="gv-stub-cta is-closed" aria-disabled="true">Registration closed</span>' : `<a class="gv-stub-cta" href="${esc(register)}">${esc(label)} ${icon('ArrowUpRight', 17)}</a>`}
                                    </div>
                                </div>
                                ${event.documentUrl ? `<a class="gv-pm-link" href="${esc(img(event.documentUrl))}" target="_blank" rel="noreferrer">${icon('FileText', 17)} Event brochure (PDF)</a>` : ''}
                            </div>
                        </div>
                    </div>
                </header>
                <div class="gv-pm-body">
                    <section class="gv-pm-block gv-pm-about">
                        <h2>About this event</h2>
                        ${description ? description.split(/\n{2,}/).map(p => `<p>${esc(p)}</p>`).join('') : '<p class="ev-muted">More details about this event will be announced soon.</p>'}
                    </section>
                    ${event.videoUrl ? `<section class="gv-pm-block"><h2>Watch</h2><div class="ev-video">
                        <video src="${esc(img(event.videoUrl))}" controls playsinline preload="metadata"${cover ? ` poster="${esc(cover)}"` : ''}></video>
                    </div></section>` : ''}
                    ${gallery.length || (images.length && !event.videoUrl) ? `<section class="gv-pm-block">
                        <h2>Gallery</h2>
                        <div class="ev-gallery count-${images.length}">
                            ${images.map((src, i) => `<button type="button" class="ev-shot" data-src="${esc(src)}" aria-label="Open image ${i + 1} of ${images.length}"><img src="${esc(src)}" alt="${esc(event.name)} — image ${i + 1}" loading="lazy"></button>`).join('')}
                        </div>
                        ${images.length > 1 ? `<button type="button" class="ev-gallery-more" aria-expanded="false">Show all ${images.length} photos</button>` : ''}
                    </section>` : ''}
                    ${others.length ? `<section class="gv-pm-block gv-pm-more">
                        <h2>Also showing</h2>
                        <div class="gv-pm-more-grid">
                            ${others.map(o => `<a class="gv-lightbox-item is-small" href="${esc(eventHref(o))}">
                                <span class="gv-lightbox-frame"><span class="gv-lightbox-glass">${otherPoster(o)}</span></span>
                                <span class="gv-pm-more-name">${esc(o.name)} →</span>
                            </a>`).join('')}
                        </div>
                    </section>` : ''}
                </div>
            </article>`;

        return {
            html,
            title: event.name,
            after(main) {
                // Phones: one photo until "Show all photos" is tapped.
                const more = main.querySelector('.ev-gallery-more');
                more?.addEventListener('click', () => {
                    const open = main.querySelector('.ev-gallery').classList.toggle('is-open');
                    more.setAttribute('aria-expanded', String(open));
                    more.textContent = open ? 'Show fewer photos' : `Show all ${images.length} photos`;
                });
                // Larger view of a photo or the poster, shown on this page (no link out to the image host).
                main.querySelectorAll('.ev-shot, .gv-poster-view').forEach(shot => shot.addEventListener('click', () => {
                    const box = document.createElement('div');
                    box.className = 'ev-lightbox';
                    box.setAttribute('role', 'dialog');
                    box.setAttribute('aria-modal', 'true');
                    box.setAttribute('aria-label', 'Image preview');
                    box.innerHTML = `<button type="button" class="ev-lightbox-close" aria-label="Close image">${icon('X')}</button><img src="${esc(shot.dataset.src)}" alt="" draggable="false">`;
                    box.addEventListener('contextmenu', e => e.preventDefault());
                    const close = () => { box.remove(); document.removeEventListener('keydown', onKey); };
                    const onKey = e => { if (e.key === 'Escape') close(); };
                    box.addEventListener('click', e => { if (e.target.tagName !== 'IMG') close(); });
                    document.addEventListener('keydown', onKey);
                    document.body.appendChild(box);
                }));
            }
        };
    }, { load: async () => ({ seats: await loadSeats() }) });
})();
