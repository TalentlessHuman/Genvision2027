/* Speaker page (speaker.html?s=<name>): a keynote profile on the same spotlight stage as the Speakers page.
   Hero: the cut-out photo under a beam of light with the first name huge behind, name, role, expertise lines,
   the talk in a gold box and square link buttons. Below: about the talk, about the speaker, video, photos and
   more speakers. Every detail is optional: anything left empty in the admin is simply not shown. */
(function () {
    'use strict';
    const { esc, icon, img, cloudImg, speakerSlugs, speakerHref } = window.GV;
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
        // Links keep working when a speaker's title changes (Prof. -> Dr.): match without the title if needed.
        const bare = v => String(v || '').replace(/^(prof|dr|ms|mrs|mr|shri|smt)-/, '');
        let index = slugs.indexOf(wanted);
        if (index < 0) { const hits = slugs.map((v, i) => bare(v) === bare(wanted) ? i : -1).filter(i => i >= 0); if (hits.length === 1) index = hits[0]; }
        const s = items[index];
        const back = `<a class="ev-back gv-pm-back gv-sp-back" href="speakers.html">${icon('ArrowLeft', 18)} All speakers</a>`;
        // small switch between the two profile designs (new layout / cut-out), same speaker
        const cutout = /speaker-cutout\.html$/.test(location.pathname);
        const layoutSwitch = `<a class="gv-sp-switch" href="${cutout ? 'speaker.html' : 'speaker-cutout.html'}${esc(location.search)}">${cutout ? 'View new layout' : 'View cut-out layout'}</a>`;
        if (!s) {
            return { html: `<section class="ev-page ev-missing">${back}<h1>Speaker not found</h1><p>This speaker may have been renamed or removed. Have a look at the full list of speakers.</p></section>`, title: 'Speaker not found' };
        }

        const photo = img(s.img);
        const extra = [s.img2, s.img3, s.img4].filter(Boolean).map(img);
        const contact = text(s.contact);
        const links = [
            ['Linkedin', 'LinkedIn', link(s.linkedin)],
            ['Globe', 'Website', link(s.website)],
            ['Mail', contact.includes('@') ? contact : 'Contact', contact ? (contact.includes('@') ? `mailto:${contact}` : (/^[+\d][\d\s-]{6,}$/.test(contact) ? `tel:${contact.replace(/[\s-]/g, '')}` : link(contact))) : '']
        ].filter(([, , url]) => url);
        const topics = text(s.topics).split(/[,;\n]+/).map(t => t.trim()).filter(Boolean);
        const line = [s.role, s.organisation].map(text).filter(Boolean);
        const others = items.map((o, i) => ({ o, slug: slugs[i] })).filter((_, i) => i !== index).slice(0, 4);
        const paragraphs = value => text(value).split(/\n{2,}/).map(p => `<p>${esc(p)}</p>`).join('');
        const initials = String(text(s.name)).trim().replace(/^(?:(?:prof|dr|mr|mrs|ms|miss|shri|smt)\.?\s+)+/i, '').split(/\s+/).slice(0, 2).map(w => w[0] || '').join('').toUpperCase();

        const first = String(text(s.name)).replace(/^(?:(?:prof|dr|mr|mrs|ms|miss|shri|smt)\.?\s+)+/i, '').split(/\s+/)[0] || text(s.name);
        const cut = s.img ? cloudImg(photo, 'w_900') : '';
        const when = [s.talkDate, s.talkTime, s.talkVenue].map(text).filter(Boolean);
        const otherPhoto = o => o.img ? `<img src="${esc(cloudImg(img(o.img), 'w_420'))}" alt="" loading="lazy">`
            : `<span class="gv-sp-more-initials">${esc(String(text(o.name)).replace(/^(?:(?:prof|dr|mr|mrs|ms|miss|shri|smt)\.?\s+)+/i, '').split(/\s+/).slice(0, 2).map(w => w[0] || '').join('').toUpperCase())}</span>`;

        const html = `
            <article class="gv-sp">
                <header class="gv-sp-hero" style="--len:${Math.max(first.length, 5)}">
                    <div class="gv-sp-word" aria-hidden="true">${esc(first.toUpperCase())}</div>
                    <div class="gv-sp-beam" aria-hidden="true"></div>
                    <div class="gv-sp-inner">
                        <div class="gv-sp-toprow">${back}${layoutSwitch}</div>
                        <div class="gv-sp-grid">
                            <div class="gv-sp-info">
                                <p class="gv-sp-kicker">Speaker · 29<sup>th</sup> Genvision · BIOVINCI</p>
                                <h1 style="--name-len:${Math.max(...String(s.name || '').split(/\s+/).map(w => w.length), Math.round(String(s.name || '').length / 2))}">${esc(s.name)}</h1>
                                ${line.length ? `<p class="gv-sp-role">${line.map(esc).join(' · ')}</p>` : ''}
                                ${topics.length ? `<ul class="gv-scene-topics gv-sp-topics">${topics.map((t, k) => `<li style="--k:${k}">${esc(t)}</li>`).join('')}</ul>` : ''}
                                ${s.talkTitle ? `<p class="gv-scene-talk gv-sp-talk"><span>The talk</span>${esc(s.talkTitle)}${when.length ? `<small>${when.map(esc).join(' · ')}</small>` : ''}</p>`
                                    : when.length ? `<p class="gv-scene-talk gv-sp-talk"><span>The talk</span>${when.map(esc).join(' · ')}</p>` : ''}
                                ${links.length || s.documentUrl ? `<div class="gv-sp-links">
                                    ${links.map(([ic, l, url]) => `<a href="${esc(url)}"${url.startsWith('http') ? ' target="_blank" rel="noreferrer"' : ''}>${icon(ic, 17)} ${esc(l)}</a>`).join('')}
                                    ${s.documentUrl ? `<a href="${esc(img(s.documentUrl))}" target="_blank" rel="noreferrer">${icon('FileText', 17)} Slides (PDF)</a>` : ''}
                                </div>` : ''}
                            </div>
                            <div class="gv-sp-figure">
                                ${cut ? `<img src="${esc(cut)}" alt="${esc(s.name)}">` : `<span class="gv-scene-initials">${esc(initials)}</span>`}
                            </div>
                        </div>
                    </div>
                </header>
                <div class="gv-pm-body gv-sp-body">
                    ${text(s.talkAbstract) ? `<section class="gv-pm-block gv-pm-about"><h2>About the talk</h2>${paragraphs(s.talkAbstract)}</section>` : ''}
                    <section class="gv-pm-block gv-pm-about">
                        <h2>About the speaker</h2>
                        ${text(s.bio) ? paragraphs(s.bio) : '<p class="ev-muted">More about this speaker will be shared soon.</p>'}
                    </section>
                    ${s.videoUrl ? `<section class="gv-pm-block"><h2>Watch</h2><div class="ev-video">
                        <video src="${esc(img(s.videoUrl))}" controls playsinline preload="metadata"></video>
                    </div></section>` : ''}
                    ${extra.length ? `<section class="gv-pm-block">
                        <h2>Photos</h2>
                        <div class="ev-gallery count-${extra.length}">
                            ${extra.map((src, i) => `<button type="button" class="ev-shot" data-src="${esc(src)}" aria-label="Open photo ${i + 1} of ${extra.length}"><img src="${esc(src)}" alt="${esc(s.name)} — photo ${i + 1}" loading="lazy"></button>`).join('')}
                        </div>
                        ${extra.length > 1 ? `<button type="button" class="ev-gallery-more" aria-expanded="false">Show all ${extra.length} photos</button>` : ''}
                    </section>` : ''}
                    ${others.length ? `<section class="gv-pm-block">
                        <h2>More speakers</h2>
                        <div class="gv-sp-more">
                            ${others.map(({ o, slug }) => `<a class="gv-sp-more-card" href="${esc(speakerHref(slug))}">
                                <span class="gv-sp-more-photo">${otherPhoto(o)}</span>
                                <strong>${esc(o.name)}</strong>
                                ${text(o.role) ? `<small>${esc(text(o.role))}</small>` : ''}
                            </a>`).join('')}
                        </div>
                    </section>` : ''}
                </div>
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
