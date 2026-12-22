/* Speaker page (speaker.html?s=<name>): photo, talk details, bio, links, video, photos and more speakers.
   Every detail is optional: anything left empty in the admin is simply not shown. */
(function () {
    'use strict';
    const { esc, icon, img, speakerSlugs, speakerHref } = window.GV;
    const wanted = decodeURIComponent(new URLSearchParams(location.search).get('s') || '').toLowerCase();
    const text = value => String(value ?? '').trim();
    const link = url => {
        const value = text(url);
        if (!value) return '';
        return /^(https?:|mailto:)/i.test(value) ? value : (value.includes('@') && !value.includes('/') ? `mailto:${value}` : `https://${value}`);
    };

    window.GV.start(data => {
        const items = (data.speakers.items || []).filter(item => text(item.name));
        const slugs = speakerSlugs(items);
        const index = slugs.indexOf(wanted);
        const s = items[index];
        const back = `<a class="ev-back" href="speakers.html">${icon('ArrowLeft', 18)} All speakers</a>`;
        if (!s) {
            return { html: `<section class="ev-page ev-missing">${back}<h1>Speaker not found</h1><p>This speaker may have been renamed or removed. Have a look at the full list of speakers.</p></section>`, title: 'Speaker not found' };
        }

        const photo = img(s.img);
        const extra = [s.img2, s.img3, s.img4].filter(Boolean).map(img);
        const facts = [
            ['Mic', 'Talk', s.talkTitle], ['CalendarDays', 'Date', s.talkDate], ['Clock', 'Time', s.talkTime], ['MapPin', 'Venue', s.talkVenue]
        ].filter(([, , value]) => text(value));
        const quick = facts.filter(([, label]) => ['Date', 'Time', 'Venue'].includes(label));
        const contact = text(s.contact);
        const links = [
            ['Linkedin', 'LinkedIn', link(s.linkedin)],
            ['Globe', 'Website', link(s.website)],
            ['Mail', contact.includes('@') ? contact : 'Contact', contact ? (contact.includes('@') ? `mailto:${contact}` : (/^[+\d][\d\s-]{6,}$/.test(contact) ? `tel:${contact.replace(/[\s-]/g, '')}` : link(contact))) : '']
        ].filter(([, , url]) => url);
        const topics = text(s.topics).split(/[,;\n]+/).map(t => t.trim()).filter(Boolean);
        const line = [s.role, s.organisation].map(text).filter(Boolean);
        const others = items.map((o, i) => ({ o, slug: slugs[i] })).filter((_, i) => i !== index).slice(0, 3);
        const paragraphs = value => text(value).split(/\n{2,}/).map(p => `<p>${esc(p)}</p>`).join('');
        const initials = String(text(s.name)).trim().replace(/^(?:(?:prof|dr|mr|mrs|ms|miss|shri|smt)\.?\s+)+/i, '').split(/\s+/).slice(0, 2).map(w => w[0] || '').join('').toUpperCase();

        const html = `
            <article class="ev-page gv-speaker-page">
                ${back}
                <header class="ev-hero gv-speaker-hero">
                    <div class="ev-hero-shade"></div>
                    <div class="ev-hero-inner gv-speaker-hero-inner">
                        <span class="gv-speaker-hero-photo">${photo ? `<img src="${esc(photo)}" alt="${esc(s.name)}">` : `<span class="gv-speaker-initials">${esc(initials)}</span>`}</span>
                        <div>
                            <div class="ev-kicker"><span class="ev-pill">Speaker</span><span class="ev-kicker-text">Genvision 2027 · BSBE, IIT Bombay</span></div>
                            <h1>${esc(s.name)}</h1>
                            ${line.length ? `<p class="ev-tagline">${line.map(esc).join(' · ')}</p>` : ''}
                            ${s.talkTitle ? `<p class="gv-speaker-hero-talk">${icon('Mic', 18)} ${esc(s.talkTitle)}</p>` : ''}
                            ${quick.length ? `<ul class="ev-quick">${quick.map(([ic, l, v]) => `<li>${icon(ic, 17)}<span class="ev-sr">${l}: </span>${esc(v)}</li>`).join('')}</ul>` : ''}
                            ${links.length || s.documentUrl ? `<div class="ev-actions">
                                ${links.map(([ic, l, url]) => `<a class="ev-secondary" href="${esc(url)}"${url.startsWith('http') ? ' target="_blank" rel="noreferrer"' : ''}>${icon(ic, 17)} ${esc(l)}</a>`).join('')}
                                ${s.documentUrl ? `<a class="ev-secondary" href="${esc(img(s.documentUrl))}" target="_blank" rel="noreferrer">${icon('FileText', 17)} Slides (PDF)</a>` : ''}
                            </div>` : ''}
                        </div>
                    </div>
                </header>
                <div class="ev-body">
                    <div class="ev-main">
                        ${text(s.talkAbstract) ? `<section class="ev-block"><h2>About the talk</h2>${paragraphs(s.talkAbstract)}</section>` : ''}
                        <section class="ev-block">
                            <h2>About the speaker</h2>
                            ${text(s.bio) ? paragraphs(s.bio) : '<p class="ev-muted">More about this speaker will be shared soon.</p>'}
                            ${topics.length ? `<ul class="botanical-event-facts gv-speaker-topics">${topics.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
                        </section>
                        ${s.videoUrl ? `<section class="ev-block"><h2>Watch</h2><div class="ev-video">
                            <video src="${esc(img(s.videoUrl))}" controls playsinline preload="metadata"></video>
                        </div></section>` : ''}
                        ${extra.length ? `<section class="ev-block">
                            <h2>Photos</h2>
                            <div class="ev-gallery count-${extra.length}">
                                ${extra.map((src, i) => `<button type="button" class="ev-shot" data-src="${esc(src)}" aria-label="Open photo ${i + 1} of ${extra.length}"><img src="${esc(src)}" alt="${esc(s.name)} — photo ${i + 1}" loading="lazy"></button>`).join('')}
                            </div>
                            ${extra.length > 1 ? `<button type="button" class="ev-gallery-more" aria-expanded="false">Show all ${extra.length} photos</button>` : ''}
                        </section>` : ''}
                    </div>
                    ${facts.length || links.length ? `<aside class="ev-side">
                        <div class="ev-card">
                            <h3>Talk details</h3>
                            ${facts.length ? `<dl>${facts.map(([ic, l, v]) => `<div class="ev-fact"><span class="ev-fact-icon">${icon(ic, 18)}</span><div><dt>${l}</dt><dd>${esc(v)}</dd></div></div>`).join('')}</dl>`
                                : '<p class="ev-muted">Talk timings will be announced soon.</p>'}
                            ${links.length ? `<ul class="gv-speaker-links">${links.map(([ic, l, url]) => `<li><a href="${esc(url)}"${url.startsWith('http') ? ' target="_blank" rel="noreferrer"' : ''}>${icon(ic, 17)} ${esc(l)}</a></li>`).join('')}</ul>` : ''}
                        </div>
                    </aside>` : ''}
                </div>
                ${others.length ? `<section class="ev-more"><h2>More speakers</h2><div class="ev-more-grid">
                    ${others.map(({ o, slug }) => `<a class="ev-more-card" href="${esc(speakerHref(slug))}">
                        ${o.img ? `<img src="${esc(img(o.img))}" alt="" loading="lazy">` : '<span class="ev-more-art" aria-hidden="true"></span>'}
                        <span class="ev-more-text"><strong>${esc(o.name)}</strong>${text(o.talkTitle) || text(o.role) ? `<small>${esc(text(o.talkTitle) || text(o.role))}</small>` : ''}</span>
                        ${icon('ArrowUpRight', 18, 'ev-more-arrow')}
                    </a>`).join('')}
                </div></section>` : ''}
            </article>`;

        return {
            html,
            title: s.name,
            after(main) {
                const more = main.querySelector('.ev-gallery-more');
                more?.addEventListener('click', () => {
                    const open = main.querySelector('.ev-gallery').classList.toggle('is-open');
                    more.setAttribute('aria-expanded', String(open));
                    more.textContent = open ? 'Show fewer photos' : `Show all ${extra.length} photos`;
                });
                main.querySelectorAll('.ev-shot').forEach(shot => shot.addEventListener('click', () => {
                    const box = document.createElement('div');
                    box.className = 'ev-lightbox';
                    box.setAttribute('role', 'dialog');
                    box.setAttribute('aria-modal', 'true');
                    box.setAttribute('aria-label', 'Image preview');
                    box.innerHTML = `<button type="button" class="ev-lightbox-close" aria-label="Close image">${icon('X')}</button><img src="${esc(shot.dataset.src)}" alt="">`;
                    const close = () => { box.remove(); document.removeEventListener('keydown', onKey); };
                    const onKey = e => { if (e.key === 'Escape') close(); };
                    box.addEventListener('click', e => { if (e.target.tagName !== 'IMG') close(); });
                    document.addEventListener('keydown', onKey);
                    document.body.appendChild(box);
                }));
            }
        };
    });
})();
