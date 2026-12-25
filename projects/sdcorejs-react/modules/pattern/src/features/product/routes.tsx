// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/product), MIT.
import { lazy } from 'react';
import type { PatternRoute } from '../../core/routing/pattern-route.js';
import { ProductRecord } from './components/product-record.js';

const ListPage = lazy(() => import('./pages/list.page.js'));
const CreatePage = lazy(() => import('./pages/create.page.js'));
const DetailPage = lazy(() => import('./pages/detail.page.js'));
const UpdatePage = lazy(() => import('./pages/update.page.js'));

/** Detail, create and update take the place of the list. It keeps its filters, its page and its scroll position. */
export const routes: readonly PatternRoute[] = [
  {
    path: '',
    permission: 'PATTERN_PRODUCT_R_LIST',
    render: ({ child }) => <ListPage child={child} />,
    children: [
      {
        path: 'create',
        permission: 'PATTERN_PRODUCT_C_CREATE',
        render: () => <CreatePage />,
      },
      {
        path: ':id/detail',
        permission: 'PATTERN_PRODUCT_R_DETAIL',
        render: ({ params: { id = '' } }) => (
          <ProductRecord id={id}>{(product) => <DetailPage product={product} />}</ProductRecord>
        ),
      },
      {
        path: ':id/update',
        permission: 'PATTERN_PRODUCT_U_UPDATE',
        render: ({ params: { id = '' } }) => (
          <ProductRecord id={id}>{(product) => <UpdatePage key={id} product={product} />}</ProductRecord>
        ),
      },
    ],
  },
];
