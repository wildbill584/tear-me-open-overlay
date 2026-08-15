import React, { useState } from 'react';
import { api } from '../api';

const fmt = (ts) => (ts ? new Date(ts).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '');
const icons = { voicemail: '🎙️', sms: '💬', call: '📞' };

export default function VoicemailInbox({ calls, onFeature }) {
  const [busy, setBusy] = useState(null);

  const setStatus = async (id, status) => {
    setBusy(id);
    try { await api.setCallStatus(id, status); }
    catch (e) { alert('Update failed: ' + e.message); }
    finally { setBusy(null); }
  };

  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Call-in / Voicemail</h2>
        <span className="count">{calls.filter((c) => c.status === 'new').length} new</span>
      </div>
      <div className="list">
        {calls.length === 0 && <div className="empty">Nothing from the Quo line yet.</div>}
        {calls.map((c) => (
          <div key={c.id} className={`row call-row status-${c.status}`}>
            <div className="row-main">
              <div className="row-top">
                <span className="kind">{icons[c.kind] || '•'} {c.kind}</span>
                <span className="who">{c.from_name || c.from_number || 'Unknown'}</span>
                {c.status === 'new' && <span className="badge">NEW</span>}
                <span className="when">{fmt(c.created_at)}</span>
              </div>
              {c.body && <div className="row-body">{c.body}</div>}
              {c.from_name && c.from_number && <div className="row-sub">{c.from_number}</div>}
              {c.recording_url && (
                <audio className="audio" controls preload="none" src={c.recording_url} />
              )}
            </div>
            <div className="row-actions">
              <button className="btn tiny" onClick={() => onFeature('voicemail', c)}>On-air</button>
              {c.status !== 'read' && (
                <button className="btn tiny ghost" disabled={busy === c.id} onClick={() => setStatus(c.id, 'read')}>Read</button>
              )}
              <button className="btn tiny ghost" disabled={busy === c.id} onClick={() => setStatus(c.id, 'archived')}>Archive</button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
