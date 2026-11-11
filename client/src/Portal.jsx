import React,{useEffect,useState} from 'react';
import api from './api';
import './portal.css';
const token=()=>localStorage.getItem('gv_participant_token');
function Portal({onClose,onMessage}){
 const [mode,setMode]=useState('login'),[config,setConfig]=useState(null),[user,setUser]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[accommodation,setAccommodation]=useState(false),[consent,setConsent]=useState(false);
 useEffect(()=>{api.get('/portal/config').then(r=>setConfig(r.data)).catch(e=>setError(e.response?.data?.message||'Could not load registration settings.'));if(token())api.get('/portal/me',{headers:{Authorization:`Bearer ${token()}`}}).then(r=>setUser(r.data.user)).catch(()=>localStorage.removeItem('gv_participant_token'));},[]);
 const upload=async(file,kind)=>{const fd=new FormData();fd.append('file',file);const r=await api.post(`/portal/documents/${kind}`,fd,{headers:{'Content-Type':'multipart/form-data'}});return r.data.document};
//  const register=async e=>{e.preventDefault();setBusy(true);setError('');try{const fd=new FormData(e.currentTarget),body={};for(const [k,v] of fd.entries())if(!(v instanceof File))body[k]=v;for(const kind of ['collegeId','governmentId']){const f=fd.get(kind);if(f?.size)body[kind+'Doc']=await upload(f,kind);}const coreKeys=new Set(['name','email','phone','whatsapp','gender','studyingInMumbai','collegeId','governmentId','institute','collegeCategory','collegeKey','instituteAddress','district','degree','branch','teamName']);body.customAnswers={};for(const field of config.formFields){if(!coreKeys.has(field.key)&&fd.has(field.key))body.customAnswers[field.key]=fd.getAll(field.key).length>1?fd.getAll(field.key):fd.get(field.key);}const r=await api.post('/portal/register',body);setError(`${r.data.message} Your login ID is ${r.data.registrationId}.`);setMode('login');}catch(e){setError(e.response?.data?.message||'Registration failed.')}finally{setBusy(false)}};

const register = async e => {
  e.preventDefault();
  setBusy(true);
  setError('');

  try {
    const fd = new FormData(e.currentTarget);
    const body = {};

    for (const [k, v] of fd.entries()) {
      if (!(v instanceof File)) body[k] = v;
    }

    // Upload only fields configured as File in admin
    const fileKeys = new Set(
      config.formFields
        .filter(f => f.type === 'file')
        .map(f => f.key)
    );

    for (const kind of ['collegeId', 'governmentId']) {
      if (fileKeys.has(kind)) {
        const f = fd.get(kind);
        if (f instanceof File && f.size) {
          body[kind + 'Doc'] = await upload(f, kind);
        }
      }
    }

    const coreKeys = new Set([
      'name', 'email', 'phone', 'whatsapp', 'gender',
      'studyingInMumbai', 'institute', 'collegeCategory',
      'collegeKey', 'instituteAddress', 'district',
      'degree', 'branch', 'teamName'
    ]);

    // Document fields are core only when configured as File
    for (const kind of ['collegeId', 'governmentId']) {
      if (fileKeys.has(kind)) coreKeys.add(kind);
    }

    body.customAnswers = {};

    for (const field of config.formFields) {
      if (!coreKeys.has(field.key) && fd.has(field.key)) {
        const values = fd.getAll(field.key)
          .filter(v => !(v instanceof File));

        if (values.length) {
          body.customAnswers[field.key] =
            values.length > 1 ? values : values[0];
        }
      }
    }

    const r = await api.post('/portal/register', body);

    setError(
      `${r.data.message} Your login ID is ${r.data.registrationId}.`
    );
    setMode('login');

  } catch (e) {
    setError(e.response?.data?.message || 'Registration failed.');
  } finally {
    setBusy(false);
  }
};
 
const login=async e=>{e.preventDefault();setBusy(true);setError('');try{const f=new FormData(e.currentTarget),r=await api.post('/portal/login',{loginId:f.get('loginId'),password:f.get('password')});localStorage.setItem('gv_participant_token',r.data.token);setUser(r.data.user);}catch(e){setError(e.response?.data?.message||'Login failed.')}finally{setBusy(false)}};
 const auth={headers:{Authorization:`Bearer ${token()}`}};
 const pay=async()=>{setBusy(true);setError('');try{const order=await api.post('/portal/payment/order',{accommodationRequested:accommodation,accommodationConsent:consent},auth);if(!window.Razorpay){await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='https://checkout.razorpay.com/v1/checkout.js';s.onload=resolve;s.onerror=reject;document.body.appendChild(s)});}const checkout=new window.Razorpay({key:order.data.keyId,amount:order.data.amount,currency:order.data.currency,name:'Genvision 2027',description:'Event registration',order_id:order.data.orderId,prefill:{name:user.name,email:user.email,contact:user.phone},theme:{color:'#2457d6'},handler:async response=>{try{await api.post('/portal/payment/verify',response,auth);const me=await api.get('/portal/me',auth);setUser(me.data.user);setError('Payment verified successfully. Your receipt is ready.')}catch(e){setError(e.response?.data?.message||'Payment verification failed. Contact the event team.')}}});checkout.on('payment.failed',r=>setError(r.error?.description||'Payment failed. You can retry from your dashboard.'));checkout.open();}catch(e){setError(e.response?.data?.message||'Unable to start payment.')}finally{setBusy(false)}};
 const eventRegister=async name=>{try{const r=await api.post('/portal/events/register',{eventName:name},auth);setUser(u=>({...u,events:r.data.events}));}catch(e){setError(e.response?.data?.message||'Could not register for event.')}};
 const logout=()=>{localStorage.removeItem('gv_participant_token');setUser(null);setMode('login')};
 const downloadReceipt=async()=>{try{const r=await api.get('/portal/receipt',{...auth,responseType:'blob'});const url=URL.createObjectURL(r.data),a=document.createElement('a');a.href=url;a.download=`${user.receiptNumber||'Genvision-receipt'}.pdf`;a.click();URL.revokeObjectURL(url)}catch(e){setError('Receipt is not available yet.')}};
 return <div className="gv-portal-backdrop" onMouseDown={e=>e.target===e.currentTarget&&onClose()}><section className="gv-portal"><header><div><small>GENVISION 2027 · IIT BOMBAY</small><h2>Participant portal</h2></div><button onClick={onClose}>×</button></header>{error&&<div className="gv-portal-message">{error}</div>}{!config?<p>Loading registration settings…</p>:user?<><div className="gv-portal-welcome"><div><span>WELCOME</span><h3>{user.name}</h3><p>{user.registrationId} · {user.institute}</p></div><button onClick={logout}>Log out</button></div><div className="gv-portal-grid"><article><small>PAYMENT STATUS</small><b>{user.paymentStatus?.toUpperCase()}</b><p>Registration fee: ₹{user.amount||config.fee}</p>{user.paymentStatus==='paid'?<button className="gv-portal-primary" onClick={downloadReceipt}>Download receipt (PDF)</button>:<><label className="gv-portal-check"><input type="checkbox" checked={accommodation} onChange={e=>setAccommodation(e.target.checked)}/> I require accommodation</label><p className="gv-portal-muted">Accommodation availability: {config.overallRemaining} overall · {user.collegeCategory==='other'?config.otherRemaining:(config.colleges.find(c=>c.name===user.institute)?.remaining??'Check with admin')} in your category. Request is subject to availability and admin allotment.</p><label className="gv-portal-check"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)} required id="gv-norefund"/> I understand accommodation is subject to availability and no refund is provided if accommodation is unavailable.</label><button className="gv-portal-primary" disabled={busy||!consent} onClick={pay}>{busy?'Please wait…':`Pay ₹${config.fee} with Razorpay`}</button></>}</article><article><small>ACCOMMODATION</small><b>{user.accommodationStatus?.replace('_',' ').toUpperCase()}</b><p>{user.accommodationLocation|| (user.accommodationRequested?'Awaiting admin allotment':'Not requested')}</p></article><article><small>EVENT REGISTRATIONS</small>{(config.events||[]).map(e=><label className="gv-portal-event" key={e.name}><span>{e.name}</span>{user.events?.includes(e.name)?<b>Registered</b>:<button disabled={user.paymentStatus!=='paid'} onClick={()=>eventRegister(e.name)}>Register</button>}</label>)}{!config.events?.length&&<p>No events published yet.</p>}</article></div></>:mode==='register'?<><p className="gv-portal-intro">Complete the registration form. Your login credentials will be sent to your email address.</p><form className="gv-portal-form" onSubmit={register}>{config.formFields.map(f=><label key={f.key}>{f.label}{f.type==='college'?<><select name="collegeCategory" required defaultValue="" onChange={e=>{const selected=e.target.selectedOptions[0];const keyInput=e.target.parentElement.querySelector('input[name=collegeKey]');if(keyInput)keyInput.value=selected?.dataset.key||'';const nameInput=e.target.parentElement.querySelector('input[name=institute]');if(nameInput){if(e.target.value==='other'){nameInput.value='';nameInput.readOnly=false;nameInput.placeholder='Enter your college name';}else{nameInput.value=selected?.textContent||'';nameInput.readOnly=true;nameInput.placeholder='College selected above';}}}}><option value="" disabled>Select college</option>{config.colleges.map(c=><option value="listed" key={c.key} data-key={c.key}>{c.name}</option>)}<option value="other">Other</option></select><input name="collegeKey" type="hidden"/><input name="institute" placeholder="Enter college name if Other" required/></>:f.type==='radio'?<div className="gv-portal-options">{(f.options||[]).map(o=><label key={o}><input type="radio" name={f.key} value={o} required={f.required}/>{o}</label>)}</div>:f.type==='select'?<select name={f.key} required={f.required}><option value="">Select</option>{(f.options||[]).map(o=><option key={o}>{o}</option>)}</select>:f.type==='checkbox'?<input type="checkbox" name={f.key} required={f.required}/>:f.type==='file'?<input type="file" name={f.key} accept={f.accept||'image/*,.pdf'} required={f.required}/>:f.type==='textarea'?<textarea name={f.key} required={f.required}/>:<input name={f.key} type={f.type==='tel'?'tel':f.type==='email'?'email':'text'} required={f.required}/>}</label>)}<p className="gv-portal-muted">Files must be PDF or image and no larger than 1 MB each. Please do not upload unnecessary identity documents.</p><button className="gv-portal-primary" disabled={busy}>{busy?'Submitting…':'Create participant account'}</button></form><p className="gv-portal-switch">Already registered? <button onClick={()=>setMode('login')}>Log in</button></p></>:<><form className="gv-portal-form" onSubmit={login}><label>Login ID<input name="loginId" placeholder="GV27-XXXXXXXX" required/></label><label>Password<input name="password" type="password" required/></label><button className="gv-portal-primary" disabled={busy}>{busy?'Signing in…':'Log in'}</button></form><p className="gv-portal-switch">New to Genvision 2027? <button onClick={()=>setMode('register')}>Register now</button></p></>}</section></div>
}
export default Portal;
