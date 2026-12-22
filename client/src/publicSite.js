// The public website (home, events, schedule, ...) is the plain HTML copy hosted by IIT Bombay.
// This app keeps only the participant dashboard (/participant), the admin (/admin) and Bio-Arcade (/game);
// every other page sends visitors to the IITB site. Set VITE_PUBLIC_SITE_URL to change the address.
const base = (import.meta.env.VITE_PUBLIC_SITE_URL || 'https://www.bio.iitb.ac.in/genvision').replace(/\/+$/, '') + '/';
const isLocal = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname);
export const PUBLIC_SITE = isLocal ? '' : base;

const FILES = {
    '/': 'index.html', '/about': 'about.html', '/events': 'events.html', '/schedule': 'schedule.html',
    '/team': 'team.html', '/speakers': 'speakers.html', '/gallery': 'gallery.html', '/faq': 'faq.html',
    '/feedback': 'feedback.html', '/testimonials': 'feedback.html', '/nearby': 'stay-food.html', '/contact': 'contact.html'
};
const APP_PATHS = ['/participant', '/admin', '/game'];

// IITB address for a path of this app, or '' if the page stays here.
export function publicUrl(path) {
    if (!PUBLIC_SITE) return '';
    const clean = (path || '/').split(/[?#]/)[0].replace(/\/+$/, '') || '/';
    if (APP_PATHS.includes(clean)) return '';
    const hash = (path || '').includes('#') ? path.slice(path.indexOf('#')) : '';
    const event = clean.match(/^\/events\/([^/]+)$/);
    if (event) return `${PUBLIC_SITE}event.html?e=${encodeURIComponent(decodeURIComponent(event[1]))}`;
    const speaker = clean.match(/^\/speakers\/([^/]+)$/);
    if (speaker) return `${PUBLIC_SITE}speaker.html?s=${encodeURIComponent(decodeURIComponent(speaker[1]))}`;
    const file = FILES[clean];
    if (!file) return PUBLIC_SITE;
    return PUBLIC_SITE + (file === 'index.html' ? '' : file) + hash;
}

// Call once on start: move visitors of public pages to the IITB site, and send in-app links there too.
export function startPublicSite() {
    if (!PUBLIC_SITE) return false;
    const target = publicUrl(window.location.pathname);
    if (target) { window.location.replace(target + (target.includes('#') ? '' : window.location.hash)); return true; }
    document.addEventListener('click', event => {
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        const link = event.target.closest && event.target.closest('a[href^="/"]');
        if (!link || link.target === '_blank' || link.hasAttribute('download')) return;
        const url = publicUrl(link.getAttribute('href'));
        if (url) { event.preventDefault(); window.location.assign(url); }
    }, true);
    return false;
}
