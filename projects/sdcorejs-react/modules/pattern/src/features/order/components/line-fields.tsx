import { SdInputNumber } from '../../../../../../forms/input-number/index.js';
import type { RecordForm } from '../../../utils/use-record-form.js';
import { ProductSelect } from '../../product/components/product-select.js';
import type { OrderFormValue } from './order-form.js';
import type { OrderLineValue, useOrderLines } from './use-order-lines.js';

export interface LineFieldProps {
  record: RecordForm<OrderFormValue>;
  actions: Pick<ReturnType<typeof useOrderLines>, 'change' | 'pick'>;
  line: OrderLineValue;
  /** Place of the line. The API names its errors `lines.<index>.<field>`. */
  index: number;
}

/** The product of a line. The error, of the form or of the API, is an icon in the field, so the line keeps its height. */
export function LineProduct({ record: { form, errors }, actions, line, index }: LineFieldProps) {
  const name = `lines.${index}.productId`;
  return (
    <ProductSelect
      form={form}
      name={name}
      label=""
      aria-label={`Sản phẩm, dòng ${index + 1}`}
      size="sm"
      hideInlineError
      autoId={`order-line-${index}-product`}
      model={line.productId}
      onModelChange={(id) => void actions.pick(line.key, id)}
      inlineError={errors[name]}
      required
    />
  );
}

export function LineNumber({
  record: { form, errors },
  actions,
  line,
  index,
  field,
}: LineFieldProps & { field: 'quantity' | 'unitPrice' }) {
  const name = `lines.${index}.${field}`;
  return (
    <SdInputNumber
      form={form}
      name={name}
      aria-label={`${field === 'quantity' ? 'Số lượng' : 'Đơn giá'}, dòng ${index + 1}`}
      size="sm"
      hideInlineError
      type="positive"
      precision={0}
      autoId={`order-line-${index}-${field === 'quantity' ? 'quantity' : 'unit-price'}`}
      model={line[field]}
      onModelChange={(value) => actions.change(line.key, { [field]: value ?? null })}
      inlineError={errors[name]}
      required
    />
  );
}

/** The star of a required column. The fields tell a screen reader themselves. */
export const Star = () => (
  <span className="sd-pattern-star" aria-hidden="true">
    *
  </span>
);
