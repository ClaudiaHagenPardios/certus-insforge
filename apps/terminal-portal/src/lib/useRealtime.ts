import { useEffect, useRef } from 'react';
import { supabase } from './insforge';

export function useRealtime(channel: string | null, event: string, callback: (payload: any) => void) {
  const callbackRef = useRef(callback);
  callbackRef.current = callback;

  useEffect(() => {
    if (!channel) return;

    let sub: ReturnType<typeof supabase.channel> | null = null;
    let mounted = true;

    try {
      sub = supabase.channel(channel)
        .on('broadcast', { event }, (payload: any) => {
          if (mounted) callbackRef.current(payload);
        })
        .subscribe();
    } catch (err) {
      // Realtime is best-effort, never block the UI
    }

    return () => {
      mounted = false;
      if (sub) {
        try {
          supabase.removeChannel(sub);
        } catch {
          // Graceful cleanup -- ignore if channel already removed
        }
      }
    };
  }, [channel, event]);
}
