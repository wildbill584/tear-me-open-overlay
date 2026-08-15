import React from 'react';

const WIDGET_URL = 'http://localhost:8791/ecamm-widget.html';

function describe(widget) {
  const p = widget.payload || {};
  switch (widget.mode) {
    case 'tip': return `Tip: ${p.tipper_name || 'Someone'} → ${p.recipient_name || 'show'} $${parseFloat(p.amount || 0).toFixed(2)}`;
    case 'voicemail': return `Voicemail: ${p.from_name || p.from_number || 'caller'}`;
    case 'lower_third': return `Lower third: ${p.username || ''} — ${p.message || ''}`;
    case 'chat': return 'Live chat feed';
    case 'clear': return 'Cleared (nothing on-air)';
    default: return 'Idle';
  }
}

export default function WidgetControl({ widget, onSet, serverOk }) {
  return (
    <section className="panel widget-panel">
      <div className="panel-head">
        <h2>On-Air Widget</h2>
        <span className={`count mode-${widget.mode}`}>{widget.mode}</span>
      </div>

      <div className="now-airing">
        <span className="na-label">Now showing</span>
        <span className="na-value">{describe(widget)}</span>
      </div>

      <div className="widget-buttons">
        <button className="btn" onClick={() => onSet('chat', null)}>Live chat</button>
        <button className="btn danger" onClick={() => onSet('clear', null)}>Clear</button>
        <button className="btn ghost" onClick={() => onSet('idle', null)}>Idle</button>
      </div>

      {serverOk === false && (
        <div className="warn">API server is down — widget/moderation actions won’t save. Run <code>npm run dev:server</code>.</div>
      )}

      <div className="widget-hint">
        Ecamm browser source URL:
        <code className="url">{WIDGET_URL}</code>
        <span className="muted">Add this as a Browser Source in Ecamm Live (transparent background).</span>
      </div>
    </section>
  );
}
