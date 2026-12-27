// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/category), MIT.
import { lazy } from 'react';
import type { PatternRoute } from '../../core/routing/pattern-route.js';

const ListPage = lazy(() => import('./pages/list.page.js'));

/** Create and update open in a drawer over the tree, without an address of their own. */
export const routes: readonly PatternRoute[] = [
  { path: '', permission: 'PATTERN_CATEGORY_R_LIST', render: () => <ListPage /> },
];
