// src/modules/panel-modules/PlaceholderModule.tsx
import { usePanelContext } from '../ModuleFrame';

export function PlaceholderModule({ moduleId, moduleName }: { moduleId: string; moduleName: string }) {
  const { width, height, panelId } = usePanelContext();

  return (
    <div style={{ padding: 16, fontFamily: 'var(--term-font-mono)', fontSize: 12 }}>
      <div style={{ color: 'var(--term-text-muted)', marginBottom: 8, textTransform: 'uppercase', fontSize: 10, letterSpacing: '0.1em' }}>
        {moduleName}
      </div>
      <div style={{ color: 'var(--term-text-dim)', fontSize: 11 }}>
        {moduleId} | Panel {panelId} | {width}&times;{height}
      </div>
      <div style={{ color: '#333333', fontSize: 10, marginTop: 8 }}>
        Module not yet implemented
      </div>
    </div>
  );
}
