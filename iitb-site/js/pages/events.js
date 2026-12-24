/* Events page: a poster wall. Every published event is taped up as a poster that opens its own page.
   The wall itself is a photo (generated in Canva, hosted on Cloudinary), set in css/extra.css.
   Events with an official poster (uploaded in the admin) show it; the rest get a poster drawn from the
   event's photo and name. Under each poster: live seats left, eligibility and sponsor. */
(function () {
    'use strict';
    const { esc, eventHref, publicEvents, loadSeats, cloudImg, eventSponsor } = window.GV;

    const TILTS = ['-2.2deg', '1.8deg', '-1.2deg', '2.4deg', '-1.8deg', '1.2deg'];

    // Torn paper edges. Each poster gets its own outline from a seed (so it stays the same on every
    // visit): the sheet's edge wanders slightly, with a nick here and there and sometimes a torn-off corner.
    const tornEdges = (seed, AR = 531 / 376, opts = {}) => {
        let s = seed % 2147483646 + 1;
        const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
        const P = 2 + 2 * AR, N = opts.points || 170;
        const waves = n => Array.from({ length: n }, () => ({ f: 3 + Math.floor(r() * 28), p: r() * 6.283, a: .3 + r() * .7 }));
        const noise = (w, t) => w.reduce((v, x) => v + x.a * Math.sin(x.f * 6.283 * t + x.p), 0) / w.reduce((v, x) => v + x.a, 0);
        const bites = (n, w, d) => Array.from({ length: n }, () => ({ c: r(), w: w[0] + r() * (w[1] - w[0]), d: d[0] + r() * (d[1] - d[0]) }));
        const bite = (list, t) => list.reduce((v, b) => {
            const dd = Math.min(Math.abs(t - b.c), 1 - Math.abs(t - b.c));
            return dd < b.w ? v + b.d * (1 - dd / b.w) * (.55 + .45 * r()) : v;
        }, 0);
        const corners = [0, 1 / P, (1 + AR) / P, (2 + AR) / P];
        const nick = opts.nick || 1, corner = opts.corner ?? .55;
        const outerBites = bites(1 + Math.floor(r() * 2), [.006, .018], [.6 * nick, 1.6 * nick]);
        if (r() < corner) outerBites.push({ c: corners[Math.floor(r() * 4)], w: .022 + r() * .02, d: (2.5 + r() * 2.5) * nick });
        const innerBites = bites(2 + Math.floor(r() * 2), [.015, .045], [1.2, 3.2]);
        const wOut = waves(4), wIn = waves(5);
        // d is measured in % of the width; on the top and bottom edges it is converted to % of the height.
        const at = (t, d) => {
            const L = t * P;
            if (L < 1) return [L * 100, d / AR];
            if (L < 1 + AR) return [100 - d, (L - 1) / AR * 100];
            if (L < 2 + AR) return [100 - (L - 1 - AR) * 100, 100 - d / AR];
            return [d, 100 - (L - 2 - AR) / AR * 100];
        };
        const outer = [], inner = [];
        for (let k = 0; k < N; k++) {
            const t = k / N;
            const dOut = Math.max(0, (.32 + .3 * noise(wOut, t) + .16 * (r() - .5)) * (opts.rough || 1)) + bite(outerBites, t);
            const dIn = dOut + Math.max(0, .18 + .55 * noise(wIn, t) + .22 * (r() - .5)) + bite(innerBites, t);
            const o = at(t, dOut), i = at(t, dIn);
            outer.push(`${o[0].toFixed(2)}% ${o[1].toFixed(2)}%`);
            inner.push(`${i[0].toFixed(2)}% ${i[1].toFixed(2)}%`);
        }
        return { outer: outer.join(','), inner: inner.join(',') };
    };
    // Each strip of tape is cut a little differently and stuck on at a slightly different angle.
    const tape = (side, seed) => {
        const r = n => ((seed * (n + 3) * 9301 + 49297) % 233280) / 233280;
        const rot = side === 'left' ? -(30 + r(1) * 14) : side === 'right' ? 30 + r(2) * 14 : -6 + r(3) * 12;
        const w = side === 'label' ? 56 + r(4) * 22 : 74 + r(5) * 30;
        return `<i class="gv-tape is-${side}" aria-hidden="true" style="--r:${rot.toFixed(1)}deg;--w:${w.toFixed(0)}px"></i>`;
    };
    const seedOf = (text, i) => [...String(text)].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 2147483647, 7919 + i * 104729);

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
        // The page title is part of the wall: a paper sign taped up above the posters.
        const title = data.events?.title || data.navigation?.events || 'Events';
        const sub = data.events?.sub || '';
        const html = `
            <section class="page-section">
                <div class="gv-wall-surface">
                <header class="gv-wall-sign">
                    ${tape('left', 11)}${tape('right', 23)}<i class="gv-paper" aria-hidden="true"></i>
                    <small>29<sup>th</sup> Genvision · BIOVINCI</small>
                    <h1>${esc(title)}</h1>
                    ${sub ? `<p>${esc(sub)}</p>` : ''}
                </header>
                ${events.length ? `
                <div class="gv-wall" role="list">
                    ${events.map((e, i) => `
                        <a class="gv-wall-pin" role="listitem" style="--tilt:${TILTS[i % TILTS.length]}" href="${esc(eventHref(e))}">
                            <div class="gv-wall-poster">${tape('left', seedOf(e.name, i))}${tape('right', seedOf(e.name, i + 7))}${(edge => `<div class="gv-wall-sheet"><div class="gv-wall-edge"><div class="gv-wall-print" style="clip-path:polygon(${edge.outer})">${posterFace(e, i)}<i class="gv-paper" aria-hidden="true"></i></div></div></div>`)(tornEdges(seedOf(e.name, i)))}</div>
                            <div class="gv-wall-caption"><i class="gv-slip" aria-hidden="true" style="clip-path:polygon(${tornEdges(seedOf(e.name, i + 50), .42, { points: 140, rough: 2.2, nick: 1.4, corner: .7 }).outer})"></i>${tape('label', seedOf(e.name, i + 13))}
                                <h2>${esc(e.name.trim())}</h2>
                                ${posterFacts(data, e, seats)}
                                <span class="gv-wall-open">${esc(data.navigation?.eventDetails || 'Event details')} ↗</span>
                            </div>
                        </a>`).join('')}
                </div>` : '<p class="botanical-empty gv-wall-empty" role="status">No events have been published yet.</p>'}
                </div>
            </section>`;
        return { html };
    }, { load: async () => ({ seats: await loadSeats() }) });
})();
