// Participant dashboard tour: the page dims and a glowing spotlight moves over each part of the dashboard with a short
// caption (same look as the website's tour). Shown once per browser after the first login; "Take the tour" replays it.
const DONE = 'gvDashTourDone';

export const dashTourDone = () => { try { return localStorage.getItem(DONE) === '1'; } catch { return true; } };

let layer = null;
export function startDashTour(firstName = '') {
  if (layer) return;
  const vis = el => { if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const pick = sel => { const el = document.querySelector(sel); return vis(el) ? el : null; };
  const small = () => innerWidth < 760;
  const list = [
    { title: firstName ? `Welcome, ${firstName}!` : 'Welcome to your dashboard!', text: 'This is your Genvision 2027 dashboard. Take a quick tour of it?', center: true, first: true },
    { el: () => pick('.gv-badge'), title: 'Your delegate badge', text: 'Your login ID and your status at a glance: payment, accommodation and how many events you have joined.' },
    { el: () => pick('.gv-journey-line'), title: 'Your journey', text: 'Every step from registering to the event days. Ticks show what is done; the glowing step is what comes next.' },
    { el: () => pick('.gv-journey-next'), title: 'Your next step', text: 'Always tells you what to do now. Its button takes you straight to the right place.' },
    { el: () => pick('#participant-payment'), title: 'Payment', text: 'Choose whether you need accommodation, upload your college ID and pay the registration fee here. Once paid, download your receipt.' },
    { el: () => pick('#participant-room'), title: 'Accommodation', text: 'Shows your room status. You can change your accommodation request or ID card here until it has been decided.' },
    { el: () => pick('#participant-meals'), title: 'What’s included', text: 'Meals on both event days and one combined participation certificate.' },
    { el: () => pick('#participant-events'), title: 'Event registrations', text: 'Pick your events after paying. For team events, one member creates the team and the others join it with the team name.' },
    { el: () => pick('.gv-dash-logout'), title: 'Log out', text: 'Log out here when you are done, especially on a shared computer.' },
    { title: 'You’re all set!', text: 'Replay this tour any time with “Take the tour” at the top of your dashboard.', center: true, last: true }
  ];
  let i = 0, raf = 0, target = null;
  layer = document.createElement('div');
  layer.className = 'gv-tour';
  layer.innerHTML = `
    <div class="gv-tour-block"></div>
    <div class="gv-tour-hole is-center" aria-hidden="true"></div>
    <div class="gv-tour-card" role="dialog" aria-modal="true" aria-labelledby="gv-dtour-t">
      <p class="gv-tour-count"></p>
      <h2 id="gv-dtour-t"></h2>
      <p class="gv-tour-text"></p>
      <div class="gv-tour-acts">
        <button type="button" class="gv-tour-skip"></button><span></span>
        <button type="button" class="gv-tour-back">Back</button>
        <button type="button" class="gv-tour-next"></button>
      </div>
    </div>`;
  document.body.appendChild(layer);
  const hole = layer.querySelector('.gv-tour-hole'), card = layer.querySelector('.gv-tour-card');
  const $ = s => card.querySelector(s);
  requestAnimationFrame(() => layer && layer.classList.add('is-on'));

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
    const w = Math.max(0, Math.min(innerWidth - 8, r.right + pad) - x), h = Math.max(0, Math.min(innerHeight - 8, r.bottom + pad) - y);
    Object.assign(hole.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
    let top, left;
    if (small()) {
      left = (innerWidth - cw) / 2;
      top = y + h / 2 > innerHeight * .55 ? 12 : innerHeight - ch - 14;
    } else {
      left = Math.min(Math.max(12, x + w / 2 - cw / 2), innerWidth - cw - 12);
      if (y + h + gap + ch < innerHeight - 8) top = y + h + gap;
      else if (y - gap - ch >= 8) top = y - gap - ch;
      else {
        top = Math.min(Math.max(12, y + h / 2 - ch / 2), innerHeight - ch - 12);
        left = x + w + gap + cw < innerWidth - 8 ? x + w + gap : Math.max(12, x - gap - cw);
      }
    }
    top = Math.min(Math.max(top, 8), innerHeight - ch - 8);
    left = Math.min(Math.max(left, 8), innerWidth - cw - 8);
    if (left < x + w && left + cw > x && top < y + h && top + ch > y)
      top = h > innerHeight * .6 || y + h / 2 <= innerHeight / 2 ? innerHeight - ch - 14 : 12;
    Object.assign(card.style, { left: Math.round(left) + 'px', top: Math.round(top) + 'px' });
  };

  const real = () => list.filter(s => !s.center && s.el());
  const show = n => {
    while (n > 0 && n < list.length - 1 && list[n].el && !list[n].el()) n += n > i ? 1 : -1;
    i = Math.max(0, Math.min(list.length - 1, n));
    const s = list[i], shown = real();
    $('.gv-tour-count').textContent = s.center ? 'Quick tour' : `Step ${shown.indexOf(s) + 1} of ${shown.length}`;
    $('h2').textContent = s.title;
    $('.gv-tour-text').textContent = s.text;
    $('.gv-tour-skip').textContent = s.first ? 'Not now' : 'Skip tour';
    $('.gv-tour-skip').hidden = !!s.last;
    $('.gv-tour-back').hidden = !!(s.first || shown.indexOf(s) === 0);
    $('.gv-tour-next').textContent = s.first ? 'Start tour' : s.last ? 'Got it' : 'Next';
    target = s.center ? null : s.el();
    card.classList.remove('is-in'); void card.offsetWidth; card.classList.add('is-in');
    if (target) {
      const r = target.getBoundingClientRect();
      if (r.top < 8 || r.bottom > innerHeight - 8) {
        const want = r.height > innerHeight * .7 ? 70 : Math.max(20, (innerHeight - r.height) / 2 - (small() ? 70 : 0));
        scrollTo({ top: Math.max(0, r.top + scrollY - want), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      }
    }
    $('.gv-tour-next').focus({ preventScroll: true });
  };
  const end = () => {
    try { localStorage.setItem(DONE, '1'); } catch { /* ignore */ }
    cancelAnimationFrame(raf);
    document.removeEventListener('keydown', key, true);
    const l = layer; layer = null;
    l.classList.remove('is-on');
    setTimeout(() => l.remove(), 350);
    scrollTo({ top: 0, behavior: 'smooth' });
  };
  const key = e => {
    if (e.key === 'Escape') { e.preventDefault(); end(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); list[i].last ? end() : show(i + 1); }
    else if (e.key === 'ArrowLeft' && i > 1) { e.preventDefault(); show(i - 1); }
    else if (e.key === 'Tab') {
      const b = [...card.querySelectorAll('button:not([hidden])')], at = b.indexOf(document.activeElement);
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
