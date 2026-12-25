/* BACKUP of the previous About page (about-classic.html). The live About page is js/pages/about.js. */
(function () {
    'use strict';
    const { esc, icon, img, pageHeader, REGISTRATION_URL, D } = window.GV;

    window.GV.start(data => {
        const a = data.about;
        const when = D.formatEventDates(data.home.dates);
        const genvisionText = [data.home.aboutText, a.text].flatMap(text => D.splitParagraphs(text));
        const biovinciText = D.splitParagraphs(a.biovinciText);
        // "When" with no value uses the event dates from the Home page.
        const facts = (a.facts || []).map(fact => ({ label: fact.label?.trim(), value: fact.value?.trim() || (/^when$/i.test(fact.label?.trim() || '') ? when : '') }))
            .filter(fact => fact.label && fact.value);
        const themeItems = (a.themeItems || []).filter(item => item.title?.trim());
        const photo = D.siteImage(a.img) || D.siteImage(data.home.aboutImage);
        const toggle = key => `<button type="button" class="gv-about-toggle" aria-expanded="false" data-toggle="${key}">Read more</button>`;

        const html = `
            <section class="page-section gv-about-page">
                ${pageHeader(data, 'about')}
                <div class="gv-about-block${photo ? ' has-photo' : ''}" data-block="genvision">
                    <div class="gv-about-copy">
                        ${a.eventKicker ? `<span class="botanical-kicker">${esc(a.eventKicker)}</span>` : ''}
                        ${a.eventTitle ? `<h2>${esc(a.eventTitle)}</h2>` : ''}
                        ${genvisionText.map(line => `<p>${esc(line)}</p>`).join('')}
                        ${a.topics ? `<p>${esc(a.topics)}</p>` : ''}
                        ${genvisionText.length > 1 ? toggle('genvision') : ''}
                    </div>
                    ${photo ? `<img class="gv-about-photo" src="${esc(img(photo))}" alt="" loading="lazy">` : ''}
                </div>
                ${facts.length ? `<dl class="gv-about-facts">${facts.map(f => `<div><dt>${esc(f.label)}</dt><dd>${esc(f.value)}</dd></div>`).join('')}</dl>` : ''}
                <div class="gv-about-block gv-about-biovinci" data-block="biovinci">
                    <div class="gv-about-copy">
                        ${a.biovinciKicker ? `<span class="botanical-kicker">${esc(a.biovinciKicker)}</span>` : ''}
                        ${a.biovinciLogo ? `<img class="gv-about-logo" src="${esc(img(a.biovinciLogo))}" alt="BioVinci" width="756" height="244">` : ''}
                        ${biovinciText.map(line => `<p>${esc(line)}</p>`).join('')}
                    </div>
                    ${themeItems.length ? `<div class="gv-about-theme">
                        ${a.themeLabel ? `<span class="botanical-kicker">${esc(a.themeLabel)}</span>` : ''}
                        <ul class="botanical-theme-list">${themeItems.map(item => `<li><b>${esc(item.title)}</b>${item.text ? `<span>${esc(item.text)}</span>` : ''}</li>`).join('')}</ul>
                    </div>` : ''}
                    ${toggle('biovinci')}
                </div>
                <div class="gv-about-cta">
                    <a class="botanical-button" href="${esc(REGISTRATION_URL)}">${esc(data.navigation.register || 'Register now')} ${icon('ArrowUpRight', 17)}</a>
                    <a class="botanical-text-link" href="events.html">${esc(a.eventsButton || 'View events')} ${icon('ArrowUpRight', 16)}</a>
                </div>
            </section>`;

        return {
            html,
            // Phones: each card shows its first paragraph until "Read more" is tapped.
            after(main) {
                main.querySelectorAll('[data-toggle]').forEach(button => button.addEventListener('click', () => {
                    const block = main.querySelector(`[data-block="${button.dataset.toggle}"]`);
                    const open = block.classList.toggle('is-open');
                    button.setAttribute('aria-expanded', String(open));
                    button.textContent = open ? 'Read less' : 'Read more';
                }));
            }
        };
    });
})();
