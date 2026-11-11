import React, { useEffect, useState } from 'react';
import api from './api';
import './portal.css';

const token = () => localStorage.getItem('gv_participant_token');

function Portal({ onClose, onMessage }) {
  const [mode, setMode] = useState('login');
  const [config, setConfig] = useState(null);
  const [user, setUser] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [credentials, setCredentials] = useState(null);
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

  const upload = async (file, kind) => {
    const fd = new FormData();
    fd.append('file', file);
    const r = await api.post(`/portal/documents/${kind}`, fd, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
    return r.data.document;
  };

  const register = async e => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setCredentials(null);

    try {
      const fd = new FormData(e.currentTarget);
      const body = {};
      const fileKeys = new Set(
        (config.formFields || [])
          .filter(field => field.type === 'file')
          .map(field => field.key)
      );

      // Copy normal text/select/radio values. Files are uploaded separately.
      for (const [key, value] of fd.entries()) {
        if (!(value instanceof File)) body[key] = value;
      }

      // Upload only fields that the admin has configured as File fields.
      for (const kind of ['collegeId', 'governmentId']) {
        if (fileKeys.has(kind)) {
          const file = fd.get(kind);
          if (file instanceof File && file.size > 0) {
            body[`${kind}Doc`] = await upload(file, kind);
          }
        }
      }

      const coreKeys = new Set([
        'name', 'email', 'phone', 'whatsapp', 'gender',
        'studyingInMumbai', 'institute', 'collegeCategory',
        'collegeKey', 'instituteAddress', 'district',
        'degree', 'branch', 'teamName'
      ]);

      // A text-configured College ID / Government ID is a custom answer.
      // A file-configured one is represented by its uploaded document.
      for (const kind of ['collegeId', 'governmentId']) {
        if (fileKeys.has(kind)) coreKeys.add(kind);
      }

      body.customAnswers = {};
      for (const field of (config.formFields || [])) {
        if (!coreKeys.has(field.key) && fd.has(field.key)) {
          const values = fd.getAll(field.key)
            .filter(value => !(value instanceof File));
          if (values.length) {
            body.customAnswers[field.key] = values.length > 1 ? values : values[0];
          }
        }
      }

      const response = await api.post('/portal/register', body);

      setCredentials({
        loginId: response.data.registrationId,
        password: response.data.temporaryPassword
      });
      setError(response.data.message || 'Registration successful. Save your credentials.');
      setMode('login');
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed.');
    } finally {
      setBusy(false);
    }
  };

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
      setCredentials(null);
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
    setMode('login');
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

        {credentials && (
          <div className="gv-portal-message" role="status">
            <strong>Save your login credentials now.</strong>
            <p>Login ID: <strong>{credentials.loginId}</strong></p>
            <p>Temporary password: <strong>{credentials.password}</strong></p>
            <p>Your welcome email is being sent separately. Keep these credentials private.</p>
          </div>
        )}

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
                <b>{user.paymentStatus?.toUpperCase()}</b>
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
                        disabled={event.requirePayment !== false && user.paymentStatus !== 'paid'}
                        onClick={() => eventRegister(event.name)}
                      >
                        Register
                      </button>
                      {event.requirePayment === false && user.paymentStatus !== 'paid' && (
                        <small className="gv-portal-muted">Free registration</small>
                      )}
                    )}
                  </label>
                ))}
                {!config.events?.length && <p>No events published yet.</p>}
              </article>
            </div>
          </>
        ) : mode === 'register' ? (
          <>
            <p className="gv-portal-intro">
              Complete the registration form. Your login credentials will be displayed after registration and emailed to you.
            </p>
            <form className="gv-portal-form" onSubmit={register}>
              {config.formFields.map(field => (
                <label key={field.key}>
                  {field.label}
                  {field.type === 'college' ? (
                    <>
                      <select
                        name="collegeCategory"
                        required={field.required}
                        defaultValue=""
                        onChange={e => {
                          const selected = e.target.selectedOptions[0];
                          const keyInput = e.target.parentElement.querySelector('input[name=collegeKey]');
                          const nameInput = e.target.parentElement.querySelector('input[name=institute]');
                          if (keyInput) keyInput.value = selected?.dataset.key || '';
                          if (nameInput) {
                            if (e.target.value === 'other') {
                              nameInput.value = '';
                              nameInput.readOnly = false;
                              nameInput.placeholder = 'Enter your college name';
                            } else {
                              nameInput.value = selected?.textContent || '';
                              nameInput.readOnly = true;
                              nameInput.placeholder = 'College selected above';
                            }
                          }
                        }}
                      >
                        <option value="" disabled>Select college</option>
                        {config.colleges.map(college => (
                          <option value="listed" key={college.key} data-key={college.key}>
                            {college.name}
                          </option>
                        ))}
                        <option value="other">Other</option>
                      </select>
                      <input name="collegeKey" type="hidden" />
                      <input name="institute" placeholder="Enter college name if Other" required />
                    </>
                  ) : field.type === 'radio' ? (
                    <div className="gv-portal-options">
                      {(field.options || []).map(option => (
                        <label key={option}>
                          <input type="radio" name={field.key} value={option} required={field.required} />
                          {option}
                        </label>
                      ))}
                    </div>
                  ) : field.type === 'select' ? (
                    <select name={field.key} required={field.required}>
                      <option value="">Select</option>
                      {(field.options || []).map(option => <option key={option}>{option}</option>)}
                    </select>
                  ) : field.type === 'checkbox' ? (
                    <input type="checkbox" name={field.key} value="Yes" required={field.required} />
                  ) : field.type === 'file' ? (
                    <input
                      type="file"
                      name={field.key}
                      accept={field.accept || 'image/*,.pdf'}
                      required={field.required}
                    />
                  ) : field.type === 'textarea' ? (
                    <textarea name={field.key} required={field.required} />
                  ) : (
                    <input
                      name={field.key}
                      type={field.type === 'tel' ? 'tel' : field.type === 'email' ? 'email' : 'text'}
                      required={field.required}
                    />
                  )}
                </label>
              ))}

              {config.formFields.some(field => field.type === 'file') && (
                <p className="gv-portal-muted">
                  Files must be PDF or image and no larger than 1 MB each. Please do not upload unnecessary identity documents.
                </p>
              )}

              <button className="gv-portal-primary" disabled={busy}>
                {busy ? 'Submitting…' : 'Create participant account'}
              </button>
            </form>
            <p className="gv-portal-switch">
              Already registered? <button onClick={() => setMode('login')}>Log in</button>
            </p>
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
              New to Genvision 2027? <button onClick={() => { setCredentials(null); setMode('register'); }}>Register now</button>
            </p>
          </>
        )}
      </section>
    </div>
  );
}

export default Portal;
