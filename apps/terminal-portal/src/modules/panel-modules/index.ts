// src/modules/panel-modules/index.ts
import type { ComponentType } from 'react';
import { lazy } from 'react';
import { PositionDetailModule } from './PositionDetailModule';
import { BookGridModule } from './BookGridModule';
import { MarketplacePanel } from '../../marketplace/MarketplacePanel';

const DesignSystemPanel = lazy(() =>
  import('../../design-system/DesignSystemPanel').then((m) => ({ default: m.DesignSystemPanel })),
);

const TopBarEditor = lazy(() =>
  import('../../shell/topbar/TopBarEditor').then((m) => ({ default: m.TopBarEditor })),
);

export const PANEL_MODULES: Record<string, { component: ComponentType; name: string }> = {
  'position-detail': { component: PositionDetailModule, name: 'Position Detail' },
  'book-grid': { component: BookGridModule, name: 'Book Grid' },
  'panel-marketplace': { component: MarketplacePanel, name: 'Panel Marketplace' },
  'design-system': { component: DesignSystemPanel, name: 'Design System' },
  'topbar-editor': { component: TopBarEditor, name: 'TopBar Editor' },
};

export { PlaceholderModule } from './PlaceholderModule';
