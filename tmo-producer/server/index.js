require('dotenv').config({ path: require('path').resolve(__dirname, '..', '.env') });

const express = require('express');
const cors = require('cors');
const { supabase, usingServiceRole } = require('./supabase');
const { verifySignature, normalize } = require('./quo');

const PORT = process.env.PORT || 8790;
const SHOW_ID = process.env.SHOW_ID || 'tear-me-open';
const QUO_SECRET = process.env.QUO_WEBHOOK_SECRET || '';
const WIDGET_MODES = ['idle', 'chat', 'tip', 'voicemail', 'lower_third', 'clear'];
const CALL_STATUSES = ['new', 'read', 'archived', 'on_air'];

const app = express();
app.use(cors());
// Parse JSON but keep the raw bytes so we can verify the Quo signature.
app.use(express.json({ verify: (req, _res, buf) => { req.rawBody = buf; } }));

app.get('/health', (_req, res) =>
  res.json({ ok: true, service: 'tmo-producer-server', show: SHOW_ID, usingServiceRole })
);

// ---------------------------------------------------------------------------
// Quo webhook: inbound voicemails / calls / texts for the show's call-in line.
// ---------------------------------------------------------------------------
app.post('/webhooks/quo', async (req, res) => {
  const sig = verifySignature(req.rawBody || Buffer.from(''), req.headers, QUO_SECRET);
  if (!sig.ok) {
    console.warn('[quo] rejected webhook:', sig.reason);
    return res.status(401).json({ error: 'invalid signature', reason: sig.reason });
  }

  const row = normalize(req.body, SHOW_ID);
  if (!row.from_number && !row.body && !row.recording_url) {
    return res.status(400).json({ error: 'unrecognized payload' });
  }

  const { data, error } = await supabase.from('calls').insert(row).select().maybeSingle();
  if (error) {
    if (error.code === '23505') {
      // Duplicate provider_event_id — Quo retried; treat as success (idempotent).
      return res.json({ ok: true, duplicate: true });
    }
    console.error('[quo] insert failed:', error.message);
    return res.status(500).json({ error: error.message });
  }

  console.log(`[quo] ${row.kind} from ${row.from_name || row.from_number || 'unknown'} -> calls ${data?.id}`);
  res.json({ ok: true, id: data?.id || null, kind: row.kind });
});

// ---------------------------------------------------------------------------
// Chat moderation
// ---------------------------------------------------------------------------
app.post('/api/chat/:id/moderate', async (req, res) => {
  const hidden = req.body?.hidden !== false; // default: hide
  const { error } = await supabase.from('chat').update({ hidden }).eq('id', req.params.id);
  if (error) return res.status(500).json({ error: error.message });
  res.json({ ok: true, id: req.params.id, hidden });
});

// ---------------------------------------------------------------------------
// Voicemail / call inbox status
// ---------------------------------------------------------------------------
app.post('/api/calls/:id/status', async (req, res) => {
  const status = req.body?.status;
  if (!CALL_STATUSES.includes(status)) return res.status(400).json({ error: 'bad status' });
  const { error } = await supabase.from('calls').update({ status }).eq('id', req.params.id);
  if (error) return res.status(500).json({ error: error.message });
  res.json({ ok: true, id: req.params.id, status });
});

// ---------------------------------------------------------------------------
// On-air widget control (what the Ecamm browser-source overlay shows now)
// ---------------------------------------------------------------------------
app.get('/api/widget', async (_req, res) => {
  const { data, error } = await supabase.from('widget_state').select('*').eq('show_id', SHOW_ID).maybeSingle();
  if (error) return res.status(500).json({ error: error.message });
  res.json(data || { show_id: SHOW_ID, mode: 'idle', payload: null });
});

app.post('/api/widget', async (req, res) => {
  const mode = req.body?.mode || 'idle';
  if (!WIDGET_MODES.includes(mode)) return res.status(400).json({ error: 'bad mode' });
  const payload = req.body?.payload ?? null;
  const { data, error } = await supabase
    .from('widget_state')
    .upsert({ show_id: SHOW_ID, mode, payload, updated_at: new Date().toISOString() }, { onConflict: 'show_id' })
    .select()
    .maybeSingle();
  if (error) return res.status(500).json({ error: error.message });
  console.log(`[widget] -> ${mode}`);
  res.json(data);
});

// ---------------------------------------------------------------------------
// Session analytics
// ---------------------------------------------------------------------------
app.get('/api/stats', async (_req, res) => {
  try {
    const [chatRes, tipCountRes, tipAmtRes, callRes, newCallRes] = await Promise.all([
      supabase.from('chat').select('*', { count: 'exact', head: true }).eq('show_id', SHOW_ID).eq('hidden', false),
      supabase.from('tips').select('*', { count: 'exact', head: true }).eq('show_id', SHOW_ID),
      supabase.from('tips').select('amount').eq('show_id', SHOW_ID),
      supabase.from('calls').select('*', { count: 'exact', head: true }).eq('show_id', SHOW_ID),
      supabase.from('calls').select('*', { count: 'exact', head: true }).eq('show_id', SHOW_ID).eq('status', 'new'),
    ]);
    const tipsTotal = (tipAmtRes.data || []).reduce((s, t) => s + parseFloat(t.amount || 0), 0);
    res.json({
      show_id: SHOW_ID,
      chat_count: chatRes.count || 0,
      tip_count: tipCountRes.count || 0,
      tips_total: Math.round(tipsTotal * 100) / 100,
      call_count: callRes.count || 0,
      new_call_count: newCallRes.count || 0,
    });
  } catch (e) {
    res.status(500).json({ error: String(e) });
  }
});

app.listen(PORT, () => {
  console.log(`[tmo] producer server on http://localhost:${PORT}  (show=${SHOW_ID}, serviceRole=${usingServiceRole})`);
  console.log(`[tmo] Quo webhook:  POST http://localhost:${PORT}/webhooks/quo`);
});
