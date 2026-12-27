// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/approval), MIT.
import { lazy } from 'react';
import type { PatternRoute } from '../../core/routing/pattern-route.js';
import { ApprovalPanel } from './components/approval-panel.js';

const ListPage = lazy(() => import('./pages/list.page.js'));

/** The detail has an address of its own and shows beside the list. */
export const routes: readonly PatternRoute[] = [
  {
    path: '',
    permission: 'PATTERN_APPROVAL_R_LIST',
    render: ({ child, openParams }) => <ListPage child={child} selectedId={openParams?.['id'] ?? null} />,
    children: [
      {
        path: ':id',
        permission: 'PATTERN_APPROVAL_R_DETAIL',
        // One panel for all requests: moving to the next one does not start it again.
        render: ({ params: { id = '' } }) => <ApprovalPanel id={id} />,
      },
    ],
  },
];
