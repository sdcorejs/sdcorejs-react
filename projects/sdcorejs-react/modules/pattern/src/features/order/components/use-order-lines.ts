// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/order), MIT.
import { useApiService } from '../../../core/pattern-runtime.js';
import type { RecordForm } from '../../../utils/use-record-form.js';
import { ProductService } from '../../product/services/product.service.js';
import type { OrderLineDto } from '../services/order.model.js';
import type { OrderFormValue } from './order-form.js';

/** A line while the user edits it. `key` stays with the line when others are removed. */
export interface OrderLineValue {
  readonly key: string;
  readonly productId: string | null;
  readonly quantity: number | null;
  readonly unitPrice: number | null;
}

let made = 0;
const newKey = () => 'line-' + ++made;
export const emptyLine = (): OrderLineValue => ({
  key: newKey(),
  productId: null,
  quantity: 1,
  unitPrice: 0,
});
export const lineOf = (line: OrderLineDto): OrderLineValue => ({ ...line, key: newKey() });

export const lineAmount = ({ quantity, unitPrice }: OrderLineValue) => (quantity ?? 0) * (unitPrice ?? 0);

/** The lines of an order: adding, removing and changing them. `LinesForm` and `LinesTableForm` only draw them. */
export function useOrderLines({ draft, clearErrors }: RecordForm<OrderFormValue>) {
  const products = useApiService(ProductService);
  const { value, patch } = draft;
  const { lines } = value;
  const change = (
    key: string,
    fields: Partial<OrderLineValue> | ((line: OrderLineValue) => Partial<OrderLineValue>),
  ) =>
    patch((old) => ({
      lines: old.lines.map((line) =>
        line.key === key ? { ...line, ...(typeof fields === 'function' ? fields(line) : fields) } : line,
      ),
    }));
  return {
    lines,
    total: lines.reduce((sum, line) => sum + lineAmount(line), 0),
    change,
    add: () => patch((old) => ({ lines: [...old.lines, emptyLine()] })),
    remove(key: string) {
      // The API names a line by its place. The places move now.
      clearErrors();
      patch((old) => ({ lines: old.lines.filter((line) => line.key !== key) }));
    },
    /** Choosing a product fills in its price of today. */
    async pick(key: string, productId: string | null) {
      change(key, { productId });
      if (!productId) return;
      try {
        const { price } = await products.cachedDetail(productId);
        // The user may have chosen another product meanwhile.
        change(key, (line) => (line.productId === productId ? { unitPrice: price } : {}));
      } catch {
        // The price stays as it is. The user can type it.
      }
    },
  };
}
