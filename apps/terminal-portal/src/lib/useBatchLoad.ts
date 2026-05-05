import { useState, useEffect } from 'react';
import { batchSDK } from './sdk';

/**
 * Load multiple API calls in a single batch request.
 * Usage:
 *   const { data, loading, error } = useBatchLoad([
 *     { key: 'users', function: 'users', method: 'GET' },
 *     { key: 'health', function: 'observability', method: 'GET' },
 *     { key: 'approvals', function: 'cp-approval-queue-count', method: 'GET' },
 *   ]);
 *   // data.users, data.health, data.approvals
 */
interface BatchLoadItem {
  key: string;
  function: string;
  method?: string;
  body?: unknown;
}

export function useBatchLoad<T extends Record<string, unknown>>(items: BatchLoadItem[]): {
  data: T | null;
  loading: boolean;
  error: string | null;
  refetch: () => void;
} {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [trigger, setTrigger] = useState(0);

  useEffect(() => {
    let mounted = true;
    setLoading(true);

    batchSDK.execute(items.map((item) => ({
      function: item.function,
      method: (item.method || 'GET') as 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
      body: item.body,
    }))).then(response => {
      if (!mounted) return;
      const result: Record<string, unknown> = {};
      items.forEach((item, i) => {
        const batchResult = response.results[i];
        result[item.key] = batchResult?.status < 300 ? batchResult.body : null;
      });
      setData(result as T);
      setLoading(false);
    }).catch(err => {
      if (!mounted) return;
      setError(err.message);
      setLoading(false);
    });

    return () => { mounted = false; };
  }, [trigger]);

  return { data, loading, error, refetch: () => setTrigger(t => t + 1) };
}
