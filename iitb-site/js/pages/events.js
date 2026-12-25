/* Events page: a grand cinema lobby. A marquee sign with chasing bulbs announces the events, and each
   event poster hangs in its own backlit lightbox frame, lit from above, with a brass plaque underneath
   (live seats left, eligibility, sponsor). Events without an official poster (uploaded in the admin) get a
   stand-in drawn from their photo and name. */
(function () {
    'use strict';
    const { esc, img, eventHref, publicEvents, loadSeats, cloudImg, eventSponsor } = window.GV;
    const text = v => String(v ?? '').trim();

    const posterImg = e => {
        if (text(e.poster)) return `<img src="${esc(cloudImg(e.poster, 'w_640'))}" alt="${esc(text(e.name))} poster" loading="lazy">`;
        const bg = e.img ? cloudImg(img(e.img), 'c_fill,g_auto,ar_376:531,w_640') : '';
        return `<span class="gv-poster-standin">${bg ? `<img src="${esc(bg)}" alt="" loading="lazy">` : ''}<span><small>29<sup>th</sup> Genvision · BIOVINCI</small><strong>${esc(text(e.name))}</strong></span></span>`;
    };

    const plaque = (data, e, seats) => {
        const rows = [];
        const info = seats?.[e.portalId || e.name];
        if (info) rows.push(info.full
            ? '<p class="is-full"><span>Seats</span><b>Full</b></p>'
            : `<p class="is-seats"><span>Seats left</span><b>${esc(String(info.seatsLeft))}</b></p>`);
        if (text(e.eligibility)) rows.push(`<p><span>Eligibility</span>${esc(text(e.eligibility))}</p>`);
        const sponsor = eventSponsor(data, e);
        if (sponsor) rows.push(`<p><span>Sponsored by</span>${esc(sponsor.name)}</p>`);
        return rows.join('');
    };

    // each lightbox flickers on as it scrolls into view; on touch screens (no hover) the plate then turns into the ticket
    function wireLobby(main) {
        const items = [...main.querySelectorAll('.gv-lightboxes .gv-lightbox-item')];
        const touch = !window.matchMedia('(hover: hover)').matches;
        const light = (el, k) => setTimeout(() => {
            el.classList.remove('is-dark'); el.classList.add('is-lit');
            if (touch) setTimeout(() => el.classList.add('is-flipped'), 1300);
        }, k * 140);
        if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { items.forEach(el => { el.classList.remove('is-dark'); el.classList.add('is-lit'); if (touch) el.classList.add('is-flipped'); }); return; }
        let batch = 0, reset = 0;
        const io = new IntersectionObserver(entries => entries.forEach(en => {
            if (!en.isIntersecting) return;
            io.unobserve(en.target);
            light(en.target, batch++);
            clearTimeout(reset); reset = setTimeout(() => { batch = 0; }, 200);
        }), { threshold: .3 });
        items.forEach(el => io.observe(el));
    }

    window.GV.start((data, { seats }) => {
        const events = publicEvents(data);
        const title = text(data.events?.title) || text(data.navigation?.events) || 'Events';
        const sub = text(data.events?.sub);
        const details = text(data.navigation?.eventDetails) || 'Event details';
        const html = `
            <div class="gv-lobby">
                <header class="gv-marquee">
                    <div class="gv-marquee-sign">
                        <i class="gv-bulbs" aria-hidden="true"></i>
                        <p class="gv-marquee-top">Now showing · 29<sup>th</sup> Genvision</p>
                        <h1>${esc(title)}</h1>
                        <p class="gv-marquee-bottom">${esc(sub || 'BIOVINCI · Observe. Mimic. Engineer.')}</p>
                    </div>
                </header>
                ${events.length ? `
                <div class="gv-lightboxes" role="list">
                    <i class="gv-projector" aria-hidden="true"><i class="gv-projector-beam"></i><i class="gv-projector-dust"></i></i>
                    ${events.map((e, i) => `
                        <a class="gv-lightbox-item is-dark" role="listitem" href="${esc(eventHref(e))}" style="--i:${i}">
                            <span class="gv-lightbox-lamp" aria-hidden="true"></span>
                            <span class="gv-lightbox-frame">
                                <span class="gv-lightbox-glass">${posterImg(e)}</span>
                            </span>
                            <span class="gv-tkflip">
                                <span class="gv-plaque gv-tkflip-front">
                                    <strong>${esc(text(e.name))}</strong>
                                    <small class="gv-tkflip-hint">Hover for your ticket</small>
                                </span>
                                <span class="gv-tkflip-back"><span class="gv-evt">
                                    <span class="gv-evt-main">
                                        <small>Admit one · 29<sup>th</sup> Genvision</small>
                                        <strong>${esc(text(e.name))}</strong>
                                        ${plaque(data, e, seats)}
                                    </span>
                                    <span class="gv-evt-stub">${esc(details)} →</span>
                                </span></span>
                            </span>
                        </a>`).join('')}
                </div>` : '<p class="botanical-empty gv-lobby-empty" role="status">No events have been published yet.</p>'}
            </div>`;
        return { html, after: wireLobby };
    }, { load: async () => ({ seats: await loadSeats() }) });
})();
