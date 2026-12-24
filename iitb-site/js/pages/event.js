/* Event page (event.html?e=<event>): cover, details, gallery with "Show all photos" on phones, more events. */
(function () {
    'use strict';
    const { esc, icon, img, eventSlug, eventHref, publicEvents, MAIN_SITE, eventSponsor, cloudImg, cardImage } = window.GV;
    const wanted = decodeURIComponent(new URLSearchParams(location.search).get('e') || '').toLowerCase();

    window.GV.start(data => {
        const events = publicEvents(data);
        const event = events.find(e => eventSlug(e) === wanted || String(e.portalId || '').toLowerCase() === wanted);
        const back = `<a class="ev-back" href="events.html">${icon('ArrowLeft', 18)} All events</a>`;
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
        const quick = facts.filter(([, label]) => ['Date', 'Time', 'Venue'].includes(label));
        const register = `${MAIN_SITE}/participant?event=${encodeURIComponent(event.portalId || event.name)}`;
        const label = data.navigation.registerEvent;
        const others = events.filter(e => e !== event).slice(0, 3);
        const description = event.details || '';
        const sponsor = eventSponsor(data, event);
        const sponsorLogo = sponsor ? (sponsor.logo ? `<img src="${esc(img(sponsor.logo))}" alt="${esc(sponsor.name)}" loading="lazy">` : `<b>${esc(sponsor.name)}</b>`) : '';
        const sponsorHero = sponsor ? `<${sponsor.url ? `a href="${esc(sponsor.url)}" target="_blank" rel="noreferrer"` : 'span'} class="gv-ev-sponsor is-hero"><span class="gv-ev-sponsor-label">Sponsored by</span><span class="gv-ev-sponsor-logo">${sponsorLogo}</span></${sponsor.url ? 'a' : 'span'}>` : '';
        const sponsorCard = sponsor ? `<div class="ev-card gv-ev-sponsor-card">
                            <h3>Event sponsor</h3>
                            <span class="gv-ev-sponsor-logo is-large">${sponsorLogo}</span>
                            ${sponsor.url ? `<a class="ev-secondary" href="${esc(sponsor.url)}" target="_blank" rel="noreferrer">Visit ${esc(sponsor.name)} ${icon('ArrowUpRight', 16)}</a>` : ''}
                        </div>` : '';

        const html = `
            <article class="ev-page">
                ${back}
                <header class="ev-hero ${cover ? 'has-cover' : ''}${poster ? ' has-poster' : ''}">
                    ${cover ? `<img class="ev-hero-bg" src="${esc(cover)}" alt="">` : ''}
                    ${poster ? `<button type="button" class="ev-hero-poster gv-poster-view" data-src="${esc(cloudImg(poster, 'w_1400'))}" aria-label="View the ${esc(event.name)} poster"><img src="${esc(cloudImg(poster, 'w_600'))}" alt=""></button>` : ''}
                    <div class="ev-hero-shade"></div>
                    <div class="ev-hero-inner">
                        <div class="ev-kicker">
                            ${event.category ? `<span class="ev-pill">${esc(event.category)}</span>` : ''}
                            <span class="ev-kicker-text">Genvision 2027 · BSBE, IIT Bombay</span>
                        </div>
                        <h1>${esc(event.name)}</h1>
                        ${event.desc ? `<p class="ev-tagline">${esc(event.desc)}</p>` : ''}
                        ${sponsorHero}
                        ${quick.length ? `<ul class="ev-quick">${quick.map(([ic, l, v]) => `<li>${icon(ic, 17)}<span class="ev-sr">${l}: </span>${esc(v)}</li>`).join('')}</ul>` : ''}
                        <div class="ev-actions">
                            <a class="ev-cta" href="${esc(register)}">${esc(label)} ${icon('ArrowUpRight', 18)}</a>
                            ${event.documentUrl ? `<a class="ev-secondary" href="${esc(img(event.documentUrl))}" target="_blank" rel="noreferrer">${icon('FileText', 17)} Event brochure (PDF)</a>` : ''}
                        </div>
                    </div>
                </header>
                <div class="ev-body">
                    <div class="ev-main">
                        <section class="ev-block">
                            <h2>About this event</h2>
                            ${description ? description.split(/\n{2,}/).map(p => `<p>${esc(p)}</p>`).join('') : '<p class="ev-muted">More details about this event will be announced soon.</p>'}
                        </section>
                        ${event.videoUrl ? `<section class="ev-block"><h2>Watch</h2><div class="ev-video">
                            <video src="${esc(img(event.videoUrl))}" controls playsinline preload="metadata"${cover ? ` poster="${esc(cover)}"` : ''}></video>
                        </div></section>` : ''}
                        ${gallery.length || (cover && !event.videoUrl) ? `<section class="ev-block">
                            <h2>Gallery</h2>
                            <div class="ev-gallery count-${images.length}">
                                ${images.map((src, i) => `<button type="button" class="ev-shot" data-src="${esc(src)}" aria-label="Open image ${i + 1} of ${images.length}"><img src="${esc(src)}" alt="${esc(event.name)} — image ${i + 1}" loading="lazy"></button>`).join('')}
                            </div>
                            ${images.length > 1 ? `<button type="button" class="ev-gallery-more" aria-expanded="false">Show all ${images.length} photos</button>` : ''}
                        </section>` : ''}
                    </div>
                    <aside class="ev-side">
                        <div class="ev-card">
                            <h3>Event details</h3>
                            ${facts.length ? `<dl>${facts.map(([ic, l, v]) => `<div class="ev-fact"><span class="ev-fact-icon">${icon(ic, 18)}</span><div><dt>${l}</dt><dd>${esc(v)}</dd></div></div>`).join('')}</dl>`
                                : '<p class="ev-muted">Timings and venue will be announced soon.</p>'}
                            <a class="ev-cta ev-cta-block" href="${esc(register)}">${esc(label)}</a>
                        </div>
                        ${sponsorCard}
                        ${poster ? `<div class="ev-card gv-poster-card">
                            <h3>Official poster</h3>
                            <button type="button" class="gv-poster-card-img gv-poster-view" data-src="${esc(cloudImg(poster, 'w_1400'))}" aria-label="View the ${esc(event.name)} poster"><img src="${esc(cloudImg(poster, 'w_700'))}" alt="${esc(event.name)} poster" loading="lazy"></button>
                            <button type="button" class="ev-secondary gv-poster-view" data-src="${esc(cloudImg(poster, 'w_1400'))}">View full poster</button>
                        </div>` : ''}
                    </aside>
                </div>
                ${others.length ? `<section class="ev-more"><h2>More events</h2><div class="ev-more-grid">
                    ${others.map(o => `<a class="ev-more-card" href="${esc(eventHref(o))}">
                        ${cardImage(o) ? `<img src="${esc(cardImage(o))}" alt="" loading="lazy">` : '<span class="ev-more-art" aria-hidden="true"></span>'}
                        <span class="ev-more-text">${o.category ? `<span class="ev-pill small">${esc(o.category)}</span>` : ''}<strong>${esc(o.name)}</strong>${o.desc ? `<small>${esc(o.desc)}</small>` : ''}</span>
                        ${icon('ArrowUpRight', 18, 'ev-more-arrow')}
                    </a>`).join('')}
                </div></section>` : ''}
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
    });
})();
