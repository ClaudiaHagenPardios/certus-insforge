import { createContext, useContext, useRef, useState, useEffect, type ReactNode } from 'react';
import './ModuleFrame.scss';

interface PanelContext {
  panelId: number;
  params: Record<string, string>;
  width: number;
  height: number;
  isActive: boolean;
  density: 'compact' | 'normal' | 'comfortable';
}

const PanelCtx = createContext<PanelContext>({
  panelId: 1, params: {}, width: 0, height: 0, isActive: false, density: 'normal',
});

export function usePanelContext() {
  return useContext(PanelCtx);
}

export function ModuleFrame({ panelId, params, isActive, density, children }: {
  panelId: number;
  params: Record<string, string>;
  isActive: boolean;
  density: 'compact' | 'normal' | 'comfortable';
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [dims, setDims] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const e = entries[0];
      if (e) setDims({ width: Math.round(e.contentRect.width), height: Math.round(e.contentRect.height) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <PanelCtx.Provider value={{ panelId, params, width: dims.width, height: dims.height, isActive, density }}>
      <div ref={ref} className="module-frame">{children}</div>
    </PanelCtx.Provider>
  );
}
