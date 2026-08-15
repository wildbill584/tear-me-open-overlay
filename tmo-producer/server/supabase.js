const { createClient } = require('@supabase/supabase-js');

const url = process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const anonKey = process.env.SUPABASE_ANON_KEY;

if (!url) throw new Error('SUPABASE_URL is required (see .env)');

const key = serviceKey || anonKey;
if (!key) throw new Error('Set SUPABASE_SERVICE_ROLE_KEY (preferred) or SUPABASE_ANON_KEY in .env');

const usingServiceRole = Boolean(serviceKey);
if (!usingServiceRole) {
  console.warn(
    '[supabase] SUPABASE_SERVICE_ROLE_KEY not set — using the anon key.\n' +
    '           Privileged writes (voicemails, chat moderation, widget control) require\n' +
    '           the service role key or permissive dev RLS. Set it in .env for production.'
  );
}

const supabase = createClient(url, key, { auth: { persistSession: false } });

module.exports = { supabase, usingServiceRole };
