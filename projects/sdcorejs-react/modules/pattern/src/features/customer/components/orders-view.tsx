// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/customer), MIT.
import { useMemo } from 'react';
import { SdTable, type SdTableOption } from '../../../../../../components/table/index.js';
import { useApiService } from '../../../core/pattern-runtime.js';
import {
  ORDER_STATUS_OPTIONS,
  orderStatusBadge,
  type OrderStatus,
} from '../../order/services/order.model.js';
import type { CustomerOrderDto, CustomerRelationProps } from '../services/customer.model.js';
import { CustomerService } from '../services/customer.service.js';
import { OrderLink } from '../../order/components/order-link.js';

/** All orders of a customer. The address keeps the filters and the page. */
export function OrdersView({ customerId }: CustomerRelationProps) {
  const customers = useApiService(CustomerService);
  const option = useMemo<SdTableOption<CustomerOrderDto>>(
    () => ({
      type: 'server',
      rowKey: 'id',
      items: (_, req) => customers.orders(customerId, req),
      paginate: { pageSize: 10 },
      filter: { hideInlineFilter: 'auto' },
      columns: [
        {
          field: 'code',
          title: 'Mã đơn',
          type: 'string',
          width: '140px',
          cell: { templateRef: ({ item }) => <OrderLink id={item.id} code={item.code} /> },
        },
        { field: 'createdAt', title: 'Ngày tạo', type: 'date', width: '160px' },
        {
          field: 'status',
          title: 'Trạng thái',
          type: 'values',
          option: { items: ORDER_STATUS_OPTIONS, valueField: 'id', displayField: 'name' },
          useBadge: (status) => orderStatusBadge(status as OrderStatus),
        },
        { field: 'total', title: 'Tổng tiền (₫)', type: 'number' },
      ],
    }),
    [customers, customerId],
  );
  return <SdTable autoId="customer-orders" syncQueryParams option={option} />;
}
