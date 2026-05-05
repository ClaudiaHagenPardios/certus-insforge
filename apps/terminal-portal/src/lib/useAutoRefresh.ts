import { useEffect, useRef } from 'react';
import { authSDK } from './sdk';

/**
 * Auto-refresh JWT token before expiry.
 * Refreshes when token has < 2 hours remaining.
 * Checks every 10 minutes.
 */
export function useAutoRefresh(tokenKey: string) {
  const intervalRef = useRef<number>();

  useEffect(() => {
    const checkAndRefresh = async () => {
      try {
        const stored = localStorage.getItem(tokenKey);
        if (!stored) return;

        // Decode JWT payload to check expiry
        const payload = JSON.parse(atob(stored.split('.')[1]));
        const expiresAt = payload.exp * 1000;
        const now = Date.now();
        const hoursRemaining = (expiresAt - now) / (1000 * 60 * 60);

        // Refresh if less than 2 hours remaining
        if (hoursRemaining > 0 && hoursRemaining < 2) {
          const result = await authSDK.refreshSession();
          if (result?.token) {
            localStorage.setItem(tokenKey, result.token);
          }
        }
      } catch {
        // Silent failure — user will need to re-login when token expires
      }
    };

    // Check immediately and then every 10 minutes
    checkAndRefresh();
    intervalRef.current = window.setInterval(checkAndRefresh, 10 * 60 * 1000);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [tokenKey]);
}
