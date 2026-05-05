import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string;
const TOKEN_KEY = 'certus_token';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  realtime: {
    params: {
      // Use the custom JWT token for realtime if available, fallback to anon key
      apikey: (() => {
        try {
          return localStorage.getItem(TOKEN_KEY) || SUPABASE_ANON_KEY;
        } catch {
          return SUPABASE_ANON_KEY;
        }
      })(),
    },
  },
});

// Keep realtime auth in sync with the custom JWT session
export function syncRealtimeAuth(): void {
  try {
    const token = localStorage.getItem(TOKEN_KEY);
    if (token) {
      supabase.realtime.setAuth(token);
    }
  } catch {
    // best-effort
  }
}
