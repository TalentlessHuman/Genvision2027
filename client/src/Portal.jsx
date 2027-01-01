import React, { useEffect, useRef, useState } from 'react';
import { dashTourDone, startDashTour } from './dashTour.js';
import api from './api';

const token = () => localStorage.getItem('gv_participant_token');
// Class 11 and Class 12 (school) students are not offered accommodation.
const isSchoolStudent = u => /^(class|std\.?|grade)?\s*1[12](th)?$/i.test(String(u?.degree || '').trim());
// ---- Event eligibility (from each event's "Eligibility" text in the website editor) ----
// Level of study from the degree a participant gave at sign-up.
const studyLevel = degree => {
  const d = String(degree || '').toLowerCase().replace(/\./g, '').replace(/\s+/g, ' ').trim();
  if (!d) return 'unknown';
  if (/^(class|std|grade)? ?(9|10|11|12)(th)?\b/.test(d) || /\b(school|hsc|ssc|puc)\b/.test(d)) return 'school';
  if (/\b(phd|ph d|doctorate|post ?doc)\b/.test(d)) return 'phd';
  if (/^(mbbs|bds|bams|bhms)\b/.test(d)) return 'bachelors';
  if (/^(m ?(sc|tech|e|a|com|pharm|s|ba|ca|des|arch|phil|d|stat|ed)|master|pg\b|post ?grad|integrated|dual)/.test(d)) return 'masters';
  if (/^(b ?(sc|tech|e|a|com|pharm|s|ba|ca|des|arch|stat|ed|voc)|bachelor|ug\b|under ?grad)/.test(d)) return 'bachelors';
  return 'unknown';
};
// Levels allowed by an event's eligibility text; null means open to everyone.
const eligibleLevels = text => {
  const t = String(text || '').toLowerCase();
  if (!t.trim() || /\b(all|open|anyone|everyone|no restriction)\b/.test(t)) return null;
  const levels = [];
  if (/bachelor|under ?grad|\bug\b/.test(t)) levels.push('bachelors');
  if (/master|post ?grad|\bpg\b/.test(t)) levels.push('masters');
  if (/ph\.? ?d|doctoral|research scholar/.test(t)) levels.push('phd');
  if (/school|class (11|12)|1[12]th/.test(t)) levels.push('school');
  return levels.length ? levels : null;
};
const isEligible = (eligibility, degree) => {
  const levels = eligibleLevels(eligibility);
  return !levels || levels.includes(studyLevel(degree));
};
const REGISTRATION_URL = import.meta.env.VITE_REGISTRATION_URL || 'https://genvision-registration.onrender.com/';

// ---- Lab visit: rank every lab in order of preference ----
const LAB_PREFS_QUESTION = 'Lab preferences (1 = most wanted)';
// Same rule as the server: a date alone means the whole of that day in India time.
const deadlineAt = value => {
  const v = String(value || '').trim();
  if (!v) return null;
  const at = /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T23:59:59+05:30`)
    : new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(v) ? v : `${v.replace(' ', 'T')}+05:30`);
  return Number.isNaN(at.getTime()) ? null : at;
};
const savedRanking = (saved, names) => {
  const text = saved?.answers?.find(a => a.question === LAB_PREFS_QUESTION)?.answer || '';
  const list = text.split(' | ').map(x => x.replace(/^\d+\)\s*/, '').trim()).filter(x => names.includes(x));
  return [...new Set(list)];
};

function LabRanker({ event, saved, auth, onSaved }) {
  const labs = event.labChoices;
  const names = labs.map(l => l.name);
  const byName = Object.fromEntries(labs.map(l => [l.name, l]));
  const fromSaved = savedRanking(saved, names);
  const [ranking, setRanking] = useState(fromSaved);
  const [open, setOpen] = useState(fromSaved.length !== names.length);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null);
  const closesAt = deadlineAt(event.preferenceDeadline);
  const closed = !!closesAt && Date.now() > closesAt.getTime();
  const done = fromSaved.length === names.length;
  const changed = ranking.join('|') !== fromSaved.join('|');
  const left = labs.filter(l => !ranking.includes(l.name));
  const move = (i, d) => setRanking(r => { const n = [...r]; const j = i + d; if (j < 0 || j >= n.length) return r; [n[i], n[j]] = [n[j], n[i]]; return n; });
  const when = closesAt?.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
  // Students see the lab and its professor only; floors and rooms stay with the organisers.
  const prof = l => (l?.pi ? `Prof. ${l.pi.replace(/^prof\.?\s*/i, '')}` : '');

  const save = async () => {
    setBusy(true); setNote(null);
    try {
      const { data } = await api.post('/portal/events/lab-preferences', { eventId: event.id, ranking }, auth);
      onSaved(data.eventAnswers);
      setOpen(false);
      setNote({ ok: true, text: 'Saved. You can change it until preferences close.' });
    } catch (err) {
      setNote({ ok: false, text: err.response?.data?.message || 'Could not save. Check your internet connection and try again.' });
    } finally { setBusy(false); }
  };

  // Saved (or closed): a short summary; the full list opens on request.
  if (!open && (done || closed)) {
    return (
      <section className="gv-labrank is-short" aria-label="Lab preferences">
        <header>
          <b>{closed ? 'Lab preferences are closed' : 'Lab preferences saved'}</b>
          {!closed && when && <small>You can change them until {when}.</small>}
        </header>
        {fromSaved.length > 0 && <p className="gv-labrank-warn">Not guaranteed: labs have limited space, so you may be given labs lower down your list.</p>}
        {fromSaved.length > 0 && <p className="gv-labrank-top">Your top 4: {fromSaved.slice(0, 4).map((n, i) => <span key={n}><em>{i + 1}</em>{n}</span>)}</p>}
        {!fromSaved.length && closed && <p className="gv-labrank-top">You did not rank the labs.</p>}
        {fromSaved.length > 0 && <button type="button" className="gv-labrank-reset" onClick={() => setOpen(true)}>{closed ? 'See my full ranking' : 'See or change my ranking'}</button>}
        {note && <p className={`gv-event-note${note.ok ? ' ok' : ''}`} role="status">{note.text}</p>}
      </section>
    );
  }

  return (
    <section className="gv-labrank" aria-label="Lab preferences">
      <header>
        <b>{closed ? 'Your lab preferences' : 'Rank the labs you want to visit'}</b>
        <small>{closed ? 'Preferences are closed.' : `Tap labs in order of preference. You will visit 4 labs.${when ? ` Closes ${when}.` : ''}`}</small>
      </header>
      <p className="gv-labrank-warn">Your top 4 are not guaranteed. Labs have limited space, so you may be given labs lower down your list.</p>
      <ol className="gv-labrank-list">
        {ranking.map((name, i) => (
          <li key={name} className="is-ranked">
            <span className="gv-labrank-n">{i + 1}</span>
            <span className="gv-labrank-lab"><b>{name}</b></span>
            {!closed && (
              <span className="gv-labrank-tools">
                <button type="button" aria-label={`Move ${name} up`} disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
                <button type="button" className="gv-labrank-down" aria-label={`Move ${name} down`} disabled={i === ranking.length - 1} onClick={() => move(i, 1)}>↓</button>
                <button type="button" aria-label={`Remove ${name}`} onClick={() => setRanking(r => r.filter(x => x !== name))}>✕</button>
              </span>
            )}
          </li>
        ))}
        {!closed && left.length > 0 && <li className="gv-labrank-sep" aria-hidden="true">{ranking.length ? `Tap your next choice · ${left.length} left` : `Tap the lab you want most first · ${left.length} labs`}</li>}
        {!closed && left.map(l => (
          <li key={l.name} className="is-left">
            <button type="button" onClick={() => setRanking(r => [...r, l.name])}>
              <span className="gv-labrank-n">+</span>
              <span className="gv-labrank-lab"><b>{l.name}</b>{prof(l) && <small>{prof(l)}</small>}</span>
            </button>
          </li>
        ))}
      </ol>
      <div className="gv-labrank-acts">
        {!closed && (
          <button type="button" className="gv-labrank-save" disabled={busy || ranking.length !== names.length || !changed} onClick={save}>
            {busy ? 'Saving…' : ranking.length !== names.length ? `Rank all ${names.length} to save` : changed ? 'Save my ranking' : 'Saved'}
          </button>
        )}
        {!closed && ranking.length > 0 && <button type="button" className="gv-labrank-reset" disabled={busy} onClick={() => setRanking([])}>Start again</button>}
        {(done || closed) && <button type="button" className="gv-labrank-reset" disabled={busy} onClick={() => { setRanking(fromSaved); setOpen(false); }}>{changed ? 'Cancel changes' : 'Close'}</button>}
      </div>
      {note && <p className={`gv-event-note${note.ok ? ' ok' : ''}`} role={note.ok ? 'status' : 'alert'}>{note.text}</p>}
    </section>
  );
}

function Portal({ onClose }) {
  const selectedEventId = new URLSearchParams(window.location.search).get('event');
  const [config, setConfig] = useState(null);
  const [user, setUser] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // Login screen: the ID card shows the login ID as it's typed; the scanner reads it on "Scan & enter"
  const [cardId, setCardId] = useState('');
  const [scan, setScan] = useState('idle'); // idle | scanning | granted | denied
  const [doors, setDoors] = useState(null);
  const [leaving, setLeaving] = useState(false); // "Register now": the admission form slides onto the desk before the registration page opens // after a good scan the lab doors close over the login, then open onto the dashboard
  const [changingEvent, setChangingEvent] = useState(false);
  const [editingDetails, setEditingDetails] = useState(false);
  const [detailsMsg, setDetailsMsg] = useState(null);
  // Login screen mode: 'login', 'forgot' (ask for a reset email) or 'reset' (set a new password from the emailed link).
  const [resetToken] = useState(() => { try { return sessionStorage.getItem('gv_reset_token') || ''; } catch { return ''; } });
  const [authMode, setAuthMode] = useState(() => (resetToken ? 'reset' : 'login'));
  const [notice, setNotice] = useState('');
  // Per-event choice of individual or team entry: { [eventId]: { mode, teamName } }
  const [eventForms, setEventForms] = useState({});
  // Message shown right under an event row: why a registration didn't go through, or what happened.
  const [eventNotes, setEventNotes] = useState({});
  // First time a participant sees their dashboard in this browser: a short spotlight tour of it.
  const tourTried = useRef(false);
  useEffect(() => {
    if (!user || !config || doors || tourTried.current || dashTourDone()) return undefined;
    tourTried.current = true;
    const t = setTimeout(() => { if (document.querySelector('.gv-dash .gv-badge')) startDashTour(String(user.name || '').trim().split(/\s+/)[0]); }, 1200);
    return () => clearTimeout(t);
  }, [user, config, doors]);
  const noteEvent = (eventId, text, ok = false) => setEventNotes(notes => ({ ...notes, [eventId]: text ? { text, ok } : null }));
  const setEventForm = (eventId, patch) => {
    setEventForms(forms => ({ ...forms, [eventId]: { ...forms[eventId], ...patch } }));
    noteEvent(eventId, '');
  };

  // Event posters (from the website's event list) for the event tiles.
  const [eventPics, setEventPics] = useState({});
  const [eventDescs, setEventDescs] = useState({}); // short description, shown on events that take an application
  useEffect(() => {
    api.get('/content').then(r => {
      setEventDescs(Object.fromEntries((r.data?.events?.items || []).flatMap(e => {
        const d = String(e.desc || '').trim();
        return d ? [[e.portalId || e.name, d], [e.name, d]] : [];
      })));
      const pic = url => String(url || '').replace('/image/upload/', '/image/upload/c_fill,g_auto,w_240,h_240,q_auto,f_auto/');
      setEventPics(Object.fromEntries((r.data?.events?.items || []).flatMap(e => {
        const url = e.poster || e.img;
        return url ? [[e.portalId || e.name, pic(url)], [e.name, pic(url)]] : [];
      })));
    }).catch(() => {});
  }, []);

  useEffect(() => {
    api.get('/portal/config')
      .then(r => setConfig(r.data))
      .catch(e => setError(e.response?.data?.message || 'Could not load registration settings.'));

    if (token()) {
      api.get('/portal/me', {
        headers: { Authorization: `Bearer ${token()}` }
      })
        .then(r => setUser(r.data.user))
        .catch(() => localStorage.removeItem('gv_participant_token'));
    }
  }, []);

  // After payment, point the participant to event registration.
  const showEventsAfterPayment = () => {
    setError('Payment received. You can now register for events below.');
    setTimeout(() => document.getElementById('participant-events')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 300);
  };

  useEffect(() => {
    if (user?.paymentStatus !== 'paid') return;
    try {
      if (sessionStorage.getItem('gv_after_payment')) {
        sessionStorage.removeItem('gv_after_payment');
        showEventsAfterPayment();
      }
    } catch {
      // sessionStorage unavailable
    }
  }, [user?.paymentStatus]);

  const selectedEvent = config?.events.find(event => event.id === selectedEventId);
  const registrationUrl = new URL(REGISTRATION_URL, window.location.origin);
  if (selectedEvent) registrationUrl.searchParams.set('event', selectedEvent.id);
  const goRegister = e => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    e.preventDefault();
    setLeaving(true);
    try { sessionStorage.setItem('gvPortalLeave', String(Date.now())); } catch { /* storage blocked */ }
    setTimeout(() => window.location.assign(registrationUrl.href), 2100);
  };
  // Back button from the registration page: the admission form plays its exit backwards and leaves the desk
  useEffect(() => {
    const takeLeave = () => { try { const t = Number(sessionStorage.getItem('gvPortalLeave')); sessionStorage.removeItem('gvPortalLeave'); return t && Date.now() - t < 6 * 3600e3; } catch { return false; } };
    const nav = performance.getEntriesByType?.('navigation')[0];
    if (nav?.type === 'back_forward' && takeLeave()) setLeaving('back');
    const onShow = ev => { if (ev.persisted && takeLeave()) { setLeaving(false); requestAnimationFrame(() => setLeaving('back')); } };
    window.addEventListener('pageshow', onShow);
    return () => window.removeEventListener('pageshow', onShow);
  }, []);
  useEffect(() => {
    if (leaving !== 'back') return undefined;
    const el = document.querySelector('.gv-leave');
    if (!el?.getAnimations) { setLeaving(false); return undefined; }
    const anims = el.getAnimations({ subtree: true });
    const endOf = a => { const t = Number(a.effect?.getComputedTiming().endTime); return Number.isFinite(t) ? t : 0; };
    const total = Math.max(0, ...anims.map(endOf));
    anims.forEach(a => { try { a.effect.updateTiming({ fill: /both|backwards/.test(a.effect.getTiming().fill) ? 'both' : 'forwards' }); a.pause(); a.playbackRate = -1.35; a.play(); a.currentTime = total; } catch { /* skip */ } });
    const t = setTimeout(() => setLeaving(false), total / 1.35 + 60);
    return () => clearTimeout(t);
  }, [leaving]);

  const forgot = async e => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const f = new FormData(e.currentTarget);
      const r = await api.post('/portal/password/forgot', { identifier: f.get('identifier') });
      setNotice(r.data.message);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not send the reset email. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const resetPassword = async e => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const next = String(f.get('newPassword') || '');
    if (next.length < 10) { setError('New password must contain at least 10 characters.'); return; }
    if (next !== f.get('confirmPassword')) { setError('The two passwords do not match.'); return; }
    setBusy(true);
    setError('');
    try {
      const r = await api.post('/portal/password/reset', { token: resetToken, newPassword: next });
      try { sessionStorage.removeItem('gv_reset_token'); } catch { /* ignore */ }
      localStorage.setItem('gv_participant_token', r.data.token);
      setUser(r.data.user);
      setError('Your password has been changed and you are logged in.');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not reset the password.');
    } finally {
      setBusy(false);
    }
  };

  const login = async e => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setScan('scanning');
    const started = Date.now();
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    try {
      const f = new FormData(e.currentTarget);
      const r = await api.post('/portal/login', {
        loginId: f.get('loginId'),
        password: f.get('password')
      });
      localStorage.setItem('gv_participant_token', r.data.token);
      // let the scan finish and show "Access granted" for a moment before the dashboard opens
      const open = () => { setUser(r.data.user); setScan('idle'); setBusy(false); };
      if (reduced) { open(); return; }
      setTimeout(() => {
        setScan('granted');
        setTimeout(() => {
          setDoors('closing');
          setTimeout(() => { open(); setDoors('opening'); setTimeout(() => setDoors(null), 900); }, 420);
        }, 650);
      }, Math.max(0, 900 - (Date.now() - started)));
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed.');
      setScan('denied');
      setTimeout(() => setScan(s => (s === 'denied' ? 'idle' : s)), 1600);
      setBusy(false);
    }
  };

  const auth = {
    headers: { Authorization: `Bearer ${token()}` }
  };

  const saveDetails = async e => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    if (form.get('collegeId').size > 2 * 1024 * 1024) {
      setError('College ID Card must be 2 MB or smaller.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const response = await api.post('/portal/payment/details', form, auth);
      setUser(response.data.user);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save payment details.');
    } finally {
      setBusy(false);
    }
  };

  const updateDetails = async e => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const file = form.get('collegeId');
    if (file && !file.size) form.delete('collegeId');
    if (file && file.size > 2 * 1024 * 1024) {
      setDetailsMsg({ ok: false, text: 'College ID Card must be 2 MB or smaller.' });
      return;
    }
    const answer = form.get('accommodationRequested');
    if (answer && (answer === 'yes') === Boolean(user.accommodationRequested) && user.paymentDetailsComplete) form.delete('accommodationRequested');
    if (!form.has('accommodationRequested') && !form.has('collegeId')) {
      setDetailsMsg({ ok: false, text: 'Change your accommodation answer or choose a new ID card file.' });
      return;
    }
    if (form.get('accommodationRequested') === 'no' && !window.confirm(config.accommodationClosed
      ? 'Withdraw your accommodation request? Accommodation requests are closed, so you will not be able to ask again.'
      : 'Withdraw your accommodation request? If rooms are full, your place may go to a student on the waitlist.')) return;
    setBusy(true);
    setDetailsMsg(null);
    try {
      const response = await api.post('/portal/me/details', form, auth);
      setUser(response.data.user);
      setEditingDetails(false);
      setDetailsMsg({ ok: true, text: response.data.message || 'Your details were updated.' });
    } catch (err) {
      setDetailsMsg({ ok: false, text: err.response?.data?.message || 'Could not update your details.' });
    } finally {
      setBusy(false);
    }
  };

  const pay = async () => {
    setBusy(true);
    setError('');
    try {
      const order = await api.post('/portal/payment/order', {}, auth);

      if (!window.Razorpay) {
        await new Promise((resolve, reject) => {
          const script = document.createElement('script');
          script.src = 'https://checkout.razorpay.com/v1/checkout.js';
          script.onload = resolve;
          script.onerror = reject;
          document.body.appendChild(script);
        });
      }

      const checkout = new window.Razorpay({
        key: order.data.keyId,
        amount: order.data.amount,
        currency: order.data.currency,
        name: 'Genvision 2027',
        description: 'Event registration',
        order_id: order.data.orderId,
        prefill: { name: user.name, email: user.email, contact: user.phone },
        theme: { color: '#2457d6' },
        handler: async response => {
          try {
            await api.post('/portal/payment/verify', response, auth);
            const me = await api.get('/portal/me', auth);
            setUser(me.data.user);
            showEventsAfterPayment();
          } catch (err) {
            setError(err.response?.data?.message || 'Payment verification failed. Contact the event team.');
          }
        }
      });

      checkout.on('payment.failed', result => {
        setError(result.error?.description || 'Payment failed. You can retry from your dashboard.');
      });
      checkout.open();
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to start payment.');
    } finally {
      setBusy(false);
    }
  };

  const answerRequest = async (eventId, participantId, action) => {
    setChangingEvent(true);
    noteEvent(eventId, '');
    try {
      const response = await api.post('/portal/events/team-requests', { eventId, participantId, action }, auth);
      setUser(current => current ? { ...current, events: response.data.events, eventTeams: response.data.eventTeams || [] } : current);
      noteEvent(eventId, action === 'approve' ? 'Request accepted. They are now in your team.' : 'Request declined.', true);
    } catch (err) {
      noteEvent(eventId, err.response?.data?.message || (err.response ? 'Could not update the join request.' : 'Could not reach the server. Check your internet connection and try again.'));
    } finally {
      setChangingEvent(false);
    }
  };

  const updateEvent = async (eventId, unregister, details = {}) => {
    if (!unregister && user.paymentStatus !== 'paid') {
      noteEvent(eventId, user.paymentStatus === 'created'
        ? 'Your registration payment is still pending. Complete it in Payment Status above, then register for events.'
        : 'Pay the registration fee in Payment Status above before registering for events.');
      return;
    }
    if (!unregister && details.mode && details.mode !== 'individual' && !details.teamName) {
      noteEvent(eventId, details.mode === 'create' ? 'Enter a name for your new team.' : 'Enter the name of the team you want to join, exactly as its creator spelled it.');
      return;
    }
    const questions = config.events.find(event => event.id === eventId)?.questionnaire || [];
    if (!unregister && questions.length && details.mode !== 'join') {
      const missing = questions.find((q, i) => q.required && !String(details.answers?.[i] || '').trim());
      if (missing) {
        noteEvent(eventId, `Please answer "${missing.question}".`);
        return;
      }
    }
    const hasLabPrefs = user.eventAnswers?.find(e => e.eventId === eventId)?.answers?.some(a => a.question === LAB_PREFS_QUESTION);
    if (unregister && hasLabPrefs && !questions.length && !window.confirm('Unregistering also removes your lab preferences. Continue?')) return;
    if (unregister && questions.length && !window.confirm('Unregistering also removes the answers you submitted for this event. Continue?')) return;
    setChangingEvent(true);
    noteEvent(eventId, '');
    try {
      const response = unregister
        ? await api.delete('/portal/events/register', { ...auth, data: { eventId } })
        : await api.post('/portal/events/register', { eventId, ...details }, auth);
      setUser(current => current ? { ...current, events: response.data.events, eventTeams: response.data.eventTeams || [], ...(response.data.eventAnswers && { eventAnswers: response.data.eventAnswers }) } : current);
      noteEvent(eventId, unregister ? 'Done.' : details.mode === 'create'
        ? `Team created. Ask your teammates to choose "Join a team" and enter "${details.teamName}".`
        : details.mode === 'join' ? 'Request sent. You will be registered once the team creator accepts it.' : 'Registered.', true);
    } catch (err) {
      noteEvent(eventId, err.response?.data?.message || (err.response ? 'Could not update event registration. Please try again.' : 'Could not reach the server. Check your internet connection and try again.'));
    } finally {
      setChangingEvent(false);
    }
  };

  const logout = () => {
    localStorage.removeItem('gv_participant_token');
    setUser(null);
  };

  // Extra room (₹650 + charges): pay to confirm a room, or say no.
  const [roomMsg, setRoomMsg] = useState(null);
  const payExtraRoom = async () => {
    setBusy(true); setRoomMsg(null);
    try {
      const order = await api.post('/portal/accommodation/extra-room/order', {}, auth);
      if (!window.Razorpay) {
        await new Promise((resolve, reject) => {
          const script = document.createElement('script');
          script.src = 'https://checkout.razorpay.com/v1/checkout.js';
          script.onload = resolve; script.onerror = reject;
          document.body.appendChild(script);
        });
      }
      const checkout = new window.Razorpay({
        key: order.data.keyId, amount: order.data.amount, currency: order.data.currency,
        name: 'Genvision 2027', description: 'Accommodation (extra room)', order_id: order.data.orderId,
        prefill: { name: user.name, email: user.email, contact: user.phone }, theme: { color: '#2457d6' },
        handler: async response => {
          try {
            const { data } = await api.post('/portal/accommodation/extra-room/verify', response, auth);
            setUser(data.user);
            setRoomMsg({ ok: true, text: 'Payment received. Your room is confirmed.' });
          } catch (err) {
            setRoomMsg({ ok: false, text: err.response?.data?.message || 'We could not confirm the payment. Refresh the page, or contact the event team.' });
          }
        }
      });
      checkout.on('payment.failed', result => setRoomMsg({ ok: false, text: result.error?.description || 'Payment failed. You can try again.' }));
      checkout.open();
    } catch (err) {
      if (err.response?.data?.user) setUser(err.response.data.user);
      setRoomMsg({ ok: !!err.response?.data?.user, text: err.response?.data?.message || 'Could not start the payment. Please try again.' });
    } finally {
      setBusy(false);
    }
  };
  const declineExtraRoom = async () => {
    if (!window.confirm("Give up your accommodation request? You won't get a room from Genvision, and this can't be undone.")) return;
    setBusy(true); setRoomMsg(null);
    try {
      const { data } = await api.post('/portal/accommodation/extra-room/decline', {}, auth);
      setUser(data.user);
    } catch (err) {
      setRoomMsg({ ok: false, text: err.response?.data?.message || 'Could not save your choice. Please try again.' });
    } finally {
      setBusy(false);
    }
  };
  const downloadRoomReceipt = async () => {
    try {
      const r = await api.get('/portal/receipt/room', { ...auth, responseType: 'blob' });
      const url = URL.createObjectURL(r.data);
      const a = document.createElement('a');
      a.href = url; a.download = `${user.extraRoom?.receiptNumber || 'Genvision-room-receipt'}.pdf`; a.click();
      URL.revokeObjectURL(url);
    } catch {
      setRoomMsg({ ok: false, text: 'The room receipt is not available yet.' });
    }
  };

  const downloadReceipt = async () => {
    try {
      const r = await api.get('/portal/receipt', { ...auth, responseType: 'blob' });
      const url = URL.createObjectURL(r.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${user.receiptNumber || 'Genvision-receipt'}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setError('Receipt is not available yet.');
    }
  };

  return (
    <main className={`gv-portal gv-portal-page${user ? '' : ' gv-portal-login'}`}>
        {leaving && (
          <div className={`gv-leave${leaving === 'back' ? ' is-back' : ''}`} aria-hidden="true">
            <div className="gv-leave-board">
              <i className="clip" />
              <div className="sheet">
                <div className="lh"><i className="logo" /><div><small>Indian Institute of Technology Bombay · BSBE</small><strong>Participant admission form</strong><span>Genvision 2027 · 9–10 January 2027</span></div></div>
                <p className="sec">Section A · Participant details</p>
                {[1, 2, 3, 4, 5, 6].map(i => <div className="fld" key={i}><b>0{i}.</b><i />{i === 1 && <em>Your name here</em>}</div>)}
              </div>
              <i className="pen" />
            </div>
          </div>
        )}
        {doors && (
          <div className={`gv-labdoors is-${doors}`} aria-hidden="true">
            <i className="gv-labdoor l"><span>BSBE Lab</span><small>Authorised entry only</small></i>
            <i className="gv-labdoor r"><span>Genvision 2027</span><small>Participants</small></i>
            <i className="gv-labdoor-light" />
          </div>
        )}
        <header>
          <div>
            <small>Genvision 2027 · IIT Bombay</small>
            <h2>Participant portal</h2>
          </div>
          <button onClick={onClose}>Back to site</button>
        </header>

        {error && (user || !config) && <div className="gv-portal-message" role="alert">{error}</div>}

        {!config ? (
          <p>Loading registration settings…</p>
        ) : user ? (
          <div className="gv-dash">
            {(() => {
              // Delegate badge and journey line: what is done and what to do next.
              const paid = user.paymentStatus === 'paid';
              const detailsDone = paid || user.paymentDetailsComplete;
              const eventCount = (user.events || []).length;
              const room = user.accommodationStatus;
              const roomAsked = !!user.accommodationRequested;
              const go = id => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              const steps = [
                { key: 'reg', label: 'Registered', done: true },
                { key: 'details', label: 'Room choice & ID', done: detailsDone },
                { key: 'pay', label: 'Paid', done: paid },
                { key: 'events', label: 'Events chosen', done: eventCount > 0 },
                ...(roomAsked ? [{ key: 'room', label: room === 'allotted' ? 'Room allotted' : room === 'waitlisted' ? 'Room waitlist' : room === 'cancelled' ? 'No room' : 'Room', done: ['allotted', 'cancelled'].includes(room) }] : []),
                { key: 'go', label: 'See you on 9 Jan', done: false, last: true }
              ];
              const next = steps.find(step => !step.done && !step.last);
              const nextText = !next ? { text: "You're all set. See you on 9 January at Convocation Hall, IIT Bombay!", link: ['Open the schedule', '/schedule'] }
                : next.key === 'details' ? { text: 'Choose whether you need accommodation and upload your college ID, then continue to payment.', go: ['Continue', 'participant-payment'] }
                : next.key === 'pay' ? { text: config.paymentsPaused ? `Payments are paused right now. ${config.paymentsPausedMessage || ''}` : `Pay ₹${config.fee} to confirm your place and unlock event sign-ups.`, go: config.paymentsPaused ? null : ['Go to payment', 'participant-payment'] }
                : next.key === 'events' ? { text: 'Pick the events you want to take part in. Seats are limited, so sign up soon.', go: ['Choose events', 'participant-events'] }
                : { text: room === 'waitlisted' ? "You're on the accommodation waitlist. We'll email you if a room becomes available." : "Your accommodation request is being reviewed. We'll update it here.", go: ['View accommodation', 'participant-room'] };
              const initials = String(user.name || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
              const stamps = [
                paid ? ['Paid', 'ok'] : user.paymentStatus === 'created' ? ['Payment pending', 'warn'] : ['Not paid', 'warn'],
                ...(roomAsked ? [room === 'allotted' ? ['Room allotted', 'ok'] : room === 'waitlisted' ? ['Room waitlist', 'warn'] : room === 'cancelled' ? ['No room', 'muted'] : ['Room requested', 'muted']] : []),
                ...(eventCount ? [[`${eventCount} ${eventCount === 1 ? 'event' : 'events'}`, 'ok']] : [])
              ];
              return (
                <section className="gv-dash-top">
                  <div className="gv-badge" aria-label="Your delegate badge">
                    <span className="gv-badge-clip" aria-hidden="true" />
                    <div className="gv-badge-head"><b>GENVISION 2027</b><span>Delegate</span></div>
                    <div className="gv-badge-body">
                      <span className="gv-badge-avatar" aria-hidden="true">{initials}</span>
                      <h3>{user.name}</h3>
                      <p className="gv-badge-inst">{[user.institute, user.degree].filter(Boolean).join(' · ')}</p>
                      <p className="gv-badge-id"><small>Login ID</small><strong>{user.registrationId}</strong></p>
                      <div className="gv-badge-stamps">{stamps.map(([text, tone]) => <span key={text} className={`gv-stamp ${tone}`}>{text}</span>)}</div>
                    </div>
                    <div className="gv-badge-foot"><span>9–10 January 2027</span><span>IIT Bombay</span></div>
                  </div>
                  <div className="gv-journey">
                    <div className="gv-journey-head">
                      <h3>Hi {String(user.name || '').trim().split(/\s+/)[0]}, here's your journey</h3>
                      <button type="button" className="gv-dash-tour" onClick={() => startDashTour(String(user.name || '').trim().split(/\s+/)[0])}>Take the tour</button>
                      <button type="button" className="gv-dash-logout" onClick={logout}>Log out</button>
                    </div>
                    <ol className="gv-journey-line">
                      {steps.map(step => (
                        <li key={step.key} className={`${step.done ? 'is-done' : ''}${next && step.key === next.key ? ' is-next' : ''}${step.last ? ' is-last' : ''}${!next && step.last ? ' is-next' : ''}`}>
                          <i aria-hidden="true" />
                          <span>{step.label}</span>
                          <em className="gv-sr">{step.done ? '(done)' : next && step.key === next.key ? '(next step)' : ''}</em>
                        </li>
                      ))}
                    </ol>
                    <div className="gv-journey-next">
                      <small>{next ? 'Next step' : 'All done'}</small>
                      <p>{nextText.text}</p>
                      {nextText.go && <button type="button" className="gv-portal-primary" onClick={() => go(nextText.go[1])}>{nextText.go[0]}</button>}
                      {nextText.link && <a className="gv-portal-primary" href={nextText.link[1]}>{nextText.link[0]}</a>}
                    </div>
                  </div>
                </section>
              );
            })()}

            <div className="gv-portal-grid">
              <article id="participant-payment" className={`gv-card-pay ${user.paymentStatus === 'paid' ? 'is-paid' : 'is-due'}`}>
                <small>PAYMENT STATUS</small>
                <b>{user.paymentStatus === 'created' ? 'PAYMENT PENDING' : user.paymentStatus?.toUpperCase()}{user.paymentMethod === 'cash' ? ' (CASH CONFIRMED)' : ''}</b>
                <p>Registration fee: ₹{user.paymentStatus === 'paid' ? user.amount : config.fee}
                  {user.paymentStatus !== 'paid' && config.platformCharge > 0 && (
                    <small className="gv-fee-breakdown"> (₹{config.baseFee} + ₹{config.platformCharge} platform charges)</small>
                  )}
                </p>
                <p className="gv-portal-muted">The registration fee is non-refundable.</p>
                {user.paymentStatus === 'paid' ? (
                  <button className="gv-portal-primary" onClick={downloadReceipt}>
                    Download receipt (PDF)
                  </button>
                ) : (
                  user.paymentDetailsComplete ? (<>
                    {user.accommodationStatus === 'awaiting_payment' && config.accommodationFull?.[String(user.gender || '').trim().toLowerCase()] && (
                      <p className="gv-payment-notice" role="status">{user.extraRoomAfterFee ? <><strong>The free rooms are full.</strong> After paying this fee, you can confirm a room for ₹{user.extraRoomAfterFee.fee} in the Accommodation section, by {new Date(user.extraRoomAfterFee.deadline).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' })}.</> : <><strong>Accommodation is currently full.</strong> If you pay now, your accommodation request will be put on the waitlist. Accommodation is not guaranteed for waitlisted students.</>}</p>
                    )}
                    {config.paymentsPaused ? (
                      <p className="gv-payment-notice" role="status"><strong>Payments are paused.</strong> {config.paymentsPausedMessage}</p>
                    ) : (
                    <button className="gv-portal-primary" disabled={busy} onClick={pay}>
                      {busy ? 'Please wait…' : `Pay ₹${config.fee} with Razorpay`}
                    </button>
                    )}
                  </>) : (
                    <form className="gv-portal-form" onSubmit={saveDetails}>
                      {isSchoolStudent(user) ? <>
                        <input type="hidden" name="accommodationRequested" value="no" />
                        <p className="gv-portal-muted">Accommodation is not available for Class 11 and Class 12 students.</p>
                      </> : config.accommodationClosed ? <>
                        <input type="hidden" name="accommodationRequested" value="no" />
                        <p className="gv-payment-notice" role="status"><strong>Accommodation requests are closed.</strong> {config.accommodationClosedMessage}</p>
                      </> : <>
                      <label>Accommodation (only for outstation students, subject to availability)
                        <select name="accommodationRequested" required>
                          <option value="">Select Yes or No</option>
                          <option value="yes">Yes, I'm an outstation student and need accommodation</option><option value="no">No</option>
                        </select>
                      </label>
                      <p className="gv-portal-muted">Accommodation is offered only to outstation students (studying outside Mumbai), subject to availability.</p>
                      {config.accommodationFull?.[String(user.gender || '').trim().toLowerCase()] && (
                        <p className="gv-payment-notice" role="status"><strong>Accommodation is currently full.</strong> If you choose Yes, you'll be put on the waitlist and we'll email you if a room becomes available. Accommodation is not guaranteed for waitlisted students.</p>
                      )}
                      </>}
                      <label>College ID Card
                        <input name="collegeId" type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" required />
                        <small>PDF, JPG, PNG or WebP, up to 2 MB.</small>
                      </label>
                      <button className="gv-portal-primary" disabled={busy}>Continue to payment</button>
                    </form>
                  )
                )}
              </article>

              <article id="participant-room" className={`gv-card-room is-${user.accommodationRequested ? (user.accommodationStatus || 'pending') : 'none'}`}>
                <small>ACCOMMODATION</small>
                {isSchoolStudent(user) && !user.accommodationRequested ? <>
                  <b>Not available</b>
                  <p>Accommodation is not available for Class 11 and Class 12 students.</p>
                </> : <>
                {user.accommodationStatus === 'cancelled' && user.accommodationCancelReason ? <>
                  <b>Accommodation cancelled</b>
                  <p>Reason: {user.accommodationCancelReason}</p>
                </> : user.accommodationStatus === 'cancelled' ? <>
                  <b>Accommodation is full</b>
                  <p>Sorry, all rooms are taken, so we couldn't offer you accommodation.</p>
                </> : user.accommodationStatus === 'waitlisted' ? <>
                  <b>Waitlisted</b>
                  <p>{user.extraRoomOffer ? "The free rooms are full. You can still confirm a paid room below." : "Accommodation is currently full. You're on the waitlist, and we'll email you if a room becomes available. Accommodation is not guaranteed for waitlisted students."}</p>
                </> : <>
                <b>{user.accommodationStatus === 'awaiting_payment' || (user.accommodationRequested && user.accommodationStatus === 'pending' && user.paymentStatus !== 'paid')
                  ? 'Awaiting payment'
                  : user.accommodationStatus?.replace('_', ' ')}</b>
                <p>{user.accommodationLocation || (user.accommodationStatus === 'awaiting_payment' && config.accommodationFull?.[String(user.gender || '').trim().toLowerCase()]
                  ? (user.extraRoomAfterFee ? 'Pay the registration fee first. Details are in the box below.' : <><strong>Accommodation is currently full.</strong> If you pay now, your accommodation request will be put on the waitlist. Accommodation is not guaranteed for waitlisted students.</>)
                  : user.accommodationStatus === 'awaiting_payment'
                  ? 'Your accommodation request is considered only after you pay the registration fee. Rooms are given only to outstation students, subject to availability.'
                  : user.accommodationRequested && user.accommodationStatus === 'pending'
                  ? 'Rooms are given only to outstation students, subject to availability.' : '')}</p>
                </>}
                </>}
                {user.extraRoomAfterFee && (
                  <div className="gv-extra-room">
                    <b>Rooms now cost ₹{user.extraRoomAfterFee.fee}</b>
                    <p>Stay: <strong>8 Jan (evening) to 11 Jan (morning)</strong>.</p>
                    <p>The free rooms are full. First pay the registration fee. Then a button here will let you confirm a room by paying ₹{user.extraRoomAfterFee.base} + ₹{user.extraRoomAfterFee.charge} payment charges (non-refundable).</p>
                    <p><strong>Both payments must be done by {new Date(user.extraRoomAfterFee.deadline).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' })}.</strong> If not, you will not get a room.</p>
                  </div>
                )}
                {user.extraRoomOffer && (
                  <div className="gv-extra-room">
                    <b>Confirm a room for ₹{user.extraRoomOffer.fee}</b>
                    <p>Stay: <strong>8 Jan (evening) to 11 Jan (morning)</strong>.</p>
                    <p>The institute is charging for extra rooms, so you can confirm a room by paying ₹{user.extraRoomOffer.base} + ₹{user.extraRoomOffer.charge} payment charges. This payment is non-refundable.</p>
                    <p><strong>Pay by {new Date(user.extraRoomOffer.deadline).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' })}.</strong> If you don't pay by then, you will not get a room.</p>
                    <div className="gv-extra-room-acts">
                      <button type="button" className="gv-portal-primary" disabled={busy} onClick={payExtraRoom}>{busy ? 'Please wait…' : `Pay ₹${user.extraRoomOffer.fee} and confirm my room`}</button>
                      <button type="button" className="gv-extra-room-no" disabled={busy} onClick={declineExtraRoom}>I don't need accommodation</button>
                    </div>
                  </div>
                )}
                {user.extraRoom?.status === 'paid' && (
                  <div className="gv-extra-room is-paid">
                    <b>Room confirmed · ₹{user.extraRoom.amount} paid</b>
                    <p>Stay: 8 Jan (evening) to 11 Jan (morning).</p>
                    <p>{user.accommodationLocation ? 'Your hostel and room are shown above.' : 'Your hostel and room will be shown here once Hospitality allots them.'}</p>
                    <button type="button" className="gv-extra-room-no" onClick={downloadRoomReceipt}>Download room receipt (PDF)</button>
                  </div>
                )}
                {roomMsg && <p className={`gv-event-note${roomMsg.ok ? ' ok' : ''}`} role={roomMsg.ok ? 'status' : 'alert'}>{roomMsg.text}</p>}
                {(user.paymentStatus !== 'paid' || ['awaiting_payment', 'waitlisted', 'cancelled'].includes(user.accommodationStatus)) && (
                  <p className="gv-nearby-link"><a href="/nearby">See places to stay near IIT Bombay</a></p>
                )}
                {detailsMsg && <p className={detailsMsg.ok ? 'gv-portal-muted' : 'gv-portal-message'} role="status">{detailsMsg.text}</p>}
                {(user.paymentDetailsComplete || user.paymentStatus === 'paid') && (editingDetails ? (
                  <form className="gv-portal-form" onSubmit={updateDetails}>
                    {isSchoolStudent(user) ? (
                      <p className="gv-portal-muted">Accommodation is not available for Class 11 and Class 12 students.</p>
                    ) : ['allotted', 'cancelled'].includes(user.accommodationStatus) ? (
                      <p className="gv-portal-muted">Your accommodation has already been decided. Contact the organisers to change it.</p>
                    ) : config.accommodationClosed && !user.accommodationRequested ? (
                      <p className="gv-payment-notice" role="status"><strong>Accommodation requests are closed.</strong> {config.accommodationClosedMessage}</p>
                    ) : <>
                      <label>Accommodation (only for outstation students, subject to availability)
                        <select name="accommodationRequested" defaultValue={user.accommodationRequested ? 'yes' : 'no'}>
                          <option value="yes">Yes, I'm an outstation student and need accommodation</option><option value="no">No</option>
                        </select>
                      </label>
                      {!user.accommodationRequested && config.accommodationFull?.[String(user.gender || '').trim().toLowerCase()] && (
                        <p className="gv-payment-notice" role="status"><strong>Accommodation is currently full.</strong> If you choose Yes, you'll be put on the waitlist. Accommodation is not guaranteed for waitlisted students.</p>
                      )}
                    </>}
                    <label>{user.paymentDetailsComplete ? 'New College ID Card (optional)' : 'College ID Card'}
                      <input name="collegeId" type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" required={!user.paymentDetailsComplete} />
                      <small>{user.paymentDetailsComplete ? 'Leave empty to keep your current ID card. ' : ''}PDF, JPG, PNG or WebP, up to 2 MB.</small>
                    </label>
                    <button className="gv-portal-primary" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
                    <p className="gv-portal-switch gv-details-toggle"><button type="button" onClick={() => { setEditingDetails(false); setDetailsMsg(null); }}>Cancel</button></p>
                  </form>
                ) : (
                  <p className="gv-portal-switch gv-details-toggle"><button type="button" onClick={() => { setEditingDetails(true); setDetailsMsg(null); }}>Change accommodation request or ID card</button></p>
                ))}
              </article>

              <article id="participant-meals" className="gv-card-incl">
                <small>WHAT'S INCLUDED</small>
                <b>{user.paymentStatus === 'paid' ? 'Included' : 'Included after payment'}</b>
                <p className="gv-incl gv-incl-meal"><strong>Meals:</strong> breakfast, lunch and high tea on both event days.</p>
                <p className="gv-incl gv-incl-cert"><strong>Participation certificate:</strong> one combined certificate listing the events you take part in and any awards you win.</p>
              </article>

              <article id="participant-events">
                <small>EVENT REGISTRATIONS</small>
                {user.paymentStatus !== 'paid' && config.events.length > 0 && (
                  <p className="gv-payment-notice">Payment is required before registering for any event.</p>
                )}
                {[...(selectedEvent ? [selectedEvent, ...config.events.filter(event => event.id !== selectedEvent.id)] : config.events), ...(user.events || [])
                  .filter(id => Object.hasOwn(config.eventNames || {}, id) && !config.events.some(event => event.id === id))
                  .map(id => ({ id, name: config.eventNames?.[id] || id }))].map(event => (
                  <div className={`gv-portal-event${event.id === selectedEventId ? " gv-selected-event" : ""}${user.events?.includes(event.id) ? ' is-in' : ''}${event.full && !user.events?.includes(event.id) ? ' is-full' : ''}`} key={event.id}>
                    {(() => {
                      const registered = user.events?.includes(event.id);
                      const team = user.eventTeams?.find(entry => entry.eventId === event.id);
                      const form = eventForms[event.id] || {};
                      const max = event.maxGroupSize || 1;
                      const min = Math.min(event.minGroupSize || 1, max);
                      const teamsAllowed = max > 1;
                      // Everyone may register alone; for team-only events (min > 1) the organisers pair solo entries into teams.
                      const pairedSolo = teamsAllowed && min > 1;
                      const smallest = Math.max(2, min);
                      // When an event counts teams (not students) and is full, members can still join a team that already has a place.
                      const joinOnly = !!event.full && event.seatMode === 'entries' && teamsAllowed;
                      const mode = joinOnly ? 'join' : (form.mode || 'individual');
                      const teamName = (form.teamName || '').trim();
                      const teamSize = Number(form.teamSize) || smallest;
                      const questions = event.questionnaire || [];
                      const submitted = user.eventAnswers?.find(entry => entry.eventId === event.id);
                      const pic = eventPics[event.id] || eventPics[event.name];
                      const format = max <= 1 ? 'Individual' : min > 1 ? `Teams of ${smallest === max ? max : `${smallest}–${max}`}` : `Solo or teams up to ${max}`;
                      return <>
                        {(pic ? <img className="gv-event-thumb" src={pic} alt="" loading="lazy" /> : <span className="gv-event-thumb gv-event-thumb-empty" aria-hidden="true">{event.name.trim().charAt(0)}</span>)}
                        <span className="gv-event-name">
                          {<span className="gv-event-tags"><em>{format}</em>{registered && <em className="in">You're in</em>}{event.closed && !registered ? <em className="full">Registration closed</em> : event.full && !registered && <em className="full">Full</em>}</span>}
                          {event.name}
                          {registered
                            ? <small className="gv-event-team">{team
                              ? `Team: ${team.teamName}${team.teamSize ? ` · ${team.members ?? 1} joined` : ''}${team.role === 'leader' ? ' · created by you' : ''}`
                              : pairedSolo ? 'Registered individually · the organisers will place you in a team' : 'Registered individually'}</small>
                            : team?.status === 'pending'
                              ? <small className="gv-event-team">Request sent to join team {team.teamName} · waiting for the team creator to accept</small>
                              : <>
                                {eligibleLevels(event.eligibility) && <small className="gv-event-team">Eligibility: {event.eligibility}</small>}
                              </>}
                        </span>
                        {event.questionnaire?.length > 0 && (eventDescs[event.id] || eventDescs[event.name]) && (
                          <p className="gv-event-desc">{eventDescs[event.id] || eventDescs[event.name]}</p>
                        )}
                        {!registered && team?.status !== 'pending' && event.closed ? (
                          <p className="gv-event-note">Registration for this event is closed.</p>
                        ) : !registered && team?.status !== 'pending' && !isEligible(event.eligibility, user.degree) ? (
                          <p className="gv-event-note">Not open to you: this event is for {event.eligibility} students.</p>
                        ) : !registered && team?.status !== 'pending' && event.full && !joinOnly ? (
                          <p className="gv-event-note">This event is full. All seats have been taken.</p>
                        ) : registered || team?.status === 'pending' ? (
                          <button disabled={changingEvent} onClick={() => updateEvent(event.id, true)}>
                            {registered ? 'Unregister' : 'Cancel request'}
                          </button>
                        ) : (
                          <div className="gv-event-join">
                            {questions.length > 0 && mode !== 'join' && (
                              <div className="gv-event-questions">
                                <p>Please answer these to register for {event.name}:</p>
                                {questions.map((q, i) => {
                                  const value = form.answers?.[i] || '';
                                  const set = v => setEventForm(event.id, { answers: Object.assign([...(form.answers || [])], { [i]: v }) });
                                  const label = <>{q.question}{q.required ? <em aria-hidden="true"> *</em> : <small> (optional)</small>}</>;
                                  const limit = q.type === 'textarea' ? 10000 : q.type === 'email' ? 200 : q.type === 'number' ? 40 : 300;
                                  return (
                                    <label key={i} className="gv-event-question">
                                      <span>{label}</span>
                                      {q.type === 'textarea' ? (
                                        <textarea rows={8} maxLength={limit} required={q.required} value={value} onChange={e => set(e.target.value)} />
                                      ) : (q.type === 'select' || q.type === 'radio') && q.options?.length ? (
                                        <select required={q.required} value={value} onChange={e => set(e.target.value)}>
                                          <option value="">Choose…</option>
                                          {q.options.map(o => <option key={o} value={o}>{o}</option>)}
                                        </select>
                                      ) : (
                                        <input type={q.type === 'email' ? 'email' : q.type === 'number' ? 'number' : 'text'} maxLength={limit}
                                          required={q.required} value={value} onChange={e => set(e.target.value)} />
                                      )}
                                    </label>
                                  );
                                })}
                              </div>
                            )}
                            {joinOnly && <p className="gv-event-note">All places are taken. You can still join a team that has already registered.</p>}
                            {teamsAllowed && !joinOnly && (
                              <select aria-label={`How to join ${event.name}`} value={mode}
                                onChange={e => setEventForm(event.id, { mode: e.target.value })}>
                                <option value="individual">{pairedSolo ? 'Individual (we will team you up)' : 'Individual'}</option>
                                <option value="create">Create a team</option>
                                <option value="join">Join a team</option>
                              </select>
                            )}
                            {teamsAllowed && mode !== 'individual' && (
                              <input aria-label="Team name" maxLength={100} placeholder={mode === 'create' ? 'New team name' : 'Team name'}
                                value={form.teamName || ''} onChange={e => setEventForm(event.id, { teamName: e.target.value })} />
                            )}
                            {teamsAllowed && mode === 'create' && smallest < max && (
                              <select aria-label="Team size" value={teamSize}
                                onChange={e => setEventForm(event.id, { teamSize: Number(e.target.value) })}>
                                {Array.from({ length: max - smallest + 1 }, (_, i) => smallest + i).map(n => (
                                  <option key={n} value={n}>{n} members</option>
                                ))}
                              </select>
                            )}
                            <button
                              disabled={changingEvent}
                              onClick={() => updateEvent(event.id, false, {
                                ...(mode === 'individual' ? { mode } : { mode, teamName, ...(mode === 'create' && { teamSize }) }),
                                ...(questions.length && mode !== 'join' && { answers: questions.map((_, i) => form.answers?.[i] || '') })
                              })}
                            >
                              Register
                            </button>
                          </div>
                        )}
                        {eventNotes[event.id] && (
                          <p className={`gv-event-note${eventNotes[event.id].ok ? ' ok' : ''}`} role={eventNotes[event.id].ok ? 'status' : 'alert'}>
                            {eventNotes[event.id].text}
                          </p>
                        )}
                        {registered && event.labChoices?.length > 0 && (
                          <LabRanker event={event} saved={submitted} auth={auth}
                            onSaved={eventAnswers => setUser(current => current ? { ...current, eventAnswers } : current)} />
                        )}
                        {registered && submitted?.answers?.some(a => a.question !== LAB_PREFS_QUESTION) && (
                          <details className="gv-event-submission">
                            <summary>Your submission{submitted.submittedAt ? ` · ${new Date(submitted.submittedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}` : ''}</summary>
                            <dl>{submitted.answers.filter(a => a.question !== LAB_PREFS_QUESTION).map((a, i) => <div key={i}><dt>{a.question}</dt><dd>{a.answer || '—'}</dd></div>)}</dl>
                            <p>To change your answers, unregister and register again.</p>
                          </details>
                        )}
                        {registered && team && (team.memberNames?.length > 0 || team.requests?.length > 0) && (
                          <div className="gv-team-panel">
                            {team.memberNames?.length > 0 && <p>Members: {team.memberNames.join(', ')}</p>}
                            {team.requests?.map(request => (
                              <div className="gv-team-request" key={request.id}>
                                <span><b>{request.name}</b> ({request.registrationId}{request.institute ? `, ${request.institute}` : ''}) wants to join</span>
                                <span>
                                  <button disabled={changingEvent} onClick={() => answerRequest(event.id, request.id, 'approve')}>Accept</button>
                                  <button disabled={changingEvent} onClick={() => answerRequest(event.id, request.id, 'decline')}>Decline</button>
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </>;
                    })()}
                  </div>
                ))}
                {config.events.some(event => event.maxGroupSize > 1) && (
                  <p className="gv-portal-muted">For a team entry, one member chooses "Create a team" and sets the team size. The other members choose "Join a team" and enter the same team name, and the creator accepts their requests here.</p>
                )}
                {!config.events.length && !user.events?.length && <p>No events published yet.</p>}
              </article>
            </div>
          </div>
        ) : (
          <div className="gv-access" data-scan={scan} data-mode={authMode}>
            <div className="gv-access-card" aria-hidden="true">
              <i className="gv-access-strap" /><i className="gv-access-clip" />
              <div className="gv-access-face">
                <div className="gv-access-band"><b>Genvision 2027</b><span>Delegate</span></div>
                <div className="gv-access-photo"><svg viewBox="0 0 64 64"><circle cx="32" cy="24" r="12" /><path d="M10 60c2-14 11-21 22-21s20 7 22 21z" /></svg></div>
                <strong className="gv-access-name">{cardId ? 'Participant' : 'Your ID card'}</strong>
                <small>Login ID</small>
                <code className="gv-access-id">{cardId || '— — — — — —'}</code>
                <div className="gv-access-row"><i className="gv-access-chip" /></div>
                <div className="gv-access-foot">9–10 January 2027 · IIT Bombay</div>
              </div>
              <i className="gv-access-frame" /><i className="gv-access-beam" />
            </div>
            <div className="gv-access-panel">
              <i className="gv-access-screw s1" /><i className="gv-access-screw s2" /><i className="gv-access-screw s3" /><i className="gv-access-screw s4" />
              <div className="gv-access-head">
                <i className="gv-access-led" />
                <div>
                  <small>BSBE · Lab access</small>
                  <b role="status">{scan === 'scanning' ? 'Scanning your ID…' : scan === 'granted' ? 'Access granted' : scan === 'denied' ? 'Access denied' : authMode === 'login' ? 'Present your ID to enter' : authMode === 'forgot' ? 'Reset your access' : 'Set a new password'}</b>
                </div>
              </div>
              <div className="gv-access-screen">
            {error && <div className="gv-portal-message" role="alert">{error}</div>}
            {selectedEvent && authMode === 'login' && <p>Log in to register for <strong>{selectedEvent.name}</strong>.</p>}
            {authMode === 'reset' ? (
              <form className="gv-portal-form" onSubmit={resetPassword}>
                <p className="gv-portal-muted">Choose a new password (at least 10 characters).</p>
                <label>
                  New password
                  <input name="newPassword" type="password" minLength={10} autoComplete="new-password" required />
                </label>
                <label>
                  Confirm new password
                  <input name="confirmPassword" type="password" minLength={10} autoComplete="new-password" required />
                </label>
                <button className="gv-portal-primary" disabled={busy}>
                  {busy ? 'Saving…' : 'Set new password'}
                </button>
                <button type="button" className="gv-portal-text-btn" onClick={() => { try { sessionStorage.removeItem('gv_reset_token'); } catch { /* ignore */ } setError(''); setAuthMode('forgot'); }}>
                  Link not working? Send a new one
                </button>
              </form>
            ) : authMode === 'forgot' ? (
              <form className="gv-portal-form" onSubmit={forgot}>
                <p className="gv-portal-muted">Enter your login ID or the email you registered with. We'll email you a link to set a new password.</p>
                <label>
                  Login ID or email
                  <input name="identifier" placeholder="Your login ID or registered email" required />
                </label>
                {notice && <p className="gv-portal-message" role="status">{notice}</p>}
                <button className="gv-portal-primary" disabled={busy}>
                  {busy ? 'Sending…' : 'Email me a reset link'}
                </button>
                <button type="button" className="gv-portal-text-btn" onClick={() => { setError(''); setNotice(''); setAuthMode('login'); }}>
                  Back to log in
                </button>
              </form>
            ) : (
              <form className="gv-portal-form" onSubmit={login}>
                <label>
                  Login ID
                  <input name="loginId" placeholder="Login ID from your welcome email" required autoComplete="username" onChange={e => setCardId(e.target.value.trim().toUpperCase().slice(0, 18))} />
                </label>
                <label>
                  Password
                  <input name="password" type="password" placeholder="Your password" required autoComplete="current-password" />
                </label>
                <button className="gv-portal-primary" disabled={busy}>
                  {scan === 'scanning' ? 'Scanning…' : scan === 'granted' ? 'Opening…' : 'Scan & enter'}
                </button>
                <button type="button" className="gv-portal-text-btn" onClick={() => { setError(''); setNotice(''); setAuthMode('forgot'); }}>
                  Forgot password?
                </button>
              </form>
            )}
              </div>
              <p className="gv-portal-switch">
                New to Genvision 2027? <a className="gv-portal-register-link" href={registrationUrl.href} onClick={goRegister}>Register now</a>
              </p>
            </div>
          </div>
        )}
    </main>
  );
}

export default Portal;
