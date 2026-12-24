/* Events page: a poster wall. Every published event is pinned up as a poster that opens its own page.
   Events with an official poster (uploaded in the admin) show it; the rest get a poster drawn from the
   event's photo and name. Under each poster: live seats left, eligibility and sponsor. */
(function () {
    'use strict';
    const { esc, eventHref, pageHeader, publicEvents, loadSeats, cloudImg, eventSponsor } = window.GV;

    const TILTS = ['-2.2deg', '1.8deg', '-1.2deg', '2.4deg', '-1.8deg', '1.2deg'];

    // Old, half torn-off posters left on the wall behind the Genvision ones. A fixed seed keeps the
    // wall looking the same on every visit. Each scrap gets a ragged outline and faded print marks.
    let seed = 1;
    const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const PAPER = ['#efe4c6', '#d9e4df', '#efd2c4', '#e2dcef', '#f3ecd2', '#d4dde9', '#ead9c9'];
    const ragged = () => {
        const pts = [];
        // Walk one side of the box, pushing each point inward by a random amount (bigger on torn sides).
        const edge = (from, to, jag) => {
            const steps = 7 + Math.floor(rng() * 6);
            const flat = from[1] === to[1];
            for (let k = 0; k < steps; k++) {
                const t = k / steps, j = rng() * jag;
                let x = from[0] + (to[0] - from[0]) * t, y = from[1] + (to[1] - from[1]) * t;
                if (flat) y += y ? -j : j; else x += x ? -j : j;
                pts.push(`${x.toFixed(1)}% ${y.toFixed(1)}%`);
            }
        };
        const torn = 10 + rng() * 22;
        edge([0, 0], [100, 0], rng() < .5 ? torn : 2);
        edge([100, 0], [100, 100], rng() < .6 ? torn : 2);
        edge([100, 100], [0, 100], torn);
        edge([0, 100], [0, 0], rng() < .6 ? torn : 2);
        return pts.join(',');
    };
    const scraps = count => (seed = 20270227, Array.from({ length: count }, () => {
        const w = 18 + rng() * 26, h = 14 + rng() * 26;
        const paper = PAPER[Math.floor(rng() * PAPER.length)];
        const ink = ['rgba(120,40,30,.35)', 'rgba(20,60,110,.3)', 'rgba(30,30,30,.28)', 'rgba(20,100,80,.3)'][Math.floor(rng() * 4)];
        return `<span class="gv-scrap" aria-hidden="true" style="left:${(rng() * 92 - 4).toFixed(1)}%;top:${(rng() * 92 - 4).toFixed(1)}%;width:${w.toFixed(1)}%;height:${h.toFixed(1)}%;--paper:${paper};--ink:${ink};--rot:${(rng() * 16 - 8).toFixed(1)}deg;--split:${(25 + rng() * 40).toFixed(0)}%;clip-path:polygon(${ragged()});--inner:polygon(${ragged()})"></span>`;
    }).join(''));

    // The poster face: the official poster, or a stand-in made from the event photo and name.
    const posterFace = (e, i) => {
        if (String(e.poster || '').trim()) {
            return `<img class="gv-wall-img" src="${esc(cloudImg(e.poster, 'w_640'))}" alt="${esc(e.name.trim())} poster" loading="lazy">`;
        }
        const photo = e.img ? cloudImg(e.img, 'c_fill,g_auto,ar_376:531,w_640') : '';
        return `<div class="gv-wall-gen tone${i % 4}" role="img" aria-label="${esc(e.name.trim())}">
            ${photo ? `<img src="${esc(photo)}" alt="" loading="lazy">` : ''}
            <div class="gv-wall-gen-text">
                <small>29<sup>th</sup> Genvision · BIOVINCI</small>
                <strong>${esc(e.name.trim())}</strong>
            </div>
        </div>`;
    };

    // Live facts under the poster, as plain text lines (no chips).
    const posterFacts = (data, e, seats) => {
        const info = seats?.[e.portalId || e.name];
        const rows = [];
        if (info) {
            rows.push(info.full
                ? '<p class="gv-wall-seats is-full"><b>Seats full</b></p>'
                : `<p class="gv-wall-seats"><b>${esc(String(info.seatsLeft))}</b> ${info.seatsLeft === 1 ? 'seat' : 'seats'} left</p>`);
        }
        if (e.eligibility?.trim()) rows.push(`<p class="gv-wall-elig"><span>Eligibility</span> ${esc(e.eligibility.trim())}</p>`);
        const sponsor = eventSponsor(data, e);
        if (sponsor) rows.push(`<p class="gv-wall-sponsor"><span>Sponsored by</span> ${esc(sponsor.name)}</p>`);
        return rows.join('');
    };

    window.GV.start((data, { seats }) => {
        const events = publicEvents(data);
        const html = `
            <section class="page-section">
                ${pageHeader(data, 'events')}
                ${events.length ? `<div class="gv-wall-surface">
                <div class="gv-scraps">${scraps(Math.max(8, events.length * 3))}</div>
                <div class="gv-wall" role="list">
                    ${events.map((e, i) => `
                        <a class="gv-wall-pin" role="listitem" style="--tilt:${TILTS[i % TILTS.length]}" href="${esc(eventHref(e))}">
                            <div class="gv-wall-poster"><i class="gv-tape is-left" aria-hidden="true"></i><i class="gv-tape is-right" aria-hidden="true"></i>${posterFace(e, i)}</div>
                            <div class="gv-wall-caption">
                                <h2>${esc(e.name.trim())}</h2>
                                ${posterFacts(data, e, seats)}
                                <span class="gv-wall-open">${esc(data.navigation?.eventDetails || 'Event details')} ↗</span>
                            </div>
                        </a>`).join('')}
                </div></div>` : '<p class="botanical-empty" role="status">No events have been published yet.</p>'}
            </section>`;
        return { html };
    }, { load: async () => ({ seats: await loadSeats() }) });
})();
