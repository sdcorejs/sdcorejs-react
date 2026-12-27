// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/order), MIT.
import { createContext, useContext, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { SdButton } from '../../../../../../components/button/index.js';
import { SdSection } from '../../../../../../components/section/index.js';
import { SdTable, type SdTableOption, type SdTableRef } from '../../../../../../components/table/index.js';
import { useSdFormat } from '../../../../../../pipes/index.js';
import type { RecordForm } from '../../../utils/use-record-form.js';
import { LineNumber, LineProduct, Star, type LineFieldProps } from './line-fields.js';
import type { OrderFormValue } from './order-form.js';
import { lineAmount, useOrderLines, type OrderLineValue } from './use-order-lines.js';

/** A row only says which line it is. Its cells read the rest. */
interface Row extends Pick<OrderLineValue, 'key'> {
  productId?: string;
  quantity?: number;
  unitPrice?: number;
  amount?: number;
}
type Actions = ReturnType<typeof useOrderLines>;

/**
 * The table keeps its option for as long as the form is open. Its cells read the lines from here, so typing in one field
 * does not read the table again.
 */
const LinesContext = createContext<{ record: RecordForm<OrderFormValue>; actions: Actions } | null>(null);

function Cell({ id, children }: { id: string; children: (field: LineFieldProps) => ReactNode }) {
  const context = useContext(LinesContext);
  const index = context?.actions.lines.findIndex(({ key }) => key === id) ?? -1;
  const line = context?.actions.lines[index];
  return context && line ? children({ ...context, line, index }) : null;
}
function Amount({ line, index }: LineFieldProps) {
  const { number } = useSdFormat();
  return <strong data-autoid={`order-line-${index}-amount`}>{number(lineAmount(line), 0)}</strong>;
}
function Add() {
  const context = useContext(LinesContext);
  return (
    <SdButton
      tooltip="Thêm dòng"
      prefixIcon="add"
      size="sm"
      type="light"
      color="primary"
      autoId="order-line-add"
      onClick={() => context?.actions.add()}
    />
  );
}
const required = (title: string) => ({
  title,
  templateRef: () => (
    <>
      {title} <Star />
    </>
  ),
});

/**
 * The lines of an order in an `SdTable`: local, without pages and without filters. The button that adds a line is in the
 * header of the last column, above the buttons that remove one.
 */
export function LinesTableForm({ record }: { record: RecordForm<OrderFormValue> }) {
  const actions = useOrderLines(record);
  const { number } = useSdFormat();
  const table = useRef<SdTableRef<Row>>(null);
  const { lines } = actions;
  const keys = lines.map(({ key }) => key).join();
  const latest = useRef(actions);
  useEffect(() => {
    latest.current = actions;
  });
  const drawn = useRef(keys);
  useEffect(() => {
    if (drawn.current === keys) return;
    drawn.current = keys;
    table.current?.reload();
  }, [keys]);

  const option = useMemo<SdTableOption<Row>>(
    () => ({
      type: 'local',
      items: () => latest.current.lines.map(({ key }) => ({ key })),
      rowKey: 'key',
      filter: { disabled: true },
      paginate: { hidden: true, pageSize: 200 },
      reload: { visible: false },
      config: { visible: false },
      columns: [
        {
          field: 'productId',
          title: required('Sản phẩm'),
          type: 'string',
          minWidth: '180px',
          cell: {
            templateRef: ({ item }) => <Cell id={item.key}>{(field) => <LineProduct {...field} />}</Cell>,
          },
        },
        {
          field: 'quantity',
          title: required('Số lượng'),
          type: 'number',
          width: '96px',
          cell: {
            templateRef: ({ item }) => (
              <Cell id={item.key}>{(field) => <LineNumber {...field} field="quantity" />}</Cell>
            ),
          },
        },
        {
          field: 'unitPrice',
          title: required('Đơn giá (₫)'),
          type: 'number',
          width: '128px',
          cell: {
            templateRef: ({ item }) => (
              <Cell id={item.key}>{(field) => <LineNumber {...field} field="unitPrice" />}</Cell>
            ),
          },
        },
        {
          field: 'amount',
          title: 'Thành tiền (₫)',
          type: 'number',
          width: '128px',
          cell: { templateRef: ({ item }) => <Cell id={item.key}>{(field) => <Amount {...field} />}</Cell> },
        },
      ],
      command: {
        header: () => <Add />,
        commands: [
          {
            title: 'Xoá dòng',
            icon: 'delete',
            color: 'error',
            disabled: () => latest.current.lines.length === 1,
            click: ({ key }) => latest.current.remove(key),
          },
        ],
      },
    }),
    [],
  );
  const shared = useMemo(() => ({ record, actions }), [record, actions]);
  return (
    <SdSection title="Dòng hàng">
      <LinesContext value={shared}>
        <SdTable ref={table} autoId="order-lines" option={option} />
      </LinesContext>
      <div className="sd-pattern-lines__summary">
        <span>{lines.length + ' dòng hàng'}</span>
        <strong>
          Tổng tiền: <span data-autoid="order-total">{number(actions.total, 0)}</span> ₫
        </strong>
      </div>
    </SdSection>
  );
}
