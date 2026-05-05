import { useState, useEffect } from 'react';
import { featureFlagSDK } from './sdk';

export function useFeatureFlag(flagKey: string): { enabled: boolean; loading: boolean } {
  const [enabled, setEnabled] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    featureFlagSDK.isEnabled(flagKey).then((result) => {
      setEnabled(result);
      setLoading(false);
    }).catch(() => {
      setEnabled(false); // fail-closed: feature OFF if evaluation fails
      setLoading(false);
    });
  }, [flagKey]);

  return { enabled, loading };
}

export function useFeatureFlags(flagKeys: string[]): { flags: Record<string, boolean>; loading: boolean } {
  const [flags, setFlags] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (flagKeys.length === 0) {
      setLoading(false);
      return;
    }

    featureFlagSDK.evaluateBatch(flagKeys).then((result) => {
      setFlags(result);
      setLoading(false);
    }).catch(() => {
      // Fail-closed: all features OFF
      const failedResult: Record<string, boolean> = {};
      for (const key of flagKeys) {
        failedResult[key] = false;
      }
      setFlags(failedResult);
      setLoading(false);
    });
  }, [flagKeys.join(',')]);

  return { flags, loading };
}
