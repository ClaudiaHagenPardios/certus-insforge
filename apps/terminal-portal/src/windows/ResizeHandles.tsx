// src/windows/ResizeHandles.tsx — Invisible 6px handles around panel edges for 8-point resize
// Spec: TERMINAL_WINDOW_SYSTEM_V5_CONCEPT §3 (Resize)
import type { MouseEvent as ReactMouseEvent } from 'react';

type ResizeDirection = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

interface ResizeHandlesProps {
  onResizeMouseDown: (direction: ResizeDirection, e: ReactMouseEvent) => void;
}

const HANDLE_SIZE = 8;
const CORNER_SIZE = 12;

const handles: Array<{ dir: ResizeDirection; style: React.CSSProperties }> = [
  { dir: 'n', style: { top: 0, left: CORNER_SIZE, right: CORNER_SIZE, height: HANDLE_SIZE, cursor: 'n-resize' } },
  { dir: 's', style: { bottom: 0, left: CORNER_SIZE, right: CORNER_SIZE, height: HANDLE_SIZE, cursor: 's-resize' } },
  { dir: 'e', style: { top: CORNER_SIZE, right: 0, bottom: CORNER_SIZE, width: HANDLE_SIZE, cursor: 'e-resize' } },
  { dir: 'w', style: { top: CORNER_SIZE, left: 0, bottom: CORNER_SIZE, width: HANDLE_SIZE, cursor: 'w-resize' } },
  { dir: 'nw', style: { top: 0, left: 0, width: CORNER_SIZE, height: CORNER_SIZE, cursor: 'nw-resize' } },
  { dir: 'ne', style: { top: 0, right: 0, width: CORNER_SIZE, height: CORNER_SIZE, cursor: 'ne-resize' } },
  { dir: 'sw', style: { bottom: 0, left: 0, width: CORNER_SIZE, height: CORNER_SIZE, cursor: 'sw-resize' } },
  { dir: 'se', style: { bottom: 0, right: 0, width: CORNER_SIZE, height: CORNER_SIZE, cursor: 'se-resize' } },
];

export function ResizeHandles({ onResizeMouseDown }: ResizeHandlesProps) {
  return (
    <>
      {handles.map(({ dir, style }) => (
        <div
          key={dir}
          data-resize-handle
          onMouseDown={(e) => onResizeMouseDown(dir, e)}
          style={{
            position: 'absolute',
            ...style,
            zIndex: 100,
            background: 'transparent',
            pointerEvents: 'auto',
          }}
        />
      ))}
    </>
  );
}
