// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/order), MIT.
import { SdSection } from '../../../../../../components/section/index.js';
import { SdSelect } from '../../../../../../forms/select/index.js';
import { SdTextarea } from '../../../../../../forms/textarea/index.js';
import { queryOf } from '../../../core/routing/pattern-address.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import type { RecordForm } from '../../../utils/use-record-form.js';
import { CustomerSelect } from '../../customer/components/customer-select.js';
import {
  ORDER_CHANNELS,
  ORDER_PAYMENTS,
  ORDER_WAREHOUSES,
  type OrderDto,
  type OrderSaveReq,
} from '../services/order.model.js';
import { LinesForm } from './lines-form.js';
import { LinesTableForm } from './lines-table-form.js';
import { emptyLine, lineOf, type OrderLineValue } from './use-order-lines.js';

export interface OrderFormValue {
  readonly customerId: string | null;
  readonly channel: string;
  readonly warehouse: string;
  readonly payment: string;
  readonly note: string;
  readonly lines: readonly OrderLineValue[];
}

/** A new order starts with one empty line. */
export const emptyOrder = (): OrderFormValue => ({
  customerId: null,
  channel: ORDER_CHANNELS[0],
  warehouse: ORDER_WAREHOUSES[0],
  payment: ORDER_PAYMENTS[0],
  note: '',
  lines: [emptyLine()],
});

export const orderFormValue = (order: OrderDto): OrderFormValue => ({
  customerId: order.customerId,
  channel: order.channel,
  warehouse: order.warehouse,
  payment: order.payment,
  note: order.note ?? '',
  lines: order.lines.length ? order.lines.map(lineOf) : [emptyLine()],
});

export const orderSaveReq = ({ customerId, note, lines, ...value }: OrderFormValue): OrderSaveReq => ({
  ...value,
  customerId: customerId ?? '',
  note: note || null,
  lines: lines.map(({ productId, quantity, unitPrice }) => ({
    productId: productId ?? '',
    quantity: quantity ?? 0,
    unitPrice: unitPrice ?? 0,
  })),
});

const options = (values: readonly string[]) => values.map((value) => ({ value }));
const CHOICES = [
  { name: 'channel', label: 'Kênh bán', items: options(ORDER_CHANNELS) },
  { name: 'warehouse', label: 'Kho xuất', items: options(ORDER_WAREHOUSES) },
  { name: 'payment', label: 'Thanh toán', items: options(ORDER_PAYMENTS) },
] as const;

/** The form of an order: the head, the lines and a note. */
export function OrderForm({ record }: { record: RecordForm<OrderFormValue> }) {
  const { form, draft, errors, host } = record;
  const { value, patch } = draft;
  // `?lines=table` draws the lines with SdTable, to compare it with the plain table. A real screen picks one.
  const { url } = usePatternRouter();
  const Lines = queryOf(url).get('lines') === 'table' ? LinesTableForm : LinesForm;
  return (
    <div ref={host} className="sd-pattern-stack">
      <SdSection title="Thông tin chung">
        <div className="sd-pattern-grid">
          <CustomerSelect
            form={form}
            autoId="order-customer"
            model={value.customerId}
            onModelChange={(customerId) => patch({ customerId })}
            inlineError={errors['customerId']}
            required
          />
          {CHOICES.map(({ name, label, items }) => (
            <SdSelect
              key={name}
              form={form}
              name={name}
              label={label}
              model={value[name]}
              onModelChange={(next) => patch({ [name]: next as string })}
              inlineError={errors[name]}
              items={items}
              valueField="value"
              displayField="value"
              clearable={false}
              required
            />
          ))}
        </div>
      </SdSection>
      <Lines record={record} />
      <SdSection title="Ghi chú">
        <div className="sd-pattern-fields">
          <SdTextarea
            form={form}
            name="note"
            label="Ghi chú nội bộ"
            model={value.note}
            onModelChange={(note) => patch({ note: note ?? '' })}
            maxlength={500}
          />
        </div>
      </SdSection>
    </div>
  );
}
