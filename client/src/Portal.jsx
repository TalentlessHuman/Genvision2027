import React, { useEffect, useState } from 'react';
import api from './api';
import './portal.css';

const token = () => localStorage.getItem('gv_participant_token');
const REGISTRATION_URL = import.meta.env.VITE_REGISTRATION_URL || 'https://genvision-registration.onrender.com/';

function Portal({ onClose, onMessage }) {
  const [config, setConfig] = useState(null);
  const [user, setUser] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [accommodation, setAccommodation] = useState(false);
  const [consent, setConsent] = useState(false);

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

  const login = async e => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const f = new FormData(e.currentTarget);
      const r = await api.post('/portal/login', {
        loginId: f.get('loginId'),
        password: f.get('password')
      });
      localStorage.setItem('gv_participant_token', r.data.token);
      setUser(r.data.user);
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed.');
    } finally {
      setBusy(false);
    }
  };

  const auth = {
    headers: { Authorization: `Bearer ${token()}` }
  };

  const pay = async () => {
    setBusy(true);
    setError('');
    try {
      const order = await api.post('/portal/payment/order', {
        accommodationRequested: accommodation,
        accommodationConsent: consent
      }, auth);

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
            setError('Payment verified successfully. Your receipt is ready.');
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

  const eventRegister = async name => {
    try {
      const r = await api.post('/portal/events/register', { eventName: name }, auth);
      setUser(current => ({ ...current, events: r.data.events }));
    } catch (err) {
      setError(err.response?.data?.message || 'Could not register for event.');
    }
  };

  const logout = () => {
    localStorage.removeItem('gv_participant_token');
    setUser(null);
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
    <div
      className="gv-portal-backdrop"
      onMouseDown={e => e.target === e.currentTarget && onClose()}
    >
      <section className="gv-portal">
        <header>
          <div>
            <small>GENVISION 2027 · IIT BOMBAY</small>
            <h2>Participant portal</h2>
          </div>
          <button onClick={onClose}>×</button>
        </header>

        {error && <div className="gv-portal-message">{error}</div>}

        {!config ? (
          <p>Loading registration settings…</p>
        ) : user ? (
          <>
            <div className="gv-portal-welcome">
              <div>
                <span>WELCOME</span>
                <h3>{user.name}</h3>
                <p>{user.registrationId} · {user.institute}</p>
              </div>
              <button onClick={logout}>Log out</button>
            </div>

            <div className="gv-portal-grid">
              <article>
                <small>PAYMENT STATUS</small>
                <b>{user.paymentStatus?.toUpperCase()}{user.paymentMethod === 'cash' ? ' (CASH CONFIRMED)' : ''}</b>
                <p>Registration fee: ₹{user.amount || config.fee}</p>
                {user.paymentStatus === 'paid' ? (
                  <button className="gv-portal-primary" onClick={downloadReceipt}>
                    Download receipt (PDF)
                  </button>
                ) : (
                  <>
                    <label className="gv-portal-check">
                      <input
                        type="checkbox"
                        checked={accommodation}
                        onChange={e => setAccommodation(e.target.checked)}
                      />
                      I require accommodation
                    </label>
                    <p className="gv-portal-muted">
                      Accommodation availability: {config.overallRemaining} overall · {
                        user.collegeCategory === 'other'
                          ? config.otherRemaining
                          : (config.colleges.find(c => c.name === user.institute)?.remaining ?? 'Check with admin')
                      } in your category. Request is subject to availability and admin allotment.
                    </p>
                    <label className="gv-portal-check">
                      <input
                        type="checkbox"
                        checked={consent}
                        onChange={e => setConsent(e.target.checked)}
                        required
                        id="gv-norefund"
                      />
                      I understand accommodation is subject to availability and no refund is provided if accommodation is unavailable.
                    </label>
                    <button
                      className="gv-portal-primary"
                      disabled={busy || !consent}
                      onClick={pay}
                    >
                      {busy ? 'Please wait…' : `Pay ₹${config.fee} with Razorpay`}
                    </button>
                  </>
                )}
              </article>

              <article>
                <small>ACCOMMODATION</small>
                <b>{user.accommodationStatus?.replace('_', ' ').toUpperCase()}</b>
                <p>{user.accommodationLocation || (user.accommodationRequested ? 'Awaiting admin allotment' : 'Not requested')}</p>
              </article>

              <article>
                <small>EVENT REGISTRATIONS</small>
                {(config.events || []).map(event => (
                  <label className="gv-portal-event" key={event.name}>
                    <span>{event.name}</span>
                    {user.events?.includes(event.name) ? (
                      <b>Registered</b>
                    ) : (
                      <button
                        disabled={Boolean(event.paymentRequired !== false && user.paymentStatus !== 'paid')}
                        onClick={() => eventRegister(event.name)}
                      >
                        Register{event.paymentRequired === false ? ' (Free)' : ''}
                      </button>
                    )}
                  </label>
                ))}
                {!config.events?.length && <p>No events published yet.</p>}
              </article>
            </div>
          </>
        ) : (
          <>
            <form className="gv-portal-form" onSubmit={login}>
              <label>
                Login ID
                <input name="loginId" placeholder="BIK3531" required />
              </label>
              <label>
                Password
                <input name="password" type="password" required />
              </label>
              <button className="gv-portal-primary" disabled={busy}>
                {busy ? 'Signing in…' : 'Log in'}
              </button>
            </form>
            <p className="gv-portal-switch">
              New to Genvision 2027? <a className="gv-portal-register-link" href={REGISTRATION_URL}>Register now</a>
            </p>
          </>
        )}
      </section>
    </div>
  );
}

export default Portal;
