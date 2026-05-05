// src/windows/SnapPreview.tsx — Snap target preview overlay
// Spec: TERMINAL_WINDOW_SYSTEM_V5_CONCEPT §3
import { useState, useEffect } from 'react';
import type { SnapResult } from './snapEngine';

interface SnapGuide {
  axis: 'x' | 'y';
  position: number;
}

export function SnapPreview() {
  const [snap, setSnap] = useState<SnapResult | null>(null);
  const [guides, setGuides] = useState<SnapGuide[] | null>(null);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail as SnapResult | null;
      setSnap((prev) => {
        if (!detail && !prev) return prev;
        if (detail && prev && detail.edge === prev.edge && detail.position.x === prev.position.x && detail.position.y === prev.position.y) return prev;
        return detail;
      });
    };
    window.addEventListener('snap-preview', handler);
    return () => window.removeEventListener('snap-preview', handler);
  }, []);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail as SnapGuide[] | null;
      setGuides(detail);
    };
    window.addEventListener('snap-guides', handler);
    return () => window.removeEventListener('snap-guides', handler);
  }, []);

  return (
    <>
      {snap && (
        <div
          style={{
            position: 'absolute',
            left: snap.position.x,
            top: snap.position.y,
            width: snap.size.width,
            height: snap.size.height,
            background: 'rgba(247, 226, 2, 0.15)',
            border: '2px solid #f7e202',
            pointerEvents: 'none',
            zIndex: 999999,
            transition: 'all 100ms ease-out',
          }}
        />
      )}
      {guides && guides.map((guide, i) => (
        <div
          key={`${guide.axis}-${guide.position}-${i}`}
          style={{
            position: 'absolute',
            pointerEvents: 'none',
            zIndex: 999999,
            background: '#f7e202',
            ...(guide.axis === 'x'
              ? { left: guide.position, top: 0, width: 1, height: '100%' }
              : { left: 0, top: guide.position, width: '100%', height: 1 }),
          }}
        />
      ))}
    </>
  );
}
