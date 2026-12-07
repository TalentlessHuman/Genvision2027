import React, { useEffect, useState } from 'react';
import api from './api';


// Class 11 and Class 12 (school) students are not offered accommodation.
const isSchoolStudent = r => /^(class|std\.?|grade)?\s*1[12](th)?$/i.test(String(r?.degree || '').trim());

const accommodationLabel = row => row.accommodationStatus === 'awaiting_payment' || (row.accommodationStatus === 'pending' && row.paymentStatus !== 'paid')
  ? 'Awaiting payment'
  : row.accommodationStatus?.replace('_', ' ');

export default function PortalAdmin() {
  const [cfg, setCfg] = useState(null);
  const [rows, setRows] = useState([]);
  const [tab, setTab] = useState('participants');
  const [search, setSearch] = useState('');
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

  const addCollege = () => setCfg(c => ({
    ...c,
    colleges: [...c.colleges, { name: 'New College', key: `college-${Date.now()}`, cap: 30, active: true }]
  }));
  const updatePayment = async (r, status, method = 'cash') => {
    if (status === 'paid' && method === 'cash' && !window.confirm(`Confirm that ₹${cfg.fee} was received in cash from ${r.name}?${r.razorpayOrderId ? ' Ask the participant to close any open online checkout.' : ''}`)) return;
    try {
      const response = await api.patch(`/portal/admin/participants/${r._id}/payment`, { status, method });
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
    let reason = '';
    if (status === 'cancelled') {
      reason = window.prompt(`Cancel accommodation for ${r.name}?\n\nReason shown to the student (optional):`, '');
      if (reason === null) return;
    }
    try {
      await api.patch(`/portal/admin/participants/${r._id}/accommodation`, { status, location, reason });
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

  const downloadCollegeId = async r => {
    try {
      const response = await api.get(`/portal/admin/participants/${r._id}/college-id`, { responseType: 'blob' });
      const url = URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = response.headers['content-disposition']?.match(/filename="([^"]+)"/)?.[1] || 'college-id';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setMsg('Could not download the College ID Card.');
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
          {[['participants', 'People & payments'], ['events', 'Event registrations'], ['accommodation', 'Room allotment'], ['settings', 'Room capacity'], ['emails', 'Email centre']].map(([key, label]) => (
            <button type="button" className={tab === key ? 'active' : ''} onClick={() => setTab(key)} key={key}>{label}</button>
          ))}
        </nav>
        <section className="portal-admin-content">
          {msg && <p className="portal-admin-msg" role="status">{msg}</p>}
          {tab === 'settings' && <>
            <h3>Registration & capacity</h3>
            <div className="portal-admin-row">
              <label>Registration fee ₹<input value={cfg.fee} disabled /></label>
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
            <p><button className="btn" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save portal settings'}</button></p>
          </>}

          {tab === 'events' && <>
            <h3>Event registrations</h3>
            <p>Publish and edit events, including each event's max group size, in the website content editor.</p>
            {cfg.events.map(({ id, name, minGroupSize = 1, maxGroupSize = 1 }) => {
              const participants = rows.filter(row => row.events?.includes(id));
              const teamOf = person => person.eventTeams?.find(entry => entry.eventId === id && entry.status !== 'pending');
              const teams = {};
              for (const person of participants) {
                const team = teamOf(person);
                if (!team) continue;
                const entry = (teams[team.teamKey] ||= { name: team.teamName, size: 0, members: [] });
                entry.size ||= team.teamSize || 0;
                if (team.role === 'leader') entry.leader = person.name;
                entry.members.push(person);
              }
              for (const person of rows) {
                const request = person.eventTeams?.find(entry => entry.eventId === id && entry.status === 'pending');
                if (request && teams[request.teamKey]) (teams[request.teamKey].pending ||= []).push(person.name);
              }
              const solo = participants.filter(person => !teamOf(person));
              const personLine = person => <p key={person._id}>
                <b>{person.name}</b> · {person.registrationId} · {person.email} · {person.phone} · {person.institute}
              </p>;
              return <details className="portal-admin-person" key={id}>
                <summary>{name} ({participants.length}) · {maxGroupSize <= 1 ? 'individual only' : minGroupSize > 1 ? `teams of ${Math.max(2, minGroupSize)}–${maxGroupSize}, solo entries to pair` : `individual or teams up to ${maxGroupSize}`}</summary>
                {Object.entries(teams).map(([key, team]) => <div key={key}>
                  <p><b>Team {team.name}</b> ({team.members.length}/{team.size || maxGroupSize}){team.leader ? ` · created by ${team.leader}` : ''}{team.size && team.members.length < team.size ? ' · incomplete' : ''}</p>
                  {team.members.map(personLine)}
                  {team.pending?.length > 0 && <p>Waiting for the creator to accept: {team.pending.join(', ')}</p>}
                </div>)}
                {solo.length > 0 && (Object.keys(teams).length > 0 || minGroupSize > 1) && <p><b>{minGroupSize > 1 && maxGroupSize > 1 ? `Individual — to be paired into teams (${solo.length})` : 'Individual'}</b></p>}
                {solo.map(personLine)}
              </details>;
            })}
          </>}

          {tab === 'participants' && <>
            <h3>Participants ({rows.length})</h3>
            <label className="admin-participant-search">Find a participant
              <input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Name, email or registration ID" />
            </label>
            <div className="portal-admin-table">
              {rows.filter(row => [row.name, row.email, row.registrationId]
                .some(value => value?.toLowerCase().includes(search.trim().toLowerCase()))).map(r => <article key={r._id}>
                <b>{r.name}</b>
                <span>{r.registrationId} · {r.institute}</span>
                <span>{r.email} · {r.phone}</span>
                <span>Payment: {r.paymentStatus}{r.paymentMethod ? ` (${r.paymentMethod})` : ''} · Accommodation: {accommodationLabel(r)}</span>
                {r.paymentStatus === 'paid' && r.paymentMethod === 'cash' ? (
                  <button type="button" onClick={() => updatePayment(r, 'unpaid')} disabled={['pending', 'allotted'].includes(r.accommodationStatus)}>Mark unpaid</button>
                ) : r.paymentStatus !== 'paid' && !r.razorpayPaymentId && !r.lateRazorpayPayments?.length ? (<>
                  {r.razorpayOrderId && <button type="button" onClick={() => updatePayment(r, 'paid', 'razorpay')}>Confirm Razorpay payment</button>}
                  <button type="button" onClick={() => updatePayment(r, 'paid')}>{r.razorpayOrderId ? 'Check Razorpay and record cash' : 'Record cash payment'}</button>
                </>) : null}
                {!!r.lateRazorpayPayments?.length && <small>Online payment after cash confirmation: {r.lateRazorpayPayments.join(', ')}</small>}
                {r.paymentStatus === 'paid' && r.paymentMethod === 'razorpay' && <small>Payment verified by Razorpay.</small>}
                {r.collegeIdMime && <button type="button" onClick={() => downloadCollegeId(r)}>Download College ID Card</button>}
                <button type="button" onClick={() => deleteParticipant(r)}>Delete participant</button>
              </article>)}
            </div>
          </>}

          {tab === 'accommodation' && <>
            <h3>Accommodation allotment</h3>
            <p>Only participants with a request or confirmed payment are shown. Payment must be confirmed before allotment.</p>
            {rows.filter(r => r.accommodationRequested || r.paymentStatus === 'paid').map(r => <article className="portal-admin-person" key={r._id}>
              <b>{r.name}</b>
              <span>{r.institute} · {accommodationLabel(r)}</span>
              <span>{r.registrationId} · Payment: {r.paymentStatus}</span>
              <button onClick={() => updateAccommodation(r, 'allotted')} disabled={r.paymentStatus !== 'paid' || isSchoolStudent(r)}>Allot hostel / room</button>
              <button onClick={() => updateAccommodation(r, 'cancelled')} disabled={!r.accommodationRequested}>Cancel</button>
              <button onClick={() => updateAccommodation(r, 'pending')} disabled={!r.accommodationRequested || r.paymentStatus !== 'paid' || isSchoolStudent(r)}>Set pending</button>
              {isSchoolStudent(r) && <small>Class 11 / 12 student — accommodation not available.</small>}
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
