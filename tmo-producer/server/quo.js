const crypto = require('crypto');

// Quo signs the raw request body with HMAC-SHA256 and sends the hex digest in this header.
// If/when you get Quo's real docs, adjust the header name / scheme here in one place.
const SIGNATURE_HEADER = 'x-quo-signature';

function verifySignature(rawBody, headers, secret) {
  if (!secret) return { ok: true, skipped: true };
  const provided = headers[SIGNATURE_HEADER] || headers[SIGNATURE_HEADER.toLowerCase()];
  if (!provided) return { ok: false, reason: 'missing signature header' };
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  const a = Buffer.from(String(provided));
  const b = Buffer.from(expected);
  const ok = a.length === b.length && crypto.timingSafeEqual(a, b);
  return { ok, reason: ok ? undefined : 'signature mismatch' };
}

// Map a Quo webhook payload into a `calls` row. Defensive about field names so it
// tolerates voicemail/call/sms shapes; the exact Quo keys slot in here once known.
function normalize(payload, defaultShowId) {
  const p = payload || {};
  const data = p.data || p.payload || p;
  const type = String(p.type || p.event || p.kind || '').toLowerCase();

  let kind = 'voicemail';
  if (type.includes('sms') || type.includes('text') || type.includes('message')) kind = 'sms';
  else if (type.includes('voicemail')) kind = 'voicemail';
  else if (type.includes('call')) kind = (data.recording_url || data.voicemail) ? 'voicemail' : 'call';

  return {
    show_id: p.show_id || data.show_id || defaultShowId,
    kind,
    from_number: data.from || data.from_number || data.caller || data.phone || null,
    from_name: data.from_name || data.caller_name || data.name || null,
    body: data.body || data.text || data.transcript || data.transcription || data.message || null,
    recording_url: data.recording_url || data.recording || data.media_url || data.audio_url || null,
    duration_seconds: toInt(data.duration ?? data.duration_seconds ?? data.length),
    provider: 'quo',
    provider_event_id: p.id || p.event_id || data.id || data.event_id || null,
  };
}

function toInt(v) {
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? n : null;
}

module.exports = { verifySignature, normalize, SIGNATURE_HEADER };
