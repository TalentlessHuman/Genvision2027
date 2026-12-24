/* Speakers page, built like a keynote announcement:
   1. The line-up: every speaker stands together, movie-poster style, in front of a giant title.
   2. The spotlight: scrolling down, each speaker gets the whole stage in turn, their name huge behind them,
      a beam of light from above and their areas of expertise lighting up one by one. */
(function () {
    'use strict';
    const { esc, img, cloudImg, speakerSlugs, speakerHref } = window.GV;
    const text = v => String(v ?? '').trim();
    const pad = n => String(n).padStart(2, '0');
    const bare = name => text(name).replace(/^(?:(?:prof|dr|mr|mrs|ms|miss|shri|smt)\.?\s+)+/i, '');
    const lastName = name => { const w = bare(name).split(/\s+/); return w[w.length - 1] || bare(name); };
    const initials = name => bare(name).split(/\s+/).slice(0, 2).map(w => w[0] || '').join('').toUpperCase();
    // Line-up heights: the middle of the group stands a little taller, like a poster.
    const HEIGHTS = { 1: [1], 2: [.96, 1], 3: [.92, 1, .92], 4: [.9, 1, 1, .9], 5: [.86, .95, 1, .95, .86], 6: [.86, .94, 1, 1, .94, .86] };

    window.GV.start(data => {
        const items = (data.speakers.items || []).filter(item => text(item.name));
        const slugs = speakerSlugs(items);
        const title = text(data.speakers.title) || 'Speakers';
        const sub = text(data.speakers.sub);
        const photo = s => s.img ? cloudImg(img(s.img), 'w_760') : '';
        const heights = HEIGHTS[items.length] || items.map((_, i) => 1 - Math.abs(i - (items.length - 1) / 2) * .05);

        if (!items.length) {
            return { html: `<section class="page-section gv-stage-empty"><h1>${esc(title)}</h1><p class="gv-coming-soon">${esc(data.speakers.emptyText || 'Speakers will be announced soon. Stay tuned!')}</p></section>` };
        }

        const lineup = `
            <header class="gv-lineup">
                <div class="gv-lineup-title" aria-hidden="true"><span>${esc(title)}</span></div>
                <div class="gv-lineup-head">
                    <p class="gv-lineup-kicker">29<sup>th</sup> Genvision · BIOVINCI</p>
                    <h1>${esc(title)}</h1>
                    ${sub ? `<p class="gv-lineup-sub">${esc(sub)}</p>` : ''}
                </div>
                <div class="gv-lineup-row" style="--n:${items.length}">
                    ${items.map((s, i) => `
                        <a class="gv-lineup-person" href="#speaker-${esc(slugs[i])}" style="--h:${heights[i] || 1};--i:${i};--z:${10 - Math.round(Math.abs(i - (items.length - 1) / 2) * 2)}">
                            ${photo(s) ? `<img src="${esc(photo(s))}" alt="">` : `<span class="gv-lineup-initials">${esc(initials(s.name))}</span>`}
                            <span class="gv-lineup-name">${esc(s.name)}</span>
                        </a>`).join('')}
                </div>
                <span class="gv-lineup-cue" aria-hidden="true">Scroll to meet them ↓</span>
            </header>`;

        const scenes = items.map((s, i) => {
            const topics = text(s.topics).split(/[,;\n]+/).map(t => t.trim()).filter(Boolean).slice(0, 6);
            const line = [s.role, s.organisation].map(text).filter(Boolean).join(' · ');
            const when = [s.talkDate, s.talkTime, s.talkVenue].map(text).filter(Boolean).join(' · ');
            const big = lastName(s.name).toUpperCase();
            return `
                <section class="gv-scene${i % 2 ? ' is-flip' : ''}" id="speaker-${esc(slugs[i])}" style="--len:${Math.max(big.length, 5)}">
                    <div class="gv-scene-word" aria-hidden="true">${esc(big)}</div>
                    <div class="gv-scene-beam" aria-hidden="true"></div>
                    <div class="gv-scene-figure">
                        ${photo(s) ? `<img src="${esc(photo(s))}" alt="${esc(s.name)}" loading="lazy">` : `<span class="gv-scene-initials">${esc(initials(s.name))}</span>`}
                    </div>
                    <div class="gv-scene-info">
                        <p class="gv-scene-count">Speaker <b>${pad(i + 1)}</b> / ${pad(items.length)}</p>
                        <h2>${esc(s.name)}</h2>
                        ${line ? `<p class="gv-scene-role">${esc(line)}</p>` : ''}
                        ${topics.length ? `<ul class="gv-scene-topics">${topics.map((t, k) => `<li style="--k:${k}">${esc(t)}</li>`).join('')}</ul>` : ''}
                        ${s.talkTitle ? `<p class="gv-scene-talk"><span>Talk</span>${esc(s.talkTitle)}${when ? `<small>${esc(when)}</small>` : ''}</p>` : ''}
                        <a class="gv-scene-link" href="${esc(speakerHref(slugs[i]))}">View full profile <span aria-hidden="true">→</span></a>
                    </div>
                </section>`;
        }).join('');

        return {
            html: `<div class="gv-stage">${lineup}${scenes}</div>`,
            after(main) {
                const scenesEls = main.querySelectorAll('.gv-scene');
                if (!('IntersectionObserver' in window)) { scenesEls.forEach(el => el.classList.add('is-in')); return; }
                const io = new IntersectionObserver(entries => entries.forEach(e => {
                    if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
                }), { threshold: .28 });
                scenesEls.forEach(el => io.observe(el));
                main.querySelectorAll('.gv-lineup-person').forEach(a => a.addEventListener('click', ev => {
                    const target = main.querySelector(a.getAttribute('href'));
                    if (!target) return;
                    ev.preventDefault();
                    target.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
                }));
            }
        };
    });
})();
