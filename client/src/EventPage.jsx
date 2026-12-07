import React, { useEffect, useState } from 'react';
import {
    ArrowLeft,
    ArrowUpRight,
    CalendarDays,
    Clock,
    MapPin,
    Hourglass,
    GraduationCap,
    Ticket,
    FileText,
    X
} from 'lucide-react';
import './eventpage.css';

export const eventSlug = event =>
    String(event?.name || event?.portalId || 'event')
        .toLowerCase()
        .normalize('NFKD')
        .replace(/[^\w\s-]/g, '')
        .trim()
        .replace(/[\s_]+/g, '-')
        .replace(/-+/g, '-') || 'event';

export const findEventBySlug = (events, slug) => {
    const wanted = decodeURIComponent(slug || '').toLowerCase();
    return (events || []).find(e =>
        e.active !== false && (eventSlug(e) === wanted || String(e.portalId || '').toLowerCase() === wanted)
    );
};

const EXTRA_IMAGES = ['img2', 'img3', 'img4'];

function EventPage({ events, slug, registerLabel, loading, onBack, onOpenEvent }) {
    const event = findEventBySlug(events, slug);
    const [lightbox, setLightbox] = useState(null);
    // On phones the gallery shows one photo until "Show all photos" is tapped.
    const [allPhotos, setAllPhotos] = useState(false);

    useEffect(() => {
        const previous = document.title;
        if (event) document.title = `${event.name} · Genvision 2027`;
        return () => { document.title = previous; };
    }, [event]);

    useEffect(() => {
        if (!lightbox) return undefined;
        const onKey = e => e.key === 'Escape' && setLightbox(null);
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [lightbox]);

    if (!event) {
        return (
            <section className="ev-page ev-missing">
                <button type="button" className="ev-back" onClick={onBack}><ArrowLeft size={18} /> All events</button>
                <h1>{loading ? 'Loading event…' : 'Event not found'}</h1>
                {!loading && <p>This event may have been renamed or removed. Have a look at the full list of events.</p>}
            </section>
        );
    }

    const images = [event.img, ...EXTRA_IMAGES.map(k => event[k])].filter(Boolean);
    const [cover, ...gallery] = images;
    const description = event.details || '';
    const facts = [
        [CalendarDays, 'Date', event.date],
        [Clock, 'Time', event.time],
        [MapPin, 'Venue', event.venue],
        [Hourglass, 'Duration', event.duration],
        [GraduationCap, 'Eligibility', event.eligibility],
        [Ticket, 'Fee', event.fee]
    ].filter(([, , value]) => value && String(value).trim());
    const quick = facts.filter(([, label]) => ['Date', 'Time', 'Venue'].includes(label));
    const registerHref = `/participant?event=${encodeURIComponent(event.portalId || event.name)}`;
    const others = (events || []).filter(e => e.active !== false && e !== event).slice(0, 3);

    return (
        <article className="ev-page">
            <button type="button" className="ev-back" onClick={onBack}>
                <ArrowLeft size={18} /> All events
            </button>

            <header className={`ev-hero ${cover ? 'has-cover' : ''}`}>
                {cover && <img className="ev-hero-bg" src={cover} alt="" />}
                <div className="ev-hero-shade" />
                <div className="ev-hero-inner">
                    <div className="ev-kicker">
                        {event.category && <span className="ev-pill">{event.category}</span>}
                        <span className="ev-kicker-text">Genvision 2027 · BSBE, IIT Bombay</span>
                    </div>
                    <h1>{event.name}</h1>
                    {event.desc && <p className="ev-tagline">{event.desc}</p>}

                    {quick.length > 0 && (
                        <ul className="ev-quick">
                            {quick.map(([Icon, label, value]) => (
                                <li key={label}><Icon size={17} aria-hidden="true" /><span className="ev-sr">{label}: </span>{value}</li>
                            ))}
                        </ul>
                    )}

                    <div className="ev-actions">
                        <a className="ev-cta" href={registerHref}>{registerLabel} <ArrowUpRight size={18} /></a>
                        {event.documentUrl && (
                            <a className="ev-secondary" href={event.documentUrl} target="_blank" rel="noreferrer">
                                <FileText size={17} /> Event brochure (PDF)
                            </a>
                        )}
                    </div>
                </div>
            </header>

            <div className="ev-body">
                <div className="ev-main">
                    <section className="ev-block">
                        <h2>About this event</h2>
                        {description
                            ? description.split(/\n{2,}/).map((para, i) => <p key={i}>{para}</p>)
                            : <p className="ev-muted">More details about this event will be announced soon.</p>}
                    </section>

                    {event.videoUrl && (
                        <section className="ev-block">
                            <h2>Watch</h2>
                            <div className="ev-video">
                                <video src={event.videoUrl} controls playsInline preload="metadata" poster={cover || undefined} />
                            </div>
                        </section>
                    )}

                    {(gallery.length > 0 || (cover && !event.videoUrl)) && (
                        <section className="ev-block">
                            <h2>Gallery</h2>
                            <div className={`ev-gallery count-${images.length}${allPhotos ? ' is-open' : ''}`}>
                                {images.map((src, i) => (
                                    <button type="button" key={src + i} className="ev-shot" onClick={() => setLightbox(src)}
                                        aria-label={`Open image ${i + 1} of ${images.length}`}>
                                        <img src={src} alt={`${event.name} — image ${i + 1}`} loading="lazy" />
                                    </button>
                                ))}
                            </div>
                            {images.length > 1 && (
                                <button type="button" className="ev-gallery-more" aria-expanded={allPhotos} onClick={() => setAllPhotos(open => !open)}>
                                    {allPhotos ? 'Show fewer photos' : `Show all ${images.length} photos`}
                                </button>
                            )}
                        </section>
                    )}
                </div>

                <aside className="ev-side">
                    <div className="ev-card">
                        <h3>Event details</h3>
                        {facts.length ? (
                            <dl>
                                {facts.map(([Icon, label, value]) => (
                                    <div key={label} className="ev-fact">
                                        <span className="ev-fact-icon"><Icon size={18} aria-hidden="true" /></span>
                                        <div><dt>{label}</dt><dd>{value}</dd></div>
                                    </div>
                                ))}
                            </dl>
                        ) : <p className="ev-muted">Timings and venue will be announced soon.</p>}
                        <a className="ev-cta ev-cta-block" href={registerHref}>{registerLabel}</a>
                    </div>
                </aside>
            </div>

            {others.length > 0 && (
                <section className="ev-more">
                    <h2>More events</h2>
                    <div className="ev-more-grid">
                        {others.map(o => (
                            <button type="button" key={o.portalId || o.name} className="ev-more-card" onClick={() => onOpenEvent(o)}>
                                {o.img ? <img src={o.img} alt="" loading="lazy" /> : <span className="ev-more-art" aria-hidden="true" />}
                                <span className="ev-more-text">
                                    {o.category && <span className="ev-pill small">{o.category}</span>}
                                    <strong>{o.name}</strong>
                                    {o.desc && <small>{o.desc}</small>}
                                </span>
                                <ArrowUpRight className="ev-more-arrow" size={18} />
                            </button>
                        ))}
                    </div>
                </section>
            )}

            {lightbox && (
                <div className="ev-lightbox" onClick={() => setLightbox(null)} role="dialog" aria-modal="true" aria-label="Image preview">
                    <button type="button" className="ev-lightbox-close" aria-label="Close image"><X /></button>
                    <img src={lightbox} alt="" onClick={e => e.stopPropagation()} />
                </div>
            )}
        </article>
    );
}

export default EventPage;
