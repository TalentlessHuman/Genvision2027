/* BACKUP of the previous Gallery page (gallery-classic.html). The live Gallery page is js/pages/gallery.js. */
(function () {
    'use strict';
    const { esc, img, pageHeader, wireCards } = window.GV;

    window.GV.start(data => {
        const items = data.gallery.items || [];
        const html = `
            <section class="page-section">
                ${pageHeader(data, 'gallery')}
                ${items.length ? '' : `<p class="gv-coming-soon">${esc(data.gallery.emptyText || 'Photos will be announced soon. Stay tuned!')}</p>`}
                <div class="gallery">
                    ${items.map((e, i) => `
                        <figure class="interactive-card" role="button" tabindex="0" data-card="${i}">
                            ${e.img ? `<img src="${esc(img(e.img))}" alt="" loading="lazy">` : '<div class="placeholder"></div>'}
                            ${e.caption?.trim() ? `<figcaption>${esc(e.caption)}<span> ↗</span></figcaption>` : ''}
                        </figure>`).join('')}
                </div>
            </section>`;
        return { html, after: main => wireCards(main, 'Gallery image', items) };
    });
})();
