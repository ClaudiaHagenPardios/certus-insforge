import { Suspense, lazy } from 'react';
import { PANEL_MODULES, PlaceholderModule } from './panel-modules/index';
import { PANEL_REGISTRY } from './registry';

const LEGACY_MODULES: Record<string, React.LazyExoticComponent<React.ComponentType>> = {
  'dashboard': lazy(() => import('../pages/DashboardPage')),
  'users': lazy(() => import('../pages/UsersPage')),
  'approvals': lazy(() => import('../pages/ApprovalsPage')),
  'playbooks': lazy(() => import('../pages/PlaybooksPage')),
  'system-config': lazy(() => import('../pages/SystemConfigPage')),
  'portfolio': lazy(() => import('../pages/PortfolioDashboardPage')),
};

interface ModuleLoaderProps {
  moduleId: string;
  params: Record<string, string>;
  panelId: number;
}

export function ModuleLoader({ moduleId }: ModuleLoaderProps) {
  // 1. Panel-native module (preferred)
  const panelModule = PANEL_MODULES[moduleId];
  if (panelModule) {
    const Comp = panelModule.component;
    return (
      <Suspense fallback={<div style={{ padding: 16, color: 'var(--term-text-dim)', fontSize: 11, fontFamily: 'var(--term-font-mono)' }}>Loading {moduleId}...</div>}>
        <Comp />
      </Suspense>
    );
  }

  // 2. Legacy full-page module (fallback)
  const Legacy = LEGACY_MODULES[moduleId];
  if (Legacy) {
    return (
      <Suspense fallback={<div style={{ padding: 16, color: 'var(--term-text-dim)', fontSize: 11, fontFamily: 'var(--term-font-mono)' }}>Loading {moduleId}...</div>}>
        <Legacy />
      </Suspense>
    );
  }

  // 3. Placeholder (unknown module)
  const manifest = PANEL_REGISTRY[moduleId];
  return <PlaceholderModule moduleId={moduleId} moduleName={manifest?.name ?? moduleId} />;
}
