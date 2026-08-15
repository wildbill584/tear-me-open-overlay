import React, { useEffect, useMemo, useState } from 'react';
import { supabase, SHOW_ID } from './supabaseClient';
import { api } from './api';
import ChatModeration from './components/ChatModeration.jsx';
import TipsPanel from './components/TipsPanel.jsx';
import VoicemailInbox from './components/VoicemailInbox.jsx';
import WidgetControl from './components/WidgetControl.jsx';

function upsertDesc(list, payload, key = 'id') {
  if (payload.eventType === 'DELETE') return list.filter((x) => x[key] !== payload.old[key]);
  const row = payload.new;
  const idx = list.findIndex((x) => x[key] === row[key]);
  if (idx >= 0) {
    const copy = list.slice();
    copy[idx] = row;
    return copy;
  }
  return [row, ...list];
}

function useShowData() {
  const [chat, setChat] = useState([]);
  const [tips, setTips] = useState([]);
  const [calls, setCalls] = useState([]);
  const [widget, setWidget] = useState({ show_id: SHOW_ID, mode: 'idle', payload: null });
  const [status, setStatus] = useState('connecting');

  useEffect(() => {
    let active = true;
    (async () => {
      const [c, t, v, w] = await Promise.all([
        supabase.from('chat').select('*').eq('show_id', SHOW_ID).order('timestamp', { ascending: false }).limit(150),
        supabase.from('tips').select('*').eq('show_id', SHOW_ID).order('timestamp', { ascending: false }).limit(150),
        supabase.from('calls').select('*').eq('show_id', SHOW_ID).order('created_at', { ascending: false }).limit(150),
        supabase.from('widget_state').select('*').eq('show_id', SHOW_ID).maybeSingle(),
      ]);
      if (!active) return;
      setChat(c.data || []);
      setTips(t.data || []);
      setCalls(v.data || []);
      if (w.data) setWidget(w.data);
    })();

    const ch = supabase
      .channel('producer-' + SHOW_ID)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chat', filter: `show_id=eq.${SHOW_ID}` },
        (p) => setChat((prev) => upsertDesc(prev, p)))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tips', filter: `show_id=eq.${SHOW_ID}` },
        (p) => setTips((prev) => upsertDesc(prev, p)))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'calls', filter: `show_id=eq.${SHOW_ID}` },
        (p) => setCalls((prev) => upsertDesc(prev, p)))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'widget_state', filter: `show_id=eq.${SHOW_ID}` },
        (p) => { if (p.new) setWidget(p.new); })
      .subscribe((s) =>
        setStatus(s === 'SUBSCRIBED' ? 'live' : s === 'CHANNEL_ERROR' || s === 'TIMED_OUT' ? 'error' : 'connecting')
      );

    return () => { active = false; supabase.removeChannel(ch); };
  }, []);

  return { chat, tips, calls, widget, status, setWidget };
}

function StatTile({ label, value, accent }) {
  return (
    <div className="tile" style={accent ? { borderColor: accent } : undefined}>
      <div className="tile-value" style={accent ? { color: accent } : undefined}>{value}</div>
      <div className="tile-label">{label}</div>
    </div>
  );
}

export default function App() {
  const { chat, tips, calls, widget, status, setWidget } = useShowData();
  const [serverOk, setServerOk] = useState(null);

  useEffect(() => {
    api.health().then(() => setServerOk(true)).catch(() => setServerOk(false));
    const t = setInterval(() => api.health().then(() => setServerOk(true)).catch(() => setServerOk(false)), 15000);
    return () => clearInterval(t);
  }, []);

  const stats = useMemo(() => {
    const visibleChat = chat.filter((m) => !m.hidden);
    const tipsTotal = tips.reduce((s, t) => s + parseFloat(t.amount || 0), 0);
    const newCalls = calls.filter((c) => c.status === 'new');
    return {
      chat: visibleChat.length,
      hidden: chat.length - visibleChat.length,
      tipCount: tips.length,
      tipsTotal: Math.round(tipsTotal * 100) / 100,
      newCalls: newCalls.length,
      calls: calls.length,
    };
  }, [chat, tips, calls]);

  // Push a single item on-air, then reflect it locally immediately.
  const setOnAir = async (mode, payload) => {
    setWidget((w) => ({ ...w, mode, payload }));
    try { await api.setWidget(mode, payload); }
    catch (e) { console.error('setWidget failed', e); }
  };

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">TV3</span>
          <span className="brand-sub">Producer &middot; Tear Me Open</span>
        </div>
        <div className="statuses">
          <span className={`pill ${status}`}>
            <span className="dot" /> Realtime: {status}
          </span>
          <span className={`pill ${serverOk === false ? 'error' : serverOk ? 'live' : 'connecting'}`}>
            <span className="dot" /> API: {serverOk === null ? 'checking' : serverOk ? 'up' : 'down'}
          </span>
        </div>
      </header>

      <section className="tiles">
        <StatTile label="Tips total" value={`$${stats.tipsTotal.toFixed(2)}`} accent="#35d07f" />
        <StatTile label="Tips" value={stats.tipCount} accent="#fe2164" />
        <StatTile label="Chat (visible)" value={stats.chat} accent="#5aa9ff" />
        <StatTile label="Hidden" value={stats.hidden} />
        <StatTile label="New voicemails" value={stats.newCalls} accent="#ffd166" />
        <StatTile label="Calls total" value={stats.calls} />
      </section>

      <main className="grid">
        <ChatModeration chat={chat} onFeature={setOnAir} />
        <div className="col">
          <WidgetControl widget={widget} onSet={setOnAir} serverOk={serverOk} />
          <TipsPanel tips={tips} onFeature={setOnAir} />
        </div>
        <VoicemailInbox calls={calls} onFeature={setOnAir} />
      </main>
    </div>
  );
}
