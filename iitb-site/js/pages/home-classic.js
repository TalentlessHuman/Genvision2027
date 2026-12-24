/* Home page: hero with slideshow and countdown, announcements, short About, featured events,
   schedule highlights, feedback and sponsors. */
(function () {
    'use strict';
    const { esc, icon, href, img, eventHref, getJSON, openAnnouncement, REGISTRATION_URL, D } = window.GV;

    // Sponsor tiles take the colour of the logo's own background (read from its corners), so a logo on black
    // sits in a black tile. Transparent logos, or images that can't be read, keep the cream tile.
    function wireSponsorTiles(main) {
        main.querySelectorAll('.botanical-sponsor-logo img').forEach(shown => {
            const probe = new Image();
            probe.crossOrigin = 'anonymous';
            probe.onload = () => {
                try {
                    const canvas = document.createElement('canvas');
                    canvas.width = canvas.height = 16;
                    const ctx = canvas.getContext('2d', { willReadFrequently: true });
                    ctx.drawImage(probe, 0, 0, 16, 16);
                    const corners = [[0, 0], [15, 0], [0, 15], [15, 15]].map(([x, y]) => ctx.getImageData(x, y, 1, 1).data);
                    if (corners.some(c => c[3] < 230)) return;
                    const spread = Math.max(...[0, 1, 2].map(i => Math.max(...corners.map(c => c[i])) - Math.min(...corners.map(c => c[i]))));
                    if (spread > 40) return;
                    const avg = i => Math.round(corners.reduce((sum, c) => sum + c[i], 0) / 4);
                    const tile = shown.parentElement;
                    tile.style.background = `rgb(${avg(0)}, ${avg(1)}, ${avg(2)})`;
                    tile.classList.add('has-logo-bg');
                } catch (e) { /* keep the default tile */ }
            };
            probe.src = shown.currentSrc || shown.src;
        });
    }

    const publicEvents = data => data.events.items.filter(event =>
        event.active !== false &&
        (!D.starterEventDescriptions.has(event.name) || event.img || event.img2 || event.img3 || event.img4 || event.videoUrl ||
            D.starterEventDescriptions.get(event.name) !== event.desc));

    const eventFacts = (event, seats) => [
        D.teamSizeLabel(event),
        D.seatsLabel(seats?.[event.portalId || event.name]),
        event.eligibility?.trim()
    ].filter(Boolean);

    function slideshow(photos) {
        if (!photos.length) return '';
        const arrows = photos.length > 1 ? `
            <button type="button" class="botanical-slide-arrow prev" aria-label="Previous gallery photo">${icon('ChevronLeft', 22)}</button>
            <button type="button" class="botanical-slide-arrow next" aria-label="Next gallery photo">${icon('ChevronRight', 22)}</button>` : '';
        return `
            <figure class="botanical-slideshow" aria-label="Photos from the Genvision gallery">
                <div class="botanical-slide-frame">
                    <img class="slide-next" src="${esc(img(photos[0].img))}" alt="${esc(photos[0].caption || 'Photo from the Genvision gallery')}" fetchpriority="high">
                    ${arrows}
                </div>
                <figcaption><a href="gallery.html">View gallery ${icon('ArrowUpRight', 16)}</a></figcaption>
            </figure>`;
    }

    function wireSlideshow(main, photos) {
        const frame = main.querySelector('.botanical-slide-frame');
        if (!frame || photos.length < 2) return;
        let index = 0;
        let timer = null;
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const show = step => {
            index = (index + step + photos.length) % photos.length;
            const photo = photos[index];
            const image = document.createElement('img');
            image.className = step < 0 ? 'slide-prev' : 'slide-next';
            image.src = img(photo.img);
            image.alt = photo.caption || 'Photo from the Genvision gallery';
            frame.querySelector('img').replaceWith(image);
            schedule();
        };
        // Auto-play every 5 seconds; a manual change restarts the wait.
        const schedule = () => {
            clearTimeout(timer);
            if (!reduced) timer = setTimeout(() => show(1), 5000);
        };
        frame.querySelector('.prev').addEventListener('click', () => show(-1));
        frame.querySelector('.next').addEventListener('click', () => show(1));
        // Phones: swipe left or right on the photo.
        let start = null;
        frame.addEventListener('touchstart', event => { const t = event.touches[0]; start = { x: t.clientX, y: t.clientY }; }, { passive: true });
        frame.addEventListener('touchend', event => {
            if (!start) return;
            const t = event.changedTouches[0];
            const dx = t.clientX - start.x;
            if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(t.clientY - start.y)) show(dx < 0 ? 1 : -1);
            start = null;
        });
        schedule();
    }

    function countdown(date) {
        const box = (value, label) => `<div class="gv-time-box"><strong data-part="${label}">${value}</strong><span>${label}</span></div>`;
        return `<div class="gv-countdown">${box('00', 'Days')}${box('00', 'Hours')}${box('00', 'Minutes')}${box('00', 'Seconds')}</div>`;
    }

    function wireCountdown(main, date) {
        const target = Date.parse(date);
        const el = main.querySelector('.gv-countdown');
        if (!el || !Number.isFinite(target)) return;
        const pad = n => String(n).padStart(2, '0');
        const tick = () => {
            const diff = Math.max(0, target - Date.now());
            const parts = {
                Days: Math.floor(diff / 86400000),
                Hours: Math.floor(diff / 3600000) % 24,
                Minutes: Math.floor(diff / 60000) % 60,
                Seconds: Math.floor(diff / 1000) % 60
            };
            for (const [label, value] of Object.entries(parts)) el.querySelector(`[data-part="${label}"]`).textContent = pad(value);
        };
        tick();
        setInterval(tick, 1000);
    }

    function render(data, { announcements = [], seats = {} }) {
        const h = data.home;
        const when = D.formatEventDates(h.dates);
        const photos = data.gallery.items.filter(photo => photo.img);
        const aboutPhoto = D.siteImage(h.aboutImage);
        const featured = publicEvents(data).filter(event => event.featured !== false).slice(0, 6);
        const feedback = (data.testimonials?.items || []).filter(item => item.quote?.trim() && !item.event?.trim()).slice(0, 3);
        const sponsors = (data.sponsors?.items || []).filter(item => item.name?.trim() || D.siteImage(item.logo));
        const aboutTitle = /^about biovinci$/i.test(h.aboutTitle?.trim()) ? D.homeDefaults.aboutTitle : h.aboutTitle;
        const titleCase = h.title ? h.title.charAt(0) + h.title.slice(1).toLowerCase() : 'Genvision';
        const hasCountdown = Number.isFinite(Date.parse(h.countdownDate));

        const hero = `
            <section class="botanical-hero">
                <div class="botanical-inner botanical-hero-layout${photos.length ? ' has-gallery' : ''}">
                    <div class="botanical-hero-copy">
                        <p class="botanical-kicker">${esc(h.presenter)}</p>
                        ${h.heroLogo ? `<img class="botanical-hero-logo" src="${esc(img(h.heroLogo))}" alt="BioVinci" width="756" height="244">` : ''}
                        <h1>${esc(h.title)} <span>${esc(h.year)}</span></h1>
                        <p class="botanical-tagline">${esc(h.tagline)}</p>
                        ${when ? `<p class="botanical-when">
                            <span>${icon('CalendarDays', 17)} ${esc(when)}</span>
                            ${h.location ? `<span>${icon('MapPin', 17)} ${esc(h.location)}</span>` : ''}
                        </p>` : ''}
                        <div class="botanical-hero-actions">
                            <a class="botanical-button" href="${esc(REGISTRATION_URL)}">${esc(data.navigation.register || 'Register now')} ${icon('ArrowUpRight', 17)}</a>
                            <a class="botanical-text-link" href="schedule.html">${esc(data.navigation.schedule)} ${icon('ArrowUpRight', 16)}</a>
                        </div>
                        ${hasCountdown ? `<div class="botanical-countdown">
                            <p class="botanical-countdown-label">Countdown to ${esc(titleCase)} ${esc(h.year)}</p>
                            ${countdown()}
                        </div>` : ''}
                    </div>
                    ${slideshow(photos)}
                </div>
            </section>`;

        const announcementBar = announcements.length ? `
            <section class="latest-announcements">
                <div class="announcement-panel">
                    <h2>${esc(h.announcementsTitle)}</h2>
                    <div class="announcement-divider"></div>
                    <div class="announcement-ticker${announcements.length === 1 ? ' is-static' : ''}">
                        <div class="announcement-track">
                            ${announcements.map((item, i) => `<button type="button" class="announcement-item" data-announcement="${i}">${esc(item.title)}<span class="announcement-arrow">›</span></button>`).join('')}
                        </div>
                    </div>
                </div>
            </section>` : '';

        // Announcements sit beside the About text (stacked on phones, announcements first).
        const newsDate = item => {
            const d = item.publishDate || item.createdAt;
            return d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '';
        };
        const newsPanel = announcements.length ? `
                    <aside class="gv-news" aria-label="${esc(h.announcementsTitle)}">
                        <h2 class="gv-news-title">${esc(h.announcementsTitle)}</h2>
                        <ul class="gv-news-list">
                            ${announcements.map((item, i) => `<li><button type="button" class="gv-news-item" data-announcement="${i}">
                                <span class="gv-news-text">${newsDate(item) ? `<small>${esc(newsDate(item))}</small>` : ''}<span>${esc(item.title)}</span></span>
                                ${icon('ArrowUpRight', 17)}
                            </button></li>`).join('')}
                        </ul>
                    </aside>` : '';
        const showPhoto = aboutPhoto && !newsPanel;
        const about = `
            <section class="botanical-about">
                <div class="botanical-inner botanical-about-grid${showPhoto ? ' has-photo' : ''}${newsPanel ? ' has-news' : ''}">
                    ${showPhoto ? `<img src="${esc(img(aboutPhoto))}" alt="" loading="lazy">` : ''}
                    <div class="botanical-about-copy is-open">
                        <h2>${esc(aboutTitle)}</h2>
                        ${D.splitParagraphs(h.aboutText).slice(0, 1).map(line => `<p>${esc(line)}</p>`).join('')}
                        <a class="botanical-text-link botanical-about-more" href="about.html">${esc(h.aboutLink || 'Read more')} ${icon('ArrowUpRight', 16)}</a>
                    </div>${newsPanel}
                </div>
            </section>`;

        const events = featured.length ? `
            <section class="botanical-events">
                <div class="botanical-inner">
                    <div class="botanical-section-heading">
                        <h2>${esc(h.featuredTitle)}</h2>
                        <a class="botanical-text-link" href="events.html">${esc(h.eventsLink || 'View all events')} ${icon('ArrowUpRight', 16)}</a>
                    </div>
                    <div class="botanical-event-grid">
                        ${featured.map(event => {
                            const summary = D.eventSummaryLine(event);
                            return `<article>
                                ${window.GV.cardImage(event) ? `<img class="botanical-event-image" src="${esc(window.GV.cardImage(event))}" alt="" loading="lazy">` : ''}
                                <div class="botanical-event-info">
                                    ${event.category ? `<span class="botanical-kicker">${esc(event.category)}</span>` : ''}
                                    <h3><a href="${esc(eventHref(event))}">${esc(event.name)} ${icon('ArrowUpRight', 17)}</a></h3>
                                    ${summary ? `<p class="botanical-event-summary">${esc(summary)}</p>` : ''}
                                    ${window.GV.statStrip(event, seats)}
                                    ${window.GV.sponsorBadge(data, event)}
                                </div>
                            </article>`;
                        }).join('')}
                    </div>
                </div>
            </section>` : '';

        const schedule = `
            <section class="botanical-schedule">
                <div class="botanical-inner botanical-schedule-grid">
                    <div>
                        <h2>${esc(h.scheduleTitle)}</h2>
                        <a href="schedule.html" class="botanical-button">${esc(h.scheduleLink)} ${icon('ArrowUpRight', 17)}</a>
                    </div>
                    <div class="botanical-dates">
                        ${(h.dates || []).map(date => `<article>
                            ${icon('CalendarDays', 24)}
                            <div>
                                <span class="botanical-kicker">${esc(date.label)}</span>
                                <h3>${esc(date.day)} ${esc(date.month)} ${esc(date.year)}</h3>
                                <p>${esc(date.description)}</p>
                            </div>
                        </article>`).join('')}
                    </div>
                </div>
            </section>`;

        const testimonials = feedback.length ? `
            <section class="botanical-testimonials">
                <div class="botanical-inner">
                    <div class="botanical-section-heading">
                        <h2>${esc(data.testimonials.title)}</h2>
                        <a class="botanical-text-link" href="feedback.html">${esc(h.feedbackLink || 'View all feedback')} ${icon('ArrowUpRight', 16)}</a>
                    </div>
                    <div class="botanical-testimonial-list">
                        ${feedback.map(item => `<figure>
                            <blockquote>${esc(item.quote.trim())}</blockquote>
                            <figcaption>${item.name ? `<b>${esc(item.name)}</b>` : ''}${item.institute ? `<span>${esc(item.institute)}</span>` : ''}</figcaption>
                        </figure>`).join('')}
                    </div>
                </div>
            </section>` : '';

        const sponsorTiles = sponsors.map(item => {
            const logo = D.siteImage(item.logo);
            const body = `<span class="botanical-sponsor-logo">${logo ? `<img src="${esc(img(logo))}" alt="${esc(item.name || 'Sponsor')}" loading="lazy">` : `<b>${esc(item.name)}</b>`}</span>${item.tier?.trim() ? `<small>${esc(item.tier.trim())}</small>` : ''}`;
            return `<li>${/^https?:\/\//.test(item.url || '') ? `<a href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">${body}</a>` : `<div>${body}</div>`}</li>`;
        }).join('');
        const sponsorSection = `
            <section class="botanical-sponsors" aria-labelledby="home-sponsors-title">
                <div class="botanical-inner">
                    <h2 id="home-sponsors-title">${esc(data.sponsors?.title || 'Our Sponsors')}</h2>
                    ${data.sponsors?.sub ? `<p class="botanical-sponsors-sub">${esc(data.sponsors.sub)}</p>` : ''}
                    ${sponsors.length ? `<ul class="botanical-sponsor-grid">${sponsorTiles}</ul>`
                        : `<p class="botanical-sponsors-soon">${esc(data.sponsors?.soonText || 'Our sponsors for Genvision 2027 will be announced soon.')}</p>`}
                </div>
            </section>`;

        return {
            html: hero + about + events + schedule + testimonials + sponsorSection,
            after(main) {
                wireSlideshow(main, photos);
                wireSponsorTiles(main);
                if (hasCountdown) wireCountdown(main, h.countdownDate);
                main.querySelectorAll('[data-announcement]').forEach(button =>
                    button.addEventListener('click', () => openAnnouncement(announcements[Number(button.dataset.announcement)])));
            }
        };
    }

    window.GV.start(render, {
        // Announcements and seats left are loaded alongside the content.
        async load() {
            const [announcements, seats] = await Promise.all([
                getJSON('/announcements', 'announcements'),
                getJSON('/portal/event-seats', 'seats')
            ]);
            return {
                announcements: Array.isArray(announcements) ? announcements : [],
                seats: Object.fromEntries((seats?.events || []).map(item => [item.id, item]))
            };
        }
    });
})();
