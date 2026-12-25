/* BACKUP of the previous Contact page (contact-classic.html). The live Contact page is js/pages/contact.js. */
(function () {
    'use strict';
    const { esc, icon, img, pageHeader, D } = window.GV;

    window.GV.start(data => {
        const isPlaceholder = v => !v || /example\.com|your-email/i.test(v) || /^[+\d\s-]*$/.test(v) && !/[1-9]/.test(v.replace(/^\+91/, ''));
        const email = !isPlaceholder(data.contact.email) ? data.contact.email : data.footer.email;
        const phone = !isPlaceholder(data.contact.phone) ? data.contact.phone : '';
        const address = data.contact.address || data.footer.address;
        const mapQuery = data.footer.mapQuery || address;
        const socials = [
            [data.footer.instagram, 'Instagram', 'Instagram'],
            [data.footer.linkedin, 'Linkedin', 'LinkedIn'],
            [data.footer.youtube, 'Youtube', 'YouTube'],
            [data.contact.link1, 'Globe', data.contact.link1Label || 'Link'],
            [data.contact.link2, 'Globe', data.contact.link2Label || 'Website']
        ].filter(([url], i, all) => url && all.findIndex(([u]) => u === url) === i);
        const people = (data.team.items || []).filter(p => p.name && p.name !== 'Name' && D.teamRank(p.role) === 0)
            .sort((a, b) => b.name.trim().localeCompare(a.name.trim(), undefined, { sensitivity: 'base' }));
        const card = (url, iconName, label, value, external) => `
            <a class="gv-contact-card" href="${esc(url)}"${external ? ' target="_blank" rel="noreferrer"' : ''}>
                <span class="gv-contact-icon">${icon(iconName)}</span>
                <span class="gv-contact-text"><small>${label}</small><b>${esc(value)}</b></span>
                ${icon('ArrowUpRight', 24, 'gv-contact-go')}
            </a>`;
        const contactLine = p => !p.contact ? ''
            : /@/.test(p.contact) ? `<a href="mailto:${esc(p.contact)}">${esc(p.contact)}</a>`
            : /\d{5,}/.test(p.contact.replace(/\s/g, '')) ? `<a href="tel:${esc(p.contact.replace(/\s+/g, ''))}">${esc(p.contact)}</a>`
            : `<span>${esc(p.contact)}</span>`;

        const html = `
            <section class="page-section gv-contact-page">
                ${pageHeader(data, 'contact')}
                <div class="gv-contact-grid">
                    <div class="gv-contact-cards">
                        ${email ? card(`mailto:${email}`, 'Mail', 'Email us', email) : ''}
                        ${phone ? card(`tel:${phone.replace(/\s+/g, '')}`, 'Phone', 'Call us', phone) : ''}
                        ${address ? card(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`, 'MapPin', 'Visit us', address, true) : ''}
                        ${socials.length ? `<div class="gv-contact-socials"><small>Follow Genvision</small><div>
                            ${socials.map(([url, iconName, label]) => `<a href="${esc(url)}" target="_blank" rel="noreferrer" aria-label="${esc(label)}">${icon(iconName)}<span>${esc(label)}</span></a>`).join('')}
                        </div></div>` : ''}
                    </div>
                    <div class="gv-contact-map">
                        <iframe title="Genvision 2027 venue map" src="https://www.google.com/maps?q=${encodeURIComponent(mapQuery || '')}&amp;output=embed" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe>
                    </div>
                </div>
                ${people.length ? `<div class="gv-contact-people"><h2>Overall Coordinators</h2><div class="gv-contact-people-grid">
                    ${people.map(p => `<div class="gv-contact-person">
                        ${p.img ? `<img src="${esc(img(p.img))}" alt="">` : `<span class="gv-contact-avatar">${esc(p.name.trim().charAt(0))}</span>`}
                        <div><b>${esc(p.name)}</b>${p.role ? `<small>${esc(p.role)}</small>` : ''}${contactLine(p)}</div>
                    </div>`).join('')}
                </div></div>` : ''}
            </section>`;
        return { html };
    });
})();
