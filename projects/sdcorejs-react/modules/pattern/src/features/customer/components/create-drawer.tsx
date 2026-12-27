// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/customer), MIT.
import { SdButton } from '../../../../../../components/button/index.js';
import { SdSideDrawer } from '../../../../../../components/side-drawer/index.js';
import { useSdNotify } from '../../../../../../services/notify/index.js';
import { useApiService } from '../../../core/pattern-runtime.js';
import { useFormDrawer } from '../../../utils/use-form-drawer.js';
import { useRecordForm } from '../../../utils/use-record-form.js';
import { CustomerService } from '../services/customer.service.js';
import { CustomerForm, customerSaveReq, EMPTY_CUSTOMER } from './customer-form.js';

/**
 * Creates a customer in a drawer over the list. The API answers a used email on its field. A save closes the drawer, and
 * the list reads again.
 */
export function CreateDrawer({ onClosed }: { onClosed: () => void }) {
  const customers = useApiService(CustomerService);
  const notify = useSdNotify();
  const record = useRecordForm({
    id: 'customer-create',
    initial: EMPTY_CUSTOMER,
    save: (value) => customers.create(customerSaveReq(value)),
    onSaved(customer) {
      notify.success(`Đã tạo khách hàng ${customer.code}.`);
      close();
    },
  });
  const { drawer, close } = useFormDrawer({ dirty: record.draft.dirty, saving: record.saving });
  return (
    <SdSideDrawer
      {...drawer}
      title="Tạo khách hàng"
      width="600px"
      autoId="customer-create"
      onClosed={onClosed}
      footer={
        <SdButton
          title="Tạo khách hàng"
          prefixIcon="save"
          type="fill"
          color="primary"
          autoId="customer-save"
          loading={record.saving}
          onClick={() => void record.submit()}
        />
      }
    >
      <CustomerForm record={record} />
    </SdSideDrawer>
  );
}
