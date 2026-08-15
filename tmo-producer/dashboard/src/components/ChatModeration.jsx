import React, { useState } from 'react';
import { api } from '../api';

const nameColors = ['#fe2164', '#5aa9ff', '#ffd166', '#35d07f', '#c792ff'];
const colorFor = (n) => nameColors[(n || '').length % nameColors.length];
const fmt = (ts) => (ts ? new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '');

export default function ChatModeration({ chat, onFeature }) {
  const [busy, setBusy] = useState(null);

  const moderate = async (id, hidden) => {
    setBusy(id);
    try { await api.moderateChat(id, hidden); }
    catch (e) { alert('Moderate failed: ' + e.message); }
    finally { setBusy(null); }
  };

  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Live Chat</h2>
        <span className="count">{chat.filter((m) => !m.hidden).length} visible</span>
      </div>
      <div className="list">
        {chat.length === 0 && <div className="empty">No messages yet.</div>}
        {chat.map((m) => (
          <div key={m.id} className={`row chat-row ${m.hidden ? 'is-hidden' : ''}`}>
            <div className="row-main">
              <div className="row-top">
                <span className="who" style={{ color: colorFor(m.username) }}>{m.username || 'Guest'}</span>
                <span className="when">{fmt(m.timestamp)}</span>
              </div>
              <div className="row-body">{m.message}</div>
            </div>
            <div className="row-actions">
              <button className="btn tiny" onClick={() => onFeature('lower_third', { username: m.username, message: m.message })}>
                On-air
              </button>
              {m.hidden ? (
                <button className="btn tiny ghost" disabled={busy === m.id} onClick={() => moderate(m.id, false)}>Unhide</button>
              ) : (
                <button className="btn tiny danger" disabled={busy === m.id} onClick={() => moderate(m.id, true)}>Hide</button>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
