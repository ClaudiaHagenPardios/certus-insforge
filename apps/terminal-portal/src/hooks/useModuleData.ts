import { useEffect, useRef, useState, useCallback } from 'react';
import type { DataState } from '../types/terminal';

interface ModuleDataOptions {
  endpoint: string;
  params: Record<string, string>;
  pollInterval?: number | null;
  maxRetries?: number;
  enabled?: boolean;
}

interface ModuleDataResult<T> {
  data: T | null;
  dataState: DataState;
  error: string | null;
  refetch: () => void;
}

const BASE_RETRY_MS = 1000;
const STALE_THRESHOLD_MS = 30_000;
const VERY_STALE_THRESHOLD_MS = 120_000;

function computeDataState(lastFetchAt: number | null, error: string | null): DataState {
  if (error) return 'unavailable';
  if (!lastFetchAt) return 'unavailable';
  const age = Date.now() - lastFetchAt;
  if (age < STALE_THRESHOLD_MS) return 'fresh';
  if (age < VERY_STALE_THRESHOLD_MS) return 'stale';
  return 'very_stale';
}

export function useModuleData<T = unknown>(options: ModuleDataOptions): ModuleDataResult<T> {
  const { endpoint, params, pollInterval = null, maxRetries = 3, enabled = true } = options;

  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastFetchAt, setLastFetchAt] = useState<number | null>(null);
  const retryCountRef = useRef(0);
  const pollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);

  const fetchData = useCallback(async () => {
    if (!enabled || !endpoint) return;

    try {
      const queryString = new URLSearchParams(params).toString();
      const url = queryString ? `${endpoint}?${queryString}` : endpoint;
      const res = await fetch(url);

      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const json = (await res.json()) as T;

      if (!mountedRef.current) return;

      setData(json);
      setError(null);
      setLastFetchAt(Date.now());
      retryCountRef.current = 0;
    } catch (err) {
      if (!mountedRef.current) return;

      const message = err instanceof Error ? err.message : 'Unknown error';
      setError(message);

      if (retryCountRef.current < maxRetries) {
        const delay = BASE_RETRY_MS * Math.pow(2, retryCountRef.current);
        retryCountRef.current += 1;
        setTimeout(() => {
          if (mountedRef.current) fetchData();
        }, delay);
      }
    }
  }, [endpoint, JSON.stringify(params), maxRetries, enabled]);

  useEffect(() => {
    mountedRef.current = true;

    if (enabled) {
      retryCountRef.current = 0;
      fetchData();
    }

    return () => {
      mountedRef.current = false;
    };
  }, [fetchData, enabled]);

  // Polling
  useEffect(() => {
    if (!enabled || !pollInterval) return;

    pollTimerRef.current = setInterval(() => {
      retryCountRef.current = 0;
      fetchData();
    }, pollInterval);

    return () => {
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    };
  }, [fetchData, pollInterval, enabled]);

  const refetch = useCallback(() => {
    retryCountRef.current = 0;
    fetchData();
  }, [fetchData]);

  const dataState = computeDataState(lastFetchAt, error);

  return { data, dataState, error, refetch };
}
