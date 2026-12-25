/*
 * Gallery page as a darkroom.
 * Under a red safelight, the first photo develops in a tray; the rest hang on drying lines with wooden pegs
 * and develop (fade in from blank paper) as they scroll into view. A tap opens the "enlarger": the photo
 * large under white light, with previous/next (arrow keys and swipe work too).
 * Backup of the previous design: gallery-classic.html (js/pages/gallery-classic.js).
 */
(function () {
    'use strict';
    const { esc, img, cloudImg } = window.GV;

    // small seeded random so each print keeps the same tilt and sway between visits
    const rand = seed => { let x = Math.sin(seed * 9301 + 49297) * 233280; return x - Math.floor(x); };

    window.GV.start(data => {
        const g = data.gallery || {};
        const items = (g.items || []).filter(e => e && e.img);
        const src = (e, w) => cloudImg(img(e.img), `c_limit,w_${w},q_auto,f_auto`);
        const label = (e, i) => e.caption && e.caption.trim() ? esc(e.caption.trim()) : `Nº ${String(i + 1).padStart(2, '0')}`;
        const hero = items[0];

        const html = `
            <section class="gv-dr">
                <div class="gv-dr-lamp" aria-hidden="true"><i></i></div>
                <header class="gv-dr-head">
                    <h1>${esc(g.title || 'Gallery')}</h1>
                    ${g.sub ? `<p>${esc(g.sub)}</p>` : ''}
                </header>
                ${items.length ? `
                <div class="gv-dr-bench">
                    <div class="gv-dr-tray" role="button" tabindex="0" data-open="0" aria-label="View photo">
                        <div class="gv-dr-liquid">
                            <div class="gv-dr-tray-print"><img src="${esc(src(hero, 900))}" alt=""></div>
                            <span class="gv-dr-ripple"></span><span class="gv-dr-ripple r2"></span>
                        </div>
                        <span class="gv-dr-tongs" aria-hidden="true"></span>
                    </div>
                    <p class="gv-dr-hint">Prints are still developing… tap any photo to see it under the enlarger.</p>
                </div>
                <div class="gv-dr-lines"></div>` : `
                <div class="gv-dr-bench is-empty">
                    <div class="gv-dr-tray"><div class="gv-dr-liquid"><span class="gv-dr-ripple"></span><span class="gv-dr-ripple r2"></span></div></div>
                    <p class="gv-dr-hint">${esc(g.emptyText || 'Photos will be announced soon. Stay tuned!')}</p>
                </div>`}
            </section>`;

        return {
            html,
            title: g.title || 'Gallery',
            after(main) {
                if (!items.length) return;
                const linesEl = main.querySelector('.gv-dr-lines');
                const developed = new Set();
                const io = 'IntersectionObserver' in window ? new IntersectionObserver(entries => entries.forEach(en => {
                    if (!en.isIntersecting) return;
                    const p = en.target; io.unobserve(p);
                    const im = p.querySelector('img');
                    const go = () => { p.classList.add('is-dev'); developed.add(p.dataset.open); };
                    im.complete ? setTimeout(go, 150) : (im.addEventListener('load', go, { once: true }), im.addEventListener('error', go, { once: true }));
                }), { rootMargin: '0px 0px -12% 0px', threshold: .25 }) : null;

                const perRow = () => innerWidth < 560 ? 2 : innerWidth < 980 ? 3 : 4;
                let current = 0;
                const drawLines = () => {
                    const n = perRow(); current = n;
                    const rest = items.map((e, i) => i).slice(1);
                    const rows = [];
                    for (let i = 0; i < rest.length; i += n) rows.push(rest.slice(i, i + n));
                    linesEl.innerHTML = rows.map((row, r) => `
                        <div class="gv-dr-line" style="--n:${n}; --k:${row.length}">
                            <svg class="gv-dr-string" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true"><path d="M0 1 Q50 ${6 + (r % 2) * 2} 100 1" /></svg>
                            ${row.map((i, k) => {
                                const tilt = (rand(i + 1) * 6 - 3).toFixed(2), dur = (5 + rand(i + 7) * 3).toFixed(2), drop = (Math.sin((k + .5) / n * Math.PI) * (6 + (r % 2) * 2) * .55).toFixed(1);
                                return `<figure class="gv-print${developed.has(String(i)) ? ' is-dev' : ''}" role="button" tabindex="0" data-open="${i}" aria-label="View photo"
                                    style="--tilt:${tilt}deg; --dur:${dur}s; --drop:${drop}px; --delay:${(k * .18).toFixed(2)}s">
                                    <span class="gv-peg" aria-hidden="true"></span>
                                    <div class="gv-print-photo"><img src="${esc(src(items[i], 640))}" alt="" loading="lazy"></div>
                                    <figcaption>${label(items[i], i)}</figcaption>
                                </figure>`;
                            }).join('')}
                        </div>`).join('');
                    linesEl.querySelectorAll('.gv-print').forEach(p => p.classList.contains('is-dev') || (io ? io.observe(p) : p.classList.add('is-dev')));
                };
                drawLines();
                let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (perRow() !== current && document.body.contains(linesEl)) drawLines(); }, 200); });

                // tray print develops once its photo is loaded
                const trayImg = main.querySelector('.gv-dr-tray-print img');
                const devTray = () => main.querySelector('.gv-dr-tray').classList.add('is-dev');
                trayImg.complete ? setTimeout(devTray, 300) : trayImg.addEventListener('load', devTray, { once: true });

                // ---- enlarger (lightbox) ----
                let box = null, at = 0;
                const show = i => {
                    at = (i + items.length) % items.length;
                    const e = items[at];
                    const pic = box.querySelector('.gv-enl-photo img');
                    box.querySelector('.gv-enl-photo').classList.remove('is-on');
                    pic.onload = () => box.querySelector('.gv-enl-photo').classList.add('is-on');
                    pic.src = src(e, 1800);
                    box.querySelector('.gv-enl-cap').innerHTML = label(e, at);
                };
                const close = () => { if (!box) return; box.classList.add('is-closing'); const b = box; box = null; setTimeout(() => b.remove(), 250); document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
                const onKey = ev => { if (ev.key === 'Escape') close(); else if (ev.key === 'ArrowRight') show(at + 1); else if (ev.key === 'ArrowLeft') show(at - 1); };
                const open = i => {
                    box = document.createElement('div');
                    box.className = 'gv-enl';
                    box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Photo');
                    box.innerHTML = `
                        <div class="gv-enl-light" aria-hidden="true"></div>
                        <button class="gv-enl-close" type="button" aria-label="Close">✕</button>
                        ${items.length > 1 ? '<button class="gv-enl-nav prev" type="button" aria-label="Previous photo">‹</button><button class="gv-enl-nav next" type="button" aria-label="Next photo">›</button>' : ''}
                        <figure class="gv-enl-print"><div class="gv-enl-photo"><img alt=""></div><figcaption class="gv-enl-cap"></figcaption></figure>`;
                    box.addEventListener('click', ev => {
                        if (ev.target.closest('.gv-enl-close') || ev.target === box || ev.target.classList.contains('gv-enl-light')) close();
                        else if (ev.target.closest('.prev')) show(at - 1);
                        else if (ev.target.closest('.next')) show(at + 1);
                    });
                    let sx = null;
                    box.addEventListener('touchstart', ev => { sx = ev.touches[0].clientX; }, { passive: true });
                    box.addEventListener('touchend', ev => { if (sx == null) return; const dx = ev.changedTouches[0].clientX - sx; if (Math.abs(dx) > 50) show(at + (dx < 0 ? 1 : -1)); sx = null; });
                    document.body.appendChild(box);
                    document.body.style.overflow = 'hidden';
                    document.addEventListener('keydown', onKey);
                    show(i);
                    box.querySelector('.gv-enl-close').focus();
                };
                const room = main.querySelector('.gv-dr');
                room.addEventListener('click', ev => { const t = ev.target.closest('[data-open]'); if (t) open(Number(t.dataset.open)); });
                room.addEventListener('keydown', ev => { const t = ev.target.closest('[data-open]'); if (t && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); open(Number(t.dataset.open)); } });
            }
        };
    });
})();
