/* Speakers page: each speaker is a leaf torn from a Leonardo-style notebook. The cut-out portrait sits in a
   pencil-drawn frame and their areas of expertise are written around it as ink notes with arrows. */
(function () {
    'use strict';
    const { esc, img, cloudImg, pageHeader, speakerSlugs, speakerHref } = window.GV;
    const text = v => String(v ?? '').trim();
    const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI'];
    const TILTS = [-1.4, 1.1, -0.6, 1.6, -1.1, 0.7];

    const rng = seed => () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    const seedOf = (s, i) => [...String(s)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 99991, 17 + i * 101);

    // Ragged paper outline (percent polygon). The left edge is torn out of the binding, the rest only slightly uneven.
    function leafEdge(seed) {
        const r = rng(seed), pts = [];
        const side = (n, f) => { for (let k = 0; k <= n; k++) pts.push(f(k / n)); };
        side(24, t => [(t * 100).toFixed(2), (r() * 0.7).toFixed(2)]);
        side(30, t => [(100 - r() * 0.6).toFixed(2), (t * 100).toFixed(2)]);
        side(24, t => [(100 - t * 100).toFixed(2), (100 - r() * 0.7).toFixed(2)]);
        let x = 1.2;
        side(90, t => { x = Math.min(2.6, Math.max(0, x + (r() - 0.5) * 1.1)); return [(x + (r() < 0.12 ? r() * 1.4 : 0)).toFixed(2), (100 - t * 100).toFixed(2)]; });
        return pts.map(([x, y]) => `${x}% ${y}%`).join(',');
    }

    // A hand-drawn, slightly wobbly circle (two loose passes, like a pencil sketch).
    function sketchCircle(seed) {
        const r = rng(seed);
        const pass = (rad, start) => {
            let d = '';
            for (let k = 0; k <= 44; k++) {
                const a = start + (k / 40) * Math.PI * 2, w = rad + (r() - 0.5) * 2.6;
                d += `${k ? 'L' : 'M'}${(100 + Math.cos(a) * w).toFixed(1)} ${(100 + Math.sin(a) * w).toFixed(1)}`;
            }
            return d;
        };
        return `<path d="${pass(88, r() * 6)}"/><path d="${pass(92, r() * 6)}" opacity=".55"/>`;
    }

    // Ink arrow from a note towards the portrait. side: 'l' or 'r'.
    function arrow(side, seed) {
        const r = rng(seed), bend = 8 + r() * 14, drop = (r() - 0.5) * 18;
        const d = side === 'l'
            ? `M4 ${20 + drop / 3} Q ${30} ${20 - bend} 58 ${20 + drop}`
            : `M58 ${20 + drop / 3} Q ${32} ${20 - bend} 4 ${20 + drop}`;
        const [x, y] = side === 'l' ? [58, 20 + drop] : [4, 20 + drop];
        const dir = side === 'l' ? -1 : 1;
        return `<svg class="gv-folio-arrow" viewBox="0 0 62 40" aria-hidden="true"><path d="${d}"/><path d="M${x + dir * 8} ${y - 5} L${x} ${y} L${x + dir * 7} ${y + 6}"/></svg>`;
    }

    window.GV.start(data => {
        const items = (data.speakers.items || []).filter(item => text(item.name));
        const slugs = speakerSlugs(items);

        const leaves = items.map((s, i) => {
            const seed = seedOf(s.name, i);
            const topics = text(s.topics).split(/[,;\n]+/).map(t => t.trim()).filter(Boolean).slice(0, 6);
            const left = topics.filter((_, k) => k % 2 === 0), right = topics.filter((_, k) => k % 2 === 1);
            const line = [s.role, s.organisation].map(text).filter(Boolean).join(' · ');
            const when = [s.talkDate, s.talkTime].map(text).filter(Boolean).join(' · ');
            const photo = s.img ? cloudImg(img(s.img), 'w_520') : '';
            const initials = text(s.name).replace(/^(?:(?:prof|dr|mr|mrs|ms|miss|shri|smt)\.?\s+)+/i, '').split(/\s+/).slice(0, 2).map(w => w[0] || '').join('').toUpperCase();
            const note = (t, side, k) => `<li class="gv-folio-note is-${side}" style="--r:${((rng(seed + k * 7)() - 0.5) * 5).toFixed(1)}deg">${side === 'r' ? arrow('r', seed + k) : ''}<span>${esc(t)}</span>${side === 'l' ? arrow('l', seed + k) : ''}</li>`;
            return `
                <a class="gv-folio" role="listitem" href="${esc(speakerHref(slugs[i]))}" style="--tilt:${TILTS[i % TILTS.length]}deg">
                    <div class="gv-folio-sheet" style="clip-path:polygon(${leafEdge(seed)})">
                        <i class="gv-folio-mirror" aria-hidden="true">Observe · Mimic · Engineer</i>
                        <span class="gv-folio-no">Folio ${ROMAN[i] || i + 1}</span>
                        <div class="gv-folio-stage">
                            <ul class="gv-folio-notes is-l">${left.map((t, k) => note(t, 'l', k * 2)).join('')}</ul>
                            <div class="gv-folio-portrait">
                                <svg class="gv-folio-ring" viewBox="0 0 200 200" aria-hidden="true">${sketchCircle(seed)}<path d="M100 2 V198 M2 100 H198" class="gv-folio-guide"/></svg>
                                ${photo ? `<img src="${esc(photo)}" alt="${esc(s.name)}" loading="lazy">` : `<span class="gv-folio-initials">${esc(initials)}</span>`}
                            </div>
                            <ul class="gv-folio-notes is-r">${right.map((t, k) => note(t, 'r', k * 2 + 1)).join('')}</ul>
                        </div>
                        <ul class="gv-folio-list">${topics.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
                        <h2>${esc(s.name)}</h2>
                        ${line ? `<p class="gv-folio-role">${esc(line)}</p>` : ''}
                        ${s.talkTitle ? `<p class="gv-folio-talk">“${esc(s.talkTitle)}”${when ? ` <small>${esc(when)}</small>` : ''}</p>` : ''}
                        <span class="gv-folio-open">Read the folio →</span>
                        <i class="gv-paper" aria-hidden="true"></i>
                    </div>
                </a>`;
        }).join('');

        const html = `
            <section class="page-section gv-codex">
                ${pageHeader(data, 'speakers')}
                ${items.length
                    ? `<div class="gv-codex-grid" role="list">${leaves}</div>`
                    : `<p class="gv-coming-soon">${esc(data.speakers.emptyText || 'Speakers will be announced soon. Stay tuned!')}</p>`}
            </section>`;
        return { html };
    });
})();
