/*
 * Schedule page as a metro line map.
 * Each day is a line running down the page; every session is a station, coloured by kind
 * (talks, competitions, food, labs, ceremonies). Sessions that run at the same time split onto a
 * branch and join the line again. On the event days a "now and next" strip and a train marker show
 * what is on (India time). Filters dim the other kinds; each station can be added to a calendar.
 * The schedule is edited from the admin panel. Add ?now=2027-01-09T10:30 to the address to preview the live view.
 * Backup of the previous design: schedule-classic.html (js/pages/schedule-classic.js).
 */
(function () {
    'use strict';
    const { esc, icon } = window.GV;

    const KINDS = [
        ['talk', 'Talks'], ['comp', 'Competitions'], ['food', 'Food'], ['lab', 'Lab visits'], ['cer', 'Ceremonies']
    ];
    const kindOf = e => {
        const t = `${e.title || ''}`.toLowerCase();
        if (/\btalk\b|keynote|lecture|panel/.test(t)) return 'talk';
        if (/breakfast|lunch|tea\b|dinner|snack/.test(t)) return 'food';
        if (/lab visit|lab tour/.test(t)) return 'lab';
        if (/quiz|debate|eventx|poster|treasure|round|hackathon|competition|contest/.test(t)) return 'comp';
        return 'cer';
    };
    const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
    const dayDate = name => {
        const m = String(name || '').match(/(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/);
        if (!m) return null;
        const mo = MONTHS.findIndex(x => x.startsWith(m[2].toLowerCase().slice(0, 3)));
        return mo < 0 ? null : { y: +m[3], m: mo, d: +m[1] };
    };
    const mins = t => {
        const m = String(t || '').trim().match(/^(\d{1,2})(?::(\d{2}))?\s*([AaPp])?\.?[Mm]?\.?/);
        if (!m) return null;
        let h = +m[1] % 12; if ((m[3] || '').toLowerCase() === 'p') h += 12; if (!m[3] && +m[1] < 7) h += 12;
        return h * 60 + (+m[2] || 0);
    };
    const fmtDur = (a, b) => { if (a == null || b == null || b <= a) return ''; const d = b - a; return d >= 60 ? `${Math.floor(d / 60)} h${d % 60 ? ` ${d % 60} min` : ''}` : `${d} min`; };
    // "now" in India time (or ?now= for previewing)
    const nowIST = () => {
        const q = new URLSearchParams(location.search).get('now');
        if (q) { const m = q.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/); if (m) return { y: +m[1], m: +m[2] - 1, d: +m[3], t: +m[4] * 60 + +m[5] }; }
        const ist = new Date(Date.now() + 330 * 60000);
        return { y: ist.getUTCFullYear(), m: ist.getUTCMonth(), d: ist.getUTCDate(), t: ist.getUTCHours() * 60 + ist.getUTCMinutes() };
    };
    const sameDay = (a, b) => a && b && a.y === b.y && a.m === b.m && a.d === b.d;
    const short = name => String(name || '').replace(/\s*·.*$/, '').trim() || 'Day';
    const weekday = name => (String(name || '').match(/·\s*([A-Za-z]+)/) || [])[1] || '';

    // calendar file for one session (times are India time, written as UTC)
    const ics = (e, date) => {
        const utc = m => { const dt = new Date(Date.UTC(date.y, date.m, date.d, 0, m - 330)); return dt.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''); };
        const a = e._s, b = e._e ?? (a + 30);
        const clean = v => String(v || '').replace(/[\\;,]/g, m => '\\' + m).replace(/\n/g, '\\n');
        return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Genvision 2027//Schedule//EN', 'BEGIN:VEVENT',
            `UID:${utc(a)}-${clean(e.title).replace(/\W+/g, '').slice(0, 24)}@genvision2027`, `DTSTAMP:${utc(a)}`, `DTSTART:${utc(a)}`, `DTEND:${utc(b)}`,
            `SUMMARY:${clean(`${e.title} · Genvision 2027`)}`, `LOCATION:${clean([e.venue, 'IIT Bombay'].filter(Boolean).join(', '))}`,
            `DESCRIPTION:${clean(e.desc || 'Genvision 2027, IIT Bombay')}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    };

    window.GV.start(data => {
        const sch = data.schedule || {};
        const days = (sch.days || []).map((day, di) => {
            const items = (day.items || []).map((e, i) => ({ ...e, _i: i, _k: kindOf(e), _s: mins(e.start || e.time), _e: mins(e.end) }));
            // a session that starts before the previous one ends runs alongside it: put it on a branch
            items.forEach((e, i) => { const p = items[i - 1]; e._branch = !!(p && !p._branch && e._s != null && p._e != null && e._s < p._e); if (e._branch) p._split = true; });
            return { name: day.name || `Day ${di + 1}`, date: dayDate(day.name), items };
        });
        const now = nowIST();
        const todayIdx = days.findIndex(d => sameDay(d.date, now));
        const first = days.find(d => d.date);
        const before = first && (now.y * 400 + now.m * 31 + now.d) < (first.date.y * 400 + first.date.m * 31 + first.date.d);

        const station = (e, day, di) => {
            const dur = fmtDur(e._s, e._e);
            const live = di === todayIdx && e._s != null && now.t >= e._s && now.t < (e._e ?? e._s + 30);
            const done = di === todayIdx && e._e != null && now.t >= e._e;
            return `
                <li class="mt-stn k-${e._k}${e._branch ? ' is-branch' : ''}${e._split ? ' is-split' : ''}${live ? ' is-now' : ''}${done ? ' is-done' : ''}" data-kind="${e._k}">
                    <div class="mt-time"><b>${esc(e.start || e.time || 'TBA')}</b>${e.end ? `<span>${esc(e.end)}</span>` : ''}</div>
                    <div class="mt-track" aria-hidden="true"><i class="mt-dot"></i>${live ? '<span class="mt-train"></span>' : ''}</div>
                    <div class="mt-info">
                        ${e._branch ? '<em class="mt-parallel">Runs at the same time</em>' : ''}
                        <h3>${esc(e.title || 'To be announced')}</h3>
                        <p class="mt-meta">${[e.venue, dur].filter(Boolean).map(esc).join(' · ')}</p>
                        ${e.desc ? `<p class="mt-desc">${esc(e.desc)}</p>` : ''}
                        ${day.date && e._s != null ? `<button type="button" class="mt-cal" data-cal="${di}:${e._i}">${icon('CalendarDays', 15)}<span>Add to calendar</span></button>` : ''}
                    </div>
                </li>`;
        };
        const line = (day, di) => `
            <section class="mt-line l${di % 3}" data-day="${di}" ${di === 0 ? '' : 'hidden'}>
                <header class="mt-line-head"><span class="mt-badge">${di + 1}</span><div><h2>${esc(short(day.name))}${weekday(day.name) ? ` · ${esc(weekday(day.name))}` : ''}</h2><p>${esc(day.name.replace(/^.*?·\s*/, ''))}</p></div></header>
                <ol class="mt-stations">${day.items.map((e, i) => {
                    if (e._branch) return ''; // drawn together with the session it runs alongside
                    const next = day.items[i + 1];
                    return e._split && next && next._branch
                        ? `<li class="mt-group"><ol>${station(e, day, di)}${station(next, day, di)}</ol><i class="mt-loop" aria-hidden="true"></i></li>`
                        : station(e, day, di);
                }).join('')}</ol>
                ${day.items.length ? '<div class="mt-terminus" aria-hidden="true"><i></i>End of the line</div>' : '<p class="gv-coming-soon">Sessions will be announced soon.</p>'}
            </section>`;

        // now / next strip
        let strip = '';
        if (todayIdx >= 0) {
            const list = days[todayIdx].items.filter(e => e._s != null);
            const cur = list.filter(e => now.t >= e._s && now.t < (e._e ?? e._s + 30));
            const next = list.find(e => e._s > now.t);
            if (cur.length || next) strip = `
                <div class="mt-now" role="status">
                    ${cur.length ? `<div><small>Now</small><b>${cur.map(e => esc(e.title)).join(' &amp; ')}</b><span>${cur.map(e => esc(e.venue || '')).filter(Boolean).join(' · ')}</span></div>` : ''}
                    ${next ? `<div><small>Next · ${esc(next.start)}</small><b>${esc(next.title)}</b><span>${esc(next.venue || '')}</span></div>` : ''}
                </div>`;
            else strip = `<div class="mt-now" role="status"><div><small>Today</small><b>That's a wrap for today. See you ${todayIdx < days.length - 1 ? 'tomorrow' : 'next year'}!</b></div></div>`;
        } else if (before && first) {
            const f = first.items.find(e => e._s != null);
            strip = `<div class="mt-now is-soon" role="status"><div><small>First train</small><b>${esc(f ? f.title : 'Genvision 2027')}</b><span>${esc(first.name.replace(/^.*?·\s*/, ''))}${f ? ` · ${esc(f.start)}` : ''}</span></div></div>`;
        }

        const html = `
            <section class="mt-page">
                <div class="mt-head">
                    <h1>${esc(sch.title || data.navigation.schedule || 'Schedule')}</h1>
                    ${sch.sub ? `<p>${esc(sch.sub)}</p>` : ''}
                </div>
                ${days.length ? `
                ${strip}
                <div class="mt-controls">
                    <div class="mt-days" role="tablist" aria-label="Day">
                        ${days.map((d, i) => `<button type="button" role="tab" class="l${i % 3}${i === 0 ? ' is-on' : ''}" data-tab="${i}" aria-selected="${i === 0}"><i>${i + 1}</i>${esc(short(d.name))}${weekday(d.name) ? ` · ${esc(weekday(d.name))}` : ''}</button>`).join('')}
                    </div>
                    <div class="mt-filters" role="group" aria-label="Show">
                        <button type="button" class="is-on" data-filter="all">All</button>
                        ${KINDS.map(([k, label]) => `<button type="button" class="k-${k}" data-filter="${k}"><i></i>${label}</button>`).join('')}
                    </div>
                </div>
                <div class="mt-map">${days.map(line).join('')}</div>`
                : `<p class="gv-coming-soon">${esc(sch.emptyText || 'The schedule will be announced soon. Stay tuned!')}</p>`}
            </section>`;

        return {
            html,
            title: sch.title || 'Schedule',
            after(main) {
                const page = main.querySelector('.mt-page');
                if (!page || !days.length) return;
                const showDay = i => {
                    page.querySelectorAll('[data-day]').forEach(s => { s.hidden = s.dataset.day !== String(i); });
                    page.querySelectorAll('[data-tab]').forEach(b => { const on = b.dataset.tab === String(i); b.classList.toggle('is-on', on); b.setAttribute('aria-selected', String(on)); });
                };
                page.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => showDay(Number(b.dataset.tab))));
                page.querySelectorAll('[data-filter]').forEach(b => b.addEventListener('click', () => {
                    const f = b.dataset.filter;
                    page.querySelectorAll('[data-filter]').forEach(x => x.classList.toggle('is-on', x === b));
                    page.querySelectorAll('.mt-stn').forEach(s => s.classList.toggle('is-dim', f !== 'all' && s.dataset.kind !== f));
                }));
                page.addEventListener('click', ev => {
                    const b = ev.target.closest('[data-cal]');
                    if (!b) return;
                    const [di, i] = b.dataset.cal.split(':').map(Number), day = days[di], e = day.items[i];
                    const blob = new Blob([ics(e, day.date)], { type: 'text/calendar' });
                    const a = document.createElement('a');
                    a.href = URL.createObjectURL(blob); a.download = `${(e.title || 'session').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '')}.ics`;
                    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
                });
                if (todayIdx >= 0) {
                    showDay(todayIdx);
                    const cur = page.querySelector(`[data-day="${todayIdx}"] .mt-stn.is-now`);
                    if (cur) setTimeout(() => cur.scrollIntoView({ behavior: 'smooth', block: 'center' }), 400);
                }
            }
        };
    });
})();
