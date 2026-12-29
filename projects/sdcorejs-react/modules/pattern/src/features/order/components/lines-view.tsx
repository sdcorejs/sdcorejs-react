// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/order), MIT.
import { useMemo } from 'react';
import { SdSection } from '../../../../../../components/section/index.js';
import { SdTable, type SdTableOption } from '../../../../../../components/table/index.js';
import { useApiService } from '../../../core/pattern-runtime.js';
import { useResource } from '../../../utils/use-resource.js';
import { ProductService } from '../../product/services/product.service.js';
import type { OrderLineDto } from '../services/order.model.js';

/** The name of a product by ID. The ID itself never shows, and a failure does not look like an empty name. */
function ProductName({ id }: { id: string }) {
  const products = useApiService(ProductService);
  const { state, value } = useResource(id, () => products.cachedDetail(id));
  return <span>{value?.name ?? (state === 'error' ? 'Không tải được tên' : '…')}</span>;
}

/** The lines of an order to read. */
export function LinesView({ lines }: { lines: readonly OrderLineDto[] }) {
  const option = useMemo<SdTableOption<OrderLineDto & { amount: number }>>(() => {
    const items = lines.map((line) => ({ ...line, amount: line.quantity * line.unitPrice }));
    return {
      type: 'local',
      items: () => items,
      paginate: { pageSize: 50 },
      // A few lines need no filter, neither under the titles nor above the cards.
      filter: { disabled: items.length <= 10 },
      // Nothing in these rows takes the focus, so a phone could not scroll the columns with a keyboard.
      mobile: {
        template: {
          data: () => ({ title: 'productId', highlight: 'amount', fields: ['quantity', 'unitPrice'] }),
        },
      },
      columns: [
        {
          field: 'productId',
          title: 'Sản phẩm',
          type: 'string',
          minWidth: '200px',
          cell: { templateRef: ({ item }) => <ProductName id={item.productId} /> },
        },
        { field: 'quantity', title: 'Số lượng', type: 'number', width: '110px' },
        { field: 'unitPrice', title: 'Đơn giá (₫)', type: 'number', width: '140px' },
        { field: 'amount', title: 'Thành tiền (₫)', type: 'number', width: '150px' },
      ],
    };
  }, [lines]);
  return (
    <SdSection title="Dòng hàng">
      <SdTable autoId="order-lines" option={option} />
    </SdSection>
  );
}
