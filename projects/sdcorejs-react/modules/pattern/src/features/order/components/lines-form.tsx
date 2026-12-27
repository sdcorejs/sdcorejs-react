// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/order), MIT.
import { SdButton } from '../../../../../../components/button/index.js';
import { SdSection } from '../../../../../../components/section/index.js';
import { useSdFormat } from '../../../../../../pipes/index.js';
import type { RecordForm } from '../../../utils/use-record-form.js';
import { LineNumber, LineProduct, Star } from './line-fields.js';
import type { OrderFormValue } from './order-form.js';
import { lineAmount, useOrderLines } from './use-order-lines.js';

/**
 * The lines of an order in a plain `<table>`, edited in place. Choosing a product fills in the price; the amount and the
 * total follow. `LinesTableForm` draws the same lines with `SdTable`.
 */
export function LinesForm({ record }: { record: RecordForm<OrderFormValue> }) {
  const lines = useOrderLines(record);
  const { number } = useSdFormat();
  return (
    <SdSection
      title="Dòng hàng"
      headerRight={
        <SdButton
          title="Thêm dòng"
          prefixIcon="add"
          type="text"
          autoId="order-line-add"
          onClick={lines.add}
        />
      }
    >
      <div className="sd-pattern-lines">
        <table>
          <colgroup>
            <col />
            <col className="sd-pattern-lines__quantity" />
            <col className="sd-pattern-lines__money" />
            <col className="sd-pattern-lines__money" />
            <col className="sd-pattern-lines__action" />
          </colgroup>
          <thead>
            <tr>
              <th scope="col">
                Sản phẩm <Star />
              </th>
              <th scope="col" data-number="">
                Số lượng <Star />
              </th>
              <th scope="col" data-number="">
                Đơn giá (₫) <Star />
              </th>
              <th scope="col" data-number="">
                Thành tiền (₫)
              </th>
              <th scope="col">
                <span className="sd-pattern-hidden">Xoá dòng</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {lines.lines.map((line, index) => {
              const field = { record, actions: lines, line, index };
              return (
                <tr key={line.key} data-line={index}>
                  <td>
                    <LineProduct {...field} />
                  </td>
                  <td>
                    <LineNumber {...field} field="quantity" />
                  </td>
                  <td>
                    <LineNumber {...field} field="unitPrice" />
                  </td>
                  <td data-number="" data-autoid={`order-line-${index}-amount`}>
                    {number(lineAmount(line), 0)}
                  </td>
                  <td>
                    <SdButton
                      prefixIcon="delete"
                      type="text"
                      color="error"
                      size="sm"
                      tooltip="Xoá dòng"
                      autoId={`order-line-${index}-remove`}
                      disabled={lines.lines.length === 1}
                      onClick={() => lines.remove(line.key)}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" colSpan={3} data-number="">
                Tổng tiền (₫)
              </th>
              <td data-number="" data-autoid="order-total">
                <strong>{number(lines.total, 0)}</strong>
              </td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
    </SdSection>
  );
}
