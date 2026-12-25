// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/customer), MIT.
import { lazy } from 'react';
import type { PatternRoute } from '../../core/routing/pattern-route.js';
import { CustomerRecord } from './components/customer-record.js';

const ListPage = lazy(() => import('./pages/list.page.js'));
const ProfilePage = lazy(() => import('./pages/profile.page.js'));
const SheetPage = lazy(() => import('./pages/sheet.page.js'));

/**
 * Detail, create and update open in a drawer over the list, without an address of their own. The 360° profile and the
 * sheet are pages in the place of the list.
 */
export const routes: readonly PatternRoute[] = [
  {
    path: '',
    permission: 'PATTERN_CUSTOMER_R_LIST',
    render: ({ child }) => <ListPage child={child} />,
    children: [
      {
        path: ':id/360',
        permission: 'PATTERN_CUSTOMER_R_DETAIL',
        render: ({ params: { id = '' } }) => (
          <CustomerRecord id={id}>
            {(customer, onSaved) => <ProfilePage key={id} customer={customer} onSaved={onSaved} />}
          </CustomerRecord>
        ),
      },
      {
        path: ':id/sheet',
        permission: 'PATTERN_CUSTOMER_R_DETAIL',
        render: ({ params: { id = '' } }) => (
          <CustomerRecord id={id}>
            {(customer, onSaved) => <SheetPage key={id} customer={customer} onSaved={onSaved} />}
          </CustomerRecord>
        ),
      },
    ],
  },
];
