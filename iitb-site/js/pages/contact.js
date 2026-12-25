/*
 * Contact page as a chat with the Genvision team.
 * The team "types" a greeting; quick replies answer with the right contact (email with a subject,
 * the venue with a map, the Overall Coordinators, social links). Whatever the visitor types in the
 * message box opens their email app with that message already written.
 * Backup of the previous design: contact-classic.html (js/pages/contact-classic.js).
 */
(function () {
    'use strict';
    const { esc, icon, img, cloudImg, D } = window.GV;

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
            .sort((a, b) => a.name.trim().localeCompare(b.name.trim(), undefined, { sensitivity: 'base' }));
        const logo = img((data.brand && data.brand.logo) || D.initial.brand.logo);
        const mail = (subject, body) => `mailto:${email}?subject=${encodeURIComponent(subject)}${body ? `&body=${encodeURIComponent(body)}` : ''}`;
        const btn = (href, label, iconName, external) => `<a class="gv-chat-act" href="${esc(href)}"${external ? ' target="_blank" rel="noreferrer"' : ''}>${iconName ? icon(iconName, 16) : ''}<span>${esc(label)}</span></a>`;
        const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery || '')}`;

        // Each topic: what the visitor "says", and the team's reply bubbles.
        const topics = [
            { key: 'events', label: 'Events & registration', replies: [
                `For anything about events, registration or payments, write to us and we'll get back to you.`,
                `<div class="gv-chat-acts">${email ? btn(mail('Genvision 2027: events & registration'), email, 'Mail') : ''}${btn('events.html', 'View events', 'CalendarDays')}${btn('faq.html', 'Read the FAQs', 'BookOpen')}</div>`
            ] },
            { key: 'stay', label: 'Stay & food', replies: [
                `Coming from outside Mumbai? We've listed places to stay and eat near IIT Bombay.`,
                `<div class="gv-chat-acts">${btn('stay-food.html', 'Stay & Food guide', 'Building2')}${email ? btn(mail('Genvision 2027: accommodation'), 'Ask about accommodation', 'Mail') : ''}</div>`
            ] },
            { key: 'venue', label: 'Reach the venue', replies: [
                address ? `We're at <b>${esc(address)}</b>.` : `We're at IIT Bombay, Powai.`,
                `<div class="gv-chat-map"><iframe title="Genvision 2027 venue map" src="https://www.google.com/maps?q=${encodeURIComponent(mapQuery || '')}&amp;output=embed" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe></div><div class="gv-chat-acts">${btn(mapsUrl, 'Open in Google Maps', 'MapPin', true)}</div>`
            ] },
            { key: 'sponsor', label: 'Sponsorship', replies: [
                `We'd love to partner with you! Tell us a little about your organisation and we'll share the sponsorship options.`,
                `<div class="gv-chat-acts">${email ? btn(mail('Sponsorship: Genvision 2027'), 'Email us about sponsorship', 'Mail') : ''}</div>`
            ] },
            people.length ? { key: 'people', label: 'Talk to a coordinator', replies: [
                `These are our Overall Coordinators. Feel free to reach out to them directly.`,
                `<div class="gv-chat-people">${people.map(p => {
                    const pic = p.img ? cloudImg(img(p.img), 'c_fill,g_face,w_120,h_120') : '';
                    const c = String(p.contact || '').trim();
                    const link = !c ? '' : /@/.test(c) ? `<a href="mailto:${esc(c)}">${esc(c)}</a>` : /\d{5,}/.test(c.replace(/\s/g, '')) ? `<a href="tel:${esc(c.replace(/\s+/g, ''))}">${esc(c)}</a>` : `<span>${esc(c)}</span>`;
                    return `<div class="gv-chat-person">${pic ? `<img src="${esc(pic)}" alt="">` : `<i>${esc(D.initials(p.name))}</i>`}<div><b>${esc(p.name.trim())}</b>${link}</div></div>`;
                }).join('')}</div>`
            ] } : null,
            socials.length ? { key: 'follow', label: 'Follow us', replies: [
                `Follow Genvision for announcements, results and behind-the-scenes moments.`,
                `<div class="gv-chat-acts">${socials.map(([url, iconName, label]) => btn(url, label, iconName, true)).join('')}</div>`
            ] } : null
        ].filter(Boolean);

        const html = `
            <section class="gv-chat-page">
                <div class="gv-chat">
                    <header class="gv-chat-head">
                        <span class="gv-chat-avatar"><img src="${esc(logo)}" alt=""></span>
                        <div><h1>Genvision Team</h1><p><i></i>Online · we usually reply within a day</p></div>
                        ${phone ? `<a class="gv-chat-call" href="tel:${esc(phone.replace(/\s+/g, ''))}" aria-label="Call us">${icon('Phone', 20)}</a>` : ''}
                    </header>
                    <div class="gv-chat-log" role="log" aria-live="polite"></div>
                    <div class="gv-chat-quick" role="group" aria-label="Choose a topic"></div>
                    <form class="gv-chat-input">
                        <label class="gv-sr" for="gv-chat-msg">Your message</label>
                        <input id="gv-chat-msg" type="text" placeholder="Type a message… we'll open your email app" autocomplete="off">
                        <button type="submit" aria-label="Send"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4Z"/></svg></button>
                    </form>
                </div>
            </section>`;

        return {
            html,
            title: data.contact.title || 'Contact',
            after(main) {
                const log = main.querySelector('.gv-chat-log'), quick = main.querySelector('.gv-chat-quick');
                const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                const wait = ms => new Promise(r => setTimeout(r, reduce ? 0 : ms));
                const scroll = () => log.scrollTo({ top: log.scrollHeight, behavior: reduce ? 'auto' : 'smooth' });
                const add = (htmlContent, who) => {
                    const b = document.createElement('div');
                    b.className = `gv-bubble is-${who}`;
                    b.innerHTML = htmlContent;
                    log.appendChild(b); scroll();
                    return b;
                };
                let busy = false;
                const say = async lines => { // the team types each bubble
                    for (const line of lines) {
                        const typing = add('<span class="gv-typing"><i></i><i></i><i></i></span>', 'team');
                        await wait(Math.min(1400, 500 + line.replace(/<[^>]+>/g, '').length * 12));
                        typing.innerHTML = line;
                        scroll();
                        await wait(250);
                    }
                };
                const showQuick = prompt => {
                    quick.innerHTML = (prompt ? `<p>${prompt}</p>` : '') + topics.map(t => `<button type="button" data-topic="${t.key}">${esc(t.label)}</button>`).join('');
                    requestAnimationFrame(scroll);
                };
                quick.addEventListener('click', async e => {
                    const b = e.target.closest('[data-topic]');
                    if (!b || busy) return;
                    const t = topics.find(x => x.key === b.dataset.topic);
                    busy = true; quick.innerHTML = '';
                    add(esc(t.label), 'me');
                    await wait(350);
                    await say(t.replies);
                    busy = false; showQuick('Anything else?');
                });
                main.querySelector('.gv-chat-input').addEventListener('submit', e => {
                    e.preventDefault();
                    const input = main.querySelector('#gv-chat-msg'), text = input.value.trim();
                    if (!text) return input.focus();
                    add(esc(text), 'me');
                    input.value = '';
                    if (email) {
                        setTimeout(() => add(`Opening your email app so you can send that to <b>${esc(email)}</b>…`, 'team'), 400);
                        setTimeout(() => { window.location.href = mail('Message from the Genvision website', text); }, 900);
                    }
                });
                (async () => {
                    busy = true;
                    await wait(300);
                    await say([`Hi there! Welcome to Genvision 2027.`, `What can we help you with?`]);
                    busy = false; showQuick('');
                })();
            }
        };
    });
})();
