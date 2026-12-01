import React, { useEffect, useState } from 'react';
import api from './api';

const fieldTypes = ['text', 'textarea', 'email', 'tel', 'radio', 'select', 'checkbox', 'file', 'college'];

export default function PortalAdmin() {
  const [cfg, setCfg] = useState(null);
  const [rows, setRows] = useState([]);
  const [tab, setTab] = useState('settings');
  const [msg, setMsg] = useState('');
  const [subject, setSubject] = useState('Genvision 2027 update');
  const [html, setHtml] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => api.get('/portal/admin/config')
    .then(r => setCfg(r.data))
    .catch(e => setMsg(e.response?.data?.message || 'Could not load settings.'));

  useEffect(() => {
    load();
    api.get('/portal/admin/participants')
      .then(r => setRows(r.data))
      .catch(e => setMsg(e.response?.data?.message || 'Could not load participants.'));
  }, []);

  const save = async () => {
    setBusy(true);
    try {
      await api.put('/portal/admin/config', cfg);
      setMsg('Portal settings saved.');
    } catch (e) {
      setMsg(e.response?.data?.message || 'Save failed.');
    } finally {
      setBusy(false);
    }
  };

  const patch = (i, v) => setCfg(c => ({
    ...c,
    formFields: c.formFields.map((f, j) => j === i ? { ...f, ...v } : f)
  }));
  const addCollege = () => setCfg(c => ({
    ...c,
    colleges: [...c.colleges, { name: 'New College', key: `college-${Date.now()}`, cap: 30, active: true }]
  }));
  const addField = () => setCfg(c => ({
    ...c,
    formFields: [...c.formFields, { key: `custom_${Date.now()}`, label: 'New question', type: 'text', required: false, options: [] }]
  }));
  const addEvent = () => setCfg(c => ({
    ...c,
    events: [...c.events, { name: 'New event', active: true, paymentRequired: true }]
  }));

  const updatePayment = async (r, status) => {
    if (status === 'paid' && !window.confirm(`Confirm that ₹${r.amount || 409} was received in cash from ${r.name}?`)) return;
    try {
      const response = await api.patch(`/portal/admin/participants/${r._id}/payment`, { status });
      setRows(current => current.map(x => x._id === r._id
        ? { ...x, ...response.data.participant }
        : x));
      setMsg(response.data.message || 'Payment status updated.');
    } catch (e) {
      setMsg(e.response?.data?.message || 'Payment update failed.');
    }
  };

  const updateAccommodation = async (r, status) => {
    let location = '';
    if (status === 'allotted') {
      location = window.prompt('Enter hostel name and room number:', 'Hostel 1, Room 101');
      if (!location) return;
    }
    try {
      await api.patch(`/portal/admin/participants/${r._id}/accommodation`, { status, location });
      setRows(current => current.map(x => x._id === r._id ? {
        ...x,
        accommodationRequested: status === 'allotted' ? true : x.accommodationRequested,
        accommodationStatus: status,
        accommodationLocation: status === 'allotted' ? location.trim() : ''
      } : x));
      setMsg(`Accommodation updated for ${r.name}`);
    } catch (e) {
      setMsg(e.response?.data?.message || 'Update failed.');
    }
  };

  const deleteParticipant = async r => {
    const allowed = ['unpaid', 'failed'].includes(r.paymentStatus) && !r.razorpayOrderId && !r.razorpayPaymentId;
    if (!allowed) {
      setMsg('This account cannot be deleted because payment is completed or an order is in progress.');
      return;
    }
    const confirmed = window.confirm(`Permanently delete ${r.name} (${r.registrationId})? This will remove the participant account so they can register again. This action cannot be undone.`);
    if (!confirmed) return;
    try {
      const response = await api.delete(`/portal/admin/participants/${r._id}`);
      setRows(current => current.filter(x => x._id !== r._id));
      setMsg(response.data.message || 'Participant deleted.');
    } catch (e) {
      setMsg(e.response?.data?.message || 'Could not delete participant.');
    }
  };

  const broadcast = async () => {
    setBusy(true);
    try {
      const r = await api.post('/portal/admin/broadcast', { subject, html });
      setMsg(`Email campaign: ${r.data.sent} sent, ${r.data.failed} failed.`);
    } catch (e) {
      setMsg(e.response?.data?.message || 'Email campaign failed.');
    } finally {
      setBusy(false);
    }
  };

  if (!cfg) return <div className="portal-admin"><p>{msg || 'Loading participant portal settings…'}</p></div>;

  return (
    <div className="portal-admin">
      <div className="portal-admin-layout">
        <nav className="portal-admin-tabs" aria-label="Participant administration">
          {[['settings', 'Portal settings'], ['participants', 'Participants'], ['accommodation', 'Accommodation'], ['emails', 'Email centre']].map(([key, label]) => (
            <button type="button" className={tab === key ? 'active' : ''} onClick={() => setTab(key)} key={key}>{label}</button>
          ))}
        </nav>
        <section className="portal-admin-content">
          {msg && <p className="portal-admin-msg" role="status">{msg}</p>}
          {tab === 'settings' && <>
            <h3>Registration & capacity</h3>
            <div className="portal-admin-row">
              <label>Registration fee (fixed) ₹<input value="409" disabled /></label>
              <label>Overall accommodation capacity<input type="number" min="0" value={cfg.overallAccommodationCap} onChange={e => setCfg(c => ({ ...c, overallAccommodationCap: Number(e.target.value) }))} /></label>
              <label>Other category capacity<input type="number" min="0" value={cfg.otherCap} onChange={e => setCfg(c => ({ ...c, otherCap: Number(e.target.value) }))} /></label>
            </div>
            <h3>College list & capacity</h3>
            {cfg.colleges.map((college, i) => <div className="portal-admin-row" key={college.key}>
              <label>College name<input value={college.name} onChange={e => setCfg(x => ({ ...x, colleges: x.colleges.map((v, j) => j === i ? { ...v, name: e.target.value } : v) }))} /></label>
              <label>Capacity<input type="number" value={college.cap} onChange={e => setCfg(x => ({ ...x, colleges: x.colleges.map((v, j) => j === i ? { ...v, cap: Number(e.target.value) } : v) }))} /></label>
              <label className="portal-admin-check"><input type="checkbox" checked={college.active !== false} onChange={e => setCfg(x => ({ ...x, colleges: x.colleges.map((v, j) => j === i ? { ...v, active: e.target.checked } : v) }))} /> Active</label>
              <button onClick={() => setCfg(x => ({ ...x, colleges: x.colleges.filter((_, j) => j !== i) }))}>Remove</button>
            </div>)}
            <button onClick={addCollege}>+ Add college</button>
            <h3>Registration form builder</h3>
            {cfg.formFields.map((field, i) => <div className="portal-admin-field" key={field.key}>
              <label>Question label<input value={field.label} onChange={e => patch(i, { label: e.target.value })} /></label>
              <label>Field key<input value={field.key} onChange={e => patch(i, { key: e.target.value.replace(/[^a-zA-Z0-9_]/g, '') })} /></label>
              <label>Type<select value={field.type} onChange={e => patch(i, { type: e.target.value })}>{fieldTypes.map(type => <option key={type}>{type}</option>)}</select></label>
              <label>Options (comma-separated)<input value={(field.options || []).join(', ')} onChange={e => patch(i, { options: e.target.value.split(',').map(x => x.trim()).filter(Boolean) })} /></label>
              <label className="portal-admin-check"><input type="checkbox" checked={!!field.required} onChange={e => patch(i, { required: e.target.checked })} /> Required</label>
              <button onClick={() => setCfg(c => ({ ...c, formFields: c.formFields.filter((_, j) => j !== i) }))}>Remove</button>
            </div>)}
            <button onClick={addField}>+ Add question</button>
            <p className="portal-admin-note">For radio/select questions, enter options separated by commas in the question&apos;s options property in the saved configuration. System-required fields should not be removed if the participant workflow depends on them.</p>
            <h3>Events</h3>
            {cfg.events.map((event, i) => <div className="portal-admin-row" key={i}>
              <label>Event name<input value={event.name} onChange={e => setCfg(c => ({ ...c, events: c.events.map((x, j) => j === i ? { ...x, name: e.target.value } : x) }))} /></label>
              <label className="portal-admin-check"><input type="checkbox" checked={event.active !== false} onChange={e => setCfg(c => ({ ...c, events: c.events.map((x, j) => j === i ? { ...x, active: e.target.checked } : x) }))} /> Active</label>
              <label className="portal-admin-check"><input type="checkbox" checked={event.paymentRequired !== false} onChange={e => setCfg(c => ({ ...c, events: c.events.map((x, j) => j === i ? { ...x, paymentRequired: e.target.checked } : x) }))} /> Payment required to register</label>
              <button onClick={() => setCfg(c => ({ ...c, events: c.events.filter((_, j) => j !== i) }))}>Remove</button>
            </div>)}
            <button onClick={addEvent}>+ Add event</button>
            <p><button className="btn" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save portal settings'}</button></p>
          </>}

          {tab === 'participants' && <>
            <h3>Participants ({rows.length})</h3>
            <div className="portal-admin-table">
              {rows.map(r => <article key={r._id}>
                <b>{r.name}</b>
                <span>{r.registrationId} · {r.institute}</span>
                <span>{r.email} · {r.phone}</span>
                <span>Payment: {r.paymentStatus}{r.paymentMethod ? ` (${r.paymentMethod})` : ''} · Accommodation: {r.accommodationStatus}</span>
                {r.paymentStatus === 'paid' && r.paymentMethod === 'cash' ? (
                  <button type="button" onClick={() => updatePayment(r, 'unpaid')} disabled={['pending', 'allotted'].includes(r.accommodationStatus)}>Mark unpaid</button>
                ) : r.paymentStatus !== 'paid' && r.paymentStatus !== 'created' && !r.razorpayPaymentId ? (
                  <button type="button" onClick={() => updatePayment(r, 'paid')}>Confirm cash payment</button>
                ) : null}
                {r.paymentStatus === 'created' && <small>Payment order in progress; resolve it before recording cash.</small>}
                {r.paymentStatus === 'paid' && r.paymentMethod === 'razorpay' && <small>Payment verified by Razorpay.</small>}
                <button type="button" onClick={() => deleteParticipant(r)} disabled={!['unpaid', 'failed'].includes(r.paymentStatus) || !!r.razorpayOrderId || !!r.razorpayPaymentId} title="Only unpaid accounts without an active payment order can be deleted">Delete participant</button>
                {(['paid', 'created'].includes(r.paymentStatus) || r.razorpayOrderId || r.razorpayPaymentId) && <small>Protected: payment completed or order in progress</small>}
              </article>)}
            </div>
          </>}

          {tab === 'accommodation' && <>
            <h3>Accommodation allotment</h3>
            <p>Only participants with a request or confirmed payment are shown. Payment must be confirmed before allotment.</p>
            {rows.filter(r => r.accommodationRequested || r.paymentStatus === 'paid').map(r => <article className="portal-admin-person" key={r._id}>
              <b>{r.name}</b>
              <span>{r.institute} · {r.accommodationStatus}</span>
              <span>{r.registrationId} · Payment: {r.paymentStatus}</span>
              <button onClick={() => updateAccommodation(r, 'allotted')} disabled={r.paymentStatus !== 'paid'}>Allot hostel / room</button>
              <button onClick={() => updateAccommodation(r, 'cancelled')} disabled={!r.accommodationRequested}>Cancel</button>
              <button onClick={() => updateAccommodation(r, 'pending')} disabled={!r.accommodationRequested || r.paymentStatus !== 'paid'}>Set pending</button>
              {r.accommodationLocation && <small>{r.accommodationLocation}</small>}
              {r.paymentStatus !== 'paid' && <small>Confirm payment in Participants before allotting accommodation.</small>}
            </article>)}
          </>}

          {tab === 'emails' && <>
            <h3>Participant email campaign</h3>
            <label>Subject<input value={subject} onChange={e => setSubject(e.target.value)} /></label>
            <label>Message (HTML supported)<textarea rows="8" value={html} onChange={e => setHtml(e.target.value)} /></label>
            <button className="btn" disabled={busy || !subject || !html} onClick={broadcast}>{busy ? 'Sending…' : 'Send to all registered participants'}</button>
            <p className="portal-admin-note">Emails are sent in small batches. Configure SMTP settings on Render first. Check delivery failures before retrying to avoid duplicate messages.</p>
          </>}
        </section>
      </div>
    </div>
  );
}
