/* Speakers page, introduced like players before a cricket match on TV:
   1. The line-up: every speaker stands together at the top, movie-poster style, in front of the giant title.
   2. Below it, a broadcast screen: pick a speaker (or use the arrows) and they sweep in behind coloured wipe bars,
      with their photo, name, role, topics and talk on broadcast-style graphics.
   The giant "SPEAKERS" word at the top is where the menu transition's spotlights land. */
(function () {
    'use strict';
    const { esc, img, cloudImg, speakerSlugs, speakerHref } = window.GV;
    const text = v => String(v ?? '').trim();
    const bare = name => text(name).replace(/^(?:(?:prof|dr|mr|mrs|ms|miss|shri|smt)\.?\s+)+/i, '');
    const initials = name => bare(name).split(/\s+/).slice(0, 2).map(w => w[0] || '').join('').toUpperCase();
    const dayOf = s => { const m = text(s.talkDate).match(/day\s*(\d+)/i); return m ? Number(m[1]) : 0; };

    window.GV.start(data => {
        const all = (data.speakers.items || []).filter(item => text(item.name));
        const slugsAll = speakerSlugs(all);
        const title = text(data.speakers.title) || 'Speakers';
        const sub = text(data.speakers.sub);
        if (!all.length) {
            return { html: `<section class="page-section gv-stage-empty"><h1>${esc(title)}</h1><p class="gv-coming-soon">${esc(data.speakers.emptyText || 'Speakers will be announced soon. Stay tuned!')}</p></section>` };
        }

        // group by day (Day 1, Day 2, ...); speakers without a day come last, under a plain heading
        const people = all.map((s, i) => ({ s, slug: slugsAll[i], day: dayOf(s) }));
        const days = [...new Set(people.map(p => p.day))].sort((a, b) => (a || 99) - (b || 99));
        const groups = days.map(d => ({ day: d, list: people.filter(p => p.day === d) }));
        const order = groups.flatMap(g => g.list);
        const photo = s => s.img ? cloudImg(img(s.img), 'c_fill,g_face,ar_4:5,w_720') : '';

        const slide = ({ s, slug }, i) => {
            const name = bare(s.name), parts = name.split(/\s+/), last = parts.length > 1 ? parts.pop() : '', first = parts.join(' ');
            const topics = text(s.topics).split(/[,;\n]+/).map(t => t.trim()).filter(Boolean).slice(0, 5);
            const line = [s.role, s.organisation].map(text).filter(Boolean).join(' · ');
            // the day is shown by the grouping, so it is left out of the talk line
            const when = [text(s.talkDate).replace(/day\s*\d+\s*[·,\-–]?\s*/i, ''), s.talkTime, s.talkVenue].map(text).filter(v => v && v.toLowerCase() !== 'x').join(' · ');
            return `
                <article class="gv-bc-slide" id="speaker-${esc(slug)}" data-i="${i}" aria-hidden="true">
                    <div class="gv-bc-photo">
                        ${photo(s) ? `<img src="${esc(photo(s))}" alt="${esc(s.name)}"${i ? ' loading="lazy"' : ''}>` : `<span class="gv-bc-initials">${esc(initials(s.name))}</span>`}
                    </div>
                    <div class="gv-bc-info">
                        <h2 class="gv-bc-name${(last || first).length > 15 ? ' is-xlong' : (last || first).length > 11 ? ' is-long' : ''}"><span class="f">${esc(first || last)}</span>${first && last ? `<span class="l">${esc(last)}</span>` : ''}</h2>
                        ${line ? `<p class="gv-bc-bar"><span>${esc(line)}</span></p>` : ''}
                        ${topics.length ? `<ul class="gv-bc-topics">${topics.map((t, k) => `<li style="--k:${k}">${esc(t)}</li>`).join('')}</ul>` : ''}
                        ${text(s.talkTitle) ? `<p class="gv-bc-talk"><span>Talk</span>${esc(s.talkTitle)}${when ? `<small>${esc(when)}</small>` : ''}</p>` : ''}
                        <a class="gv-bc-link" href="${esc(speakerHref(slug))}">View full profile <span aria-hidden="true">→</span></a>
                    </div>
                </article>`;
        };

        const HEIGHTS = { 1: [1], 2: [.96, 1], 3: [.92, 1, .92], 4: [.9, 1, 1, .9], 5: [.86, .95, 1, .95, .86], 6: [.86, .94, 1, 1, .94, .86] };
        const heights = HEIGHTS[order.length] || order.map((_, i) => 1 - Math.abs(i - (order.length - 1) / 2) * .05);
        const cut = s => s.img ? cloudImg(img(s.img), 'w_760') : '';
        const many = order.length > 1;
        const html = `
            <div class="gv-stage gv-bc2">
                <header class="gv-lineup">
                    <div class="gv-lineup-title" aria-hidden="true"><span>${esc(title)}</span></div>
                    <div class="gv-lineup-head">
                        <p class="gv-lineup-kicker">29<sup>th</sup> Genvision · BIOVINCI</p>
                        <h1>${esc(title)}</h1>
                        ${sub ? `<p class="gv-lineup-sub">${esc(sub)}</p>` : ''}
                    </div>
                    <div class="gv-lineup-row" style="--n:${order.length}">
                        ${order.map(({ s, slug }, i) => `
                            <a class="gv-lineup-person" href="#speaker-${esc(slug)}" data-i="${i}" style="--h:${heights[i] || 1};--i:${i};--z:${10 - Math.round(Math.abs(i - (order.length - 1) / 2) * 2)}">
                                ${cut(s) ? `<img src="${esc(cut(s))}" alt="">` : `<span class="gv-lineup-initials">${esc(initials(s.name))}</span>`}
                                <span class="gv-lineup-name">${esc(s.name)}</span>
                            </a>`).join('')}
                    </div>
                    <span class="gv-lineup-cue" aria-hidden="true">Tap a speaker to meet them ↓</span>
                </header>
                <section class="gv-bc-screen" aria-roledescription="carousel" aria-label="${esc(title)}" tabindex="-1">
                    <div class="gv-bc-bg" aria-hidden="true"></div>
                    <div class="gv-bc-slides">${order.map(slide).join('')}</div>
                    <div class="gv-bc-wipe" aria-hidden="true"><i></i><i></i><i></i></div>
                    <div class="gv-bc-foot">
                        <span class="gv-bc-live" aria-hidden="true">Live · Genvision 2027</span>
                        <span class="gv-bc-now" aria-live="polite"></span>
                        ${many ? `<span class="gv-bc-ctrl">
                            <button type="button" class="gv-bc-prev" aria-label="Previous speaker">←</button>
                            <button type="button" class="gv-bc-next" aria-label="Next speaker">→</button>
                        </span>` : ''}
                    </div>
                </section>
            </div>`;
        return { html, after: main => wireBroadcast(main, order.length) };
    });

    function wireBroadcast(main, n) {
        const screen = main.querySelector('.gv-bc-screen');
        if (!screen) return;
        const slides = [...screen.querySelectorAll('.gv-bc-slide')], people = [...main.querySelectorAll('.gv-lineup-person')];
        const now = screen.querySelector('.gv-bc-now');
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        let cur = -1;
        const show = (i, how) => {
            i = (i + n) % n;
            if (i === cur) return;
            cur = i;
            slides.forEach((el, k) => { el.classList.toggle('is-on', k === i); el.setAttribute('aria-hidden', k === i ? 'false' : 'true'); });
            people.forEach(p => p.classList.toggle('is-picked', Number(p.dataset.i) === i));
            if (now) now.textContent = slides[i].querySelector('.gv-bc-photo img')?.alt || '';
            // replay the wipe
            screen.classList.remove('is-wipe'); void screen.offsetWidth; screen.classList.add('is-wipe');
            if (how === 'user') try { history.replaceState(null, '', '#' + slides[i].id); } catch { /* ignore */ }
        };
        screen.querySelector('.gv-bc-next')?.addEventListener('click', () => show(cur + 1, 'user'));
        screen.querySelector('.gv-bc-prev')?.addEventListener('click', () => show(cur - 1, 'user'));
        people.forEach(p => p.addEventListener('click', e => {
            e.preventDefault();
            show(Number(p.dataset.i), 'user');
            const r = screen.getBoundingClientRect();
            if (r.top < 70 || r.bottom > window.innerHeight) window.scrollTo({ top: r.top + window.scrollY - Math.max(80, (window.innerHeight - r.height) / 2), behavior: reduced ? 'auto' : 'smooth' });
        }));
        screen.addEventListener('keydown', e => { if (e.key === 'ArrowRight') show(cur + 1, 'user'); if (e.key === 'ArrowLeft') show(cur - 1, 'user'); });
        let sx = null;
        screen.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true });
        screen.addEventListener('touchend', e => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 50) show(cur + (dx < 0 ? 1 : -1), 'user'); });
        // a link to a speaker (#speaker-…) opens on that speaker; the screen's first speaker comes on when it scrolls into view
        const fromHash = slides.findIndex(el => '#' + el.id === decodeURIComponent(location.hash));
        if (fromHash >= 0) { show(fromHash); requestAnimationFrame(() => screen.scrollIntoView({ block: 'center' })); return; }
        if (!('IntersectionObserver' in window)) { show(0); return; }
        const io = new IntersectionObserver(es => { if (es[0].isIntersecting && cur < 0) { show(0); io.disconnect(); } }, { threshold: .3 });
        io.observe(screen);
    }
})();
