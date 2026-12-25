/* Speakers page, introduced like players before a cricket match on TV:
   1. A big broadcast screen: one speaker at a time sweeps in behind coloured wipe bars, with their photo,
      name, role, topics and talk on broadcast-style graphics, then the next speaker follows.
   2. Below it, the line-up: speakers grouped by day like two team sheets; click anyone to bring them on screen.
   The giant "SPEAKERS" word at the top is where the menu transition's spotlights land. */
(function () {
    'use strict';
    const { esc, img, cloudImg, speakerSlugs, speakerHref } = window.GV;
    const text = v => String(v ?? '').trim();
    const bare = name => text(name).replace(/^(?:(?:prof|dr|mr|mrs|ms|miss|shri|smt)\.?\s+)+/i, '');
    const honorific = name => (text(name).match(/^(?:(?:prof|dr|mr|mrs|ms|miss|shri|smt)\.?\s+)+/i) || [''])[0].trim();
    const initials = name => bare(name).split(/\s+/).slice(0, 2).map(w => w[0] || '').join('').toUpperCase();
    const dayOf = s => { const m = text(s.talkDate).match(/day\s*(\d+)/i); return m ? Number(m[1]) : 0; };
    const HOLD = 7000; // how long each speaker stays on screen before the next one comes on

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
        const thumb = s => s.img ? cloudImg(img(s.img), 'c_fill,g_face,w_160,h_160') : '';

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
                        <p class="gv-bc-label"><span>Speaker</span>${honorific(s.name) ? esc(honorific(s.name)) : 'Introducing'}</p>
                        <h2 class="gv-bc-name"><span class="f">${esc(first || last)}</span>${first && last ? `<span class="l">${esc(last)}</span>` : ''}</h2>
                        ${line ? `<p class="gv-bc-bar"><span>${esc(line)}</span></p>` : ''}
                        ${topics.length ? `<ul class="gv-bc-topics">${topics.map((t, k) => `<li style="--k:${k}">${esc(t)}</li>`).join('')}</ul>` : ''}
                        ${text(s.talkTitle) ? `<p class="gv-bc-talk"><span>Talk</span>${esc(s.talkTitle)}${when ? `<small>${esc(when)}</small>` : ''}</p>` : ''}
                        <a class="gv-bc-link" href="${esc(speakerHref(slug))}">View full profile <span aria-hidden="true">→</span></a>
                    </div>
                </article>`;
        };

        const many = order.length > 1;
        const html = `
            <div class="gv-stage gv-bc">
                <header class="gv-bc-head">
                    <p class="gv-lineup-kicker">29<sup>th</sup> Genvision · BIOVINCI</p>
                    ${sub ? `<p class="gv-lineup-sub">${esc(sub)}</p>` : ''}
                    <div class="gv-lineup-title" aria-hidden="true"><span>${esc(title)}</span></div>
                    <h1 class="gv-bc-h1">${esc(title)}</h1>
                </header>
                <section class="gv-bc-screen" aria-roledescription="carousel" aria-label="${esc(title)}">
                    <div class="gv-bc-bg" aria-hidden="true"></div>
                    <div class="gv-bc-slides">${order.map(slide).join('')}</div>
                    <div class="gv-bc-wipe" aria-hidden="true"><i></i><i></i><i></i></div>
                    <div class="gv-bc-foot">
                        <span class="gv-bc-live" aria-hidden="true">Live · Genvision 2027</span>
                        ${many ? `<span class="gv-bc-progress" aria-hidden="true"><i></i></span>
                        <span class="gv-bc-ctrl">
                            <button type="button" class="gv-bc-prev" aria-label="Previous speaker">←</button>
                            <button type="button" class="gv-bc-pause" aria-label="Pause">❚❚</button>
                            <button type="button" class="gv-bc-next" aria-label="Next speaker">→</button>
                        </span>` : ''}
                    </div>
                </section>
                <nav class="gv-bc-lineup" aria-label="Speaker line-up">
                    ${groups.map(g => `
                        <div class="gv-bc-team">
                            <h3>${g.day ? `Day ${g.day}` : (groups.length > 1 ? 'Also speaking' : 'Line-up')}</h3>
                            <div class="gv-bc-row">
                                ${g.list.map(p => `
                                    <a class="gv-bc-pick" href="#speaker-${esc(p.slug)}" data-i="${order.indexOf(p)}">
                                        <span class="ph">${thumb(p.s) ? `<img src="${esc(thumb(p.s))}" alt="" loading="lazy">` : `<b>${esc(initials(p.s.name))}</b>`}</span>
                                        <span class="nm">${esc(bare(p.s.name))}</span>
                                    </a>`).join('')}
                            </div>
                        </div>`).join('')}
                </nav>
            </div>`;
        return { html, after: main => wireBroadcast(main, order.length) };
    });

    function wireBroadcast(main, n) {
        const screen = main.querySelector('.gv-bc-screen');
        if (!screen) return;
        const slides = [...screen.querySelectorAll('.gv-bc-slide')], picks = [...main.querySelectorAll('.gv-bc-pick')];
        const bar = screen.querySelector('.gv-bc-progress i'), pauseBtn = screen.querySelector('.gv-bc-pause');
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        let cur = -1, userPaused = reduced, hover = false, visible = true;
        const sync = () => {
            const run = !userPaused && !hover && visible && !document.hidden && n > 1;
            screen.classList.toggle('is-paused', !run);
            if (pauseBtn) { pauseBtn.textContent = userPaused ? '▶' : '❚❚'; pauseBtn.setAttribute('aria-label', userPaused ? 'Play' : 'Pause'); }
        };
        const show = (i, fromUser) => {
            i = (i + n) % n;
            if (i === cur) return;
            cur = i;
            slides.forEach((el, k) => { el.classList.toggle('is-on', k === i); el.setAttribute('aria-hidden', k === i ? 'false' : 'true'); });
            picks.forEach(p => p.classList.toggle('is-on', Number(p.dataset.i) === i));
            // replay the wipe and the progress bar from the start
            screen.classList.remove('is-wipe'); void screen.offsetWidth; screen.classList.add('is-wipe');
            if (bar) { bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = ''; }
            const pick = picks.find(p => Number(p.dataset.i) === i);
            if (pick && fromUser !== 'init') pick.scrollIntoView({ block: 'nearest', inline: 'center', behavior: reduced ? 'auto' : 'smooth' });
            if (fromUser === true) try { history.replaceState(null, '', '#' + slides[i].id); } catch { /* ignore */ }
        };
        bar?.addEventListener('animationend', () => show(cur + 1));
        bar?.style.setProperty('--hold', HOLD + 'ms');
        screen.querySelector('.gv-bc-next')?.addEventListener('click', () => show(cur + 1, true));
        screen.querySelector('.gv-bc-prev')?.addEventListener('click', () => show(cur - 1, true));
        pauseBtn?.addEventListener('click', () => { userPaused = !userPaused; sync(); });
        picks.forEach(p => p.addEventListener('click', e => {
            e.preventDefault();
            show(Number(p.dataset.i), true);
            const r = screen.getBoundingClientRect();
            if (r.top < 60 || r.bottom > window.innerHeight) screen.scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' });
        }));
        screen.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { hover = true; sync(); } });
        screen.addEventListener('pointerleave', () => { hover = false; sync(); });
        screen.addEventListener('keydown', e => { if (e.key === 'ArrowRight') show(cur + 1, true); if (e.key === 'ArrowLeft') show(cur - 1, true); });
        // swipe on phones
        let sx = null;
        screen.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true });
        screen.addEventListener('touchend', e => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 50) show(cur + (dx < 0 ? 1 : -1), true); });
        if ('IntersectionObserver' in window) new IntersectionObserver(es => { visible = es[0].isIntersecting; sync(); }, { threshold: .35 }).observe(screen);
        document.addEventListener('visibilitychange', sync);
        // a link to a speaker (#speaker-…) opens on that speaker
        const fromHash = slides.findIndex(el => '#' + el.id === decodeURIComponent(location.hash));
        show(fromHash >= 0 ? fromHash : 0, 'init');
        sync();
    }
})();
