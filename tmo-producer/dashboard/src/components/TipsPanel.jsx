import React, { useMemo } from 'react';

const fmt = (ts) => (ts ? new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '');

export default function TipsPanel({ tips, onFeature }) {
  const total = useMemo(
    () => tips.reduce((s, t) => s + parseFloat(t.amount || 0), 0),
    [tips]
  );

  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Tips</h2>
        <span className="count total">${total.toFixed(2)} &middot; {tips.length}</span>
      </div>
      <div className="list">
        {tips.length === 0 && <div className="empty">No tips yet.</div>}
        {tips.map((t) => (
          <div key={t.id} className="row tip-row">
            <div className="row-main">
              <div className="row-top">
                <span className="who pink">{t.tipper_name || 'Someone'}</span>
                <span className="amt">${parseFloat(t.amount || 0).toFixed(2)}</span>
                <span className="when">{fmt(t.timestamp)}</span>
              </div>
              <div className="row-body">
                for <strong>{t.recipient_name || 'the show'}</strong>
                {t.message ? <em> — “{t.message}”</em> : null}
              </div>
            </div>
            <div className="row-actions">
              <button className="btn tiny" onClick={() => onFeature('tip', t)}>Feature</button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
