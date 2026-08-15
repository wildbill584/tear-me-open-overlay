# TMO Producer — dashboard + backend

Producer control room for **Tear Me Open** on TV3. Realtime chat/tips/voicemail,
chat moderation, tip featuring, and control of an on-air **Ecamm** browser-source
overlay — all backed by Supabase, with the **Quo** call-in/voicemail webhook flow.

```
tmo-producer/
├── server/     Express API + Quo webhook receiver + mock sender
├── dashboard/  Vite + React producer dashboard
├── widget/     ecamm-widget.html  (transparent overlay for Ecamm Live)
└── .env        local config (gitignored; copy from .env.example)
```

## Pieces

| Piece | What it does | URL (local) |
|-------|--------------|-------------|
| **Server** | Receives Quo voicemail/call/SMS webhooks → Supabase `calls`; privileged writes (moderation, widget control) | http://localhost:8790 |
| **Dashboard** | React control room: chat moderation, tips + totals, voicemail inbox, on-air widget, analytics | http://localhost:5174 |
| **Ecamm widget** | Browser Source overlay driven by Supabase realtime + producer's on-air selection | http://localhost:8791/ecamm-widget.html |

## Prerequisites

- Node 18+ (uses the built-in `fetch` and `node --watch`)
- The Supabase project is already provisioned (`chat`, `tips`, `calls`, `widget_state`, realtime + RLS).

## Setup

```bash
cd tmo-producer
cp .env.example .env          # already present for local dev
npm run install:all           # installs root + server + dashboard deps
```

Then edit `.env`:

- `SUPABASE_SERVICE_ROLE_KEY` — **recommended.** From Supabase → Project Settings → API → `service_role`.
  The server uses it to write voicemails and run moderation/widget control securely.
  Without it the server falls back to the anon key (needs permissive dev RLS).
- `QUO_WEBHOOK_SECRET` — HMAC secret Quo signs webhooks with. The mock sender uses the same value.

## Run

```bash
npm run dev          # server (8790) + dashboard (5174) together
# serve the Ecamm widget (separate terminal):
npx http-server widget -p 8791   # or any static server on port 8791
```

Open the dashboard at http://localhost:5174.

### Simulate the Quo call-in line

```bash
npm run mock:quo            # a voicemail
npm run mock:quo sms        # a text-in
npm run mock:quo call       # a completed call
```

Each posts a **signed** webhook to `POST /webhooks/quo`; it lands in `calls`,
appears in the dashboard's **Call-in / Voicemail** inbox instantly, and can be
pushed on-air.

### Real Quo webhooks

Point Quo's webhook at `POST https://<your-tunnel>/webhooks/quo` (use ngrok/cloudflared
locally). Field mapping + signature scheme live in `server/quo.js` — adjust `normalize()`
and `SIGNATURE_HEADER` to Quo's exact payload once you have their docs.

## On-air widget (Ecamm Live)

Add `http://localhost:8791/ecamm-widget.html` as a **Browser Source** (transparent
background). It shows the live chat + latest tip by default; the dashboard's
**On-Air Widget** controls switch it to a featured tip, a voicemail lower-third,
a chat lower-third, live chat, or clear — via the `widget_state` table in realtime.

## API

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/webhooks/quo` | Inbound Quo voicemail/call/sms (signed) |
| POST | `/api/chat/:id/moderate` | `{hidden}` hide/unhide a message |
| POST | `/api/calls/:id/status` | `{status}` new/read/archived/on_air |
| GET/POST | `/api/widget` | Read / set on-air widget `{mode, payload}` |
| GET | `/api/stats` | Session totals |
| GET | `/health` | Health + whether service role is in use |
