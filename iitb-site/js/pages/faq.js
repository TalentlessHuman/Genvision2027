/* FAQ page: questions that open to show the answer. */
(function () {
    'use strict';
    const { esc, pageHeader } = window.GV;
    window.GV.start(data => ({
        html: `<section class="page-section">
            ${pageHeader(data, 'faq')}
            ${(data.faq.items || []).map(e => `<details class="faq"><summary>${esc(e.q)}</summary><p>${esc(e.a)}</p></details>`).join('')}
        </section>`
    }));
})();
