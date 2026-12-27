// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/order), MIT.
import { SdButton } from '../../../../../../components/button/index.js';
import { useSdNotify } from '../../../../../../services/notify/index.js';
import { SdPageForm } from '../../../../../layout/index.js';
import { useApiService } from '../../../core/pattern-runtime.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import { useRecordForm } from '../../../utils/use-record-form.js';
import { OrderForm, orderFormValue, orderSaveReq } from '../components/order-form.js';
import type { OrderDto } from '../services/order.model.js';
import { OrderService } from '../services/order.service.js';

/** Updates an order. A customer who is no longer active still shows, and an error of the API stands on its line. */
export default function UpdatePage({ order }: { order: OrderDto }) {
  const orders = useApiService(OrderService);
  const notify = useSdNotify();
  const { href, go } = usePatternRouter();
  const detail = href(['order', order.id, 'detail']);
  const record = useRecordForm({
    id: 'order-update',
    initial: () => orderFormValue(order),
    compare: orderSaveReq,
    save: (value) => orders.update(order.id, orderSaveReq(value)),
    onSaved() {
      notify.success('Đã cập nhật đơn hàng.');
      go(detail, { replace: true });
    },
  });
  return (
    <SdPageForm
      title={'Cập nhật đơn hàng #' + order.code}
      backLink={detail}
      toc
      headerRight={
        <div className="sd-pattern-actions">
          <SdButton title="Huỷ" type="outline" autoId="order-cancel" onClick={() => go(detail)} />
          <SdButton
            title="Lưu"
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
