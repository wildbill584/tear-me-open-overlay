import { createClient } from '@supabase/supabase-js';

export const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || 'https://ryqvhjxrzogzvvmnobma.supabase.co';
export const SUPABASE_ANON_KEY =
  import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_SgeqL_o31k1b-bSj89HTCw_YEeHgQBC';
export const SHOW_ID = import.meta.env.VITE_SHOW_ID || 'tear-me-open';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  realtime: { params: { eventsPerSecond: 10 } },
});
