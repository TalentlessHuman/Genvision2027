/*
 * About page as a magazine feature: Genvision's own "Issue Nº 29".
 * Cover (painted butterfly-wing scales as the cover photo, masthead, cover lines), cover story with a
 * pull quote and an "At a glance" box, a numbered spread of the theme examples, and a back page.
 * Backup of the previous design: about-classic.html (js/pages/about-classic.js).
 */
(function () {
    'use strict';
    const { esc, icon, REGISTRATION_URL, D } = window.GV;
    const text = value => String(value ?? '').trim();

    window.GV.start(data => {
        const a = data.about || {}, h = data.home || {};
        const when = D.formatEventDates(h.dates);
        const genvisionText = [h.aboutText, a.text].flatMap(t => D.splitParagraphs(t));
        const biovinciText = D.splitParagraphs(a.biovinciText);
        const facts = (a.facts || []).map(f => ({ label: text(f.label), value: text(f.value) || (/^when$/i.test(text(f.label)) ? when : '') })).filter(f => f.label && f.value);
        const items = (a.themeItems || []).filter(item => text(item.title));
        const year = (text(h.year) || '2027');
        const month = (when.match(/[A-Z][a-z]+/) || ['January'])[0];
        // the pull quote: the article's own question, if it has one
        const allText = [...genvisionText, ...biovinciText].join(' ');
        const quote = (allText.match(/[^.?!]*\?/) || [''])[0].trim();
        const seen = new Set([genvisionText[0]]);
        const body = [...genvisionText.slice(1), ...biovinciText].filter(line => !seen.has(line) && seen.add(line)); // no paragraph twice
        const organiser = facts.find(f => /organi[sz]ed/i.test(f.label));

        const coverLines = items.slice(0, 4).map((item, i) => `<li><b>${esc(item.title)}</b><span>${esc(text(item.text))}</span><i>p.${String(4 + i * 2).padStart(2, '0')}</i></li>`).join('');
        const paragraphs = body.map((line, i) => {
            const p = `<p${i === 0 ? ' class="gv-dropcap"' : ''}>${esc(line)}</p>`;
            return i === 1 && quote ? `${p}<blockquote class="gv-pull"><p>${esc(quote)}</p></blockquote>` : p;
        }).join('');

        const html = `
            <article class="gv-mag">
                <header class="gv-cover">
                    <canvas class="gv-cover-photo" aria-hidden="true"></canvas>
                    <div class="gv-cover-shade" aria-hidden="true"></div>
                    <p class="gv-cover-issue"><span>Issue Nº 29</span><span>${esc(month)} ${esc(year)}</span><span>${esc(text(h.location) || 'IIT Bombay')}</span></p>
                    <h1 class="gv-masthead">${esc(text(h.title) || 'Genvision')}</h1>
                    ${coverLines ? `<ul class="gv-cover-lines">${coverLines}</ul>` : ''}
                    <div class="gv-cover-head">
                        <p class="gv-cover-kick">The BioVinci issue</p>
                        <h2>Nature, the first engineer</h2>
                        <p class="gv-cover-sub">${esc(text(h.tagline) || 'Observe. Mimic. Engineer.')}</p>
                    </div>
                    <div class="gv-cover-barcode" aria-hidden="true"><i></i><small>GV · ${esc(year)} · 029</small></div>
                </header>

                <section class="gv-feature">
                    <p class="gv-rubric">Cover story</p>
                    <h2 class="gv-feature-title">How biology became medicine's boldest engineer</h2>
                    ${genvisionText[0] ? `<p class="gv-standfirst">${esc(genvisionText[0])}</p>` : ''}
                    <p class="gv-byline">Words by ${esc(organiser ? organiser.value : 'the Symbiotek Council')}</p>
                    <div class="gv-feature-grid">
                        <div class="gv-feature-body">${paragraphs}</div>
                        ${facts.length ? `<aside class="gv-glance"><h3>At a glance</h3><dl>${facts.map(f => `<div><dt>${esc(f.label)}</dt><dd>${esc(f.value)}</dd></div>`).join('')}</dl></aside>` : ''}
                    </div>
                </section>

                ${items.length ? `
                <section class="gv-spread">
                    <p class="gv-rubric">Photo essay</p>
                    <h2 class="gv-spread-title">Nature solved it first</h2>
                    <ol class="gv-spread-list">${items.map((item, i) => `
                        <li class="gv-spread-item" style="--i:${i}">
                            <span class="gv-spread-no">${String(i + 1).padStart(2, '0')}</span>
                            <h3>${esc(item.title)}</h3>
                            <p>${esc(text(item.text))}</p>
                        </li>`).join('')}
                    </ol>
                </section>` : ''}

                <section class="gv-back">
                    <p class="gv-rubric">The next chapter</p>
                    <h2>Write yourself into the ${esc(year)} story</h2>
                    <div class="gv-back-actions">
                        <a class="gv-back-button" href="${esc(REGISTRATION_URL)}">${esc(data.navigation.register || 'Register now')} ${icon('ArrowUpRight', 17)}</a>
                        <a class="gv-back-link" href="events.html">${esc(a.eventsButton || 'View events')} →</a>
                    </div>
                </section>
            </article>`;

        return {
            html,
            title: 'About',
            after(main) {
                // the cover photo: iridescent butterfly-wing scales, painted off the main thread
                const cv = main.querySelector('.gv-cover-photo');
                if (cv && window.GVArt) GVArt.panelImage('scales', window.innerWidth < 700 ? 1.1 : 1.6).then(img => {
                    cv.width = img.width; cv.height = img.height;
                    cv.getContext('2d').drawImage(img, 0, 0);
                    cv.classList.add('is-in');
                });
                const io = 'IntersectionObserver' in window ? new IntersectionObserver(entries => entries.forEach(en => {
                    if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
                }), { threshold: .2 }) : null;
                main.querySelectorAll('.gv-spread-item, .gv-pull').forEach(el => io ? io.observe(el) : el.classList.add('is-in'));
            }
        };
    });
})();
