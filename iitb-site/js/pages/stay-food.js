/*
 * Stay & Food page.
 *   Places to stay: a hotel key rack. Each place is a brass key on a numbered fob (name, price, distance);
 *   tapping a key lifts it off its hook and opens a reception slip with the details and buttons.
 *   Places to eat: a cafe chalkboard menu. Each place is a line like a dish (name ..... price), with
 *   its distance and details underneath; the meals note is "Today's special".
 * The list is edited from the admin panel (Nearby tab). Open the food side directly with #food.
 * Backup of the previous design: stay-food-classic.html (js/pages/stay-food-classic.js).
 */
(function () {
    'use strict';
    const { esc, icon, getJSON } = window.GV;

    const splitPrice = price => {
        const p = String(price || '').trim();
        const m = p.match(/\(([^)]+)\)/);
        return { sign: m ? m[1].trim() : p, tier: m ? p.replace(/\s*\([^)]*\)\s*/, '').trim() : '' };
    };
    const mapsUrl = item => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${item.name}, ${item.address || 'Powai, Mumbai'}`)}`;
    const actions = (item, cls) => `
        <div class="${cls}">
            <a href="${esc(mapsUrl(item))}" target="_blank" rel="noreferrer">${icon('MapPin', 15)}<span>Open in Maps</span></a>
            ${item.phone ? `<a href="tel:${esc(item.phone.replace(/[^+\d]/g, ''))}">${icon('Phone', 15)}<span>${esc(item.phone)}</span></a>` : ''}
            ${/^https?:\/\//.test(item.link || '') ? `<a href="${esc(item.link)}" target="_blank" rel="noreferrer">${icon('Globe', 15)}<span>Website</span></a>` : ''}
        </div>`;
    // a split ring on the hook, a brass key and a leather number fob hanging from it
    const keyset = n => `<svg class="gv-keyset" viewBox="0 0 100 150" aria-hidden="true">
        <defs>
            <linearGradient id="gvBrass${n}" x1="0" x2="1"><stop offset="0" stop-color="#7a5418"/><stop offset=".3" stop-color="#f6d98a"/><stop offset=".55" stop-color="#d4a23c"/><stop offset="1" stop-color="#6e4a12"/></linearGradient>
            <linearGradient id="gvLeather${n}" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".35"/><stop offset=".35" stop-color="#fff" stop-opacity=".12"/><stop offset="1" stop-color="#000" stop-opacity=".4"/></linearGradient>
        </defs>
        <g class="gv-ks-fob" transform="rotate(-7 50 12)">
            <path d="M44 22h12l2 4h8a4 4 0 0 1 4 4v90a10 10 0 0 1-10 10H42a10 10 0 0 1-10-10V30a4 4 0 0 1 4-4h6z" style="fill:var(--fob)"/>
            <path d="M44 22h12l2 4h8a4 4 0 0 1 4 4v90a10 10 0 0 1-10 10H42a10 10 0 0 1-10-10V30a4 4 0 0 1 4-4h6z" fill="url(#gvLeather${n})"/>
            <path d="M36 34h28v88a6 6 0 0 1-6 6H42a6 6 0 0 1-6-6z" fill="none" stroke="#f3d27a" stroke-opacity=".55" stroke-width="1" stroke-dasharray="2 2"/>
            <circle cx="50" cy="31" r="3.4" fill="#1a0f08" stroke="url(#gvBrass${n})" stroke-width="1.6"/>
            <text x="50" y="62" text-anchor="middle" class="gv-ks-label">ROOM</text>
            <text x="50" y="92" text-anchor="middle" class="gv-ks-num" transform="rotate(-90 50 88)">${n}</text>
        </g>
        <g class="gv-ks-key" transform="rotate(16 50 12)">
            <circle cx="50" cy="30" r="10" fill="none" stroke="url(#gvBrass${n})" stroke-width="5.5"/>
            <circle cx="50" cy="30" r="10" fill="none" stroke="#fff6d0" stroke-opacity=".4" stroke-width="1" stroke-dasharray="6 50"/>
            <rect x="44" y="39" width="12" height="5" rx="1.5" fill="url(#gvBrass${n})"/>
            <rect x="47" y="43" width="6" height="68" rx="1.5" fill="url(#gvBrass${n})"/>
            <path d="M53 88h8v5h-4v5h6v5h-6v5h-4z" fill="url(#gvBrass${n})"/>
        </g>
        <circle cx="50" cy="13" r="7.5" fill="none" stroke="url(#gvBrass${n})" stroke-width="2.6"/>
    </svg>`;

    function rack(nearby) {
        const items = (nearby.items || []).filter(item => item.kind === 'stay');
        if (!items.length) return '<p class="gv-coming-soon">No places listed yet.</p>';
        return `
            <div class="gv-rack">
                <div class="gv-rack-sign"><span>Reception</span><small>Choose a key</small></div>
                <div class="gv-rack-board">
                    ${items.map((item, i) => {
                        const { sign, tier } = splitPrice(item.price);
                        return `
                        <button type="button" class="gv-key c${i % 4}" data-key="${i}" aria-expanded="false" aria-controls="gv-slip" style="--sw:${(2.2 + (i % 3) * .6).toFixed(1)}s">
                            <span class="gv-hook" aria-hidden="true"></span>
                            <span class="gv-key-hang">${keyset(101 + i)}</span>
                            <span class="gv-plate">
                                <b>${esc(item.name)}</b>
                                ${sign ? `<span class="gv-plate-price">${esc(sign)}${tier ? ` <small>${esc(tier)}</small>` : ''}</span>` : ''}
                                ${item.distance ? `<span class="gv-plate-dist">${esc(item.distance)}</span>` : ''}
                            </span>
                        </button>`;
                    }).join('')}
                </div>
                <div class="gv-slip-wrap" id="gv-slip" aria-live="polite"></div>
            </div>`;
    }
    const slip = (item, i) => {
        const { sign, tier } = splitPrice(item.price);
        return `
            <article class="gv-rslip">
                <header><span>Room Nº ${101 + i}</span><button type="button" class="gv-rslip-close" aria-label="Put the key back">✕</button></header>
                <h3>${esc(item.name)}</h3>
                <dl>
                    ${sign ? `<div><dt>Rate</dt><dd>${esc(sign)}${tier ? ` · ${esc(tier)}` : ''}</dd></div>` : ''}
                    ${item.distance ? `<div><dt>Distance</dt><dd>${esc(item.distance)}</dd></div>` : ''}
                    ${item.address ? `<div><dt>Address</dt><dd>${esc(item.address)}</dd></div>` : ''}
                </dl>
                ${item.details ? `<p>${esc(item.details)}</p>` : ''}
                ${actions(item, 'gv-rslip-actions')}
            </article>`;
    };

    function chalkboard(nearby) {
        const items = (nearby.items || []).filter(item => item.kind === 'food');
        const note = String(nearby.mealsNote ?? 'Paid participants get breakfast, lunch and high tea on both event days. The places below are for dinner and anything extra.').trim();
        const [, first = note, rest = ''] = note.match(/^(.+?[.!?])\s+([\s\S]*)$/) || [];
        return `
            <div class="gv-board">
                <div class="gv-board-slate">
                    <h2 class="gv-board-title">Menu<small>places to eat nearby</small></h2>
                    ${note ? `<div class="gv-special"><span>Today's special</span><p><strong>${esc(first)}</strong>${rest ? ` ${esc(rest)}` : ''}</p></div>` : ''}
                    ${items.length ? `<ul class="gv-menu">
                        ${items.map((item, i) => {
                            const { sign, tier } = splitPrice(item.price);
                            return `
                            <li style="--d:${(i * .07).toFixed(2)}s">
                                <div class="gv-menu-line"><h3>${esc(item.name)}</h3><i aria-hidden="true"></i><span class="gv-menu-price">${esc(sign)}</span></div>
                                <p class="gv-menu-sub">${[tier, item.distance].filter(Boolean).map(esc).join(' · ')}</p>
                                ${item.details ? `<p class="gv-menu-desc">${esc(item.details)}</p>` : ''}
                                ${actions(item, 'gv-menu-actions')}
                            </li>`;
                        }).join('')}
                    </ul>` : '<p class="gv-menu-empty">Nothing on the menu yet.</p>'}
                    <span class="gv-chalk-stick" aria-hidden="true"></span>
                </div>
            </div>`;
    }

    window.GV.start((data, { nearby }) => {
        const tabs = [['stay', 'Places to stay', 'Building2'], ['food', 'Places to eat', 'Clock']];
        const html = `
            <section class="gv-sf">
                <div class="gv-sf-head">
                    <h1>${esc(nearby?.title || data.navigation.nearby)}</h1>
                    ${nearby?.intro ? `<p>${esc(nearby.intro)}</p>` : ''}
                    ${nearby ? `<div class="gv-sf-tabs" role="tablist" aria-label="Stay or food">
                        ${tabs.map(([key, label]) => `<button type="button" role="tab" data-tab="${key}" aria-selected="false">${label}</button>`).join('')}
                    </div>` : ''}
                </div>
                ${nearby ? '<div class="gv-sf-scene" data-panel></div>' : '<p class="gv-coming-soon">Could not load the list. Please try again in a moment.</p>'}
            </section>`;
        return {
            html,
            title: nearby?.title || data.navigation.nearby,
            after(main) {
                if (!nearby) return;
                const panel = main.querySelector('[data-panel]');
                const stays = (nearby.items || []).filter(item => item.kind === 'stay');
                const show = key => {
                    main.querySelector('.gv-sf').dataset.scene = key;
                    panel.innerHTML = key === 'food' ? chalkboard(nearby) : rack(nearby);
                    main.querySelectorAll('[data-tab]').forEach(b => { const on = b.dataset.tab === key; b.classList.toggle('is-on', on); b.setAttribute('aria-selected', String(on)); });
                    try { history.replaceState(null, '', key === 'food' ? '#food' : location.pathname + location.search); } catch { }
                };
                main.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => show(b.dataset.tab)));
                panel.addEventListener('click', e => {
                    const key = e.target.closest('[data-key]'), close = e.target.closest('.gv-rslip-close');
                    const wrap = panel.querySelector('.gv-slip-wrap');
                    if (!wrap) return;
                    const reset = () => panel.querySelectorAll('[data-key]').forEach(k => { k.classList.remove('is-taken'); k.setAttribute('aria-expanded', 'false'); });
                    if (close) { const was = panel.querySelector('.gv-key.is-taken'); reset(); wrap.innerHTML = ''; was && was.focus(); return; }
                    if (!key) return;
                    const i = Number(key.dataset.key), again = key.classList.contains('is-taken');
                    reset();
                    if (again) { wrap.innerHTML = ''; return; }
                    key.classList.add('is-taken'); key.setAttribute('aria-expanded', 'true');
                    wrap.innerHTML = slip(stays[i], i);
                    if (wrap.getBoundingClientRect().top > innerHeight - 120) wrap.scrollIntoView({ behavior: 'smooth', block: 'center' });
                });
                show(location.hash === '#food' ? 'food' : 'stay');
            }
        };
    }, { load: async () => ({ nearby: await getJSON('/content/nearby', 'nearby') }) });
})();
