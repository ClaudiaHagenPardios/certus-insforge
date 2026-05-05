/**
 * Universal Tracking Hooks — Terminal Portal.
 *
 * usePageTracking: Auto-track page view + time on page. Call in EVERY page component.
 * useScrollTracking: Auto-track scroll depth for a scrollable container.
 * useDocumentTracking: Track document viewing time and scroll depth.
 *
 * All tracking is async, best-effort, NEVER blocks UI.
 */

import { useEffect, useRef } from 'react';
import { trackingSDK } from './sdk';

/**
 * Auto-track page view + time on page.
 * Call in EVERY page component.
 */
export function usePageTracking(pageName?: string): void {
  const startTime = useRef(Date.now());

  useEffect(() => {
    trackingSDK.trackPageView();
    startTime.current = Date.now();

    return () => {
      const timeOnPage = Date.now() - startTime.current;
      trackingSDK.track('page_exit', { category: 'navigation', timeOnPage, pageName });
    };
  }, [pageName]);
}

/**
 * Auto-track scroll depth for a scrollable container.
 * Fires at 25%, 50%, 75%, 100% milestones.
 */
export function useScrollTracking(
  ref: React.RefObject<HTMLElement | null>,
  entityType?: string,
  entityId?: string,
): void {
  const maxScroll = useRef(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const handler = () => {
      const scrollable = el.scrollHeight - el.clientHeight;
      if (scrollable <= 0) return;
      const scrollPct = Math.round((el.scrollTop / scrollable) * 100);
      if (scrollPct > maxScroll.current) {
        maxScroll.current = scrollPct;
        const milestones = [25, 50, 75, 100];
        for (const m of milestones) {
          if (scrollPct >= m && maxScroll.current - (scrollPct - maxScroll.current) < m) {
            trackingSDK.track('scroll_depth', {
              category: 'engagement',
              scrollDepth: m,
              entityType,
              entityId,
            });
          }
        }
      }
    };

    el.addEventListener('scroll', handler, { passive: true });
    return () => el.removeEventListener('scroll', handler);
  }, [ref, entityType, entityId]);
}

/**
 * Track document viewing time and scroll depth.
 */
export function useDocumentTracking(documentId: string, documentType?: string): void {
  const startTime = useRef(Date.now());

  useEffect(() => {
    trackingSDK.trackDocumentOpen(documentId, documentType);
    startTime.current = Date.now();

    return () => {
      const timeMs = Date.now() - startTime.current;
      trackingSDK.trackDocumentTime(documentId, timeMs, 0);
    };
  }, [documentId, documentType]);
}
