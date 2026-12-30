/*
 * Genvision 2027 – shared code for every page (plain JavaScript, no frameworks).
 * - Loads the website content from the Genvision server (live, so admin edits show straight away).
 *   If the server can't be reached, it uses the copy bundled in the data/ folder.
 * - Draws the header, phone menu, footer and announcement pop-up.
 * - Each page file (js/pages/*.js) calls GV.start(renderPage).
 */
(function () {
    'use strict';

    // Server that holds the content, registration and admin. Change here if it ever moves.
    const MAIN_SITE = 'https://genvision2027.onrender.com';
    const API = MAIN_SITE + '/api';
    const REGISTRATION_URL = 'https://genvision-registration.onrender.com/';

    // Page files of this site. Bio-Arcade and the student dashboard stay on the main server.
    const PAGES = {
        home: 'index.html',
        about: 'about.html',
        events: 'events.html',
        schedule: 'schedule.html',
        team: 'team.html',
        speakers: 'speakers.html',
        gallery: 'gallery.html',
        game: MAIN_SITE + '/game',
        testimonials: 'feedback.html',
        nearby: 'stay-food.html',
        contact: 'contact.html'
    };
    // Images kept in this folder; any other "/..." image is loaded from the main server.
    const LOCAL_ASSETS = { '/biovinci-logo.svg': 'assets/biovinci-logo.svg', '/genvision-footer-logo.png': 'assets/genvision-footer-logo.png' };

    const D = window.GVD;

    // ---------- menu transitions ----------
    // Each menu item has its own transition (NAV_FX). The page that opens starts on the transition's last frame
    // (stored for a moment in sessionStorage) and fades it away, so the effect carries across the page change.
    const navReduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // what the page does on arrival (runs once it is drawn); pages without one just fade the veil
    const NAV_ARRIVE = {
    };
    let navArrive = null; // { kind, veil, t0 } while the arrival plays
    let navArriveData = null; // what the previous page handed over (the speaker's photo and name)
    let spStage = null, spFlight = null; // the speaker profile's arrival layer and flight
    (function navEntry() {
        let kind = null;
        try { kind = sessionStorage.getItem('gvNavFx'); sessionStorage.removeItem('gvNavFx'); navArriveData = JSON.parse(sessionStorage.getItem('gvNavData') || 'null'); sessionStorage.removeItem('gvNavData'); } catch { /* storage blocked */ }
        const early = document.getElementById('gv-early-veil'); // put up by the page's <head> (the transition's last frame)
        try { sessionStorage.removeItem('gvNavLast'); } catch { /* ignore */ }
        if (early?.classList.contains('is-back-veil')) return; // the previous page's last frame on the way back: replayBack takes it down
        if (!kind || navReduced()) { early?.remove(); document.documentElement.classList.remove('gv-arriving'); return; }
        const veil = early || document.createElement('div');
        veil.className = `gv-navfx-in is-${kind}`;
        if (!early) document.documentElement.appendChild(veil);
        navArrive = { kind, veil, t0: 0 };
        if (kind === 'speaker' || kind === 'event') try { spArrivalStage(navArriveData); } catch { /* no flight, the page just fades in */ }
        if (kind === 'speaker' || kind === 'event') { let fx = null; try { fx = JSON.parse(sessionStorage.getItem('gvNavFxData') || 'null'); sessionStorage.removeItem('gvNavFxData'); } catch { /* none */ } setTimeout(() => navGuard(kind, fx), 0); }
        const fade = () => { document.documentElement.classList.remove('gv-arriving'); setTimeout(() => { if (!document.querySelector('.gv-navfx')) document.documentElement.classList.remove('gv-nav-keep'); }, 900); if (!veil.isConnected) return; veil.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ['events', 'schedule', 'team', 'speakers', 'gallery', 'testimonials', 'nearby', 'contact'].includes(kind) ? 260 : 650, easing: 'cubic-bezier(.3,.6,.3,1)', fill: 'forwards' }).onfinish = () => veil.remove(); };
        if (kind === 'home') {
            // the home page lifts the veil once its microscope slide is painted (from the saved picture this is quick)
            window.addEventListener('gv:home-painted', () => setTimeout(fade, 60), { once: true });
        } else if (kind !== 'speaker' && kind !== 'event' && !NAV_ARRIVE[kind]) {
            // keep the transition's colour up until the new page has actually drawn its content,
            // so the plain loading screen (logo on navy) never flashes between the two pages
            window.addEventListener('gv:drawn', () => requestAnimationFrame(() => setTimeout(fade, 60)), { once: true });
        }
        document.documentElement.classList.add('gv-arriving', 'gv-nav-keep');
        setTimeout(() => { if (navArrive?.veil === veil && !navArrive.t0) { navArrive = null; fade(); } }, 2500); // never leave it up
    })();
    // runs after every draw: the page is drawn again when fresh content arrives, so a running arrival
    // is started again on the new elements at the point it had reached
    function navArrived(root) {
        if (!navArrive || !NAV_ARRIVE[navArrive.kind]) return;
        const first = !navArrive.t0, now = performance.now();
        if (first) navArrive.t0 = now;
        const elapsed = now - navArrive.t0;
        if (elapsed > 1800) { navArrive = null; return; }
        const anims = NAV_ARRIVE[navArrive.kind](root, first ? navArrive.veil : null);
        if (!anims && first) { const v = navArrive.veil; v.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 500, fill: 'forwards' }).onfinish = () => v.remove(); navArrive = null; return; }
        if (anims && !first) anims.forEach(a => { if (a) a.currentTime = elapsed; });
        setTimeout(() => { navArrive = null; }, 1800 - elapsed);
    }

    // the element tiles of the Contact transition: [symbol, name, group]
    const NAV_PT = [['Em', 'Email', 'contact'], ['Ph', 'Phone', 'contact'], ['Ad', 'Venue', 'contact'], ['Ch', 'Chat', 'ai'], ['Oc', 'Coordinators', 'people'], ['Gv', 'Genvision', 'people'],
        ['Ig', 'Instagram', 'social'], ['In', 'LinkedIn', 'social'], ['Yt', 'YouTube', 'social'], ['Bs', 'BSBE', 'contact'], ['Ib', 'IIT Bombay', 'contact'], ['Hi', 'Hello', 'ai']];
    const NAV_FX = {
        // Events: the lights go down like a cinema, then the marquee sign comes out of the screen toward you
        // and lands where it sits on the Events page; its bulbs flicker on, and the Events page opens under it
        events(stage, lite) {
            let title = 'Events', sub = '';
            try { const c = JSON.parse(localStorage.getItem('gv_static_content') || 'null'); title = (c?.events?.title || c?.navigation?.events || title).trim(); sub = (c?.events?.sub || sub).trim(); } catch { /* use defaults */ }
            const top = navMarqueeTop();
            stage.innerHTML = `<i class="gv-navfx-flash is-events"></i>
                <header class="gv-marquee gv-fx-mq" style="top:${top}px"><div class="gv-marquee-sign"><i class="gv-bulbs"></i>
                    <h1>${esc(title)}</h1>${sub ? `<p class="gv-marquee-bottom">${esc(sub)}</p>` : ''}</div></header>`;
            const sign = stage.querySelector('.gv-marquee-sign');
            stage.querySelector('.gv-navfx-flash').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 380, easing: 'ease-in', fill: 'forwards' });
            sign.animate([
                { transform: `translate3d(0, ${lite ? 30 : 60}px, ${lite ? 520 : 780}px) rotateX(-16deg)`, opacity: 0, filter: 'blur(10px) brightness(1.6)', easing: 'cubic-bezier(.35,.1,.3,1)' },
                { offset: .18, opacity: 1 },
                { offset: .66, transform: 'translate3d(0, 0, -40px) rotateX(4deg)', filter: 'blur(0) brightness(1.15)', easing: 'ease-out' },
                { offset: .82, transform: 'translate3d(0, 0, 10px) rotateX(-1deg)', easing: 'ease-in-out' },
                { transform: 'none', opacity: 1, filter: 'none' }
            ], { duration: 1300, delay: 200, easing: 'linear', fill: 'both' });
            stage.animate([{ transform: 'none' }, { transform: 'translateY(4px)' }, { transform: 'translateY(-2px)' }, { transform: 'none' }], { duration: 260, delay: 1060 });
            sign.querySelector('.gv-bulbs').animate([{ opacity: 0 }, { opacity: .7, offset: .2 }, { opacity: .1, offset: .3 }, { opacity: 1, offset: .5 }, { opacity: .4, offset: .6 }, { opacity: 1 }], { duration: 600, delay: 1200, fill: 'both' });
            return 1950;
        },
        // Schedule: a metro train rushes across; the printed map sheet is laid down behind it, landing where it
        // sits on the Schedule page, with "Mind the timeline" on it
        schedule(stage, lite) {
            let sub = 'Tentative schedule · subject to change', days = 2;
            try { const c = JSON.parse(localStorage.getItem('gv_static_content') || 'null'); sub = (c?.schedule?.sub ?? sub).trim(); days = Math.max(1, Math.min(3, (c?.schedule?.days || []).length || days)); } catch { /* defaults */ }
            const vw = window.innerWidth, vh = window.innerHeight, phone = vw <= 560;
            const box = navSheetBox();
            // the train: rendered metro cars (assets/fx, 40px per metre) on a rendered track, shown at k of that size
            const k = phone ? .4 : .68, cars = phone ? 2 : 3, R = NAV_TRAIN;
            const parts = []; let x = 0;
            for (let i = 0; i < cars; i++) {
                const m = i ? R.mid : R.head;
                if (i) x += (parts[i - 1].m.body_x1 + 18 - m.body_x0) * k;
                parts.push({ x, m, src: i ? 'train-mid' : 'train-head' });
            }
            const L = Math.round(x + parts[cars - 1].m.w * k), carH = Math.round(R.head.h * k);
            const trackY = Math.min(vh - carH - 40, box.top + (phone ? 250 : 190));
            const train = `<div class="gv-fx-train" style="top:${trackY}px;width:${L}px;height:${carH}px">
                <i class="gv-fx-lamp-beam" style="top:${Math.round(122 * k)}px;height:${Math.round(300 * k)}px;margin-top:-${Math.round(150 * k)}px"></i>
                ${parts.map(p => `<img src="${navFxAsset(p.src)}" alt="" style="left:${Math.round(p.x)}px;width:${Math.round(p.m.w * k)}px;height:${carH}px">`).join('')}</div>`;
            const railTop = Math.round(trackY + (R.head.rail - R.track.rail) * k);
            stage.innerHTML = `<i class="gv-navfx-flash is-schedule"></i>
                <div class="gv-fx-sheet" style="top:${box.top}px;left:${box.left}px;width:${box.width}px">
                    <h1>Mind the timeline</h1>${sub ? `<p>${esc(sub)}</p>` : ''}<span class="gv-fx-lines">${Array.from({ length: days }, (_, i) => `<i class="l${i % 3}"></i>`).join('')}</span>
                </div>
                <i class="gv-fx-rail" style="top:${railTop}px;height:${Math.round(R.track.h * k)}px;background-image:url('${navFxAsset('train-track')}');background-size:${Math.round(R.track.w * k)}px 100%"></i>${train}`;
            const sheet = stage.querySelector('.gv-fx-sheet'), svg = stage.querySelector('.gv-fx-train');
            stage.querySelector('.gv-navfx-flash').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: 'ease-in', fill: 'forwards' });
            stage.querySelector('.gv-fx-rail').animate([{ opacity: 0, transform: 'scaleX(0)' }, { opacity: 1, transform: 'scaleX(1)' }], { duration: 320, delay: 120, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'both' });
            const x0 = vw + 30, x1 = -L - 30, D = lite ? 1050 : 1250;
            // the rails fade once the train has gone, leaving just the map
            stage.querySelector('.gv-fx-rail').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, delay: 300 + D - 120, fill: 'forwards', composite: 'replace' });
            // rushes in, eases a little through the middle, then speeds away
            const run = svg.animate([{ transform: `translateX(${x0}px)` }, { transform: `translateX(${(x0 + x1) / 2 + L * .15}px)`, offset: .5 }, { transform: `translateX(${x1}px)` }],
                { duration: D, delay: 300, easing: 'cubic-bezier(.45,.05,.55,.95)', fill: 'both' });
            // the sheet is laid down behind the train's last car
            sheet.style.clipPath = `inset(0 0 0 ${box.width}px)`;
            const follow = () => {
                const m = new DOMMatrixReadOnly(getComputedStyle(svg).transform);
                const tail = m.m41 + L;
                sheet.style.clipPath = `inset(0 0 0 ${Math.max(0, Math.min(box.width, tail - box.left))}px)`;
                if (run.playState === 'running' && stage.isConnected) requestAnimationFrame(follow);
                else sheet.style.clipPath = 'none';
            };
            requestAnimationFrame(follow);
            return 300 + D + 260;
        },
        // Team: night falls, stars come out, a constellation draws itself, and "Our Team" shines into place
        team(stage, lite) {
            let title = 'Our Team';
            try { const c = JSON.parse(localStorage.getItem('gv_static_content') || 'null'); title = (c?.team?.title || title).trim(); } catch { /* default */ }
            const vw = window.innerWidth, vh = window.innerHeight, phone = vw <= 560;
            const top = navTeamTop(), fs = Math.max(52, Math.min(110, vw * .08));
            const cy = top + fs * .5; // middle of the title line
            // background stars
            const dots = Array.from({ length: lite ? 70 : 140 }, () => {
                const x = Math.random() * 100, y = Math.random() * 100, r = Math.random() < .12 ? 2.2 : Math.random() * 1.4 + .5;
                return `<i style="left:${x}%;top:${y}%;width:${r}px;height:${r}px;--d:${(Math.random() * 600).toFixed(0)}ms"></i>`;
            }).join('');
            // a constellation around the title: a gentle arc of bright stars
            // a constellation around the title: stars on a loose ring, so its lines never cross the words
            const n = phone ? 7 : 9, rx = Math.min(vw * .44, 560), ry = Math.max(fs * 1.55, phone ? 120 : 160), ccy = cy + fs * .35;
            const jitter = [1, .86, 1.08, .93, 1.05, .88, 1.1, .95, 1.02];
            const pts = Array.from({ length: n }, (_, i) => {
                const a = (200 + (i / (n - 1)) * 300) * Math.PI / 180, k = jitter[i % jitter.length];
                return [Math.round(vw / 2 + rx * k * Math.cos(a)), Math.round(Math.max(76, Math.min(vh - 40, ccy + ry * k * Math.sin(a))))];
            });
            const path = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0]} ${p[1]}`).join(' ');
            stage.innerHTML = `<i class="gv-navfx-flash is-team"></i><div class="gv-fx-stars">${dots}</div>
                <svg class="gv-fx-cons" width="${vw}" height="${vh}" viewBox="0 0 ${vw} ${vh}"><path d="${path}" pathLength="1"/>
                ${pts.map((p, i) => `<g class="gv-fx-star" style="--i:${i}" transform="translate(${p[0]} ${p[1]})"><circle r="10" class="halo"/><circle r="2.6"/></g>`).join('')}</svg>
                <div class="gv-fx-teamhead" style="top:${top}px"><h1>${esc(title)}</h1><p>Hover or tap a star</p></div>`;
            const T = lite ? .85 : 1;
            stage.querySelector('.gv-navfx-flash').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 350 * T, easing: 'ease-in', fill: 'forwards' });
            stage.querySelectorAll('.gv-fx-stars i').forEach(d => d.animate([{ opacity: 0, transform: 'scale(.2)' }, { opacity: 1, transform: 'scale(1)' }],
                { duration: 380, delay: (150 + parseFloat(d.style.getPropertyValue('--d'))) * T, easing: 'ease-out', fill: 'both' }));
            stage.querySelectorAll('.gv-fx-star').forEach((g, i) => g.animate([{ opacity: 0, transform: `${g.getAttribute('transform')} scale(0)` }, { opacity: 1, transform: `${g.getAttribute('transform')} scale(1.4)`, offset: .6 }, { opacity: 1, transform: `${g.getAttribute('transform')} scale(1)` }],
                { duration: 320, delay: (420 + i * 80) * T, easing: 'ease-out', fill: 'both' }));
            const line = stage.querySelector('.gv-fx-cons path');
            line.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: (380 + n * 70) * T, delay: 460 * T, easing: 'cubic-bezier(.4,.1,.3,1)', fill: 'both' });
            // the title shines in, and the constellation dims behind it
            const head = stage.querySelector('.gv-fx-teamhead');
            head.querySelector('h1').animate([{ opacity: 0, filter: 'blur(8px)', clipPath: 'inset(0 100% 0 0)', letterSpacing: '.12em' }, { opacity: 1, filter: 'blur(0)', clipPath: 'inset(0 0% 0 0)', letterSpacing: '0em' }],
                { duration: 620 * T, delay: 1050 * T, easing: 'cubic-bezier(.3,.7,.3,1)', fill: 'both' });
            head.querySelector('p').animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 360 * T, delay: 1450 * T, fill: 'both' });
            stage.querySelector('.gv-fx-cons').animate([{ opacity: 1 }, { opacity: .25 }], { duration: 500 * T, delay: 1300 * T, fill: 'forwards' });
            return 1950 * T;
        },
        // Speakers: the stage goes dark, three spotlight beams sweep across searching, meet on the middle and light
        // up "SPEAKERS" letter by letter; then the stage lights come up
        speakers(stage, lite) {
            let title = 'Speakers';
            try { const c = JSON.parse(localStorage.getItem('gv_static_content') || 'null'); title = (c?.speakers?.title || c?.navigation?.speakers || title).trim(); } catch { /* default */ }
            const vw = window.innerWidth, vh = window.innerHeight, word = navSpeakerWord(), T = lite ? .85 : 1;
            const letters = [...title.toUpperCase()].map((ch, i) => `<span style="--i:${i}">${ch === ' ' ? '&nbsp;' : esc(ch)}</span>`).join('');
            const origins = [[.12, -.04], [.5, -.08], [.88, -.04]];
            stage.innerHTML = `<i class="gv-navfx-flash is-speakers"></i><i class="gv-fx-dark"></i>
                <i class="gv-fx-stagelight"></i>
                <div class="gv-fx-spkword is-letters" style="top:${word.top}px;font-size:${word.fs}px"><span>${letters}</span></div>
                ${origins.map(([x, y], i) => `<i class="gv-fx-beam b${i}" style="left:${x * 100}%;top:${y * 100}%"><i></i></i>`).join('')}
`;
            stage.querySelector('.gv-navfx-flash').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300 * T, easing: 'ease-in', fill: 'forwards' });
            const dark = stage.querySelector('.gv-fx-dark');
            dark.animate([{ opacity: 0 }, { opacity: 1, offset: .2 }, { opacity: 1, offset: .75 }, { opacity: 0 }], { duration: 2000 * T, fill: 'both' });
            // each beam sweeps, crosses the others, then settles pointing at the word
            const ty = word.top + word.fs * .4, spots = [vw * .3, vw * .5, vw * .7];
            const aim = (x0, y0, tx, ty2) => -Math.atan2(tx - x0, ty2 - y0) * 180 / Math.PI;
            stage.querySelectorAll('.gv-fx-beam').forEach((beam, i) => {
                const x0 = origins[i][0] * vw, y0 = origins[i][1] * vh;
                const sweep = [[-38, 30, -20], [28, -32, 18], [34, -26, 22]][i];
                beam.animate([
                    { transform: `rotate(${sweep[0]}deg)`, opacity: 0 },
                    { transform: `rotate(${sweep[0] * .8}deg)`, opacity: 1, offset: .12 },
                    { transform: `rotate(${sweep[1]}deg)`, offset: .45 },
                    { transform: `rotate(${sweep[2]}deg)`, offset: .7 },
                    { transform: `rotate(${aim(x0, y0, spots[i], ty)}deg)`, opacity: 1 }
                ], { duration: 1250 * T, delay: 250 * T, easing: 'cubic-bezier(.45,.05,.4,1)', fill: 'both' });
                beam.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400 * T, delay: 1750 * T, fill: 'forwards', composite: 'replace' });
            });
            // letters light up one by one, left to right, as the beams arrive
            const spans = stage.querySelectorAll('.gv-fx-spkword span span');
            spans.forEach((sp, i) => sp.animate([
                { opacity: .04, filter: 'brightness(1)' },
                { opacity: 1, filter: 'brightness(2.6) drop-shadow(0 0 18px rgba(92,225,230,.9))', offset: .35 },
                { opacity: 1, filter: 'brightness(1)' }
            ], { duration: 520 * T, delay: (1150 + i * (420 / Math.max(1, spans.length - 1))) * T, easing: 'ease-out', fill: 'both' }));
            stage.querySelector('.gv-fx-stagelight').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500 * T, delay: 1650 * T, fill: 'both' });
            stage.querySelector('.gv-fx-spkkicker')?.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 360 * T, delay: 1800 * T, fill: 'both' });
            return 2250 * T;
        },
        // Gallery: the lights go out, the red safelight flickers on, and "Gallery" develops in place like a print in the tray
        gallery(stage, lite) {
            let title = 'Moments from past editions', sub = '';
            try { const c = JSON.parse(localStorage.getItem('gv_static_content') || 'null'); title = (c?.gallery?.title || title).trim(); sub = (c?.gallery?.sub ?? sub).trim(); } catch { /* defaults */ }
            const box = navGalleryBox(), T = lite ? .85 : 1;
            stage.innerHTML = `<i class="gv-navfx-flash is-black"></i><i class="gv-navfx-flash is-gallery"></i>
                <div class="gv-fx-lamp" style="top:${box.lampTop}px;right:${box.lampRight}px"><i></i></div>
                <div class="gv-fx-galhead" style="top:${box.top}px;left:${box.left}px;width:${box.width}px">
                    <h1>${esc(title)}</h1>${sub ? `<p>${esc(sub)}</p>` : ''}<i class="gv-fx-wash"></i>
                </div>`;
            const [black, red] = stage.querySelectorAll('.gv-navfx-flash');
            black.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260 * T, easing: 'ease-in', fill: 'forwards' });
            // the safelight stutters on, and the room fills with red
            stage.querySelector('.gv-fx-lamp i').animate([{ opacity: 0 }, { opacity: .8, offset: .15 }, { opacity: .1, offset: .25 }, { opacity: 1, offset: .45 }, { opacity: .5, offset: .55 }, { opacity: 1 }],
                { duration: 520 * T, delay: 320 * T, fill: 'both' });
            stage.querySelector('.gv-fx-lamp').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200 * T, delay: 260 * T, fill: 'both' });
            red.animate([{ opacity: 0 }, { opacity: .7, offset: .3 }, { opacity: .2, offset: .45 }, { opacity: 1 }], { duration: 560 * T, delay: 340 * T, fill: 'both' });
            // the title develops: a faint ghost, then the image builds up unevenly while the developer washes over it
            const head = stage.querySelector('.gv-fx-galhead');
            head.querySelector('h1').animate([
                { opacity: 0, filter: 'blur(6px) contrast(.4) brightness(2)', letterSpacing: '.02em' },
                { opacity: .25, filter: 'blur(4px) contrast(.6) brightness(1.6)', offset: .3 },
                { opacity: .7, filter: 'blur(1.5px) contrast(.85) brightness(1.2)', offset: .7 },
                { opacity: 1, filter: 'blur(0) contrast(1) brightness(1)', letterSpacing: '-.01em' }
            ], { duration: 900 * T, delay: 820 * T, easing: 'ease-in-out', fill: 'both' });
            const p = head.querySelector('p');
            if (p) p.animate([{ opacity: 0, filter: 'blur(4px)' }, { opacity: 1, filter: 'blur(0)' }], { duration: 600 * T, delay: 1200 * T, fill: 'both' });
            head.querySelector('.gv-fx-wash').animate([{ transform: 'translateX(-30%) skewX(-12deg)', opacity: 0 }, { opacity: .9, offset: .3 }, { transform: 'translateX(130%) skewX(-12deg)', opacity: 0 }],
                { duration: 900 * T, delay: 850 * T, easing: 'ease-in-out', fill: 'both' });
            return 1950 * T;
        },
        // Voices: the studio goes dark, the ON AIR light flicks on, the equaliser surges up and the title drops in
        // letter by letter to the beat
        testimonials(stage, lite) {
            let title = 'Voices';
            try { const c = JSON.parse(localStorage.getItem('gv_static_content') || 'null'); title = (c?.testimonials?.title || c?.navigation?.testimonials || title).trim(); } catch { /* default */ }
            const box = navVoicesBox(), T = lite ? .85 : 1, nb = window.innerWidth <= 560 ? 22 : 44;
            const words = title.split(/\s+/).map(w => `<span class="w">${[...w].map(ch => `<span class="c">${esc(ch)}</span>`).join('')}</span>`).join(' ');
            stage.innerHTML = `<i class="gv-navfx-flash is-testimonials"></i>
                <div class="gv-fx-eq">${Array.from({ length: nb }, () => '<i></i>').join('')}</div>
                <p class="gv-fx-onair" style="top:${box.top - 34}px"><span class="dot"></span>On air</p>
                <h1 class="gv-fx-voicetitle" style="top:${box.top}px;left:${box.left}px;width:${box.width}px">${words}</h1>`;
            stage.querySelector('.gv-navfx-flash').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300 * T, easing: 'ease-in', fill: 'forwards' });
            const onair = stage.querySelector('.gv-fx-onair');
            onair.animate([{ opacity: 0 }, { opacity: 1, offset: .2 }, { opacity: .2, offset: .35 }, { opacity: 1, offset: .55 }, { opacity: 1 }], { duration: 500 * T, delay: 320 * T, fill: 'both' });
            onair.querySelector('.dot').animate([{ transform: 'scale(.4)', boxShadow: '0 0 0 #ff4d5e' }, { transform: 'scale(1.3)', boxShadow: '0 0 24px #ff4d5e', offset: .5 }, { transform: 'scale(1)', boxShadow: '0 0 12px #ff4d5e' }], { duration: 420 * T, delay: 360 * T, fill: 'both' });
            // equaliser bars surge up and bounce to a beat
            stage.querySelectorAll('.gv-fx-eq i').forEach((bar, i) => {
                const base = .25 + .55 * Math.abs(Math.sin(i * .7)), beats = Array.from({ length: 6 }, (_, k) => Math.min(1, base * (.5 + Math.random() * .9) + (k % 2 ? .15 : 0)));
                bar.animate([{ transform: 'scaleY(0)' }, ...beats.map(h => ({ transform: `scaleY(${h.toFixed(2)})` })), { transform: `scaleY(${(base * .8).toFixed(2)})` }],
                    { duration: 1500 * T, delay: (380 + Math.abs(i - nb / 2) * 12) * T, easing: 'ease-in-out', fill: 'both' });
            });
            // letters drop in, one per beat-ish
            const cs = stage.querySelectorAll('.gv-fx-voicetitle .c');
            cs.forEach((c, i) => c.animate([{ opacity: 0, transform: 'translateY(-40%) scale(1.7)', filter: 'blur(6px)' }, { opacity: 1, transform: 'translateY(4%) scale(.96)', filter: 'blur(0)', offset: .7 }, { opacity: 1, transform: 'none', filter: 'blur(0)' }],
                { duration: 380 * T, delay: (720 + i * (700 / Math.max(1, cs.length - 1))) * T, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'both' }));
            return 2000 * T;
        },
        // Stay & Food: two wooden doors close over the page, a brass key slides into the lock and turns, the doors
        // swing open onto the warm hall and "Stay & food nearby" appears where it sits on the page
        nearby(stage, lite) {
            let title = 'Stay & food nearby';
            try { const c = JSON.parse(localStorage.getItem('gv_static_content') || 'null'); title = (c?.nearby?.title || title).trim(); } catch { /* default */ }
            const box = navStayBox(), T = lite ? .85 : 1;
            // real 3D doors, lock and key when that module has loaded (it loads while the page is idle)
            if (window.__gvDoors3d && !navReplaying) try {
                stage.innerHTML = `<i class="gv-navfx-flash is-nearby"></i><div class="gv-fx-sfhead" style="top:${box.top}px;left:${box.left}px;width:${box.width}px"><h1>${esc(title)}</h1></div>`;
                const ms = window.__gvDoors3d.playDoors(stage, { lite, T: lite ? .92 : 1 });
                const S = ms / 2300;
                stage.querySelector('.gv-navfx-flash').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 10, delay: 330 * S, fill: 'both' });
                stage.querySelector('.gv-fx-sfhead h1').animate([{ opacity: 0, transform: 'translateY(16px)', filter: 'blur(4px)' }, { opacity: 1, transform: 'none', filter: 'blur(0)' }], { duration: 480 * S, delay: 1820 * S, easing: 'ease-out', fill: 'both' });
                return ms;
            } catch { stage.innerHTML = ''; }
            const key = `<svg class="gv-fx-key" viewBox="0 0 160 40" aria-hidden="true"><defs><linearGradient id="gvBrass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe9a6"/><stop offset=".45" stop-color="#d9a441"/><stop offset="1" stop-color="#8a5a14"/></linearGradient></defs>
                <g transform="translate(160 0) scale(-1 1)"><circle cx="22" cy="20" r="17" fill="none" stroke="url(#gvBrass)" stroke-width="7"/><circle cx="22" cy="20" r="6" fill="url(#gvBrass)" opacity=".5"/>
                <rect x="38" y="16" width="104" height="8" rx="3" fill="url(#gvBrass)"/><path d="M118 24 h8 v10 h-8 z M132 24 h8 v7 h-8 z" fill="url(#gvBrass)"/></g></svg>`; // tip on the left, ring on the right
            stage.innerHTML = `<i class="gv-navfx-flash is-nearby"></i>
                <div class="gv-fx-sfhead" style="top:${box.top}px;left:${box.left}px;width:${box.width}px"><h1>${esc(title)}</h1></div>
                <div class="gv-fx-doors"><div class="gv-fx-door l"><i class="knob"></i></div><div class="gv-fx-door r"><i class="knob"></i></div>
                    <div class="gv-fx-lock"><i class="hole"></i></div>${key}</div>`;
            const doors = stage.querySelectorAll('.gv-fx-door'), lock = stage.querySelector('.gv-fx-lock'), k = stage.querySelector('.gv-fx-key');
            // doors slide shut over the page
            doors[0].animate([{ transform: 'translateX(-101%)' }, { transform: 'none' }], { duration: 340 * T, easing: 'cubic-bezier(.5,0,.3,1)', fill: 'backwards' });
            doors[1].animate([{ transform: 'translateX(101%)' }, { transform: 'none' }], { duration: 340 * T, easing: 'cubic-bezier(.5,0,.3,1)', fill: 'backwards' });
            stage.querySelector('.gv-fx-doors').animate([{ transform: 'none' }, { transform: 'translateX(3px)' }, { transform: 'translateX(-2px)' }, { transform: 'none' }], { duration: 160, delay: 330 * T });
            lock.animate([{ opacity: 0, transform: 'translate(-50%, -50%) scale(.6)' }, { opacity: 1, transform: 'translate(-50%, -50%) scale(1)' }], { duration: 200 * T, delay: 340 * T, fill: 'backwards' });
            // the key comes in, slides into the keyhole and turns
            k.animate([
                { opacity: 0, transform: 'translate(40vw, -50%) rotate(0deg) scale(1.6)' },
                { opacity: 1, transform: 'translate(30px, -50%) rotate(0deg) scale(1)', offset: .45, easing: 'ease-out' },
                { opacity: 1, transform: 'translate(-12px, -50%) rotate(0deg) scale(1)', offset: .6 },
                { opacity: 1, transform: 'translate(-12px, -50%) rotateX(80deg) scale(1)' }
            ], { duration: 720 * T, delay: 460 * T, fill: 'both' });
            // a little click as it turns
            stage.querySelector('.gv-fx-doors').animate([{ transform: 'none' }, { transform: 'translateY(1px)' }, { transform: 'none' }], { duration: 120, delay: 1170 * T });
            k.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120 * T, delay: 1280 * T, fill: 'forwards', composite: 'replace' });
            lock.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120 * T, delay: 1280 * T, fill: 'forwards' });
            // doors swing open on their hinges
            doors[0].animate([{ transform: 'perspective(1400px) rotateY(0deg)' }, { transform: 'perspective(1400px) rotateY(105deg)' }], { duration: 620 * T, delay: 1300 * T, easing: 'cubic-bezier(.4,0,.3,1)', fill: 'forwards', composite: 'replace' });
            doors[1].animate([{ transform: 'perspective(1400px) rotateY(0deg)' }, { transform: 'perspective(1400px) rotateY(-105deg)' }], { duration: 620 * T, delay: 1300 * T, easing: 'cubic-bezier(.4,0,.3,1)', fill: 'forwards', composite: 'replace' });
            doors.forEach(d => d.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260 * T, delay: 1700 * T, fill: 'forwards' }));
            stage.querySelector('.gv-navfx-flash').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 10, delay: 330 * T, fill: 'both' });
            stage.querySelector('.gv-fx-sfhead h1').animate([{ opacity: 0, transform: 'translateY(16px)', filter: 'blur(4px)' }, { opacity: 1, transform: 'none', filter: 'blur(0)' }], { duration: 500 * T, delay: 1480 * T, easing: 'ease-out', fill: 'both' });
            return 2050 * T;
        },
        // Bio-Arcade: lights down, a real arcade cabinet rises into view, its marquee and neon flicker on, the screen
        // powers up asking for a coin, a coin drops in, and we dive into the screen
        game(stage, lite) {
            const vw = window.innerWidth, vh = window.innerHeight, C = NAV_CABINET, T = lite ? .92 : 1;
            const Hc = Math.round(Math.min(vh * .86, vw * .9 / (C.w / C.h))), s = Hc / C.h, Wc = Math.round(C.w * s);
            const left = Math.round((vw - Wc) / 2), top = Math.round(vh * .975 - Hc);
            const q = C.screen.map(([x, y]) => [x * s, y * s]);
            const SW = 400, SH = 330;
            const cx = (q[0][0] + q[1][0] + q[2][0] + q[3][0]) / 4, cy = (q[0][1] + q[1][1] + q[2][1] + q[3][1]) / 4;
            const coin = [C.coin[0] * s, C.coin[1] * s];
            stage.innerHTML = `<i class="gv-navfx-flash is-game"></i>
                <div class="gv-fx-cab" style="left:${left}px;top:${top}px;width:${Wc}px;height:${Hc}px;transform-origin:${cx}px ${cy}px">
                    <img class="gv-fx-cabimg" src="${navFxAsset('arcade-cabinet')}" alt="" style="width:${Wc}px;height:${Hc}px">
                    <div class="gv-fx-crt" style="width:${SW}px;height:${SH}px;transform:${navQuad(SW, SH, q)}">
                        <i class="line"></i>
                        <div class="boot"><b>BIO-ARCADE</b><span class="ins">INSERT COIN</span><span class="cr">CREDIT <em><i>00</i><i>01</i></em></span><span class="go">PLAYER 1 · GET READY</span></div>
                    </div>
                    <i class="gv-fx-slotglow" style="left:${coin[0]}px;top:${coin[1]}px"></i>
                </div>
                <i class="gv-fx-coin"></i><i class="gv-fx-crtflash"></i>`;
            const cab = stage.querySelector('.gv-fx-cab'), img = stage.querySelector('.gv-fx-cabimg'), crt = stage.querySelector('.gv-fx-crt');
            const at = ms => ms * T, f = { fill: 'both' };
            stage.querySelector('.gv-navfx-flash').animate([{ opacity: 0 }, { opacity: 1 }], { duration: at(260), easing: 'ease-in', ...f });
            // the cabinet rises out of the dark
            cab.animate([{ transform: 'translateY(60px) scale(.94)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: at(520), delay: at(140), easing: 'cubic-bezier(.2,.8,.25,1)', ...f });
            // lights off, then the marquee and neon flicker on
            img.animate([{ filter: 'brightness(.16) saturate(.5)' }, { filter: 'brightness(.16) saturate(.5)', offset: .3 }, { filter: 'brightness(.9)', offset: .38 }, { filter: 'brightness(.22) saturate(.6)', offset: .48 },
                { filter: 'brightness(1)', offset: .6 }, { filter: 'brightness(.5)', offset: .68 }, { filter: 'brightness(1)' }], { duration: at(560), delay: at(400), ...f });
            // the CRT warms up: a bright line opens into the picture
            crt.querySelector('.line').animate([{ transform: 'scale(0, .004)', opacity: 0 }, { transform: 'scale(1, .004)', opacity: 1, offset: .35 }, { transform: 'scale(1, 1)', opacity: .9, offset: .7 }, { transform: 'scale(1, 1)', opacity: 0 }],
                { duration: at(380), delay: at(860), easing: 'ease-out', ...f });
            const boot = crt.querySelector('.boot');
            boot.animate([{ opacity: 0, filter: 'blur(3px) brightness(2)' }, { opacity: 1, filter: 'none' }], { duration: at(220), delay: at(1080), ...f });
            crt.querySelector('.ins').animate([{ opacity: 1 }, { opacity: 1, offset: .49 }, { opacity: 0, offset: .5 }, { opacity: 0 }], { duration: at(260), delay: at(1100), iterations: 2, fill: 'backwards' });
            crt.querySelector('.ins').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 1, delay: at(1630), fill: 'forwards', composite: 'replace' });
            // a coin spins in and drops into the slot
            const cs = Math.max(22, Math.round(46 * s * 1.6));
            const coinEl = stage.querySelector('.gv-fx-coin');
            coinEl.style.width = coinEl.style.height = cs + 'px';
            const fx = left + coin[0] - cs / 2, fy = top + coin[1] - cs / 2;
            coinEl.animate([
                { transform: `translate(${vw * .78}px, ${vh + 40}px) rotateY(0deg) scale(2.2)`, opacity: 1 },
                { transform: `translate(${(fx + vw * .78) / 2}px, ${fy - 90}px) rotateY(540deg) scale(1.4)`, opacity: 1, offset: .55 },
                { transform: `translate(${fx}px, ${fy}px) rotateY(990deg) scale(.55)`, opacity: 1, offset: .9 },
                { transform: `translate(${fx}px, ${fy + 6}px) rotateY(990deg) scale(.4, .05)`, opacity: 0 }
            ], { duration: at(560), delay: at(1100), easing: 'cubic-bezier(.4,0,.6,1)', ...f });
            stage.querySelector('.gv-fx-slotglow').animate([{ opacity: 0 }, { opacity: 1, offset: .2 }, { opacity: 0 }], { duration: at(380), delay: at(1640), ...f });
            cab.animate([{ translate: '0 0' }, { translate: '0 2px' }, { translate: '0 0' }], { duration: 110, delay: at(1650) });
            const [c0, c1] = crt.querySelectorAll('.cr em i');
            c0.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 1, delay: at(1660), fill: 'both' }); c1.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1, delay: at(1660), fill: 'both' });
            crt.querySelector('.cr').animate([{ color: '#ffd84a' }, { color: '#fff6c8', textShadow: '0 0 12px #ffd84a' }, { color: '#ffd84a' }], { duration: at(300), delay: at(1660) });
            crt.querySelector('.go').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1, delay: at(1700), fill: 'both' });
            // dive into the screen
            const sw = q[1][0] - q[0][0], sh = q[3][1] - q[0][1], Z = (vh > vw ? vw / sw * 1.04 : Math.max(vw / sw, vh / sh) * 1.12); // phones: the screen fills the width
            const dx = vw / 2 - (left + cx), dy = vh / 2 - (top + cy);
            cab.animate([{ transform: 'none' }, { transform: `translate(${dx}px, ${dy}px) scale(${Z})` }], { duration: at(640), delay: at(1800), easing: 'cubic-bezier(.6,0,.85,.4)', fill: 'forwards', composite: 'replace' });
            stage.querySelector('.gv-fx-crtflash').animate([{ opacity: 0 }, { opacity: .95, offset: .6 }, { opacity: 1 }], { duration: at(220), delay: at(2300), ...f });
            return at(2500);
        },
        // Register/Login: the page goes to the lab corridor wall, an ID card drops in on its lanyard, the scanner reads
        // it (green), and it swings away as the participant portal opens
        portal(stage, lite) {
            const vw = window.innerWidth, vh = window.innerHeight, phone = vw <= 560, T = lite ? .92 : 1, at = ms => ms * T;
            const cw = phone ? 190 : 230, ch = Math.round(cw * 1.56);
            stage.innerHTML = `<i class="gv-navfx-flash is-portal"></i>
                <div class="gv-fx-idwrap" style="left:${Math.round((vw - cw) / 2)}px;top:${Math.round((vh - ch) / 2 + 30)}px;width:${cw}px;height:${ch}px">
                    <div class="gv-fx-idswing">
                        <i class="strap"></i><i class="clip"></i>
                        <div class="face"><div class="band"><b>Genvision 2027</b><span>Delegate</span></div>
                            <div class="photo"><svg viewBox="0 0 64 64"><circle cx="32" cy="24" r="12"/><path d="M10 60c2-14 11-21 22-21s20 7 22 21z"/></svg></div>
                            <strong>Participant</strong><small>Login ID</small><code>GV27 · ****</code>
                            <div class="row"><i class="chip"></i></div><div class="foot">9–10 January 2027 · IIT Bombay</div></div>
                    </div>
                    <i class="frame"></i><i class="beam"></i>
                </div>
                <p class="gv-fx-idstatus"><i></i><span>Scanning your ID…</span><span class="ok">Access granted</span></p>`;
            const f = { fill: 'both' };
            stage.querySelector('.gv-navfx-flash').animate([{ opacity: 0 }, { opacity: 1 }], { duration: at(280), easing: 'ease-in', ...f });
            const swing = stage.querySelector('.gv-fx-idswing');
            // drops in on its strap and settles with a damped swing
            swing.animate([
                { transform: `translateY(${-vh}px) rotate(0deg)` },
                { transform: 'translateY(14px) rotate(7deg)', offset: .5 },
                { transform: 'translateY(-4px) rotate(-5deg)', offset: .68 },
                { transform: 'translateY(2px) rotate(3deg)', offset: .82 },
                { transform: 'translateY(0) rotate(-1deg)', offset: .92 },
                { transform: 'none' }
            ], { duration: at(820), delay: at(140), easing: 'ease-out', ...f });
            const frame = stage.querySelector('.frame'), beam = stage.querySelector('.beam'), status = stage.querySelector('.gv-fx-idstatus');
            frame.animate([{ opacity: 0, transform: 'scale(1.08)' }, { opacity: 1, transform: 'none' }], { duration: at(200), delay: at(900), ...f });
            status.animate([{ opacity: 0 }, { opacity: 1 }], { duration: at(160), delay: at(920), ...f });
            beam.animate([{ top: '0%', opacity: 0 }, { top: '0%', opacity: 1, offset: .05 }, { top: '100%', opacity: 1, offset: .5 }, { top: '0%', opacity: 1, offset: .95 }, { top: '0%', opacity: 0 }], { duration: at(620), delay: at(960), easing: 'ease-in-out', ...f });
            // green: access granted
            stage.querySelector('.gv-fx-idwrap').animate([{ filter: 'none' }, { filter: 'drop-shadow(0 0 22px rgba(61,220,132,.75))' }], { duration: at(160), delay: at(1580), ...f });
            frame.animate([{ filter: 'hue-rotate(0deg)' }, { filter: 'hue-rotate(-50deg) saturate(1.4)' }], { duration: at(120), delay: at(1580), ...f });
            status.classList.add('pending');
            status.querySelector('.ok').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1, delay: at(1580), ...f });
            status.querySelector('span').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 1, delay: at(1580), ...f });
            status.querySelector('i').animate([{ background: '#ffb020', boxShadow: '0 0 10px #ffb020' }, { background: '#2fdc72', boxShadow: '0 0 14px #2fdc72' }], { duration: 1, delay: at(1580), ...f });
            // the card swings up and away, the wall stays: the portal opens on the same wall
            stage.querySelector('.gv-fx-idwrap').animate([{ transform: 'none', opacity: 1 }, { transform: `translateY(${-vh * .9}px) rotate(-6deg)`, opacity: 1 }], { duration: at(420), delay: at(1840), easing: 'cubic-bezier(.6,0,.9,.5)', fill: 'forwards', composite: 'add' });
            status.animate([{ opacity: 1 }, { opacity: 0 }], { duration: at(200), delay: at(1880), fill: 'forwards', composite: 'replace' });
            return at(2280);
        },
        // Register now: the page goes to the desk, the admission form slides in on its clipboard, a pen writes the
        // first line, and we lean in to the form as the registration page opens
        register(stage, lite) {
            const vw = window.innerWidth, vh = window.innerHeight, T = lite ? .92 : 1, at = ms => ms * T, f = { fill: 'both' };
            const w = Math.round(Math.min(520, vw * .86)), h = Math.round(Math.min(vh * .86, w * 1.32));
            const left = Math.round((vw - w) / 2), top = Math.round((vh - h) / 2 + 16);
            const rows = Array.from({ length: 6 }, (_, i) => `<div class="fld${i === 0 ? ' first' : ''}"><b>0${i + 1}.</b><i></i>${i === 0 ? '<em>Your name here</em>' : ''}</div>`).join('');
            stage.innerHTML = `<i class="gv-navfx-flash is-register"></i>
                <div class="gv-fx-board" style="left:${left}px;top:${top}px;width:${w}px;height:${h}px">
                    <i class="clip"></i>
                    <div class="sheet">
                        <div class="lh"><i class="logo"></i><div><small>Indian Institute of Technology Bombay · BSBE</small><strong>Participant admission form</strong><span>Genvision 2027 · 9–10 January 2027</span></div></div>
                        <p class="sec">Section A · Participant details</p>${rows}
                    </div>
                </div>
                <i class="gv-fx-pen"></i>`;
            const board = stage.querySelector('.gv-fx-board'), pen = stage.querySelector('.gv-fx-pen');
            const first = stage.querySelector('.fld.first'), fb = first.getBoundingClientRect(), fr = { x: fb.left + 30, y: fb.bottom - 4 }; // measured before the board moves
            stage.querySelector('.gv-navfx-flash').animate([{ opacity: 0 }, { opacity: 1 }], { duration: at(280), easing: 'ease-in', ...f });
            // the clipboard slides onto the desk and settles askew
            board.animate([{ transform: `translateY(${vh}px) rotate(5deg)` }, { transform: 'translateY(-10px) rotate(-2deg)', offset: .8 }, { transform: 'rotate(-1.2deg)' }],
                { duration: at(640), delay: at(120), easing: 'cubic-bezier(.2,.8,.3,1)', ...f });
            // the pen comes in and writes the first answer
            const line = first.querySelector('em');
            pen.animate([
                { transform: `translate(${vw + 80}px, ${vh * .7}px) rotate(-38deg)`, opacity: 1 },
                { transform: `translate(${fr.x}px, ${fr.y - 30}px) rotate(-38deg)`, opacity: 1, offset: .55 },
                { transform: `translate(${fr.x}px, ${fr.y - 10}px) rotate(-38deg)`, opacity: 1, offset: .62 },
                { transform: `translate(${fr.x + w * .3}px, ${fr.y - 12}px) rotate(-36deg)`, opacity: 1 }
            ], { duration: at(1000), delay: at(620), easing: 'ease-in-out', ...f });
            line.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: at(380), delay: at(1240), easing: 'linear', ...f });
            // lean in to the form; the desk stays as the registration page opens on the same desk
            const zoom = [{ transform: 'rotate(-1.2deg)', opacity: 1 }, { transform: 'translateY(30px) scale(1.9) rotate(0deg)', opacity: 0 }];
            board.animate(zoom, { duration: at(460), delay: at(1660), easing: 'cubic-bezier(.6,0,.9,.5)', fill: 'forwards', composite: 'replace' });
            pen.animate([{ opacity: 1 }, { opacity: 0 }], { duration: at(260), delay: at(1660), fill: 'forwards', composite: 'replace' });
            return at(2140);
        },
        // Contact: a chat bubble pops up with typing dots, grows into the chat window where it sits on the Contact
        // page, and the team's header and first message appear
        // Contact: element tiles (Em, Ph, Ad, ...) tumble in from all sides and lock into a periodic table,
        // "Get in touch" lights up, then the table comes forward onto the Contact page
        contact(stage, lite) {
            const T = lite ? .85 : 1, vw = window.innerWidth, vh = window.innerHeight;
            const els = NAV_PT;
            const cols = vw < 640 ? 4 : 6, size = Math.min(vw < 640 ? 74 : 104, (vw - 48) / cols - 8), gap = 8;
            const rows = Math.ceil(els.length / cols), gw = cols * size + (cols - 1) * gap, gh = rows * size + (rows - 1) * gap;
            const x0 = (vw - gw) / 2, y0 = (vh - gh) / 2 + 26;
            stage.innerHTML = `<i class="gv-navfx-flash is-contact"></i><div class="gv-fx-pt">${els.map(([sym, nm, g], i) =>
                `<span class="gv-fx-el is-${g}" style="left:${x0 + (i % cols) * (size + gap)}px;top:${y0 + Math.floor(i / cols) * (size + gap)}px;width:${size}px;height:${size}px"><i>${i + 1}</i><b>${sym}</b><small>${nm}</small></span>`).join('')}</div>
                <div class="gv-fx-pthead" style="top:${Math.max(70, y0 - 70)}px">Get in <em>touch</em></div>`;
            stage.querySelector('.gv-navfx-flash').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320 * T, easing: 'ease-in', fill: 'forwards' });
            const tiles = [...stage.querySelectorAll('.gv-fx-el')];
            tiles.forEach((t, i) => {
                const a = (i * 137.5) * Math.PI / 180, r = Math.max(vw, vh) * .75;
                t.animate([
                    { transform: `translate(${Math.cos(a) * r}px, ${Math.sin(a) * r}px) rotate(${(i % 2 ? 1 : -1) * (120 + i * 17)}deg) scale(.6)`, opacity: 0 },
                    { opacity: 1, offset: .3 },
                    { transform: 'translate(0, 0) rotate(0deg) scale(1.06)', opacity: 1, offset: .85 },
                    { transform: 'none', opacity: 1 }
                ], { duration: 760 * T, delay: (180 + i * 45) * T, easing: 'cubic-bezier(.2,.75,.25,1)', fill: 'both' });
                // each tile lights up as it locks in
                t.animate([{ filter: 'brightness(1)' }, { filter: 'brightness(1.9)' }, { filter: 'brightness(1)' }], { duration: 320 * T, delay: (180 + i * 45 + 640) * T, fill: 'both' });
            });
            const head = stage.querySelector('.gv-fx-pthead');
            head.animate([{ opacity: 0, transform: 'translate(-50%, 10px)', letterSpacing: '.3em' }, { opacity: 1, transform: 'translate(-50%, 0)', letterSpacing: '0em' }], { duration: 520 * T, delay: 1150 * T, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'both' });
            // the table comes forward and opens onto the page
            const pt = stage.querySelector('.gv-fx-pt');
            pt.animate([{ transform: 'none', opacity: 1, filter: 'blur(0)' }, { transform: 'scale(1.5)', opacity: 0, filter: 'blur(4px)' }], { duration: 520 * T, delay: 1750 * T, easing: 'cubic-bezier(.5,0,.8,.4)', fill: 'both' });
            head.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 360 * T, delay: 1750 * T, fill: 'forwards', composite: 'replace' });
            return 2280 * T;
        },
        // Chat with us (Contact page → the chat on the main site): a typing bubble pops up and grows into the chat window
        chat(stage, lite) {
            let logo = '';
            try { const c = JSON.parse(localStorage.getItem('gv_static_content') || 'null'); logo = img(c?.brand?.logo || D.initial?.brand?.logo || ''); } catch { /* no logo */ }
            const vw = window.innerWidth, vh = window.innerHeight, box = navChatBox(), T = lite ? .85 : 1;
            stage.innerHTML = `<i class="gv-navfx-flash is-contact"></i>
                <div class="gv-fx-chat" style="left:${box.left}px;top:${box.top}px;width:${box.width}px;height:${box.height}px">
                    <div class="gv-fx-chathead"><span class="av">${logo ? `<img src="${esc(logo)}" alt="">` : ''}</span><div><b>Genvision Team</b><small><i></i>Online · we usually reply within a day</small></div></div>
                    <p class="gv-fx-hello">Hi there! Welcome to Genvision 2027.</p>
                </div>
                <div class="gv-fx-bubble"><i></i><i></i><i></i></div>`;
            stage.querySelector('.gv-navfx-flash').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300 * T, easing: 'ease-in', fill: 'forwards' });
            // the bubble pops up with typing dots
            const bubble = stage.querySelector('.gv-fx-bubble');
            bubble.animate([{ transform: 'translate(-50%, -50%) scale(0)', opacity: 0 }, { transform: 'translate(-50%, -50%) scale(1.15)', opacity: 1, offset: .6 }, { transform: 'translate(-50%, -50%) scale(1)', opacity: 1 }],
                { duration: 380 * T, delay: 260 * T, easing: 'cubic-bezier(.2,.9,.3,1.2)', fill: 'both' });
            bubble.querySelectorAll('i').forEach((dot, i) => dot.animate([{ transform: 'translateY(0)', opacity: .4 }, { transform: 'translateY(-5px)', opacity: 1 }, { transform: 'translateY(0)', opacity: .4 }],
                { duration: 420, delay: (420 + i * 120) * T, iterations: 2 }));
            // it grows into the chat window (the window starts as the bubble and opens out to its place)
            const chat = stage.querySelector('.gv-fx-chat');
            const bw = 86, bh = 44, sx = bw / box.width, sy = bh / box.height;
            const dx = vw / 2 - (box.left + box.width / 2), dy = vh / 2 - (box.top + box.height / 2);
            chat.animate([
                { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, borderRadius: '22px', backgroundColor: '#f6f1e3', opacity: 0 },
                { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, borderRadius: '22px', backgroundColor: '#f6f1e3', opacity: 1, offset: .05 },
                { transform: 'none', borderRadius: '6px', backgroundColor: '#0a1c18', opacity: 1 }
            ], { duration: 520 * T, delay: 1000 * T, easing: 'cubic-bezier(.6,0,.2,1)', fill: 'both' });
            bubble.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120 * T, delay: 1020 * T, fill: 'forwards', composite: 'replace' });
            // header, then the first message
            stage.querySelector('.gv-fx-chathead').animate([{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], { duration: 300 * T, delay: 1480 * T, fill: 'both' });
            stage.querySelector('.gv-fx-hello').animate([{ opacity: 0, transform: 'translateY(10px) scale(.92)' }, { opacity: 1, transform: 'none' }], { duration: 320 * T, delay: 1620 * T, easing: 'cubic-bezier(.2,.9,.3,1.3)', fill: 'both' });
            return 2000 * T;
        },
        // Home: everything blurs as if out of focus; a microscope lens ring comes in, the focus knob turns and
        // "Genvision 2027" sharpens inside it; then the lens opens out over the whole screen onto the home page
        home(stage, lite) {
            const T = lite ? .85 : 1;
            stage.innerHTML = `<i class="gv-fx-blur"></i><i class="gv-navfx-flash is-home"></i>
                <div class="gv-fx-lens"><i class="ring"></i><i class="ticks"></i><i class="cross"></i>
                    <span class="word"><small>Bringing into focus</small><b>Genvision 2027</b></span></div>
                <i class="gv-fx-knob"></i>`;
            stage.querySelector('.gv-fx-blur').animate([{ backdropFilter: 'blur(0px) brightness(1)', opacity: 1 }, { backdropFilter: `blur(${lite ? 8 : 14}px) brightness(.55)`, opacity: 1 }], { duration: 500 * T, easing: 'ease-out', fill: 'both' });
            stage.querySelector('.gv-navfx-flash').animate([{ opacity: 0 }, { opacity: .55, offset: .4 }, { opacity: .55, offset: .8 }, { opacity: 1 }], { duration: 2000 * T, fill: 'both' });
            const lens = stage.querySelector('.gv-fx-lens');
            lens.animate([
                { transform: 'scale(.25) rotate(-40deg)', opacity: 0 },
                { transform: 'scale(1.04) rotate(4deg)', opacity: 1, offset: .55 },
                { transform: 'scale(1) rotate(0deg)', opacity: 1 }
            ], { duration: 700 * T, delay: 150 * T, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'both' });
            lens.querySelector('.ticks').animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(150deg)' }], { duration: 900 * T, delay: 650 * T, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'both' });
            stage.querySelector('.gv-fx-knob').animate([{ transform: 'translate(-50%, -50%) rotate(0deg)', opacity: 0 }, { opacity: 1, offset: .15 }, { transform: 'translate(-50%, -50%) rotate(300deg)', opacity: 1, offset: .85 }, { transform: 'translate(-50%, -50%) rotate(300deg)', opacity: 0 }], { duration: 1000 * T, delay: 600 * T, easing: 'ease-in-out', fill: 'both' });
            const word = lens.querySelector('.word');
            word.animate([{ filter: 'blur(14px)', opacity: .3, transform: 'scale(1.12)' }, { filter: 'blur(5px)', opacity: .8, transform: 'scale(.97)', offset: .55 }, { filter: 'blur(0px)', opacity: 1, transform: 'scale(1)' }], { duration: 900 * T, delay: 650 * T, easing: 'ease-out', fill: 'both' });
            // the lens opens out past the edges of the screen
            lens.animate([{ transform: 'scale(1)', opacity: 1 }, { transform: `scale(${lite ? 5 : 6})`, opacity: 0 }], { duration: 520 * T, delay: 1620 * T, easing: 'cubic-bezier(.6,0,.4,1)', fill: 'forwards', composite: 'replace' });
            return 2100 * T;
        },
        // About: a hardbound lab notebook drops onto the desk, its cover swings open and the first page,
        // "Our story", comes up to fill the screen as the About page
        about(stage, lite) {
            const T = lite ? .85 : 1;
            stage.innerHTML = `<i class="gv-navfx-flash is-about"></i>
                <div class="gv-fx-book"><div class="gv-fx-book-inner">
                    <div class="page"><b>Our story</b><i></i><i></i><i></i><i></i><i></i></div>
                    <div class="cover"><div class="front"><span class="label"><small>Lab notebook</small><b>Genvision</b></span><i class="band"></i></div><div class="back"></div></div>
                </div></div>`;
            stage.querySelector('.gv-navfx-flash').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320 * T, easing: 'ease-in', fill: 'forwards' });
            const book = stage.querySelector('.gv-fx-book'), inner = book.querySelector('.gv-fx-book-inner');
            book.animate([
                { transform: 'translateY(-70vh) rotate(-14deg)', opacity: 0 },
                { transform: 'translateY(0) rotate(2deg)', opacity: 1, offset: .7 },
                { transform: 'translateY(-10px) rotate(-1deg)', offset: .85 },
                { transform: 'translateY(0) rotate(0deg)', opacity: 1 }
            ], { duration: 620 * T, delay: 120 * T, easing: 'cubic-bezier(.5,0,.4,1)', fill: 'both' });
            // the band slips off, the cover swings open and the book slides so the open page sits in the middle
            book.querySelector('.band').animate([{ transform: 'none', opacity: 1 }, { transform: 'translateX(40px)', opacity: 0 }], { duration: 220 * T, delay: 780 * T, fill: 'both' });
            book.querySelector('.cover').animate([{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(-178deg)' }], { duration: 700 * T, delay: 880 * T, easing: 'cubic-bezier(.45,.05,.3,1)', fill: 'both' });
            inner.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(50%)' }], { duration: 700 * T, delay: 880 * T, easing: 'cubic-bezier(.45,.05,.3,1)', fill: 'both' });
            book.querySelectorAll('.page i').forEach((l, k) => l.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 260 * T, delay: (1300 + k * 70) * T, easing: 'ease-out', fill: 'both' }));
            // the page comes up to fill the screen
            const page = book.querySelector('.page');
            const r = page.getBoundingClientRect(), vw = window.innerWidth, vh = window.innerHeight;
            const k = Math.max(vw / Math.max(1, r.width), vh / Math.max(1, r.height)) * 1.15;
            book.animate([{ scale: '1' }, { scale: String(k) }], { duration: 560 * T, delay: 1760 * T, easing: 'cubic-bezier(.6,0,.3,1)', fill: 'both' });
            inner.animate([{ opacity: 1 }, { opacity: 1, offset: .55 }, { opacity: 0 }], { duration: 560 * T, delay: 1760 * T, easing: 'ease-in', fill: 'both' });
            return 2250 * T;
        },
        // Event details: the ticket's stub tears off along the perforation, then the poster grows out of its
        // lightbox until it fills the screen, and the event page opens
        event(stage, lite, d = {}) {
            // the page splits down the middle and swings open like a pair of doors; behind it is a cinema hall
            // with the event on the big screen, and we move in until the screen is all there is
            const T = lite ? .85 : 1, vw = window.innerWidth, vh = window.innerHeight, phone = vw <= 640;
            const root = document.getElementById('root');
            const page = root ? root.innerHTML : '';
            const leaf = side => `<div class="gv-fx-door is-${side}"><div class="gv-fx-door-cut" style="width:${vw}px;height:${vh}px">
                <div id="root" class="${esc(root?.className || '')}" style="transform:translateY(${-Math.round(window.scrollY)}px)">${page}</div></div>
                <i class="gv-fx-door-edge"></i><i class="gv-fx-door-handle"></i></div>`;
            // the screen: 16:9, centred a little above the middle
            const sw = Math.round(Math.min(vw * (phone ? .86 : .58), (vh * .52) * 16 / 9)), sh = Math.round(sw * 9 / 16);
            const sx = Math.round((vw - sw) / 2), sy = Math.round(vh * (phone ? .22 : .16));
            const poster = d.src ? `<img class="gv-fx-scr-bg" src="${esc(d.src)}" alt=""><img class="gv-fx-scr-poster" src="${esc(d.src)}" alt="">` : '';
            stage.innerHTML = `<div class="gv-fx-hall"><div class="gv-fx-room">
                    <i class="gv-fx-hall-wall"></i><i class="gv-fx-hall-lamps"></i>
                    <i class="gv-fx-hall-curtain is-l"></i><i class="gv-fx-hall-curtain is-r"></i>
                    <div class="gv-fx-scr" style="left:${sx}px;top:${sy}px;width:${sw}px;height:${sh}px">
                        ${poster}<div class="gv-fx-scr-text"><small>Now showing</small><b>${esc(d.name || '')}</b></div><i class="gv-fx-scr-flick"></i>
                    </div>
                    <i class="gv-fx-hall-beam" style="clip-path:polygon(49.4% 100%, ${sx}px ${sy}px, ${sx + sw}px ${sy}px, 50.6% 100%)"></i>
                    <div class="gv-fx-seats">${[0, 1, 2, 3].map(r => `<i style="--r:${r}"></i>`).join('')}</div>
                </div></div>
                ${leaf('l')}${leaf('r')}`;
            const hall = stage.querySelector('.gv-fx-hall'), scr = stage.querySelector('.gv-fx-scr');
            const [dl, dr] = stage.querySelectorAll('.gv-fx-door');
            // 1. doors swing open
            const open = { duration: 900 * T, delay: 80 * T, easing: 'cubic-bezier(.55,0,.25,1)', fill: 'both' };
            dl.animate([{ transform: 'perspective(1600px) rotateY(0deg)', filter: 'brightness(1)' }, { transform: 'perspective(1600px) rotateY(-102deg)', filter: 'brightness(.45)' }], open);
            dr.animate([{ transform: 'perspective(1600px) rotateY(0deg)', filter: 'brightness(1)' }, { transform: 'perspective(1600px) rotateY(102deg)', filter: 'brightness(.45)' }], open);
            [dl, dr].forEach(x => x.animate([{ opacity: 1 }, { opacity: 1, offset: .8 }, { opacity: 0 }], open));
            // 2. you step in through the entrance on the left side of the hall, walk to the middle aisle and turn to the screen
            const room = stage.querySelector('.gv-fx-room');
            const walk = { duration: 2300 * T, delay: 250 * T, easing: 'cubic-bezier(.45,0,.3,1)', fill: 'both' };
            room.animate([
                { transform: `translate3d(${vw * .42}px, ${vh * .03}px, 0) rotateY(40deg) scale(1.2)`, filter: 'brightness(.35)' },
                { transform: `translate3d(${vw * .33}px, ${vh * .015}px, 0) rotateY(34deg) scale(1.17)`, filter: 'brightness(.6)', offset: .2 },
                { transform: `translate3d(${vw * .24}px, ${vh * .03}px, 0) rotateY(29deg) scale(1.14)`, offset: .35 },
                { transform: `translate3d(${vw * .14}px, ${vh * .012}px, 0) rotateY(22deg) scale(1.1)`, filter: 'brightness(.9)', offset: .5 },
                { transform: `translate3d(${vw * .06}px, ${vh * .025}px, 0) rotateY(14deg) scale(1.06)`, offset: .64 },
                { transform: `translate3d(0px, ${vh * .008}px, 0) rotateY(7deg) scale(1.03)`, offset: .78 },
                { transform: 'translate3d(0px, 0px, 0) rotateY(0deg) scale(1)', filter: 'brightness(1)' }
            ], walk);
            hall.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700 * T, delay: 80 * T, fill: 'both' });
            // the projector lights the screen as you reach the aisle
            scr.animate([{ filter: 'brightness(.15)' }, { filter: 'brightness(1.5)', offset: .35 }, { filter: 'brightness(.7)', offset: .5 }, { filter: 'brightness(1.15)', offset: .7 }, { filter: 'brightness(1)' }],
                { duration: 650 * T, delay: 1150 * T, easing: 'linear', fill: 'both' });
            stage.querySelector('.gv-fx-hall-beam').animate([{ opacity: 0 }, { opacity: .9 }], { duration: 500 * T, delay: 1150 * T, fill: 'both' });
            // 3. move in until the screen fills the view (on a tall phone screen, fill the width so the title stays)
            const k = (phone ? vw / sw : Math.max(vw / sw, vh / sh)) * 1.02, cx = sx + sw / 2, cy = sy + sh / 2;
            const zoom = { duration: 950 * T, delay: 2650 * T, easing: 'cubic-bezier(.6,0,.25,1)', fill: 'both' };
            hall.animate([{ transform: 'scale(1)', transformOrigin: `${cx}px ${cy}px` }, { transform: `translate(${vw / 2 - cx}px, ${vh / 2 - cy}px) scale(${k})`, transformOrigin: `${cx}px ${cy}px` }], zoom);
            stage.querySelector('.gv-fx-hall-beam').animate([{ opacity: .9 }, { opacity: 0 }], { ...zoom, duration: 500 * T });
            stage.querySelectorAll('.gv-fx-hall-curtain, .gv-fx-seats, .gv-fx-hall-wall, .gv-fx-hall-lamps').forEach(x => x.animate([{ opacity: 1 }, { opacity: 0 }], { ...zoom, duration: 700 * T, delay: 2950 * T }));
            return 3650 * T;
        },
        // Speaker badge on the home page: the badge glitches like a broadcast screen, then zooms up to fill the whole screen and the
        // profile page builds around the speaker
        speakerzoom(stage, lite, d = {}) {
            const T = lite ? .85 : 1, vw = window.innerWidth, vh = window.innerHeight;
            const R = d.rect || { x: vw * .1, y: vh * .2, w: vw * .8, h: vh * .6 };
            stage.innerHTML = `<i class="gv-navfx-flash is-speaker"></i>
                <div class="gv-fx-bc" style="left:${R.x}px;top:${R.y}px;width:${R.w}px;height:${R.h}px">
                    <div class="gv-fx-bc-in">${d.html || ''}</div><i class="rgb r"></i><i class="rgb c"></i><i class="scan"></i>
                </div>`;
            const box = stage.querySelector('.gv-fx-bc'), inner = box.querySelector('.gv-fx-bc-in');
            // glitch: jumps, colour split and torn slices
            box.animate([
                { transform: 'none', filter: 'none' },
                { transform: 'translateX(-8px) skewX(-4deg)', filter: 'hue-rotate(40deg) saturate(2)', offset: .12 },
                { transform: 'translateX(6px)', filter: 'none', offset: .24 },
                { transform: 'translateX(-3px) skewX(3deg)', filter: 'contrast(1.6) brightness(1.3)', offset: .4 },
                { transform: 'translateX(10px)', filter: 'hue-rotate(-50deg)', offset: .55 },
                { transform: 'none', filter: 'none', offset: .7 },
                { transform: 'translateX(-4px)', filter: 'brightness(1.6)', offset: .82 },
                { transform: 'none', filter: 'none' }
            ], { duration: 460 * T, delay: 60 * T, easing: 'steps(1)' });
            inner.animate([
                { clipPath: 'inset(0 0 0 0)' }, { clipPath: 'inset(12% 0 64% 0)', offset: .15 }, { clipPath: 'inset(0 0 0 0)', offset: .3 },
                { clipPath: 'inset(48% 0 22% 0)', offset: .5 }, { clipPath: 'inset(0 0 0 0)', offset: .62 }, { clipPath: 'inset(70% 0 6% 0)', offset: .8 }, { clipPath: 'inset(0 0 0 0)' }
            ], { duration: 460 * T, delay: 60 * T, easing: 'steps(1)' });
            box.querySelectorAll('.rgb').forEach((c, i) => c.animate([{ opacity: 0, transform: 'none' }, { opacity: .6, transform: `translateX(${i ? 9 : -9}px)`, offset: .3 }, { opacity: .3, transform: `translateX(${i ? -5 : 5}px)`, offset: .6 }, { opacity: 0, transform: 'none' }], { duration: 460 * T, delay: 60 * T }));
            // zoom: the screen grows to fill the viewport, then fades into the profile page
            box.animate([
                { left: `${R.x}px`, top: `${R.y}px`, width: `${R.w}px`, height: `${R.h}px`, borderRadius: '3px' },
                { left: '0px', top: '0px', width: `${vw}px`, height: `${vh}px`, borderRadius: '0px' }
            ], { duration: 620 * T, delay: 560 * T, easing: 'cubic-bezier(.7,0,.25,1)', fill: 'both' });
            inner.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 1, transform: 'scale(1.04)', offset: .7 }, { opacity: 0, transform: 'scale(1.1)' }], { duration: 760 * T, delay: 640 * T, easing: 'ease-in', fill: 'both' });
            stage.querySelector('.gv-navfx-flash').animate([{ opacity: 0 }, { opacity: 0, offset: .6 }, { opacity: 1 }], { duration: 1400 * T, fill: 'both' });
            return 1420 * T;
        },
        // Speaker profile: the speaker's photo (and name, when both pages use the same font) lifts off the
        // page and flies to where it stands on the profile page; the rest of the page dims away behind it
        speaker(stage, lite, d = {}) {
            const T = lite ? .85 : 1;
            stage.innerHTML = `<i class="gv-fx-dark"></i>${spFlyHtml(d)}`;
            stage.querySelector('.gv-fx-dark').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 380 * T, easing: 'ease-out', fill: 'both' });
            const ph = stage.querySelector('.gv-spfly-photo');
            if (ph) ph.animate([{ transform: 'none', boxShadow: '0 0 0 rgba(92,225,230,0)' }, { transform: 'translateY(-6px) scale(1.03)', boxShadow: '0 24px 60px rgba(0,0,0,.55), 0 0 40px rgba(92,225,230,.25)' }],
                { duration: 380 * T, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'both' });
            return 400 * T;
        }
    };

    // ---------- Back button: each transition has its own way back ----------
    // Not the forward animation run backwards: the story is undone the way it would happen (the doors swing shut,
    // the safelight goes off, the train leaves, the chat says goodbye), at an unhurried pace, ending on the page
    // you came back to. Each one starts from the forward transition's last frame (the page you are leaving).
    function navEndFrame(stage, kind, lite, data = {}) {
        navReplaying = true;
        try { NAV_FX[kind](stage, lite, data); } finally { navReplaying = false; }
        const anims = stage.getAnimations({ subtree: true });
        navAtEnd(stage);
        anims.forEach(a => { try { if (a.playState !== 'idle') a.commitStyles(); } catch { /* not committable */ } });
        anims.forEach(a => { try { a.cancel(); } catch { /* ignore */ } });
    }
    const fwd = (d, delay = 0, easing = 'ease-in-out') => ({ duration: d, delay, easing, fill: 'forwards' });
    const both = (d, delay = 0, easing = 'ease-in-out') => ({ duration: d, delay, easing, fill: 'both' });
    // the scene's colour wash lifts at the end, and the page you came back to is underneath
    const liftWash = (stage, delay, d = 650) => stage.querySelectorAll(':scope > .gv-navfx-flash').forEach(f => f.animate([{ opacity: getComputedStyle(f).opacity }, { opacity: 0 }], fwd(d, delay, 'ease-out')));
    const NAV_BACK = {
        // Events: the marquee's bulbs flicker off, the sign goes back into the screen, and the house lights come up
        events(stage, lite) {
            navEndFrame(stage, 'events', lite);
            return () => {
                const sign = stage.querySelector('.gv-marquee-sign'), bulbs = sign?.querySelector('.gv-bulbs');
                bulbs?.animate([{ opacity: 1 }, { opacity: .2, offset: .2 }, { opacity: .9, offset: .32 }, { opacity: .1, offset: .55 }, { opacity: .5, offset: .66 }, { opacity: 0 }], fwd(700, 100, 'linear'));
                sign?.animate([{ filter: 'brightness(1)' }, { filter: 'brightness(.5)' }], fwd(700, 100));
                sign?.animate([{ transform: 'none', opacity: 1 }, { transform: 'translate3d(0, -10px, -60px) rotateX(-3deg)', opacity: 1, offset: .25 }, { transform: `translate3d(0, ${lite ? -30 : -60}px, -900px) rotateX(12deg)`, opacity: 0 }], fwd(1000, 750, 'cubic-bezier(.45,0,.7,.4)'));
                liftWash(stage, 1550, 700);
                return 2300;
            };
        },
        // Schedule: the train comes back the other way and takes the printed map with it
        schedule(stage, lite) {
            navEndFrame(stage, 'schedule', lite);
            return () => {
                const vw = window.innerWidth, train = stage.querySelector('.gv-fx-train'), sheet = stage.querySelector('.gv-fx-sheet'), rail = stage.querySelector('.gv-fx-rail');
                if (!train || !sheet) { liftWash(stage, 300); return 1000; }
                const L = parseFloat(train.style.width) || 600, sr = sheet.getBoundingClientRect(), D = lite ? 1500 : 1700;
                sheet.style.clipPath = 'none';
                rail?.animate([{ opacity: 0 }, { opacity: 1 }], fwd(350, 150));
                // the cars face the other way, heading right
                train.querySelectorAll('img').forEach(im => { im.style.transform = 'scaleX(-1)'; im.style.left = `${L - parseFloat(im.style.left) - parseFloat(im.style.width)}px`; });
                const beam = train.querySelector('.gv-fx-lamp-beam'); if (beam) beam.style.display = 'none';
                const run = train.animate([{ transform: `translateX(${-L - 40}px)` }, { transform: `translateX(${(vw - L) / 2 - L * .1}px)`, offset: .5 }, { transform: `translateX(${vw + 40}px)` }], both(D, 450, 'cubic-bezier(.45,.05,.55,.95)'));
                // the map is gathered up behind the train's front
                const roll = () => {
                    const m = new DOMMatrixReadOnly(getComputedStyle(train).transform), head = m.m41 + L;
                    sheet.style.clipPath = `inset(0 0 0 ${Math.max(0, Math.min(sr.width, head - sr.left))}px)`;
                    if (run.playState === 'running' && stage.isConnected) requestAnimationFrame(roll);
                };
                requestAnimationFrame(roll);
                rail?.animate([{ opacity: 1 }, { opacity: 0 }], { ...fwd(300, 450 + D - 150), composite: 'replace' });
                liftWash(stage, 450 + D - 100, 650);
                return 450 + D + 600;
            };
        },
        // Team: dawn: the title fades, the constellation is rubbed out, the stars go out and the sky lightens
        team(stage, lite) {
            navEndFrame(stage, 'team', lite);
            return () => {
                const h1 = stage.querySelector('.gv-fx-teamhead h1'), p = stage.querySelector('.gv-fx-teamhead p');
                p?.animate([{ opacity: 1 }, { opacity: 0 }], fwd(300));
                h1?.animate([{ opacity: 1, filter: 'blur(0)', letterSpacing: '0em' }, { opacity: 0, filter: 'blur(8px)', letterSpacing: '.1em' }], fwd(650, 150));
                const cons = stage.querySelector('.gv-fx-cons');
                cons?.animate([{ opacity: .25 }, { opacity: 1 }], fwd(300, 300));
                stage.querySelector('.gv-fx-cons path')?.animate([{ strokeDashoffset: 0 }, { strokeDashoffset: -1 }], fwd(700, 550, 'cubic-bezier(.4,.1,.3,1)'));
                const stars = [...stage.querySelectorAll('.gv-fx-star')];
                stars.forEach((g, i) => { const t = g.getAttribute('transform'); g.animate([{ opacity: 1, transform: `${t} scale(1)` }, { opacity: 1, transform: `${t} scale(1.5)`, offset: .3 }, { opacity: 0, transform: `${t} scale(0)` }], fwd(380, 900 + (stars.length - 1 - i) * 60)); });
                stage.querySelectorAll('.gv-fx-stars i').forEach(d => d.animate([{ opacity: 1 }, { opacity: 0 }], fwd(500, 1000 + Math.random() * 600)));
                const dawn = document.createElement('i');
                dawn.style.cssText = 'position:absolute;inset:0;pointer-events:none;opacity:0;background:radial-gradient(ellipse 90% 55% at 50% 105%, rgba(255,176,120,.55), rgba(255,140,90,.18) 45%, transparent 75%)';
                stage.appendChild(dawn);
                dawn.animate([{ opacity: 0 }, { opacity: 1, offset: .55 }, { opacity: 0 }], fwd(1300, 1100));
                liftWash(stage, 1650, 750);
                return 2500;
            };
        },
        // Speakers: the show is over: the letters go dark one by one, the stage lights go down, then the house lights come up
        speakers(stage, lite) {
            navEndFrame(stage, 'speakers', lite);
            return () => {
                stage.querySelector('.gv-fx-stagelight')?.animate([{ opacity: 1 }, { opacity: 0 }], fwd(500));
                stage.querySelector('.gv-fx-dark')?.animate([{ opacity: 0 }, { opacity: 1 }], fwd(500, 100));
                const spans = [...stage.querySelectorAll('.gv-fx-spkword span span')];
                spans.forEach((sp, i) => sp.animate([{ opacity: 1, filter: 'brightness(1)' }, { opacity: 1, filter: 'brightness(2) drop-shadow(0 0 14px rgba(92,225,230,.8))', offset: .25 }, { opacity: .04, filter: 'brightness(.6)' }],
                    fwd(380, 450 + (spans.length - 1 - i) * (600 / Math.max(1, spans.length - 1)))));
                liftWash(stage, 1450, 750);
                stage.querySelector('.gv-fx-dark')?.animate([{ opacity: 1 }, { opacity: 0 }], { ...fwd(750, 1450, 'ease-out'), composite: 'replace' });
                return 2250;
            };
        },
        // Gallery: the print fades out, the red safelight clicks off, and the room lights come back on
        gallery(stage, lite) {
            navEndFrame(stage, 'gallery', lite);
            return () => {
                const head = stage.querySelector('.gv-fx-galhead');
                head?.querySelector('.gv-fx-wash')?.animate([{ transform: 'translateX(130%) skewX(-12deg)', opacity: 0 }, { opacity: .9, offset: .4 }, { transform: 'translateX(-30%) skewX(-12deg)', opacity: 0 }], fwd(800, 100));
                head?.querySelector('h1')?.animate([{ opacity: 1, filter: 'blur(0) brightness(1)' }, { opacity: 0, filter: 'blur(5px) brightness(2)' }], fwd(800, 250));
                head?.querySelector('p')?.animate([{ opacity: 1 }, { opacity: 0 }], fwd(500, 200));
                const lamp = stage.querySelector('.gv-fx-lamp i');
                lamp?.animate([{ opacity: 1 }, { opacity: .2, offset: .3 }, { opacity: .8, offset: .45 }, { opacity: 0 }], fwd(380, 1050, 'linear'));
                const [, red] = stage.querySelectorAll(':scope > .gv-navfx-flash');
                red?.animate([{ opacity: 1 }, { opacity: .3, offset: .3 }, { opacity: .7, offset: .45 }, { opacity: 0 }], fwd(380, 1050, 'linear'));
                stage.querySelector('.gv-fx-lamp')?.animate([{ opacity: 1 }, { opacity: 0 }], fwd(300, 1400));
                liftWash(stage, 1550, 750);
                return 2350;
            };
        },
        // Voices: the letters lift away, the equaliser falls silent and the ON AIR light switches off
        testimonials(stage, lite) {
            navEndFrame(stage, 'testimonials', lite);
            return () => {
                const cs = [...stage.querySelectorAll('.gv-fx-voicetitle .c')];
                cs.forEach((c, i) => c.animate([{ opacity: 1, transform: 'none', filter: 'blur(0)' }, { opacity: 0, transform: 'translateY(-45%) scale(1.5)', filter: 'blur(6px)' }], fwd(380, 100 + i * (500 / Math.max(1, cs.length - 1)), 'cubic-bezier(.5,0,.8,.4)')));
                stage.querySelectorAll('.gv-fx-eq i').forEach((bar, i) => bar.animate([{ transform: getComputedStyle(bar).transform }, { transform: 'scaleY(.35)', offset: .3 }, { transform: 'scaleY(0)' }], fwd(700, 500 + (i % 5) * 30)));
                const onair = stage.querySelector('.gv-fx-onair');
                onair?.animate([{ opacity: 1 }, { opacity: .2, offset: .25 }, { opacity: .9, offset: .4 }, { opacity: 0 }], fwd(450, 1200, 'linear'));
                liftWash(stage, 1550, 700);
                return 2300;
            };
        },
        // Stay & Food: the doors swing shut behind you, the key turns back in the lock, then they slide apart onto the page
        nearby(stage, lite) {
            navEndFrame(stage, 'nearby', lite);
            return () => {
                const doors = stage.querySelectorAll('.gv-fx-door'), lock = stage.querySelector('.gv-fx-lock'), k = stage.querySelector('.gv-fx-key'), wrap = stage.querySelector('.gv-fx-doors');
                stage.querySelector('.gv-fx-sfhead h1')?.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(12px)' }], fwd(400));
                doors.forEach((d, i) => {
                    d.animate([{ opacity: 0 }, { opacity: 1 }], fwd(200, 150));
                    d.animate([{ transform: `perspective(1400px) rotateY(${i ? -105 : 105}deg)` }, { transform: 'perspective(1400px) rotateY(0deg)' }], fwd(700, 200, 'cubic-bezier(.5,0,.6,1)'));
                });
                wrap?.animate([{ transform: 'none' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(2px)' }, { transform: 'none' }], { duration: 180, delay: 900 });
                lock?.animate([{ opacity: 0 }, { opacity: 1 }], fwd(200, 950));
                k?.animate([
                    { opacity: 0, transform: 'translate(-12px, -50%) rotateX(80deg) scale(1)' },
                    { opacity: 1, transform: 'translate(-12px, -50%) rotateX(80deg) scale(1)', offset: .15 },
                    { opacity: 1, transform: 'translate(-12px, -50%) rotateX(0deg) scale(1)', offset: .5 },
                    { opacity: 1, transform: 'translate(30px, -50%) rotateX(0deg) scale(1)', offset: .7 },
                    { opacity: 0, transform: 'translate(40vw, -50%) rotateX(0deg) scale(1.4)' }
                ], fwd(800, 1050));
                wrap?.animate([{ transform: 'none' }, { transform: 'translateY(1px)' }, { transform: 'none' }], { duration: 120, delay: 1450 });
                lock?.animate([{ opacity: 1 }, { opacity: 0 }], { ...fwd(150, 1800), composite: 'replace' });
                // the room behind is gone: the doors part onto the page you came back to
                stage.querySelectorAll(':scope > .gv-navfx-flash').forEach(f => f.animate([{ opacity: getComputedStyle(f).opacity }, { opacity: 0 }], fwd(10, 1900)));
                doors.forEach((d, i) => d.animate([{ transform: 'none' }, { transform: `translateX(${i ? 101 : -101}%)` }], { ...fwd(600, 1950, 'cubic-bezier(.5,0,.3,1)'), composite: 'replace' }));
                return 2650;
            };
        },
        // Bio-Arcade: GAME OVER: we pull back out of the screen, the CRT switches off to a dot, the cabinet goes dark and sinks away
        game(stage, lite) {
            navEndFrame(stage, 'game', lite);
            return () => {
                const cab = stage.querySelector('.gv-fx-cab'), crt = stage.querySelector('.gv-fx-crt'), go = crt?.querySelector('.go');
                if (go) { go.textContent = 'GAME OVER'; go.style.opacity = '1'; }
                crt?.querySelector('.cr')?.style.setProperty('opacity', '0');
                stage.querySelector('.gv-fx-crtflash')?.animate([{ opacity: 1 }, { opacity: 0 }], fwd(350));
                cab?.animate([{ transform: getComputedStyle(cab).transform }, { transform: 'none' }], fwd(900, 150, 'cubic-bezier(.2,.7,.3,1)'));
                const line = crt?.querySelector('.line'), boot = crt?.querySelector('.boot');
                boot?.animate([{ opacity: 1, filter: 'none' }, { opacity: 1, filter: 'brightness(1.6)', offset: .5 }, { opacity: 0, filter: 'brightness(3) blur(2px)' }], fwd(250, 1250));
                line?.animate([{ transform: 'scale(1, 1)', opacity: .9 }, { transform: 'scale(1, .004)', opacity: 1, offset: .45 }, { transform: 'scale(.02, .004)', opacity: 1, offset: .8 }, { transform: 'scale(0, 0)', opacity: 0 }], fwd(450, 1300, 'ease-in'));
                stage.querySelector('.gv-fx-cabimg')?.animate([{ filter: 'brightness(1)' }, { filter: 'brightness(.5)', offset: .3 }, { filter: 'brightness(.85)', offset: .45 }, { filter: 'brightness(.16) saturate(.5)' }], fwd(450, 1700, 'linear'));
                cab?.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(60px) scale(.94)', opacity: 0 }], { ...fwd(550, 2150, 'cubic-bezier(.5,0,.8,.4)'), composite: 'replace' });
                liftWash(stage, 2300, 650);
                return 3000;
            };
        },
        // Register/Login: signing out: the ID card comes back to the scanner, is read one last time, and is taken away
        portal(stage, lite) {
            navEndFrame(stage, 'portal', lite);
            return () => {
                const wrap = stage.querySelector('.gv-fx-idwrap'), status = stage.querySelector('.gv-fx-idstatus'), beam = stage.querySelector('.gv-fx-idwrap .beam');
                const vh = window.innerHeight;
                if (status) { status.classList.remove('pending'); status.innerHTML = '<i></i><span>Signing out…</span>'; }
                wrap?.animate([{ transform: getComputedStyle(wrap).transform, filter: 'drop-shadow(0 0 22px rgba(61,220,132,.75))' }, { transform: 'translateY(10px) rotate(2deg)', filter: 'none', offset: .75 }, { transform: 'none', filter: 'none' }], fwd(750, 100, 'cubic-bezier(.2,.8,.3,1)'));
                status?.animate([{ opacity: 0 }, { opacity: 1 }], fwd(200, 800));
                beam?.animate([{ top: '0%', opacity: 0 }, { top: '0%', opacity: 1, offset: .05 }, { top: '100%', opacity: 1, offset: .5 }, { top: '0%', opacity: 1, offset: .95 }, { top: '0%', opacity: 0 }], both(650, 900));
                status?.querySelector('i')?.animate([{ background: '#ffb020', boxShadow: '0 0 10px #ffb020' }, { background: '#8a96a3', boxShadow: '0 0 0 #8a96a3' }], fwd(200, 1550));
                status?.querySelector('span')?.animate([{ opacity: 1 }, { opacity: .55 }], fwd(200, 1550));
                wrap?.animate([{ transform: 'none', opacity: 1 }, { transform: `translateY(${vh}px) rotate(8deg)`, opacity: 1 }], { ...fwd(550, 1850, 'cubic-bezier(.5,0,.85,.4)'), composite: 'replace' });
                status?.animate([{ opacity: 1 }, { opacity: 0 }], { ...fwd(300, 1950), composite: 'replace' });
                liftWash(stage, 2100, 650);
                return 2800;
            };
        },
        // Register: we lean back from the form, and the clipboard is slid off the desk
        register(stage, lite) {
            navEndFrame(stage, 'register', lite);
            return () => {
                const board = stage.querySelector('.gv-fx-board'), vh = window.innerHeight;
                board?.animate([{ transform: 'translateY(30px) scale(1.9) rotate(0deg)', opacity: 0 }, { transform: 'rotate(-1.2deg)', opacity: 1 }], fwd(700, 100, 'cubic-bezier(.2,.7,.3,1)'));
                board?.animate([{ transform: 'rotate(-1.2deg)' }, { transform: 'translateY(-12px) rotate(-2deg)', offset: .2 }, { transform: `translateY(${vh}px) rotate(6deg)` }], { ...fwd(650, 1150, 'cubic-bezier(.5,0,.8,.4)'), composite: 'replace' });
                liftWash(stage, 1550, 650);
                return 2250;
            };
        },
        // Back from Contact: the periodic table comes back together, then its tiles drop away one by one
        contact(stage, lite) {
            navEndFrame(stage, 'contact', lite);
            return () => {
                const pt = stage.querySelector('.gv-fx-pt'), head = stage.querySelector('.gv-fx-pthead'), vh = window.innerHeight;
                if (!pt) { liftWash(stage, 300); return 1000; }
                pt.animate([{ transform: 'scale(1.5)', opacity: 0, filter: 'blur(4px)' }, { transform: 'none', opacity: 1, filter: 'blur(0)' }], fwd(650, 100, 'cubic-bezier(.2,.7,.3,1)'));
                if (head) { head.textContent = 'See you soon'; head.animate([{ opacity: 0, transform: 'translate(-50%, 10px)' }, { opacity: 1, transform: 'translate(-50%, 0)' }], fwd(450, 500)); }
                const tiles = [...stage.querySelectorAll('.gv-fx-el')];
                tiles.forEach((t, i) => {
                    const j = tiles.length - 1 - i;
                    t.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(-10px) rotate(0deg)', opacity: 1, offset: .2 }, { transform: `translateY(${vh * .7}px) rotate(${(i % 2 ? 1 : -1) * (25 + (i % 5) * 9)}deg)`, opacity: 0 }],
                        fwd(650, 1150 + j * 50, 'cubic-bezier(.5,0,.8,.4)'));
                });
                head?.animate([{ opacity: 1 }, { opacity: 0 }], { ...fwd(350, 1500 + tiles.length * 50), composite: 'replace' });
                liftWash(stage, 1550 + tiles.length * 50, 650);
                return 2250 + tiles.length * 50;
            };
        },
        // Back from the chat: the team says goodbye, the chat window folds back into a bubble and pops away
        chat(stage, lite) {
            navEndFrame(stage, 'chat', lite);
            return () => {
                const vw = window.innerWidth, vh = window.innerHeight, box = navChatBox(), chat = stage.querySelector('.gv-fx-chat');
                if (!chat) { liftWash(stage, 300); return 1000; }
                const bye = document.createElement('p');
                bye.className = 'gv-fx-hello'; bye.textContent = 'Thanks for stopping by. See you soon!';
                bye.style.cssText = 'display:block;width:fit-content;opacity:0;margin-top:10px';
                chat.appendChild(bye);
                bye.animate([{ opacity: 0, transform: 'translateY(10px) scale(.92)' }, { opacity: 1, transform: 'none' }], fwd(320, 200, 'cubic-bezier(.2,.9,.3,1.3)'));
                stage.querySelector('.gv-fx-chathead')?.animate([{ opacity: 1 }, { opacity: 0 }], fwd(250, 1100));
                chat.querySelectorAll('.gv-fx-hello').forEach(h => h.animate([{ opacity: 1 }, { opacity: 0 }], { ...fwd(200, 1150), composite: 'replace' }));
                const bw = 86, bh = 44, sx = bw / box.width, sy = bh / box.height, dx = vw / 2 - (box.left + box.width / 2), dy = vh / 2 - (box.top + box.height / 2);
                chat.animate([
                    { transform: 'none', borderRadius: '6px', backgroundColor: '#0a1c18', opacity: 1 },
                    { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, borderRadius: '22px', backgroundColor: '#f6f1e3', opacity: 1, offset: .9 },
                    { transform: `translate(${dx}px, ${dy}px) scale(${sx * .2}, ${sy * .2})`, borderRadius: '22px', backgroundColor: '#f6f1e3', opacity: 0 }
                ], fwd(650, 1250, 'cubic-bezier(.6,0,.4,1)'));
                liftWash(stage, 1750, 650);
                return 2450;
            };
        },
        // Home: the lens closes back in from the edges, the focus knob turns back, the word goes out of focus
        // and the lens drops away as the page comes back into view
        home(stage, lite) {
            navEndFrame(stage, 'home', lite);
            return () => {
                const lens = stage.querySelector('.gv-fx-lens'), word = lens?.querySelector('.word');
                lens?.animate([{ transform: `scale(${lite ? 5 : 6})`, opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], fwd(650, 50, 'cubic-bezier(.2,.7,.3,1)'));
                stage.querySelector('.gv-fx-knob')?.animate([{ transform: 'translate(-50%, -50%) rotate(300deg)', opacity: 0 }, { opacity: 1, offset: .15 }, { transform: 'translate(-50%, -50%) rotate(0deg)', opacity: 1, offset: .85 }, { transform: 'translate(-50%, -50%) rotate(0deg)', opacity: 0 }], fwd(950, 550));
                lens?.querySelector('.ticks')?.animate([{ transform: 'rotate(150deg)' }, { transform: 'rotate(0deg)' }], fwd(850, 600));
                word?.animate([{ filter: 'blur(0px)', opacity: 1, transform: 'scale(1)' }, { filter: 'blur(14px)', opacity: .3, transform: 'scale(1.12)' }], fwd(850, 650, 'ease-in'));
                lens?.animate([{ transform: 'scale(1) rotate(0deg)', opacity: 1 }, { transform: 'scale(.25) rotate(-40deg)', opacity: 0 }], { ...fwd(600, 1500, 'cubic-bezier(.5,0,.8,.4)'), composite: 'replace' });
                liftWash(stage, 1600, 700);
                stage.querySelector('.gv-fx-blur')?.animate([{ opacity: 1 }, { opacity: 0 }], fwd(600, 1800));
                return 2500;
            };
        },
        // About: the page sinks back into the notebook, the cover closes, the band slips back on and the book is lifted away
        about(stage, lite) {
            navEndFrame(stage, 'about', lite);
            return () => {
                const book = stage.querySelector('.gv-fx-book'), inner = book?.querySelector('.gv-fx-book-inner');
                if (!book || !inner) { liftWash(stage, 300); return 1000; }
                book.animate([{ scale: getComputedStyle(book).scale }, { scale: '1' }], fwd(650, 100, 'cubic-bezier(.2,.7,.3,1)'));
                inner.animate([{ opacity: 0 }, { opacity: 1, offset: .4 }, { opacity: 1 }], fwd(650, 100));
                book.querySelector('.cover')?.animate([{ transform: 'rotateY(-178deg)' }, { transform: 'rotateY(0deg)' }], fwd(750, 800, 'cubic-bezier(.45,.05,.3,1)'));
                inner.animate([{ transform: 'translateX(50%)' }, { transform: 'translateX(0)' }], fwd(750, 800, 'cubic-bezier(.45,.05,.3,1)'));
                book.querySelector('.band')?.animate([{ transform: 'translateX(40px)', opacity: 0 }, { transform: 'none', opacity: 1 }], fwd(260, 1600));
                book.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(-8px) rotate(1deg)', opacity: 1, offset: .2 }, { transform: 'translateY(-75vh) rotate(-14deg)', opacity: 0 }], fwd(650, 1950, 'cubic-bezier(.5,0,.8,.4)'));
                liftWash(stage, 2150, 650);
                return 2850;
            };
        },
        // Event: we step back from the screen, the projector switches off, we turn to the entrance on the left and
        // walk out, and the doors close behind us
        event(stage, lite, d = {}) {
            navEndFrame(stage, 'event', lite, d);
            return () => {
                const vw = window.innerWidth, vh = window.innerHeight;
                const hall = stage.querySelector('.gv-fx-hall'), room = stage.querySelector('.gv-fx-room'), scr = stage.querySelector('.gv-fx-scr'), beam = stage.querySelector('.gv-fx-hall-beam');
                const [dl, dr] = stage.querySelectorAll('.gv-fx-door');
                // 1. step back from the screen until the hall is in view again
                hall?.animate([{ transform: getComputedStyle(hall).transform }, { transform: 'none' }], fwd(1000, 0, 'cubic-bezier(.25,.6,.3,1)'));
                stage.querySelectorAll('.gv-fx-hall-curtain, .gv-fx-seats, .gv-fx-hall-wall, .gv-fx-hall-lamps').forEach(x => x.animate([{ opacity: 0 }, { opacity: 1 }], fwd(700, 250)));
                beam?.animate([{ opacity: 0 }, { opacity: .9 }], fwd(500, 400));
                // 2. the show ends: the projector flickers off
                scr?.animate([{ filter: 'brightness(1)' }, { filter: 'brightness(1.3)', offset: .2 }, { filter: 'brightness(.4)', offset: .4 }, { filter: 'brightness(.9)', offset: .55 }, { filter: 'brightness(.12)' }], fwd(600, 1150, 'linear'));
                beam?.animate([{ opacity: .9 }, { opacity: 0 }], { ...fwd(450, 1300), composite: 'replace' });
                // 3. turn toward the entrance on the left and walk out (the hall swings away to the right and darkens)
                room?.animate([
                    { transform: 'translate3d(0px, 0px, 0) rotateY(0deg) scale(1)', filter: 'brightness(1)' },
                    { transform: `translate3d(${vw * .1}px, ${vh * .012}px, 0) rotateY(12deg) scale(1.05)`, filter: 'brightness(.8)', offset: .3 },
                    { transform: `translate3d(${vw * .3}px, ${vh * .03}px, 0) rotateY(32deg) scale(1.14)`, filter: 'brightness(.5)', offset: .65 },
                    { transform: `translate3d(${vw * .55}px, ${vh * .02}px, 0) rotateY(55deg) scale(1.25)`, filter: 'brightness(.35)' }
                ], fwd(1400, 1450, 'cubic-bezier(.45,0,.4,1)'));
                // 4. the doors swing shut behind us: the Events page is whole again
                const close = fwd(1000, 2250, 'cubic-bezier(.45,0,.3,1)');
                [dl, dr].forEach((x, i) => {
                    if (!x) return;
                    x.animate([{ opacity: 0 }, { opacity: 1 }], fwd(200, 2250));
                    x.animate([{ transform: `perspective(1600px) rotateY(${i ? 102 : -102}deg)`, filter: 'brightness(.45)' }, { transform: 'perspective(1600px) rotateY(0deg)', filter: 'brightness(1)' }], close);
                });
                stage.querySelector('.gv-fx-hall')?.animate([{ opacity: 1 }, { opacity: 0 }], { ...fwd(300, 3200), composite: 'replace' });
                // a soft thud as they meet, then the doors (a picture of the page) give way to the page itself
                stage.animate([{ transform: 'none' }, { transform: 'translateY(2px)' }, { transform: 'none' }], { duration: 160, delay: 3250 });
                [dl, dr].forEach(x => x?.animate([{ opacity: 1 }, { opacity: 0 }], { ...fwd(350, 3500), composite: 'replace' }));
                stage.animate([{ backgroundColor: getComputedStyle(stage).backgroundColor }, { backgroundColor: 'rgba(0,0,0,0)' }], fwd(10, 3490));
                return 3900;
            };
        },
        // Home page speaker badge: the broadcast shrinks back into the badge and flickers as it tunes back in
        speakerzoom(stage, lite, d = {}) {
            navEndFrame(stage, 'speakerzoom', lite, d);
            return () => {
                const vw = window.innerWidth, vh = window.innerHeight, R = d.rect || { x: vw * .1, y: vh * .2, w: vw * .8, h: vh * .6 };
                const box = stage.querySelector('.gv-fx-bc'), inner = box?.querySelector('.gv-fx-bc-in');
                if (!box) { liftWash(stage, 300); return 1000; }
                inner?.animate([{ opacity: 0, transform: 'scale(1.1)' }, { opacity: 1, transform: 'scale(1)' }], fwd(450, 100));
                liftWash(stage, 300, 500);
                box.animate([{ left: '0px', top: '0px', width: `${vw}px`, height: `${vh}px`, borderRadius: '0px' }, { left: `${R.x}px`, top: `${R.y}px`, width: `${R.w}px`, height: `${R.h}px`, borderRadius: '3px' }], fwd(750, 400, 'cubic-bezier(.3,.6,.25,1)'));
                box.animate([{ transform: 'none', filter: 'none' }, { transform: 'translateX(-6px) skewX(-3deg)', filter: 'hue-rotate(40deg) saturate(2)', offset: .2 }, { transform: 'translateX(5px)', filter: 'none', offset: .4 }, { transform: 'translateX(-2px)', filter: 'contrast(1.5) brightness(1.3)', offset: .6 }, { transform: 'none', filter: 'none' }], { duration: 420, delay: 1200, easing: 'steps(1)' });
                box.animate([{ opacity: 1 }, { opacity: 0 }], fwd(350, 1700));
                return 2150;
            };
        },
        // Speaker profile: the flight back to the card is played first (navReturnFlight); then the room lights come back
        speaker(stage, lite, d = {}) {
            navEndFrame(stage, 'speaker', lite, d);
            return () => {
                const ph = stage.querySelector('.gv-spfly-photo');
                ph?.animate([{ transform: 'translateY(-6px) scale(1.03)' }, { transform: 'none' }], fwd(450, 0, 'ease-out'));
                stage.querySelectorAll('.gv-spfly-photo, .gv-spfly-part').forEach(x => x.animate([{ opacity: 1 }, { opacity: 0 }], fwd(450, 350)));
                stage.querySelector('.gv-fx-dark')?.animate([{ opacity: 1 }, { opacity: 0 }], fwd(700, 150, 'ease-out'));
                return 950;
            };
        }
    };
    // ---- Speaker profile arrival: the photo, the name and the details fly from where they were clicked to
    // their place on the profile, changing font, colour and look on the way ----
    function spEsc(v) { return String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])); }
    function spBox(el) { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width || el.offsetWidth || 0, h: r.height || el.offsetHeight || 0 }; }
    // the pieces that travel: [on the page you leave, on the profile]
    const SP_PARTS = [
        ['name', '.gv-bc-name, .gv-lineup-name, .gv-idc-name, .gv-sp-more-card strong', '.gv-sp-info h1'],
        ['role', '.gv-bc-bar, .gv-idc-org, .gv-sp-more-card small', '.gv-sp-role'],
        ['topics', '.gv-bc-topics', '.gv-sp-topics'],
        ['talk', '.gv-bc-talk', '.gv-sp-talk']
    ];
    const SP_PROPS = ['display', 'flex-direction', 'flex-wrap', 'gap', 'align-items', 'justify-content', 'font-family', 'font-size', 'font-weight', 'font-style',
        'line-height', 'letter-spacing', 'text-transform', 'text-align', 'color', 'background-color', 'background-image', 'padding-top', 'padding-right', 'padding-bottom',
        'padding-left', 'margin-top', 'margin-bottom', 'border-radius', 'box-shadow', 'text-shadow', 'white-space', 'list-style-type', 'vertical-align'];
    // a stand-alone copy of an element that looks exactly as it does now (its computed look written onto it)
    function spSnapshot(el) {
        const copy = el.cloneNode(true);
        const walk = (src, dst) => {
            if (src.nodeType !== 1) return;
            const c = getComputedStyle(src);
            dst.removeAttribute('class'); dst.removeAttribute('id');
            dst.setAttribute('style', SP_PROPS.map(p => `${p}:${c.getPropertyValue(p)}`).join(';') + ';animation:none;transition:none;margin-left:0;margin-right:0;visibility:visible;opacity:1;transform:none;clip-path:none');
            [...src.childNodes].forEach((n, i) => walk(n, dst.childNodes[i]));
        };
        walk(el, copy);
        copy.style.marginTop = '0'; copy.style.marginBottom = '0';
        return copy.outerHTML;
    }
    function spCapture(link) {
        const scope = link.closest('.gv-bc-screen')?.querySelector('.gv-bc-slide.is-on') || link;
        const im = scope.querySelector('.gv-bc-photo img, .gv-idc-photo img, .gv-sp-more-photo img, img');
        const d = { parts: {} };
        if (im && im.getBoundingClientRect().width) {
            const c = getComputedStyle(im), frame = im.parentElement && getComputedStyle(im.parentElement);
            d.photo = { ...spBox(im), src: im.currentSrc || im.src, fit: c.objectFit, pos: c.objectPosition, radius: c.borderRadius !== '0px' ? c.borderRadius : (frame?.borderRadius || '0px') };
        }
        SP_PARTS.forEach(([key, from]) => {
            const el = scope.querySelector(from);
            if (el && el.offsetWidth) d.parts[key] = { ...spBox(el), html: spSnapshot(el) };
        });
        return d;
    }
    function spFlyHtml(d) {
        const p = d.photo;
        return (p ? `<div class="gv-spfly-photo" style="left:${p.x}px;top:${p.y}px;width:${p.w}px;height:${p.h}px;border-radius:${spEsc(p.radius)}"><img src="${spEsc(p.src)}" alt="" style="object-fit:${spEsc(p.fit || 'cover')};object-position:${spEsc(p.pos || '50% 50%')}"></div>` : '')
            + Object.entries(d.parts || {}).map(([k, v]) => `<div class="gv-spfly-part" data-part="${spEsc(k)}" style="left:${v.x}px;top:${v.y}px;width:${v.w}px;height:${v.h}px">${v.html}</div>`).join('');
    }
    // the arrival layer goes up at once, so the speaker is on screen while the profile is still loading
    function spArrivalStage(d) {
        if (spStage || (!d?.photo && !Object.keys(d?.parts || {}).length)) return;
        spStage = document.createElement('div');
        spStage.className = 'gv-navfx is-speaker-in';
        spStage.innerHTML = spFlyHtml(d);
        // show the flying pieces only once their pictures can be drawn (no frame with text but no picture)
        const ims = [...spStage.querySelectorAll('img')], st = spStage;
        if (ims.length) { st.style.visibility = 'hidden'; let n = ims.length; const done = () => { if (--n <= 0) st.style.visibility = ''; }; ims.forEach(im => (im.decode ? im.decode() : Promise.resolve()).then(done, done)); setTimeout(() => { st.style.visibility = ''; }, 700); }
        document.documentElement.appendChild(spStage);
        setTimeout(() => { if (spStage && !spFlight) { spStage.remove(); spStage = null; } }, 4000); // never get stuck
    }
    // a page arrival where a picture and some text fly from where they were on the last page to their place here
    const flightArrival = cfg => (root, veil) => {
        const d = navArriveData || {};
        const im = root.querySelector(cfg.img), fig = root.querySelector(cfg.fig);
        const targets = cfg.parts.map(([key, , to]) => [key, root.querySelector(to)]).filter(([key, el]) => el && d.parts?.[key]);
        if (spFlight) { // drawn again while flying: keep the new copies hidden until we land
            [im, ...targets.map(t => t[1])].forEach(el => { if (el) { el.style.visibility = 'hidden'; spFlight.hidden.push(el); } });
            [fig, ...cfg.calm.map(q => root.querySelector(q))].forEach(el => { if (el) el.style.animation = 'none'; });
            return [];
        }
        if (!veil || !spStage || !im || !fig) { spStage?.remove(); spStage = null; return null; }
        const stage = spStage;
        // the profile's own entrance animations would move things under the flying copies
        [fig, ...cfg.calm.map(q => root.querySelector(q))].forEach(el => { if (el) el.style.animation = 'none'; });
        const hidden = [im, ...targets.map(t => t[1])];
        hidden.forEach(el => { el.style.visibility = 'hidden'; });
        spFlight = { hidden };
        const dur = 900, ease = 'cubic-bezier(.65,0,.2,1)';
        const land = () => {
            // the page may have been drawn again since: use what is on screen now
            const im = root.querySelector(cfg.img), fig = root.querySelector(cfg.fig);
            const targets = cfg.parts.map(([key, , to]) => [key, root.querySelector(to)]).filter(([key, el]) => el && d.parts?.[key]);
            [im, ...targets.map(t => t[1])].forEach(el => { if (el) { el.style.visibility = 'hidden'; spFlight.hidden.push(el); } });
            if (!im || !fig) { spFlight.hidden.forEach(el => { el.style.visibility = ''; }); spFlight = null; spStage = null; stage.remove(); veil.remove(); return; }
            veil.querySelectorAll('[data-fly]').forEach(el => { el.style.opacity = '0'; }); // the frozen last frame's copies: the flying ones take over
            const anims = [];
            const ph = stage.querySelector('.gv-spfly-photo');
            if (ph) {
                let to = spBox(im); // the cut-out picture's real box (img is height:100%, width:auto)
                if (!to.w || !to.h) { const f = spBox(fig), r = (im.naturalWidth / im.naturalHeight) || (d.photo.w / d.photo.h); let h = f.h, w = h * r; if (w > f.w) { w = f.w; h = w / r; } to = { x: f.x + (f.w - w) / 2, y: f.y + f.h - h, w, h }; }
                const from = d.photo;
                const cut = document.createElement('img');
                cut.src = im.currentSrc || im.src; cut.alt = ''; cut.className = cfg.cutClass;
                ph.appendChild(cut);
                anims.push(ph.animate([
                    { left: `${from.x}px`, top: `${from.y}px`, width: `${from.w}px`, height: `${from.h}px`, borderRadius: from.radius, boxShadow: '0 24px 60px rgba(0,0,0,.55), 0 0 40px rgba(92,225,230,.25)' },
                    { left: `${to.x}px`, top: `${to.y}px`, width: `${to.w}px`, height: `${to.h}px`, borderRadius: '0px', boxShadow: '0 0 0 rgba(0,0,0,0)' }
                ], { duration: dur, easing: ease, fill: 'both' }));
                anims.push(ph.querySelector('img').animate([{ opacity: 1 }, { opacity: 1, offset: .3 }, { opacity: 0 }], { duration: dur, fill: 'both' }));
                anims.push(cut.animate([{ opacity: 0 }, { opacity: 0, offset: .25 }, { opacity: 1 }], { duration: dur, fill: 'both' }));
            }
            // each piece of text travels to its place while its old look (font, colour, box) melts into the new one
            targets.forEach(([key, el], i) => {
                const src = stage.querySelector(`.gv-spfly-part[data-part="${key}"]`), f = d.parts[key], t = spBox(el);
                if (!src || !t.w) return;
                const twin = document.createElement('div');
                twin.className = 'gv-spfly-part'; twin.style.cssText = `left:${t.x}px;top:${t.y}px;width:${t.w}px;height:${t.h}px`;
                twin.innerHTML = spSnapshot(el);
                stage.appendChild(twin);
                const k = Math.max(.25, Math.min(4, f.h / t.h)), kx = Math.max(.25, Math.min(4, f.w / t.w));
                const s = key === 'name' ? k : Math.min(k, kx); // names match by letter height; blocks fit their old box
                const delay = 40 * i, o = { duration: dur - 40 * i, delay, easing: ease, fill: 'both' };
                anims.push(src.animate([
                    { transform: 'none', opacity: 1, filter: 'blur(0)' },
                    { opacity: .9, offset: .25 },
                    { transform: `translate(${t.x - f.x}px, ${t.y - f.y}px) scale(${1 / s})`, opacity: 0, filter: 'blur(2px)' }
                ], o));
                anims.push(twin.animate([
                    { transform: `translate(${f.x - t.x}px, ${f.y - t.y}px) scale(${s})`, opacity: 0, filter: 'blur(2px)' },
                    { opacity: 0, offset: .3 },
                    { transform: 'none', opacity: 1, filter: 'blur(0)' }
                ], o));
            });
            // parts the old page did not have simply fade in with the page
            veil.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 560, delay: 200, easing: 'ease', fill: 'forwards' }).onfinish = () => veil.remove();
            const finish = () => {
                if (!spFlight) return;
                spFlight.hidden.forEach(el => { el.style.visibility = ''; });
                spFlight = null; spStage = null;
                stage.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' }).onfinish = () => stage.remove();
            };
            if (anims.length) Promise.all(anims.map(a => a.finished.catch(() => {}))).then(finish); else finish();
        };
        // wait (briefly) for the profile's picture so the flight ends on the real cut-out
        const t0 = performance.now();
        const wait = () => { const cur = root.querySelector(cfg.img); const ready = (cur && cur.complete && cur.naturalWidth) && stage.style.visibility !== 'hidden'; if (ready || performance.now() - t0 > 900) requestAnimationFrame(land); else setTimeout(wait, 40); };
        wait();
        setTimeout(() => { if (spFlight) { spFlight.hidden.forEach(el => { el.style.visibility = ''; }); spFlight = null; spStage = null; stage.remove(); veil.remove(); } }, 5000);
        return [];
    };
    NAV_ARRIVE.speaker = flightArrival({ img: '.gv-sp-figure img', fig: '.gv-sp-figure', parts: SP_PARTS, calm: ['.gv-sp-info', '.gv-sp-word'], cutClass: 'gv-spfly-cut' });
    // event page: the poster and the name on the cinema screen move into the page's poster and title
    const EV_PARTS = [['name', '.gv-fx-scr-text b', '.gv-pm-head h1']];
    NAV_ARRIVE.event = flightArrival({ img: '.gv-pm-poster .gv-lightbox-glass img', fig: '.gv-pm-poster .gv-lightbox-glass', parts: EV_PARTS, calm: ['.gv-pm-poster', '.gv-pm-head', '.gv-pm-grid'], cutClass: 'gv-spfly-cut is-cover' });
    function navChatBox() { // where the Contact page's chat window sits (remembered from the last visit at this width, else estimated)
        try { const m = JSON.parse(localStorage.getItem('gvChatBox') || 'null'); if (m && Math.abs(m.w - window.innerWidth) < 40 && Math.abs(m.h - window.innerHeight) < 60) return m; } catch { /* estimate */ }
        const w = window.innerWidth, h = window.innerHeight, phone = w <= 560, width = phone ? w - 44 : Math.min(760, w - 40);
        const top = phone ? 74 : 98;
        return { left: Math.round((w - width) / 2), top, width: Math.round(width), height: Math.round(h - top - (phone ? 22 : 26)) };
    }
    // rendered transition pictures (assets/fx): sizes in render pixels, rails measured from the top
    const NAV_TRAIN = { head: { w: 901, h: 194, rail: 188.2, body_x0: 86, body_x1: 885.8 }, mid: { w: 817, h: 194, rail: 188.2, body_x0: 2, body_x1: 801.8 }, track: { w: 168, h: 48, rail: 20.6 } };
    const NAV_CABINET = { w: 868, h: 1400, screen: [[309.4, 351.5], [581.7, 351.8], [594.2, 583.1], [321.8, 591.0]], coin: [445.9, 929.0] };
    // CSS matrix3d that maps a w×h box onto the quad p0..p3 (top-left, top-right, bottom-right, bottom-left)
    function navQuad(w, h, [[x0, y0], [x1, y1], [x2, y2], [x3, y3]]) {
        const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
        const det = dx1 * dy2 - dx2 * dy1, g = (dx3 * dy2 - dx2 * dy3) / det, hh = (dx1 * dy3 - dx3 * dy1) / det;
        const a = x1 - x0 + g * x1, b = x3 - x0 + hh * x3, d = y1 - y0 + g * y1, e = y3 - y0 + hh * y3;
        return `matrix3d(${a / w},${d / w},0,${g / w},${b / h},${e / h},0,${hh / h},0,0,1,0,${x0},${y0},0,1)`;
    }
    const navFxAsset = name => new URL(`assets/fx-${name}.webp`, document.baseURI).href;
    function navStayBox() { // where the Stay & Food title sits (remembered from the last visit at this width, else estimated)
        try { const m = JSON.parse(localStorage.getItem('gvStayBox') || 'null'); if (m && Math.abs(m.w - window.innerWidth) < 40) return m; } catch { /* estimate */ }
        const w = window.innerWidth, phone = w <= 560, pad = phone ? 12 : Math.max(14, Math.min(64, w * .05)), width = Math.min(1100, w - 2 * pad);
        return { top: phone ? 98 : 122, left: Math.round((w - width) / 2), width: Math.round(width) };
    }
    function navVoicesBox() { // where the Voices page's title sits (remembered from the last visit at this width, else estimated)
        try { const m = JSON.parse(localStorage.getItem('gvVoicesBox') || 'null'); if (m && Math.abs(m.w - window.innerWidth) < 40) return m; } catch { /* estimate */ }
        const w = window.innerWidth, h = window.innerHeight, phone = w <= 560;
        if (phone) return { top: 172, left: 20, width: w - 40 };
        const pad = Math.max(18, Math.min(90, w * .06));
        return { top: Math.round(82 + Math.max(50, Math.min(100, h * .09)) + 52), left: Math.round(pad), width: Math.round(w - 2 * pad) };
    }
    function navGalleryBox() { // where the Gallery page's title sits (remembered from the last visit at this width, else estimated)
        try { const m = JSON.parse(localStorage.getItem('gvGalleryBox') || 'null'); if (m && Math.abs(m.w - window.innerWidth) < 40) return m; } catch { /* estimate */ }
        const w = window.innerWidth, phone = w <= 560, pad = phone ? 14 : Math.max(16, Math.min(70, w * .05)), width = Math.min(1200, w - 2 * pad);
        return { top: phone ? 102 : 132, left: Math.round((w - width) / 2), width: Math.round(width), lampTop: phone ? 42 : 52, lampRight: Math.round(Math.max(20, Math.min(160, w * .09))) };
    }
    function navSpeakerWord() { // where the giant word sits on the Speakers page (remembered from the last visit at this width, else estimated)
        try { const m = JSON.parse(localStorage.getItem('gvSpeakerWord3') || 'null'); if (m && Math.abs(m.w - window.innerWidth) < 40 && Math.abs(m.h - window.innerHeight) < 60) return m; } catch { /* estimate */ }
        const w = window.innerWidth, h = window.innerHeight, phone = w <= 560;
        const fs = phone ? w * .27 : Math.max(110, Math.min(380, w * .23));
        const top = phone ? 66 + 181 - fs * (.4 + .176) : 82 + Math.min(h, 920) / 2 - fs * (.4 + .112); // top of the word as drawn (it sits 14–22% above centre)
        return { fs, top: Math.round(top), kicker: phone ? 117 : Math.round(82 + Math.max(28, Math.min(64, h * .06))) };
    }
    function navTeamTop() { // where the Team page's title sits (remembered from the last visit at this width, else estimated)
        try { const m = JSON.parse(localStorage.getItem('gvTeamTop') || 'null'); if (m && Math.abs(m.w - window.innerWidth) < 40) return m.top; } catch { /* estimate */ }
        const w = window.innerWidth;
        return w <= 560 ? 106 : w <= 980 ? 128 : 159;
    }
    function navSheetBox() { // where the Schedule page's printed sheet sits (remembered from the last visit at this width, else estimated)
        try { const m = JSON.parse(localStorage.getItem('gvSheetBox') || 'null'); if (m && Math.abs(m.w - window.innerWidth) < 40) return m; } catch { /* estimate */ }
        const w = window.innerWidth, pad = w <= 560 ? 8 : Math.min(56, Math.max(12, w * .04)), width = Math.min(1120, w - 2 * pad);
        return { top: w <= 560 ? 116 : 120, left: Math.round((w - width) / 2), width: Math.round(width) };
    }
    function navMarqueeTop() {
        try { const m = JSON.parse(localStorage.getItem('gvMarqueeTop') || 'null'); if (m && Math.abs(m.w - window.innerWidth) < 40) return m.top; } catch { /* estimate */ }
        const w = window.innerWidth;
        return w <= 560 ? 94 : w <= 980 ? 143 : Math.round(118 + w * .011);
    }
    // the menu bar stays on screen during every page transition, with the page you are going to lit up
    function navKeepBar(url) {
        document.documentElement.classList.add('gv-nav-keep');
        document.querySelector('.gv-menu-layer')?.setAttribute('hidden', '');
        if (!url) return;
        let file = ''; try { const u = new URL(url, location.href); file = u.origin === location.origin ? (u.pathname.split('/').pop() || 'index.html') : u.href; } catch { /* keep */ }
        const links = [...document.querySelectorAll('#root > .botanical-header .desktop-nav a')];
        const hit = links.find(l => { const h = l.getAttribute('href') || ''; return h === file || (/^https?:/.test(h) && h === file) || (file === 'event.html' && h === PAGES.events) || (file === 'speaker.html' && h === PAGES.speakers); });
        if (hit) links.forEach(l => l.classList.toggle('active', l === hit));
    }
    function runNavFx(kind, url, data = {}) {
        navKeepBar(/^https?:|\.html/.test(url) ? url : '');
        const stage = document.createElement('div');
        stage.className = `gv-navfx is-${kind}`;
        document.body.appendChild(stage);
        const lite = window.matchMedia('(max-width: 860px), (pointer: coarse)').matches;
        const ms = NAV_FX[kind](stage, lite, data);
        try { sessionStorage.setItem('gvNavFx', kind); if (kind === 'speaker') sessionStorage.setItem('gvNavData', JSON.stringify(data)); } catch { /* storage blocked: no entry effect */ }
        try { if (kind === 'speaker' || kind === 'event') sessionStorage.setItem('gvNavFxData', JSON.stringify(data)); } catch { /* ignore */ }
        markBack(kind, data, url);
        // count the time from the first painted frame: a heavy scene can take a moment to draw, and the
        // page must not change before its last step has played
        let gone = false;
        const go = () => { if (gone) return; gone = true; navHandOver(stage, kind); window.location.href = url; };
        // change page when the scene's last step has really played (a heavy scene can start late), with a safety net
        requestAnimationFrame(() => requestAnimationFrame(() => {
            const finite = stage.getAnimations({ subtree: true }).filter(an => Number.isFinite(Number(an.effect?.getComputedTiming().endTime)));
            if (finite.length) Promise.all(finite.map(an => an.finished.catch(() => {}))).then(() => setTimeout(go, 30));
            setTimeout(go, finite.length ? ms + 1500 : ms);
        }));
    }
    // The last frame of a transition, frozen as plain HTML, so the next page can show exactly that frame
    // while it loads (no blank or plain-colour gap between the two pages). Skipped for big or canvas scenes.
    // the properties that decide how something looks (copying every property makes big scenes too large to hand over)
    const NAV_FROZEN_PROPS = ['position', 'display', 'box-sizing', 'top', 'left', 'right', 'bottom', 'width', 'height', 'min-width', 'min-height', 'max-width', 'max-height',
        'margin-top', 'margin-right', 'margin-bottom', 'margin-left', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
        'transform', 'transform-origin', 'transform-style', 'perspective', 'perspective-origin', 'backface-visibility', 'opacity', 'visibility', 'z-index', 'isolation', 'mix-blend-mode',
        'color', 'background-color', 'background-image', 'background-size', 'background-position', 'background-repeat', 'background-clip', '-webkit-background-clip', '-webkit-text-fill-color',
        'border-top-width', 'border-right-width', 'border-bottom-width', 'border-left-width', 'border-top-style', 'border-right-style', 'border-bottom-style', 'border-left-style',
        'border-top-color', 'border-right-color', 'border-bottom-color', 'border-left-color', 'border-top-left-radius', 'border-top-right-radius', 'border-bottom-right-radius', 'border-bottom-left-radius',
        'box-shadow', 'text-shadow', 'filter', 'backdrop-filter', '-webkit-backdrop-filter', 'clip-path', 'mask-image', '-webkit-mask-image', 'mask-size', '-webkit-mask-size',
        'overflow-x', 'overflow-y', 'font-family', 'font-size', 'font-weight', 'font-style', 'line-height', 'letter-spacing', 'word-spacing', 'text-transform', 'text-align', 'text-decoration-line',
        'white-space', 'word-break', 'overflow-wrap', 'vertical-align', 'list-style-type', 'writing-mode',
        'flex-direction', 'flex-wrap', 'flex-grow', 'flex-shrink', 'flex-basis', 'align-items', 'align-self', 'justify-content', 'row-gap', 'column-gap', 'order',
        'grid-template-columns', 'grid-template-rows', 'grid-column-start', 'grid-column-end', 'grid-row-start', 'grid-row-end', 'justify-items',
        'object-fit', 'object-position', 'fill', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-dasharray', 'stroke-dashoffset', 'stroke-linecap', 'stroke-linejoin', 'r', 'cx', 'cy'];
    function navFrozen(el) { // a stand-alone copy of el that looks exactly as it does now
        const all = [el, ...el.querySelectorAll('*')];
        const copy = el.cloneNode(true), copies = [copy, ...copy.querySelectorAll('*')];
        all.forEach((node, i) => {
            const c = getComputedStyle(node);
            copies[i].setAttribute('style', NAV_FROZEN_PROPS.map(p => { const v = c.getPropertyValue(p); return v ? `${p}:${v}` : ''; }).filter(Boolean).join(';'));
            if (node.tagName === 'CANVAS') { // a canvas is copied as a picture of what it shows now
                let src = ''; try { src = node.toDataURL('image/jpeg', .72); } catch { /* tainted */ }
                const pic = document.createElement('img'); pic.setAttribute('style', copies[i].getAttribute('style')); if (src) pic.src = src; pic.alt = '';
                copies[i].replaceWith(pic); copies[i] = pic;
            }
            copies[i].removeAttribute('class'); copies[i].removeAttribute('id');
        });
        return copy;
    }
    // the stage's current frame (and the menu bar) as plain HTML, for the next page to show at once
    function navFreeze(stage, withScene = true) {
        let html = '';
        [...stage.children].forEach(n => { if (getComputedStyle(n).opacity === '0') n.remove(); }); // already faded out: not part of the last frame
        const scene = withScene && !stage.querySelector('video, iframe') && stage.querySelectorAll('*').length <= 600;
        if (scene) { const fr = navFrozen(stage); fr.querySelectorAll('img').forEach(im => { im.setAttribute('decoding', 'sync'); im.setAttribute('fetchpriority', 'high'); }); html = fr.innerHTML; }
        const bar = document.querySelector('#root > .botanical-header');
        if (bar && bar.getBoundingClientRect().height) {
            const r = bar.getBoundingClientRect(), copy = navFrozen(bar);
            copy.style.position = 'absolute'; copy.style.left = '0'; copy.style.top = '0'; copy.style.margin = '0'; copy.style.width = `${r.width}px`;
            html += `<div class="gv-navfx-bar" style="position:absolute;left:${r.left}px;top:${Math.max(0, r.top)}px;width:${r.width}px;height:${r.height}px;z-index:5">${copy.outerHTML}</div>`;
        }
        return { html, bg: scene ? getComputedStyle(stage).backgroundColor : '' };
    }
    function navHandOver(stage, kind) {
        try {
            let html = '';
            if (kind === 'event') { // the poster and the name on the screen fly on into the event page
                const pic = stage.querySelector('.gv-fx-scr-poster'), nm = stage.querySelector('.gv-fx-scr-text b');
                const d = { parts: {} };
                if (pic && pic.getBoundingClientRect().width && pic.complete && pic.naturalWidth) { const r = spBox(pic); d.photo = { ...r, src: pic.currentSrc || pic.src, fit: 'cover', pos: '50% 50%', radius: '0px' }; }
                if (nm && nm.offsetWidth) d.parts.name = { ...spBox(nm), html: spSnapshot(nm) };
                if (d.photo || d.parts.name) { sessionStorage.setItem('gvNavData', JSON.stringify(d)); if (pic) pic.dataset.fly = '1'; if (nm) nm.dataset.fly = '1'; } // marked: the next page hides these copies once they start flying
            }
            const fr = navFreeze(stage, kind !== 'speaker');
            html = fr.html;
            if (html && html.length < 2500000) sessionStorage.setItem('gvNavLast', JSON.stringify({ kind, html, bg: fr.bg, at: Date.now() }));
        } catch { /* no hand-over: the plain colour veil is used */ }
    }

    // ---------- Back button: going back, the transition that led away from a page plays backwards ----------
    // Every history entry gets an id and a position (kept in history.state), so the reverse plays only when you
    // really come back from the page that transition opened: not on Forward, not after leaving by a plain link,
    // not when you jump several pages back, and it plays again each time you come back that way.
    let navReplaying = false, leavingFx = false;
    const navType = (() => { try { return performance.getEntriesByType('navigation')[0]?.type; } catch { return ''; } })();
    const BACK_KEY = 'gvBackMap', LAST_KEY = 'gvLastPage', LEAVE_KEY = 'gvLeave';
    const ssGet = k => { try { return JSON.parse(sessionStorage.getItem(k) || 'null'); } catch { return null; } };
    const ssSet = (k, v) => { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch { /* storage blocked or full */ } };
    const navPrevAtLoad = ssGet(LAST_KEY); // the page this tab showed just before this one
    const navMe = (() => {
        let s = null; try { s = history.state; } catch { /* ignore */ }
        if (s && s.gvId) return { id: s.gvId, idx: s.gvIdx };
        const me = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), idx: (navPrevAtLoad?.idx || 0) + 1 };
        try { history.replaceState({ ...(s && typeof s === 'object' ? s : {}), gvId: me.id, gvIdx: me.idx }, ''); } catch { /* ignore */ }
        return me;
    })();
    // "this page is showing" is written when the page loads (and again when it starts a transition), not only while
    // leaving: what is written while a page is being left can be lost (storage kept in window.name on the IITB server)
    const navHere = fx => ssSet(LAST_KEY, { id: navMe.id, idx: navMe.idx, fx: !!fx, at: Date.now() });
    navHere(false);
    const noHash = u => String(u || '').split('#')[0];
    // this entry's place in the tab's history (the browser's own count where it has one)
    const navIdx = () => { const i = window.navigation?.currentEntry?.index; return typeof i === 'number' && i >= 0 ? i : navMe.idx; };
    function markBack(kind, data = {}, url = data.href || '') {
        leavingFx = true;
        navHere(true);
        let href = '', external = false;
        try { const u = new URL(url, location.href); href = u.href; external = u.origin !== location.origin; } catch { /* unknown target */ }
        const map = ssGet(BACK_KEY) || {};
        map[navMe.id] = { kind, data, href, external, toIdx: navIdx() + 1, scroll: Math.round(window.scrollY), at: Date.now() };
        const keys = Object.keys(map);
        if (keys.length > 40) keys.sort((x, y) => map[x].at - map[y].at).slice(0, keys.length - 40).forEach(k => delete map[k]);
        ssSet(BACK_KEY, map);
    }
    // the reverse for this page, if we have just come back (Back, not Forward) from the page its transition opened
    function takeBack(prev) {
        const entry = (ssGet(BACK_KEY) || {})[navMe.id];
        if (!entry || Date.now() - entry.at > 6 * 3600e3) return null;
        // the browser says which entry we came from (also when the page comes back from its page cache)
        const nav = window.navigation, act = nav?.activation, cur = nav?.currentEntry;
        if (act && cur && typeof cur.index === 'number' && cur.index >= 0) {
            if (act.navigationType !== 'traverse') return null;
            const from = act.from; // null when we came from another site
            if (entry.external) return !from || (from.index === cur.index + 1 && noHash(from.url) === noHash(entry.href)) ? entry : null;
            return from && from.index === cur.index + 1 && noHash(from.url) === noHash(entry.href) ? entry : null;
        }
        // older browsers: what the page we left wrote down (it can arrive late: then it is still our own record)
        if (!prev) return null;
        // (our own record means the page came back from the browser's page cache, which also brings back its old
        // window.name when storage is kept there: then it counts only if we left this page by its transition)
        const fromThere = prev.id === navMe.id ? !!prev.fx : !entry.external && prev.idx === entry.toIdx;
        return fromThere ? entry : null;
    }
    // on leaving the speaker or event page, remember where its picture and title are, so going back they fly from there
    function navSaveLeave() {
        const out = { href: location.href, parts: {}, at: Date.now() };
        const sets = [['.gv-sp-figure img', SP_PARTS], ['.gv-pm-poster .gv-lightbox-glass img', EV_PARTS]];
        for (const [imq, parts] of sets) {
            const im = document.querySelector(imq);
            if (!im) continue;
            const r = spBox(im), c = getComputedStyle(im);
            if (r.w && r.h && im.naturalWidth) out.photo = { ...r, src: im.currentSrc || im.src, fit: c.objectFit, pos: c.objectPosition, cut: imq.startsWith('.gv-sp') ? 'gv-spfly-cut' : '' };
            parts.forEach(([k, , to]) => { const el = document.querySelector(to); if (el && el.offsetWidth) out.parts[k] = { ...spBox(el), html: spSnapshot(el) }; });
            break;
        }
        if (out.photo || Object.keys(out.parts).length) ssSet(LEAVE_KEY, out); else try { sessionStorage.removeItem(LEAVE_KEY); } catch { /* ignore */ }
    }
    // also kept up to date while you are on the page: what is written while leaving can reach the next page too late
    {
        let tm = 0; const soon = (ms = 160) => { clearTimeout(tm); tm = setTimeout(() => { try { if (document.querySelector('.gv-sp-figure img, .gv-pm-poster .gv-lightbox-glass img')) navSaveLeave(); } catch { /* ignore */ } }, ms); };
        window.addEventListener('scroll', () => soon(), { passive: true });
        window.addEventListener('resize', () => soon());
        window.addEventListener('gv:drawn', () => { soon(700); setTimeout(() => soon(0), 2000); });
        window.addEventListener('load', () => soon(300));
    }
    window.addEventListener('pagehide', () => {
        ssSet(LAST_KEY, { id: navMe.id, idx: navMe.idx, fx: leavingFx, at: Date.now() });
        try { navSaveLeave(); } catch { /* nothing to fly back */ }
    });
    // every animation of a scene stopped on its last frame (the frame the next page started from)
    function navAtEnd(root) {
        const anims = root.getAnimations({ subtree: true });
        const endOf = a => { const t = Number(a.effect?.getComputedTiming().endTime); return Number.isFinite(t) ? t : 0; };
        const total = Math.max(0, ...anims.map(endOf));
        anims.forEach(a => { try { if (!endOf(a)) { a.cancel(); return; } a.effect.updateTiming({ fill: /both|backwards/.test(a.effect.getTiming().fill) ? 'both' : 'forwards' }); a.pause(); a.currentTime = total; } catch { /* ignore */ } });
    }
    // plays every animation inside root backwards, as one mirrored timeline; resolves when done
    function navReverse(root, extra = []) {
        const anims = [...(root.getAnimations ? root.getAnimations({ subtree: true }) : []), ...extra];
        const endOf = a => { const t = Number(a.effect?.getComputedTiming().endTime); return Number.isFinite(t) ? t : 0; };
        const finite = anims.filter(a => endOf(a) > 0);
        anims.filter(a => !finite.includes(a)).forEach(a => { try { a.cancel(); } catch {} }); // looping bits just stop
        const total = Math.max(0, ...finite.map(endOf));
        finite.forEach(a => { try { a.effect.updateTiming({ fill: /both|backwards/.test(a.effect.getTiming().fill) ? 'both' : 'forwards' }); a.pause(); a.playbackRate = -.85; a.play(); a.currentTime = total; /* after play(): play() would jump each one to its own end */ } catch {} });
        return new Promise(done => setTimeout(done, total / .85 + 60)); // a little slower than going forward
    }
    // a picture and some text fly from one place to another, changing look on the way; resolves when landed
    function navFly(photo, parts, dur = 1100) {
        const layer = document.createElement('div');
        layer.className = 'gv-navfx is-speaker-in';
        document.documentElement.appendChild(layer);
        const ease = 'cubic-bezier(.65,0,.2,1)', anims = [];
        const pic = (p, op) => `<img src="${spEsc(p.src)}" alt="" class="${spEsc(p.cut || '')}" style="opacity:${op};${p.cut ? '' : `object-fit:${spEsc(p.fit || 'cover')};object-position:${spEsc(p.pos || '50% 50%')}`}">`;
        if (photo) {
            const { from: f, to: t } = photo;
            const box = document.createElement('div');
            box.className = 'gv-spfly-photo';
            box.style.cssText = `left:${f.x}px;top:${f.y}px;width:${f.w}px;height:${f.h}px`;
            box.innerHTML = pic(f, 1) + (f.src === t.src && f.cut === t.cut ? '' : pic(t, 0));
            layer.appendChild(box);
            anims.push(box.animate([
                { left: `${f.x}px`, top: `${f.y}px`, width: `${f.w}px`, height: `${f.h}px`, borderRadius: f.radius || '0px', boxShadow: '0 0 0 rgba(0,0,0,0)' },
                { left: `${t.x}px`, top: `${t.y}px`, width: `${t.w}px`, height: `${t.h}px`, borderRadius: t.radius || '0px', boxShadow: '0 24px 60px rgba(0,0,0,.55), 0 0 40px rgba(92,225,230,.25)' }
            ], { duration: dur, easing: ease, fill: 'both' }));
            const [a, b] = box.querySelectorAll('img');
            if (b) { anims.push(a.animate([{ opacity: 1 }, { opacity: 1, offset: .25 }, { opacity: 0, offset: .75 }, { opacity: 0 }], { duration: dur, fill: 'both' })); anims.push(b.animate([{ opacity: 0 }, { opacity: 0, offset: .3 }, { opacity: 1 }], { duration: dur, fill: 'both' })); }
        }
        parts.forEach(({ from: f, to: t }, i) => {
            const mk = (v, op) => { const el = document.createElement('div'); el.className = 'gv-spfly-part'; el.style.cssText = `left:${v.x}px;top:${v.y}px;width:${v.w}px;height:${v.h}px;opacity:${op}`; el.innerHTML = v.html; layer.appendChild(el); return el; };
            const src = mk(f, 1), dst = mk(t, 0);
            const s = Math.max(.25, Math.min(4, f.h / Math.max(1, t.h))), o = { duration: dur - 40 * i, delay: 40 * i, easing: ease, fill: 'both' };
            anims.push(src.animate([{ transform: 'none', opacity: 1, filter: 'blur(0)' }, { opacity: .9, offset: .25 }, { transform: `translate(${t.x - f.x}px, ${t.y - f.y}px) scale(${1 / s})`, opacity: 0, filter: 'blur(2px)' }], o));
            anims.push(dst.animate([{ transform: `translate(${f.x - t.x}px, ${f.y - t.y}px) scale(${s})`, opacity: 0, filter: 'blur(2px)' }, { opacity: 0, offset: .3 }, { transform: 'none', opacity: 1, filter: 'blur(0)' }], o));
        });
        if (!anims.length) { layer.remove(); return null; }
        return { layer, anims };
    }
    // the menu bar shows the page you are leaving until the reverse has played
    function navBarAs(href) {
        const links = [...document.querySelectorAll('#root > .botanical-header .desktop-nav a')], was = links.map(l => l.classList.contains('active'));
        if (href) navKeepBar(href);
        return () => links.forEach((l, i) => l.classList.toggle('active', was[i]));
    }
    // coming back from the speaker or event page: its picture and title fly back to where they started
    // paused: only its first frame is shown (while the page loads), so the move starts from where you just were
    function navReturnFlight(entry, stage, paused = false) {
        const leave = ssGet(LEAVE_KEY);
        if (!leave || noHash(leave.href) !== noHash(entry.href) || (entry.at && !(leave.at > entry.at))) return null;
        const hide = [];
        let photo = null, parts = [];
        if (entry.kind === 'event') {
            const pic = stage.querySelector('.gv-fx-scr-poster'), nm = stage.querySelector('.gv-fx-scr-text b');
            if (pic && leave.photo) { const r = spBox(pic); if (r.w) { photo = { from: { ...leave.photo, cut: '', fit: 'cover' }, to: { ...r, src: leave.photo.src, fit: 'cover', pos: '50% 50%' } }; hide.push(pic); } }
            if (nm && leave.parts.name && nm.offsetWidth) { parts.push({ from: leave.parts.name, to: { ...spBox(nm), html: spSnapshot(nm) } }); hide.push(nm); }
        } else if (entry.kind === 'speaker') {
            const d = entry.data || {};
            if (leave.photo && d.photo) { photo = { from: leave.photo, to: { ...d.photo, cut: '' } }; hide.push(stage.querySelector('.gv-spfly-photo')); }
            Object.keys(d.parts || {}).forEach(k => { if (leave.parts[k]) { parts.push({ from: leave.parts[k], to: d.parts[k] }); hide.push(stage.querySelector(`.gv-spfly-part[data-part="${k}"]`)); } });
        } else return null;
        if (!photo && !parts.length) return null;
        hide.forEach(el => { if (el) el.style.opacity = '0'; }); // (opacity: copied pieces force visibility on their insides)
        const fly = navFly(photo, parts);
        if (!fly) { hide.forEach(el => { if (el) el.style.opacity = ''; }); return null; }
        fly.layer.dataset.gvBack = '1';
        if (paused) { fly.anims.forEach(a => { a.pause(); a.currentTime = 0; }); return { layer: fly.layer, done: null }; }
        const done = Promise.all(fly.anims.map(a => a.finished.catch(() => {}))).then(() => { hide.forEach(el => { if (el) el.style.opacity = ''; }); requestAnimationFrame(() => fly.layer.remove()); });
        return { layer: fly.layer, done };
    }
    // On a sandboxed server (no storage) the page we go back to is restored by the browser as it was when we left it,
    // so it cannot know where the event poster or the speaker photo now sit. So the event and speaker pages play the
    // first part of the way back themselves: an extra history step catches the Back button, the poster (or photo)
    // flies back into the scene, and then the browser goes back; the previous page carries the scene on from there.
    function navGuard(kind, data) {
        if (!window.__gvStorageShim || !data || navReduced() || !Element.prototype.animate || !NAV_BACK[kind]) return;
        try { history.pushState({ ...(history.state && typeof history.state === 'object' ? history.state : {}), gvGuard: kind }, ''); } catch { return; }
        let busy = false;
        window.addEventListener('popstate', function onPop(ev) {
            if (busy || (ev.state && ev.state.gvGuard)) return; // (Forward onto the extra step: nothing to do)
            busy = true;
            window.removeEventListener('popstate', onPop);
            let done = false;
            let st = null;
            const leave = () => {
                if (done) return; done = true;
                // (if that page has to load again, it shows this frame until its own scene is up)
                try { if (st) { const fr = navFreeze(st); if (fr.html && fr.html.length < 2500000) sessionStorage.setItem('gvBackLast', JSON.stringify({ kind, html: fr.html, bg: fr.bg, at: Date.now() })); } } catch { /* no hand-over */ }
                history.back();
            };
            try { const out = navBackOut(kind, data); st = out.stage; out.done.then(leave, leave); } catch { leave(); }
            setTimeout(leave, 2600); // never hold the visitor here
        });
    }
    function navBackOut(kind, data) {
        const lite = window.matchMedia('(max-width: 860px), (pointer: coarse)').matches;
        const st = document.createElement('div');
        st.className = `gv-navfx is-${kind} is-back`;
        document.body.appendChild(st);
        document.documentElement.classList.add('gv-nav-keep');
        NAV_BACK[kind](st, lite, data); // the scene's last frame, under the flight
        try { navSaveLeave(); } catch { /* no flight */ }
        let fly = null;
        try { fly = navReturnFlight({ kind, data, href: location.href, at: 0 }, st); } catch { /* none */ }
        try { sessionStorage.removeItem(LEAVE_KEY); } catch { /* ignore */ } // played here: the previous page must not repeat it
        return { stage: st, done: fly?.done || Promise.resolve() };
    }
    function navDropBackVeil() {
        const bv = document.querySelector('#gv-early-veil.is-back-veil');
        if (bv) { bv.remove(); document.documentElement.classList.remove('gv-arriving'); }
    }
    const backHandlers = {}; // page-specific exits (home page pop-outs, the feedback warp) register here
    let pendingBack = null;
    // drawn: the page is already on screen (restored from the browser's page cache)
    function replayBack(entry, drawn) {
        if (!entry || navReduced() || !Element.prototype.animate) return;
        if (!NAV_FX[entry.kind]) { pendingBack = entry; return; } // handled by the page once it is drawn
        const lite = window.matchMedia('(max-width: 860px), (pointer: coarse)').matches;
        let play = null;
        const build = () => {
            const st = document.createElement('div');
            st.className = `gv-navfx is-${entry.kind} is-back`;
            st.dataset.gvBack = '1';
            document.body.appendChild(st);
            try {
                if (NAV_BACK[entry.kind]) play = NAV_BACK[entry.kind](st, lite, entry.data || {}); // its own way back
                else { navReplaying = true; try { NAV_FX[entry.kind](st, lite, entry.data || {}); } finally { navReplaying = false; } navAtEnd(st); play = null; }
            } catch (e) { st.remove(); throw e; }
            return st;
        };
        document.documentElement.classList.add('gv-nav-keep');
        const quit = () => { document.querySelectorAll('.gv-navfx.is-back, .gv-navfx.is-speaker-in').forEach(n => n.remove()); document.documentElement.classList.remove('gv-nav-keep'); };
        // the scene's last frame covers the page while it loads; once drawn, the scene is set up again from the
        // real page (the event doors are made of it) and played backwards
        let cover = null, coverFly = null;
        if (!drawn) try { cover = build(); } catch { quit(); return; }
        navDropBackVeil();
        if (cover) try { coverFly = navReturnFlight(entry, cover, true); } catch { /* none */ }
        let started = false;
        const go = () => {
            if (started) return; started = true;
            if (!drawn && entry.scroll) window.scrollTo(0, entry.scroll);
            let st; try { st = build(); } catch { quit(); return; }
            const restoreBar = navBarAs(entry.href);
            const end = () => { st.remove(); restoreBar(); document.documentElement.classList.remove('gv-nav-keep'); };
            let fly = null; try { fly = navReturnFlight(entry, st); } catch { /* no flight */ }
            cover?.remove(); coverFly?.layer.remove();
            const scene = () => { if (!play) return navReverse(st); let ms = 1500; try { ms = play() || ms; } catch { /* end at once */ ms = 0; } return new Promise(r => setTimeout(r, ms + 80)); };
            (fly?.done || Promise.resolve()).then(scene).then(end, end);
        };
        if (drawn) go();
        else { window.addEventListener('gv:drawn', () => requestAnimationFrame(() => requestAnimationFrame(go)), { once: true }); setTimeout(go, 2000); }
    }
    window.addEventListener('pageshow', ev => {
        if (!ev.persisted) return;
        const prev = ssGet(LAST_KEY); leavingFx = false; navHere(false);
        document.querySelectorAll('.gv-navfx:not([data-gv-back]), .gv-navfx-in').forEach(n => n.remove()); // last visit's leftovers
        try { replayBack(takeBack(prev), true); } catch { /* none */ } // at once, so the restored page never shows before its reverse
        setTimeout(() => { if (pendingBack && backHandlers[pendingBack.kind]) { const b = pendingBack; pendingBack = null; backHandlers[b.kind](b); } }, 0);
    });
    function runPendingBack() {
        if (!pendingBack || !backHandlers[pendingBack.kind]) return;
        const b = pendingBack; pendingBack = null;
        setTimeout(() => backHandlers[b.kind](b), 30);
    }
    // one listener for every menu link (desktop bar and phone menu), added once
    if (!window.__gvNavFxWired) {
        window.__gvNavFxWired = true;
        document.addEventListener('click', e => {
            const toForm = e.target.closest?.(`a[href^="${REGISTRATION_URL}"]`);
            if (toForm && !e.defaultPrevented && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && toForm.target !== '_blank' && !navReduced() && Element.prototype.animate) {
                e.preventDefault(); runNavFx('register', toForm.href); return;
            }
            const reg = e.target.closest?.('a.register-top, .side-menu a[href$="/participant"], a[href*="/participant?event="]');
            if (reg && !e.defaultPrevented && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && !navReduced() && Element.prototype.animate) {
                e.preventDefault(); document.querySelector('.gv-menu-layer')?.setAttribute('hidden', ''); runNavFx('portal', reg.href); return;
            }
            // "Chat with us" on the Contact page: opens the chat on the main site
            const chat = e.target.closest?.('a.gv-chat-open');
            if (chat && !e.defaultPrevented && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && chat.target !== '_blank' && !navReduced() && Element.prototype.animate) {
                // the chat page is on another site, so it is told where the chat window stands at the end of this
                // transition: it puts up that same frame at once and fades it into the chat
                e.preventDefault();
                let to = chat.href;
                try { const u = new URL(chat.href), b = navChatBox(); u.searchParams.set('fx', 'chat'); u.searchParams.set('box', [b.left, b.top, b.width, b.height].map(Math.round).join(',')); to = u.href; } catch { /* plain link */ }
                runNavFx('chat', to); return;
            }
            // an event poster or ticket on the Events page (or another event on an event page): the ticket tears, the poster grows
            const ok = el => el && !e.defaultPrevented && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && el.target !== '_blank' && !navReduced() && Element.prototype.animate;
            const box = el => { const r = el.getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }; };
            const ev = e.target.closest?.('a[href*="event.html?e="]');
            if (ok(ev)) {
                const im = ev.querySelector('.gv-lightbox-glass img, img');
                const name = (ev.querySelector('.gv-plaque strong, .gv-evt-main strong, strong, b')?.textContent || im?.alt || '').trim();
                e.preventDefault(); runNavFx('event', ev.href, { src: im?.currentSrc || im?.src || '', name });
                return;
            }
            // "View full profile" on the Speakers broadcast screen (or another speaker card): the screen glitches and zooms
            const sp = e.target.closest?.('a[href*="speaker.html?s="]');
            if (ok(sp)) {
                e.preventDefault();
                // home page badges keep their own broadcast-zoom; everywhere else the speaker flies onto the profile
                if (sp.closest('.botanical-home')) runNavFx('speakerzoom', sp.href, { rect: box(sp), html: sp.innerHTML });
                else runNavFx('speaker', sp.href, spCapture(sp));
                return;
            }
            // menu links, and any other link on the site that opens one of these pages (home buttons, "All speakers", ...)
            const a = e.target.closest?.('a[href]');
            if (!a || a.target === '_blank' || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || navReduced() || !Element.prototype.animate) return;
            let to; try { to = new URL(a.href, location.href); } catch { return; }
            const here = location.pathname.split('/').pop() || 'index.html';
            // pages on another site (Bio-Arcade lives on the main site) match by their full address
            let key = Object.keys(PAGES).find(k => /^https?:/.test(PAGES[k]) && new URL(PAGES[k]).href === to.href);
            let file = '';
            if (!key) {
              if (to.origin !== location.origin || to.search || to.hash) return;
              file = to.pathname.split('/').pop() || 'index.html';
              key = Object.keys(PAGES).find(k => PAGES[k] === file);
            }
            if (!key || !NAV_FX[key] || a.classList.contains('active') || (file && file === here)) return;
            e.preventDefault();
            document.querySelector('.gv-menu-layer')?.setAttribute('hidden', '');
            runNavFx(key, a.href);
        });
        window.addEventListener('pageshow', ev => { if (ev.persisted) { document.querySelectorAll('.gv-navfx:not([data-gv-back]), .gv-navfx-in').forEach(n => n.remove()); document.querySelectorAll('[data-gv-hid]').forEach(n => { n.style.visibility = ''; delete n.dataset.gvHid; }); } });
        // while the page is idle, fetch what the transitions show: the rendered train, and the 3D doors (WebGL only)
        const preload = () => {
            if (navReduced()) return;
            ['train-head', 'train-mid', 'train-track', 'arcade-cabinet', 'printer'].forEach(n => { const im = new Image(); im.src = navFxAsset(n); });
            let gl = false; try { gl = !!document.createElement('canvas').getContext('webgl2'); } catch { /* no WebGL */ }
            // paint and save the home page's microscope pictures now, in a worker, so the Home transition lands on a ready page
            if (!document.body.matches('[data-page="home"]')) {
                const warm = () => window.GVArt?.warm?.();
                if (window.GVArt) warm();
                else { const sc = document.createElement('script'); sc.src = new URL('js/home-art.js', document.baseURI).href; sc.onload = warm; document.head.appendChild(sc); }
            }
            if (gl && !document.body.matches('[data-page="nearby"]')) loadScripts(['js/vendor/three.min.js', 'js/pages/doors3d.js']).then(() => { if (window.GvDoors3d) window.__gvDoors3d = window.GvDoors3d; }).catch(() => {});
        };
        // only after the page has been drawn (and the browser is idle), so the preloading never holds up the page
        const idle = window.requestIdleCallback || (f => setTimeout(f, 1200));
        const loaded = document.readyState === 'complete' ? Promise.resolve() : new Promise(r => window.addEventListener('load', r, { once: true }));
        const drawn = new Promise(r => { window.addEventListener('gv:drawn', r, { once: true }); setTimeout(r, 8000); });
        Promise.all([loaded, drawn]).then(() => idle(preload, { timeout: 4000 }));
    }

    // ---------- small helpers ----------
    const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
    const icon = (name, size = 24, cls = '') => {
        const svg = (window.GVI[name] || '').replaceAll('__S__', size);
        return cls ? svg.replace('class="lucide', `class="${cls} lucide`) : svg;
    };
    const eventSlug = event => String(event?.name || event?.portalId || 'event')
        .toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim()
        .replace(/[\s_]+/g, '-').replace(/-+/g, '-') || 'event';
    const eventHref = event => `event.html?e=${encodeURIComponent(eventSlug(event))}`;
    // Speaker pages (speaker.html?s=<name>). Speakers with the same name get -2, -3… so every page link is unique.
    const speakerSlugs = items => {
        const seen = {};
        return (items || []).map(item => {
            const base = eventSlug({ name: item?.name || 'speaker' });
            seen[base] = (seen[base] || 0) + 1;
            return seen[base] > 1 ? `${base}-${seen[base]}` : base;
        });
    };
    const speakerHref = slug => `speaker.html?s=${encodeURIComponent(slug)}`;

    // Turns a link from the content (e.g. "/schedule", "/events/quiz") into a link that works on this site.
    function href(url) {
        const value = String(url || '').trim();
        if (!value) return '';
        if (!value.startsWith('/') || value.startsWith('//')) return value;
        const [path, rest = ''] = value.split(/(?=[?#])/);
        const clean = path.replace(/\/$/, '') || '/';
        if (clean === '/') return PAGES.home + rest;
        const event = clean.match(/^\/events\/([^/]+)$/);
        if (event) return `event.html?e=${event[1]}`;
        const speaker = clean.match(/^\/speakers\/([^/]+)$/);
        if (speaker) return `speaker.html?s=${speaker[1]}`;
        const page = Object.entries({ '/about': 'about', '/events': 'events', '/schedule': 'schedule', '/team': 'team', '/speakers': 'speakers',
            '/gallery': 'gallery', '/game': 'game', '/feedback': 'testimonials', '/nearby': 'nearby', '/contact': 'contact' })
            .find(([route]) => route === clean);
        if (page) return PAGES[page[1]] + rest;
        return MAIN_SITE + value;
    }
    const img = url => {
        const value = String(url || '').trim();
        if (!value) return '';
        if (LOCAL_ASSETS[value]) return LOCAL_ASSETS[value];
        return value.startsWith('/') && !value.startsWith('//') ? MAIN_SITE + value : value;
    };
    const isExternal = url => /^https?:/i.test(url) && !String(url).startsWith(location.origin);

    // ---------- data ----------
    // Asks the server first; if that fails (offline, blocked), uses the bundled copy in data/site-data.json.
    // That file is downloaded from the server (see README.txt) and holds: content, announcements, nearby, seats.
    let bundled = null;
    const bundledCopy = () => bundled || (bundled = fetch('data/site-data.json', { cache: 'no-store' })
        .then(response => (response.ok ? response.json() : {}))
        .catch(() => ({})));
    async function getJSON(path, fallbackKey) {
        try {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 12000);
            const response = await fetch(API + path, { cache: 'no-store', signal: controller.signal });
            clearTimeout(timer);
            if (!response.ok) throw new Error(String(response.status));
            return await response.json();
        } catch {
            if (!fallbackKey) return null;
            return (await bundledCopy())[fallbackKey] ?? null;
        }
    }

    // ---------- header, menu, footer ----------
    // Navbar look: 'slide' = frosted glass microscope slide (current), 'classic' = the previous plain bar (backup).
    const NAV_STYLE = 'slide';
    function header(data, page) {
        const links = D.NAV_PAGES.map(key => {
            const active = page === key || (page === 'event' && key === 'events') || (page === 'speaker' && key === 'speakers');
            return { key, label: data.navigation[key], url: PAGES[key], active };
        });
        return `
            <div class="hex-bg"></div>
            <header class="header botanical-header${NAV_STYLE === 'slide' ? ' gv-slide-nav' : ''}">
                <div class="nav">
                    <a class="brand" href="${PAGES.home}" title="${esc(data.brand.name)}">
                        <img src="${esc(img(data.brand.logo || D.initial.brand.logo))}" alt="" class="navbar-logo">
                        <span>${esc(data.brand.name)}</span>
                    </a>${NAV_STYLE === 'slide' ? '<span class="gv-slide-edge" aria-hidden="true"></span>' : ''}
                    <nav class="desktop-nav">
                        ${links.map(l => `<a class="${l.active ? 'active' : ''}" href="${esc(l.url)}">${esc(l.label)}</a>`).join('')}
                    </nav>
                    <div class="nav-actions">
                        <a class="btn register-top" href="${MAIN_SITE}/participant">Register/Login</a>
                        <button class="icon-btn" type="button" aria-label="Open menu" data-open-menu>${icon('Menu')}</button>
                    </div>
                </div>
            </header>
            <div class="gv-menu-layer${NAV_STYLE === 'slide' ? ' gv-slide-menu' : ''}" hidden>
                <div class="backdrop" data-close-menu></div>
                <nav class="side-menu">
                    <button class="icon-btn close-menu" type="button" aria-label="Close menu" data-close-menu>${icon('X')}</button>
                    ${links.map((l, i) => `<a class="menu-link c${i % 4} ${l.active ? 'active' : ''}" href="${esc(l.url)}">${esc(l.label)}</a>`).join('')}
                </nav>
            </div>`;
    }

    function footer(data) {
        const f = data.footer;
        const background = D.siteImage(f.backgroundImage);
        return `
            <footer class="gv-footer-image botanical-footer">
                ${background ? `<img src="${esc(img(background))}" alt="" class="footer-background">` : ''}
                <div class="footer-overlay">
                    <div class="footer-content">
                        <a href="${PAGES.home}" class="botanical-footer-brand">
                            <svg viewBox="0 0 443 175" role="img" aria-label="Symbiotek Council presents Genvision 2027 BioVinci">
                                <defs>
                                    <filter id="genvision-logo-cutout" color-interpolation-filters="sRGB">
                                        <feColorMatrix in="SourceGraphic" type="luminanceToAlpha"></feColorMatrix>
                                        <feComponentTransfer result="logoAlpha"><feFuncA type="table" tableValues="0 0 .38 1 1"></feFuncA></feComponentTransfer>
                                        <feComposite in="SourceGraphic" in2="logoAlpha" operator="in"></feComposite>
                                    </filter>
                                    <clipPath id="genvision-logo-trim"><path d="M0 0h443v156H340v11H0Z"></path></clipPath>
                                </defs>
                                <image href="assets/genvision-footer-logo.png" width="443" height="175" filter="url(#genvision-logo-cutout)" clip-path="url(#genvision-logo-trim)"></image>
                            </svg>
                        </a>
                        <div class="footer-social">
                            <a href="${esc(f.linkedin)}" target="_blank" rel="noreferrer" aria-label="LinkedIn">${icon('Linkedin')}</a>
                            <a href="${esc(f.youtube)}" target="_blank" rel="noreferrer" aria-label="YouTube">${icon('Youtube')}</a>
                            <a href="${esc(f.instagram)}" target="_blank" rel="noreferrer" aria-label="Instagram">${icon('Instagram')}</a>
                            <a href="mailto:${esc(f.email)}" aria-label="Email">${icon('Mail')}</a>
                        </div>
                        <div class="botanical-footer-logos">
                            <a href="https://www.iitb.ac.in/" target="_blank" rel="noreferrer" class="botanical-footer-iitb" aria-label="IIT Bombay">
                                <img src="https://res.cloudinary.com/nlzahcrj/image/upload/w_240/v1796517370/genvision2027/yicur45rhv1ymfytmjty.png" alt="IIT Bombay" loading="lazy">
                            </a>
                            <a href="https://www.bio.iitb.ac.in/" target="_blank" rel="noreferrer" class="botanical-footer-bsbe" aria-label="Department of Biosciences and Bioengineering, IIT Bombay">
                                <img src="https://res.cloudinary.com/nlzahcrj/image/upload/w_400/v1796517260/genvision2027/x6mxocgmd7kfjdwcpktd.png" alt="BSBE, IIT Bombay" loading="lazy">
                            </a>
                        </div>
                        <div class="footer-right">
                            <div class="footer-address">
                                ${icon('MapPin', 24, 'footer-location-icon')}
                                <div>
                                    <h3>${esc(f.institution)}</h3>
                                    <p>${esc(f.address)}</p>
                                    <small>${esc(f.text)}</small>
                                    <a class="gv-tour-link" href="${PAGES.home}?tour=1">Take the tour →</a>
                                </div>
                            </div>
                            <div class="footer-map">
                                <iframe title="${esc(f.institution)}" src="https://www.google.com/maps?q=${encodeURIComponent(f.mapQuery || '')}&amp;output=embed"
                                    loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe>
                            </div>
                        </div>
                    </div>
                </div>
            </footer>`;
    }

    // Announcement, full view: a long thermal printout feeds down from a steel tear bar. "Tear off", the close
    // button or Esc tears it along the bar and it drops away (clicking elsewhere leaves it open).
    function openAnnouncement(item) {
        const date = item.publishDate || item.createdAt;
        const link = item.linkUrl ? href(item.linkUrl) : '';
        const when = date ? new Date(date) : null;
        const body = String(item.description || item.desc || 'More information will be announced soon.').trim();
        const row = (k, v) => v ? `<p class="rc-row"><span>${esc(k)}</span><i></i><span>${esc(v)}</span></p>` : '';
        const layer = document.createElement('div');
        layer.className = 'gv-receipt-layer';
        layer.innerHTML = `
            <div class="gv-receipt" role="dialog" aria-modal="true" aria-label="${esc(item.title || 'Announcement')}">
                <div class="rc-bar" aria-hidden="true"><i></i></div>
                <div class="rc-feed"><article class="rc-paper">
                    <button class="rc-x" type="button" aria-label="Close announcement">${icon('X', 16)}</button>
                    <header><b>Genvision 2027</b><small>BSBE · IIT Bombay</small><p class="rc-stars">*** Announcement ***</p></header>
                    <div class="rc-rule"></div>
                    ${row('Category', item.category || 'General')}${row('Date', when ? when.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '')}${row('Time', when ? when.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '')}
                    <div class="rc-rule"></div>
                    <h2>${esc(item.title || 'Announcement')}</h2>
                    <p class="rc-body">${esc(body)}</p>
                    ${link ? `<a class="rc-link" href="${esc(link)}"${isExternal(link) ? ' target="_blank" rel="noreferrer"' : ''}>${esc(item.linkLabel || 'Open link')} ${icon('ArrowUpRight', 15)}</a>` : ''}
                    <div class="rc-rule"></div>
                    <p class="rc-foot">9–10 January 2027 · IIT Bombay</p>
                    <button class="rc-tear" type="button">Tear off</button>
                </article></div>
            </div>`;
        let closing = false;
        const close = () => {
            if (closing) return; closing = true; document.removeEventListener('keydown', onKey);
            if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { layer.remove(); return; }
            layer.classList.add('is-torn'); setTimeout(() => layer.remove(), 700);
        };
        const onKey = event => { if (event.key === 'Escape') close(); };
        layer.querySelectorAll('.rc-x, .rc-tear').forEach(b => b.addEventListener('click', close));
        document.addEventListener('keydown', onKey);
        document.body.appendChild(layer);
        layer.querySelector('.rc-x').focus({ preventScroll: true });
    }

    // New announcement: a small lab printer at the corner prints it on a paper slip. "Read" opens it, "Tear off"
    // dismisses it. Each announcement prints once per visitor (remembered in this browser), and only if recent.
    async function annPrinter() {
        if (window.__gvPrinter || document.querySelector('.gv-printer')) return;
        window.__gvPrinter = true;
        const list = await getJSON('/announcements', 'announcements');
        if (!Array.isArray(list) || !list.length) return;
        const keyOf = a => String(a._id || a.id || `${a.title}|${a.publishDate || a.createdAt || ''}`);
        let seen = [];
        try { seen = JSON.parse(localStorage.getItem('gvAnnSeen') || '[]'); } catch { /* storage blocked */ }
        const now = Date.now(), recent = a => { const t = Date.parse(a.publishDate || a.createdAt || ''); return !Number.isFinite(t) || (t <= now + 864e5 && now - t < 30 * 864e5); };
        const fresh = list.filter(a => a?.title && recent(a) && !seen.includes(keyOf(a)))
            .sort((a, b) => (Date.parse(b.publishDate || b.createdAt || 0) || 0) - (Date.parse(a.publishDate || a.createdAt || 0) || 0));
        if (!fresh.length) return;
        const item = fresh[0], date = item.publishDate || item.createdAt;
        const when = date ? new Date(date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '';
        const text = String(item.description || item.desc || '').trim();
        const el = document.createElement('div');
        el.className = 'gv-printer';
        el.setAttribute('role', 'status');
        el.innerHTML = `
            <div class="gv-printer-out"><div class="gv-pslip">
                <p class="hd">Genvision 2027<br><span>New announcement</span></p>
                <p class="meta"><span>${esc(item.category || 'Update')}</span><span>${esc(when)}</span></p>
                <h3>${esc(item.title)}</h3>
                ${text ? `<p class="tx">${esc(text.length > 96 ? text.slice(0, 94).trimEnd() + '…' : text)}</p>` : ''}
                ${fresh.length > 1 ? `<p class="more">+ ${fresh.length - 1} more on the home page</p>` : ''}
                <div class="acts"><button type="button" class="read">Read it</button><button type="button" class="tear">Tear off</button></div>
                <i class="edge"></i>
            </div></div>
            <img class="gv-printer-img" src="${navFxAsset('printer')}" alt=""><i class="gv-printer-led" aria-hidden="true"></i>`;
        document.body.appendChild(el);
        const remember = () => { try { localStorage.setItem('gvAnnSeen', JSON.stringify([...seen, keyOf(item)].slice(-60))); } catch { /* ignore */ } };
        const leave = tear => {
            remember();
            el.classList.add(tear ? 'is-torn' : 'is-done');
            setTimeout(() => el.remove(), 900);
        };
        el.querySelector('.read').addEventListener('click', () => { leave(false); openAnnouncement(item); });
        el.querySelector('.tear').addEventListener('click', () => leave(true));
        // once printed, settle the slip (a finished transform animation can leave its buttons hard to click in Chrome)
        el.querySelector('.gv-pslip').addEventListener('animationend', e => { if (e.animationName === 'gv-pslip-feed') el.classList.add('is-printed'); });
        requestAnimationFrame(() => el.classList.add('is-printing'));
    }

    function wireMenu(root) {
        const layer = root.querySelector('.gv-menu-layer');
        root.querySelector('[data-open-menu]')?.addEventListener('click', () => { layer.hidden = false; });
        root.querySelectorAll('[data-close-menu]').forEach(el => el.addEventListener('click', () => { layer.hidden = true; }));
        document.addEventListener('keydown', event => { if (event.key === 'Escape') layer.hidden = true; });
        const bar = root.querySelector('.gv-slide-nav');
        if (bar && !window.__gvNavScroll) { // slimmer slide once the page is scrolled
            window.__gvNavScroll = true;
            const onScroll = () => document.querySelector('.gv-slide-nav')?.classList.remove('is-scrolled'); // the bar keeps one height
            window.addEventListener('scroll', onScroll, { passive: true });
            onScroll();
        } else if (bar) bar.classList.remove('is-scrolled');
    }


    // Page title block used at the top of every inner page.
    function pageHeader(data, key, title, sub) {
        const heading = title ?? (data[key]?.title || data.navigation?.[key] || key);
        const text = sub ?? data[key]?.sub;
        return `<div class="page-heading"><span class="eyebrow"></span><h1>${esc(heading)}</h1>${text ? `<p>${esc(text)}</p>` : ''}<div class="heading-rule"><span></span></div></div>`;
    }

    // Detail pop-up for schedule items, team members, speakers and gallery photos.
    function openCard(kind, item) {
        const layer = document.createElement('div');
        layer.className = 'card-focus-backdrop';
        const title = item.name || item.caption || item.title || kind;
        layer.innerHTML = `
            <article class="card-focus" role="dialog" aria-modal="true" aria-label="${esc(kind)} details">
                <button class="card-focus-close" type="button" aria-label="Close details">${icon('X')}</button>
                <div class="card-focus-media">
                    ${item.img ? `<img src="${esc(img(item.img))}" alt="${esc(item.name || item.caption || kind)}">`
                        : `<div class="card-focus-placeholder">${icon('HeartPulse', 54)}<span>Genvision 2027</span></div>`}
                </div>
                <div class="card-focus-content">
                    <span class="eyebrow">${esc(kind)}</span>
                    <h2>${esc(title)}</h2>
                    ${item.role ? `<b>${esc(item.role)}</b>` : ''}
                    ${kind === 'Schedule' ? `<p class="schedule-modal-time">${esc([item.start, item.end].filter(Boolean).join(' – '))}</p>` : ''}
                    ${kind === 'Schedule' && item.venue ? `<p>${esc(item.venue)}</p>` : ''}
                    ${item.desc ? `<p>${esc(item.desc)}</p>` : ''}
                    ${item.caption && kind === 'Gallery image' ? `<p>${esc(item.caption)}</p>` : ''}
                </div>
            </article>`;
        const close = () => { layer.remove(); document.removeEventListener('keydown', onKey); };
        const onKey = event => { if (event.key === 'Escape') close(); };
        layer.addEventListener('mousedown', event => { if (event.target === layer) close(); });
        layer.querySelector('.card-focus-close').addEventListener('click', close);
        document.addEventListener('keydown', onKey);
        document.body.appendChild(layer);
        layer.querySelector('.card-focus-close').focus();
    }

    // Makes cards marked with data-card open their pop-up (click, Enter or Space).
    function wireCards(main, kind, items) {
        main.querySelectorAll('[data-card]').forEach(card => {
            const open = () => openCard(kind, items[Number(card.dataset.card)]);
            card.addEventListener('click', open);
            card.addEventListener('keydown', event => {
                if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); open(); }
            });
        });
    }

    // Tabs: buttons with data-tab switch which [data-panel] is shown.
    function wireTabs(main, onChange) {
        main.querySelectorAll('[data-tab]').forEach(button => button.addEventListener('click', () => onChange(button.dataset.tab)));
    }

    // Public events (hides old sample events), as on the current site.
    const publicEvents = data => data.events.items.filter(event =>
        event.active !== false &&
        (!D.starterEventDescriptions.has(event.name) || event.img || event.img2 || event.img3 || event.img4 || event.videoUrl ||
            D.starterEventDescriptions.get(event.name) !== event.desc));
    const eventFacts = (event, seats) => [D.teamSizeLabel(event), event.registrationClosed === true ? 'Registration closed' : D.seatsLabel(seats?.[event.portalId || event.name]), event.eligibility?.trim()].filter(Boolean);
    async function loadSeats() {
        const seats = await getJSON('/portal/event-seats', 'seats');
        return Object.fromEntries((seats?.events || []).map(item => [item.id, item]));
    }

    // Sponsor logos: give the logo box the colour of the logo's own background (read from its corners),
    // so a logo on a dark or coloured square doesn't sit inside a white box.
    function matchLogoBackgrounds(main) {
        main.querySelectorAll('.gv-ev-sponsor-logo img').forEach(shown => {
            const probe = new Image();
            probe.crossOrigin = 'anonymous';
            probe.onload = () => {
                try {
                    const canvas = document.createElement('canvas');
                    canvas.width = canvas.height = 16;
                    const ctx = canvas.getContext('2d', { willReadFrequently: true });
                    ctx.drawImage(probe, 0, 0, 16, 16);
                    const corners = [[0, 0], [15, 0], [0, 15], [15, 15]].map(([x, y]) => ctx.getImageData(x, y, 1, 1).data);
                    if (corners.some(c => c[3] < 230)) return;
                    const spread = Math.max(...[0, 1, 2].map(i => Math.max(...corners.map(c => c[i])) - Math.min(...corners.map(c => c[i]))));
                    if (spread > 40) return;
                    const avg = i => Math.round(corners.reduce((sum, c) => sum + c[i], 0) / 4);
                    const box = shown.parentElement;
                    box.style.background = `rgb(${avg(0)}, ${avg(1)}, ${avg(2)})`;
                    box.classList.add('has-logo-bg');
                } catch (e) { /* keep the white box */ }
            };
            probe.src = shown.currentSrc || shown.src;
        });
    }

    // ---------- page start ----------
    // renderPage(data, extra) returns { html, after } – html for <main>, and after(main) to add behaviour.
    async function start(renderPage, options = {}) {
        const root = document.getElementById('root');
        const page = document.body.dataset.page || 'home';
        let cached = null;
        let extraPromise = null;
        try { cached = JSON.parse(localStorage.getItem('gv_static_content') || 'null'); } catch { /* ignore */ }

        const draw = async (saved, fresh) => {
            const data = D.editableContent(saved || {});
            // Extra data (announcements, seats…) is loaded once, even when the page is drawn twice.
            extraPromise = extraPromise || (options.load ? options.load(data) : Promise.resolve({}));
            const extra = await extraPromise;
            const result = renderPage(data, extra);
            if (result.title) document.title = `${result.title} · Genvision 2027`;
            root.innerHTML = header(data, page)
                + `<main class="${page === 'home' ? 'botanical-home' : 'botanical-page'}">${result.html}</main>`
                + footer(data);
            wireMenu(root);
            result.after?.(root.querySelector('main'), data);
            matchLogoBackgrounds(root.querySelector('main'));
            navArrived(root);
            window.dispatchEvent(new Event('gv:drawn'));
            const chatEl = page === 'contact' && root.querySelector('.gv-chat');
            if (chatEl) try { const r = chatEl.getBoundingClientRect(); localStorage.setItem('gvChatBox', JSON.stringify({ w: window.innerWidth, h: window.innerHeight, left: Math.round(r.left), top: Math.round(r.top + window.scrollY), width: Math.round(r.width), height: Math.round(r.height) })); } catch { /* ignore */ }
            const stayH1 = page === 'nearby' && root.querySelector('.gv-sf-head h1');
            if (stayH1) try { const r = stayH1.getBoundingClientRect(); localStorage.setItem('gvStayBox', JSON.stringify({ w: window.innerWidth, top: Math.round(r.top + window.scrollY), left: Math.round(r.left), width: Math.round(r.width) })); } catch { /* ignore */ }
            const voiceH1 = page === 'testimonials' && root.querySelector('.gv-onair h1');
            if (voiceH1) try { const r = voiceH1.getBoundingClientRect(), cs = getComputedStyle(voiceH1), pl = parseFloat(cs.paddingLeft) || 0, pr = parseFloat(cs.paddingRight) || 0; // the text box, without padding
                localStorage.setItem('gvVoicesBox', JSON.stringify({ w: window.innerWidth, top: Math.round(r.top + window.scrollY + (parseFloat(cs.paddingTop) || 0)), left: Math.round(r.left + pl), width: Math.round(r.width - pl - pr) })); } catch { /* ignore */ }
            const galH1 = page === 'gallery' && root.querySelector('.gv-dr-head h1');
            if (galH1) try { const r = galH1.getBoundingClientRect(), l = root.querySelector('.gv-dr-lamp')?.getBoundingClientRect();
                localStorage.setItem('gvGalleryBox', JSON.stringify({ w: window.innerWidth, top: Math.round(r.top + window.scrollY), left: Math.round(r.left), width: Math.round(r.width),
                    lampTop: l ? Math.round(l.top + window.scrollY) : 52, lampRight: l ? Math.round(window.innerWidth - l.right) : 100 }));
            } catch { /* ignore */ }
            const spkWord = page === 'speakers' && root.querySelector('.gv-lineup-title span');
            if (spkWord) try { const r = spkWord.getBoundingClientRect(), k = root.querySelector('.gv-lineup-kicker')?.getBoundingClientRect();
                localStorage.setItem('gvSpeakerWord3', JSON.stringify({ w: window.innerWidth, h: window.innerHeight, fs: parseFloat(getComputedStyle(spkWord).fontSize), top: Math.round(r.top + window.scrollY), kicker: k ? Math.round(k.top + window.scrollY) : 130 }));
            } catch { /* ignore */ }
            const teamH1 = page === 'team' && root.querySelector('.gv-sky-head h1');
            if (teamH1) try { localStorage.setItem('gvTeamTop', JSON.stringify({ w: window.innerWidth, top: Math.round(teamH1.getBoundingClientRect().top + window.scrollY) })); } catch { /* ignore */ }
            const sheetEl = page === 'schedule' && root.querySelector('.mt-sheet');
            if (sheetEl) try { const r = sheetEl.getBoundingClientRect(); localStorage.setItem('gvSheetBox', JSON.stringify({ w: window.innerWidth, top: Math.round(r.top + window.scrollY), left: Math.round(r.left), width: Math.round(r.width) })); } catch { /* ignore */ }
            const mq = page === 'events' && root.querySelector('.gv-marquee-sign');
            if (mq) try { localStorage.setItem('gvMarqueeTop', JSON.stringify({ w: window.innerWidth, top: Math.round(mq.getBoundingClientRect().top + window.scrollY) })); } catch { /* ignore */ }
            if (fresh && location.hash) root.querySelector(location.hash)?.scrollIntoView();
        };

        if (cached) { await draw(cached, false); setTimeout(runPendingBack, 900); } // give fresh content a moment first
        setTimeout(annPrinter, 2400);
        const content = await getJSON('/content', 'content');
        if (content) {
            try { localStorage.setItem('gv_static_content', JSON.stringify(content)); } catch { /* storage full or blocked */ }
            await draw(content, true);
        } else if (!cached) {
            await draw({}, true);
        }
        runPendingBack();
    }

    // Event card facts as a stat strip: small label above a bold value (seats left, eligibility).
    const eventStats = (event, seats) => {
        const info = seats?.[event.portalId || event.name];
        const stats = [];
        if (event.registrationClosed === true) stats.push(['Registration', 'Closed']);
        else if (info) stats.push(info.full ? ['Seats', 'Full'] : ['Seats left', String(info.seatsLeft)]);
        if (event.eligibility?.trim()) stats.push(['Eligibility', event.eligibility.trim()]);
        return stats;
    };
    const statStrip = (event, seats) => !eventStats(event, seats).length ? '' : `<dl class="gv-stats">${eventStats(event, seats).map(([label, value]) =>
        `<div class="${label === 'Seats' ? 'is-full' : label === 'Seats left' ? 'is-seats' : label === 'Eligibility' ? 'is-wide' : ''}"><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>`;

    // Event posters (designed in Canva, uploaded in the admin). cloudImg adds a Cloudinary transformation
    // to images hosted there (resize, crop, blur); other images are used as they are.
    const cloudImg = (url, transform) => {
        const src = img(url);
        return transform && /res\.cloudinary\.com\/[^/]+\/image\/upload\//.test(src)
            ? src.replace('/image/upload/', `/image/upload/${transform}/`) : src;
    };
    // The picture used on event cards: the event's own photo, or else the middle band of its poster.
    const cardImage = e => e?.img ? img(e.img) : e?.poster ? cloudImg(e.poster, 'c_fill,g_center,ar_16:10,w_900') : '';

    // Event sponsor: the event's "Sponsored by" name, matched to the Sponsors list for its logo and link.
    const eventSponsor = (data, event) => {
        const name = String(event?.sponsor || '').trim();
        if (!name) return null;
        const found = (data?.sponsors?.items || []).find(s => String(s.name || '').trim().toLowerCase() === name.toLowerCase());
        return found ? { ...found, name: found.name.trim() } : { name };
    };
    const sponsorBadge = (data, event, extra = '') => {
        const s = eventSponsor(data, event);
        if (!s) return '';
        return `<span class="gv-ev-sponsor ${extra}"><span class="gv-ev-sponsor-label">Sponsored by</span><span class="gv-ev-sponsor-logo">${s.logo ? `<img src="${esc(img(s.logo))}" alt="${esc(s.name)}" loading="lazy">` : `<b>${esc(s.name)}</b>`}</span></span>`;
    };

    // came back with the Back button: play this page's exit backwards (now that every helper is defined)

    // plain <script> files loaded once, in order (the site uses no JavaScript modules)
    const scriptLoads = {};
    function loadScripts(list) {
        return list.reduce((p, src) => p.then(() => scriptLoads[src] || (scriptLoads[src] = new Promise((ok, fail) => {
            const el = document.createElement('script');
            el.src = new URL(src, document.baseURI).href;
            el.async = false;
            el.onload = () => ok();
            el.onerror = () => { delete scriptLoads[src]; fail(new Error(`could not load ${src}`)); };
            document.head.appendChild(el);
        }))), Promise.resolve());
    }
    window.GV = { start, loadScripts, markBack, navReverse, backHandlers, cloudImg, cardImage, eventStats, statStrip, eventSponsor, sponsorBadge, pageHeader, openCard, wireCards, wireTabs, publicEvents, eventFacts, loadSeats, esc, icon, href, img, eventSlug, eventHref, speakerSlugs, speakerHref, getJSON, openAnnouncement, isExternal, PAGES, MAIN_SITE, REGISTRATION_URL, D };
    // came back with the Back button: play this page's exit backwards
    if (navType === 'back_forward' && document.body) { try { replayBack(takeBack(navPrevAtLoad), false); } catch (e) { document.querySelectorAll('.gv-navfx').forEach(n => n.remove()); document.documentElement.classList.remove('gv-nav-keep'); } }
    if (document.body && !document.querySelector('.gv-navfx.is-back')) navDropBackVeil(); // nothing to play: never leave the hand-over up
})();
