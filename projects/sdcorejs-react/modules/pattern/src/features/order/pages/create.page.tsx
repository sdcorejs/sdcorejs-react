// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/order), MIT.
import { SdButton } from '../../../../../../components/button/index.js';
import { useSdNotify } from '../../../../../../services/notify/index.js';
import { SdPageForm } from '../../../../../layout/index.js';
import { useApiService } from '../../../core/pattern-runtime.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import { useRecordForm } from '../../../utils/use-record-form.js';
import { emptyOrder, OrderForm, orderSaveReq } from '../components/order-form.js';
import { OrderService } from '../services/order.service.js';

/** Creates an order: a form in groups with a table of contents, and lines that are edited in place. */
export default function CreatePage() {
  const orders = useApiService(OrderService);
  const notify = useSdNotify();
  const { href, go } = usePatternRouter();
  const list = href(['order']);
  const record = useRecordForm({
    id: 'order-create',
    initial: emptyOrder,
    compare: orderSaveReq,
    save: (value) => orders.create(orderSaveReq(value)),
    onSaved(order) {
      notify.success(`Đã tạo đơn ${order.code}.`);
      // Back on the page of the order leads to the list, not to the form again.
      go(href(['order', order.id, 'detail']), { replace: true });
    },
  });
  return (
    <SdPageForm
      title="Tạo mới đơn hàng"
      backLink={list}
      toc
      headerRight={
        <div className="sd-pattern-actions">
          <SdButton title="Huỷ" type="outline" autoId="order-cancel" onClick={() => go(list)} />
          <SdButton
            title="Tạo đơn hàng"
            prefixIcon="save"
            type="fill"
            color="primary"
            autoId="order-save"
            loading={record.saving}
            onClick={() => void record.submit()}
          />
        </div>
      }
    >
      <OrderForm record={record} />
    </SdPageForm>
  );
}
