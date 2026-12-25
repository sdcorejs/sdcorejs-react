// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/customer), MIT.
import { useMemo } from 'react';
import { SdTable, type SdTableOption } from '../../../../../../components/table/index.js';
import { useApiService } from '../../../core/pattern-runtime.js';
import {
  debtStatusBadge,
  type CustomerDebtDto,
  type CustomerRelationProps,
} from '../services/customer.model.js';
import { CustomerService } from '../services/customer.service.js';
import { OrderLink } from '../../order/components/order-link.js';

/** What a customer still owes, by order. */
export function DebtsView({ customerId }: CustomerRelationProps) {
  const customers = useApiService(CustomerService);
  const option = useMemo<SdTableOption<CustomerDebtDto>>(
    () => ({
      type: 'server',
      rowKey: 'id',
      items: (_, req) => customers.debts(customerId, req),
      paginate: { pageSize: 10 },
      filter: {},
      columns: [
        {
          field: 'orderCode',
          title: 'Đơn hàng',
          type: 'string',
          width: '140px',
          cell: { templateRef: ({ item }) => <OrderLink id={item.orderId} code={item.orderCode} /> },
        },
        { field: 'dueDate', title: 'Hạn thanh toán', type: 'date', width: '160px' },
        {
          field: 'status',
          title: 'Trạng thái',
          type: 'values',
          option: {
            items: [
              { id: 'OVERDUE', name: 'Quá hạn' },
              { id: 'CURRENT', name: 'Trong hạn' },
            ],
            valueField: 'id',
            displayField: 'name',
          },
          useBadge: (_, debt) => debtStatusBadge(debt),
        },
        { field: 'amount', title: 'Còn nợ (₫)', type: 'number' },
      ],
    }),
    [customers, customerId],
  );
  return <SdTable autoId="customer-debts" syncQueryParams option={option} />;
}
