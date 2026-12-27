// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/import), MIT.
import { lazy } from 'react';
import type { PatternRoute } from '../../core/routing/pattern-route.js';

const FlowPage = lazy(() => import('./pages/flow.page.js'));

export const routes: readonly PatternRoute[] = [
  { path: '', permission: 'PATTERN_IMPORT_C_IMPORT', render: () => <FlowPage /> },
];
