// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/order), MIT.
import { lazy } from 'react';
import type { PatternRoute } from '../../core/routing/pattern-route.js';
import { OrderRecord, UpdatableOrder } from './components/order-record.js';

const ListPage = lazy(() => import('./pages/list.page.js'));
const CreatePage = lazy(() => import('./pages/create.page.js'));
const DetailPage = lazy(() => import('./pages/detail.page.js'));
const UpdatePage = lazy(() => import('./pages/update.page.js'));

/**
 * The detail opens in a drawer over the list or as a page, as the list is set. Create and update are always pages in the
 * place of the list.
 */
export const routes: readonly PatternRoute[] = [
  {
    path: '',
    permission: 'PATTERN_ORDER_R_LIST',
    render: ({ child, open }) => (
      <ListPage child={child} detail={open && open !== ':id/detail' ? 'page' : undefined} />
    ),
    children: [
      {
        path: 'create',
        permission: 'PATTERN_ORDER_C_CREATE',
        render: () => <CreatePage />,
      },
      {
        path: ':id/detail',
        permission: 'PATTERN_ORDER_R_DETAIL',
        render: ({ params: { id = '' } }) => <DetailPage key={id} id={id} />,
      },
      {
        path: ':id/update',
        permission: 'PATTERN_ORDER_U_UPDATE',
        render: ({ params: { id = '' } }) => (
          <OrderRecord id={id}>
            {(order) => (
              <UpdatableOrder order={order}>
                <UpdatePage key={id} order={order} />
              </UpdatableOrder>
            )}
          </OrderRecord>
        ),
      },
    ],
  },
];
