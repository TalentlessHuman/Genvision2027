/*
 * First-visit tour of the home page: the page dims and a glowing spotlight moves to each key spot (the essentials,
 * the menu, Register/Login, the events, the announcement printer, Contact) with a short caption.
 * Shown once per browser; "Take the tour" at the bottom of every page replays it (index.html?tour=1).
 * Plain script, no modules; nothing is sent anywhere.
 */
(function () {
    'use strict';
    const DONE = 'gvTourDone';
    const params = new URLSearchParams(location.search);
    const asked = params.get('tour') === '1';
    const isHome = /(^|\/)(index\.html)?$/.test(location.pathname);
    let doneBefore = false;
    try { doneBefore = localStorage.getItem(DONE) === '1'; } catch (e) { /* storage blocked: show it */ }

    const vis = el => { if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
    const pick = (...sels) => { for (const s of sels) { const el = document.querySelector(s); if (vis(el)) return el; } return null; };
    const small = () => innerWidth < 760;

    function steps() {
        const menuBtn = '.nav-actions [data-open-menu]';
        return [
            { title: 'Welcome to Genvision 2027', text: 'Take a 30-second tour of the website?', center: true, first: true },
            { el: () => pick('.gv-scope-copy'), title: 'The essentials', text: 'Dates and venue at a glance. Register right here, or open the full schedule.' },
            { el: () => pick('.desktop-nav', menuBtn), title: 'Every page is up here', text: () => vis(document.querySelector('.desktop-nav'))
                ? 'Events, Schedule, Speakers, Team, Gallery, Bio-Arcade games, Stay & Food and more.'
                : 'Tap the menu for every page: Events, Schedule, Speakers, Team, Gallery, Bio-Arcade games, Stay & Food and more.' },
            { el: () => pick('.register-top'), title: 'Register or log in', text: 'One sign-up for all events. Then pick your events, form your team and follow everything in your participant dashboard.' },
            { el: () => pick('.gv-lbbox'), scroll: true, title: 'Featured events', text: 'Each event shows its seats left. Open one for its rules, rounds and prizes.' },
            { el: () => pick('.gv-printer'), title: 'Announcements', text: 'New updates print out here. Tap “Read it” for the full notice.' },
            { el: () => pick('.desktop-nav a[href$="contact.html"]', menuBtn), title: 'Questions?', text: 'The Contact page has a chat with the Genvision team and all our contact details.' },
            { title: 'You’re all set!', text: 'Replay this tour any time from “Take the tour” at the bottom of any page.', center: true, last: true }
        ];
    }

    let layer = null;
    function start() {
        if (layer) return;
        const list = steps();
        let i = 0, raf = 0, target = null, moved = 0;
        layer = document.createElement('div');
        layer.className = 'gv-tour';
        layer.innerHTML = `
            <div class="gv-tour-block"></div>
            <div class="gv-tour-hole is-center" aria-hidden="true"></div>
            <div class="gv-tour-card" role="dialog" aria-modal="true" aria-labelledby="gv-tour-t">
                <p class="gv-tour-count"></p>
                <h2 id="gv-tour-t"></h2>
                <p class="gv-tour-text"></p>
                <div class="gv-tour-acts">
                    <button type="button" class="gv-tour-skip"></button>
                    <span></span>
                    <button type="button" class="gv-tour-back">Back</button>
                    <button type="button" class="gv-tour-next"></button>
                </div>
            </div>`;
        document.body.appendChild(layer);
        const hole = layer.querySelector('.gv-tour-hole'), card = layer.querySelector('.gv-tour-card');
        const $ = s => card.querySelector(s);
        requestAnimationFrame(() => layer.classList.add('is-on'));

        const place = () => {
            raf = requestAnimationFrame(place);
            const pad = 10, cw = card.offsetWidth, ch = card.offsetHeight, gap = 16;
            if (!target) {
                hole.classList.add('is-center');
                Object.assign(hole.style, { left: innerWidth / 2 + 'px', top: innerHeight / 2 + 'px', width: '0px', height: '0px' });
                Object.assign(card.style, { left: Math.round((innerWidth - cw) / 2) + 'px', top: Math.round((innerHeight - ch) / 2) + 'px' });
                return;
            }
            hole.classList.remove('is-center');
            const r = target.getBoundingClientRect();
            const x = Math.max(4, r.left - pad), y = Math.max(4, r.top - pad);
            const w = Math.min(innerWidth - 8, r.right + pad) - x, h = Math.min(innerHeight - 8, r.bottom + pad) - y;
            Object.assign(hole.style, { left: x + 'px', top: y + 'px', width: Math.max(0, w) + 'px', height: Math.max(0, h) + 'px' });
            let top, left;
            if (small()) {
                // phones: the card sits at the bottom of the screen, or at the top when the spot is low down
                left = (innerWidth - cw) / 2;
                top = y + h / 2 > innerHeight * .55 ? 12 + (document.querySelector('.header')?.getBoundingClientRect().bottom || 0) : innerHeight - ch - 14;
            } else {
                const headerB = document.querySelector('.header')?.getBoundingClientRect().bottom || 0;
                left = Math.min(Math.max(12, x + w / 2 - cw / 2), innerWidth - cw - 12);
                if (y + h + gap + ch < innerHeight - 8) top = y + h + gap;                       // below the spot
                else if (y - gap - ch >= Math.max(8, headerB + 6) || y < headerB) top = y < headerB ? y + h + gap : y - gap - ch; // above it
                else {                                                                             // beside it
                    top = Math.min(Math.max(headerB + 12, y + h / 2 - ch / 2), innerHeight - ch - 12);
                    left = x + w + gap + cw < innerWidth - 8 ? x + w + gap : Math.max(12, x - gap - cw);
                }
            }
            // always fully on screen; if it would still cover the spot, park it at the screen's top or bottom edge
            const headerB2 = document.querySelector('.header')?.getBoundingClientRect().bottom || 0;
            top = Math.min(Math.max(top, 8), innerHeight - ch - 8);
            left = Math.min(Math.max(left, 8), innerWidth - cw - 8);
            const covers = left < x + w && left + cw > x && top < y + h && top + ch > y;
            if (covers) top = h > innerHeight * .6 || y + h / 2 <= innerHeight / 2 ? innerHeight - ch - 14 : Math.min(headerB2 + 10, innerHeight - ch - 8); // a spot taller than the screen: card at the bottom
            Object.assign(card.style, { left: Math.round(left) + 'px', top: Math.round(top) + 'px' });
        };

        const show = n => {
            // skip spots that aren't on this page right now (no announcement printing, say)
            while (n > 0 && n < list.length - 1 && list[n].el && !list[n].el()) n += n > i ? 1 : -1;
            i = Math.max(0, Math.min(list.length - 1, n));
            const s = list[i];
            const real = list.filter(x => !x.center && x.el && x.el()).length, idx = list.slice(0, i + 1).filter(x => !x.center && x.el && x.el()).length;
            $('.gv-tour-count').textContent = s.center ? 'Quick tour' : `Step ${idx} of ${real}`;
            $('h2').textContent = s.title;
            $('.gv-tour-text').textContent = typeof s.text === 'function' ? s.text() : s.text;
            $('.gv-tour-skip').textContent = s.first ? 'Not now' : 'Skip tour';
            $('.gv-tour-skip').hidden = !!s.last;
            $('.gv-tour-back').hidden = !!(s.first || i === 1);
            $('.gv-tour-next').textContent = s.first ? 'Start tour' : s.last ? 'Explore the site' : 'Next';
            target = s.center ? null : s.el();
            card.classList.remove('is-in'); void card.offsetWidth; card.classList.add('is-in');
            if (target) {
                const r = target.getBoundingClientRect(), headerH = document.querySelector('.header')?.getBoundingClientRect().bottom || 0;
                if (s.scroll || r.top < headerH || r.bottom > innerHeight) {
                    const mid = r.top + scrollY - Math.max(headerH + 20, (innerHeight - r.height) / 2 - (small() ? 60 : 0));
                    scrollTo({ top: Math.max(0, mid), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
                    moved++;
                }
            }
            $('.gv-tour-next').focus({ preventScroll: true });
        };

        const end = () => {
            try { localStorage.setItem(DONE, '1'); } catch (e) { /* ignore */ }
            cancelAnimationFrame(raf);
            document.removeEventListener('keydown', key, true);
            layer.classList.remove('is-on');
            const l = layer; layer = null;
            setTimeout(() => l.remove(), 350);
            if (moved) scrollTo({ top: 0, behavior: 'smooth' });
            if (asked) { const u = new URL(location.href); u.searchParams.delete('tour'); history.replaceState(history.state, '', u.pathname + u.search + u.hash); }
        };
        const key = e => {
            if (e.key === 'Escape') { e.preventDefault(); end(); }
            else if (e.key === 'ArrowRight') { e.preventDefault(); list[i].last ? end() : show(i + 1); }
            else if (e.key === 'ArrowLeft' && i > 1) { e.preventDefault(); show(i - 1); }
            else if (e.key === 'Tab') { // keep focus inside the card
                const b = [...card.querySelectorAll('button:not([hidden])')];
                const at = b.indexOf(document.activeElement);
                e.preventDefault(); b[(at + (e.shiftKey ? -1 : 1) + b.length) % b.length].focus();
            }
        };
        document.addEventListener('keydown', key, true);
        $('.gv-tour-next').addEventListener('click', () => list[i].last ? end() : show(i + 1));
        $('.gv-tour-back').addEventListener('click', () => show(i - 1));
        $('.gv-tour-skip').addEventListener('click', end);
        show(0);
        place();
    }
    window.GVTour = { start };

    // "Take the tour" at the bottom of the home page starts it here, without reloading
    document.addEventListener('click', e => {
        const a = e.target.closest && e.target.closest('a.gv-tour-link');
        if (!a || !isHome) return;
        e.preventDefault(); e.stopPropagation();
        scrollTo({ top: 0, behavior: 'auto' });
        setTimeout(start, 120);
    }, true);

    if (!isHome || (doneBefore && !asked)) return;
    // wait until the home page is drawn, its loading screen and any page transition are gone, then a short breath
    const ready = () => { const b = document.getElementById('gv-boot'); return (!b || b.classList.contains('is-done')) && !document.querySelector('.gv-navfx, .gv-navfx-in, #gv-early-veil') && !!document.querySelector('.gv-scope-copy'); };
    let waited = 0;
    const tick = () => {
        if (layer) return;
        if (ready()) { setTimeout(() => { if (ready()) start(); else setTimeout(tick, 300); }, asked ? 400 : 1200); return; }
        if ((waited += 300) < 30000) setTimeout(tick, 300);
    };
    setTimeout(tick, 600);
})();
