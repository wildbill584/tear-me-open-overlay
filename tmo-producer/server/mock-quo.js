// Simulates Quo posting a voicemail / sms / call webhook to the local server,
// signed with the same QUO_WEBHOOK_SECRET so the full verified flow is exercised.
//
//   node server/mock-quo.js            # voicemail (default)
//   node server/mock-quo.js sms
//   node server/mock-quo.js call
require('dotenv').config({ path: require('path').resolve(__dirname, '..', '.env') });
const crypto = require('crypto');

const PORT = process.env.PORT || 8790;
const SECRET = process.env.QUO_WEBHOOK_SECRET || '';
const url = `http://localhost:${PORT}/webhooks/quo`;

const rid = () => 'evt_' + crypto.randomBytes(6).toString('hex');
const kind = (process.argv[2] || 'voicemail').toLowerCase();

const samples = {
  voicemail: {
    id: rid(),
    type: 'voicemail.created',
    data: {
      from: '+13145551234',
      from_name: 'Barb from South City',
      transcript: "Hey Tina, buy that damn couch already! Best show in St. Louis.",
      recording_url: 'https://cdn.example.com/vm/' + crypto.randomBytes(4).toString('hex') + '.mp3',
      duration: 14,
    },
  },
  sms: {
    id: rid(),
    type: 'sms.received',
    data: { from: '+13145559876', from_name: 'Kevin STL', body: 'Play more Misfits!' },
  },
  call: {
    id: rid(),
    type: 'call.completed',
    data: { from: '+13145550000', from_name: 'Jeff', duration: 42 },
  },
};

const payload = samples[kind] || samples.voicemail;
const body = JSON.stringify(payload);
const headers = { 'content-type': 'application/json' };
if (SECRET) headers['x-quo-signature'] = crypto.createHmac('sha256', SECRET).update(body).digest('hex');

(async () => {
  const res = await fetch(url, { method: 'POST', headers, body });
  const text = await res.text();
  console.log(`POST ${url}  [${kind}] -> ${res.status}  ${text}`);
})().catch((err) => {
  console.error('mock-quo failed:', err.message);
  console.error('Is the server running? Try: npm run dev:server');
  process.exit(1);
});
