import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';
import './portal.css';
import './botanical-home.css';
import './theme-biovinci.css';
import './access.css';
import { startPublicSite } from './publicSite';

// Session handed over by the registration site (#gv_session=<token>&paid=1): log the participant in
// on this site and take the token out of the address bar straight away.
try {
  const handoff = new URLSearchParams(window.location.hash.slice(1));
  const session = handoff.get('gv_session');
  // Password reset link from email (#reset=<token>): keep the token for the participant page, out of the address bar.
  const reset = handoff.get('reset');
  if (reset) {
    sessionStorage.setItem('gv_reset_token', reset);
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
  }
  if (session) {
    localStorage.setItem('gv_participant_token', session);
    if (handoff.get('paid') === '1') sessionStorage.setItem('gv_after_payment', '1');
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
  }
} catch {
  // Storage unavailable: the participant can still log in with their login ID.
}
if (!startPublicSite()) createRoot(document.getElementById('root')).render(<React.StrictMode><App/></React.StrictMode>);
