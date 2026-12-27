// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/partner), MIT.
import { lazy } from 'react';
import { PatternRedirect, type PatternRoute } from '../../core/routing/pattern-route.js';

const CreatePage = lazy(() => import('./pages/create.page.js'));

export const routes: readonly PatternRoute[] = [
  { path: '', render: () => <PatternRedirect to={['partner', 'create']} /> },
  { path: 'create', permission: 'PATTERN_PARTNER_C_CREATE', render: () => <CreatePage /> },
];
