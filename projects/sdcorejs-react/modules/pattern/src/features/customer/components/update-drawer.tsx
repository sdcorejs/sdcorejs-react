// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/customer), MIT.
import { SdButton } from '../../../../../../components/button/index.js';
import { SdDataState } from '../../../../../../components/data-state/index.js';
import { SdSideDrawer } from '../../../../../../components/side-drawer/index.js';
import { useSdNotify } from '../../../../../../services/notify/index.js';
import { useApiService } from '../../../core/pattern-runtime.js';
import { RECORD_TIMEOUT } from '../../../core/routing/pattern-record.js';
import { useFormDrawer } from '../../../utils/use-form-drawer.js';
import { useRecordForm } from '../../../utils/use-record-form.js';
import { useResource } from '../../../utils/use-resource.js';
import type { CustomerDto } from '../services/customer.model.js';
import { CustomerService } from '../services/customer.service.js';
import { CustomerForm, customerFormValue, customerSaveReq, EMPTY_CUSTOMER } from './customer-form.js';

export interface UpdateDrawerProps {
  id: string;
  /** The record that the save returned. The page that shows the customer takes it over. */
  onSaved?: (customer: CustomerDto) => void;
  onClosed: () => void;
}

/**
 * Updates a customer in a drawer, over the list or the 360° profile. It opens at once and reads the record itself, not
 * the row of the table. The focus goes back to where the drawer was opened.
 */
export function UpdateDrawer({ id, onSaved, onClosed }: UpdateDrawerProps) {
  const customers = useApiService(CustomerService);
  const notify = useSdNotify();
  const record = useRecordForm({
    id: 'customer-update',
    initial: EMPTY_CUSTOMER,
    save: (value) => customers.update(id, customerSaveReq(value)),
    onSaved(customer) {
      notify.success('Đã cập nhật khách hàng.');
      onSaved?.(customer);
      close();
    },
  });
  const { reset } = record.draft;
  const { state, value, reload } = useResource(id, async (signal) => {
    const customer = await customers.detail(id, { signal, timeout: RECORD_TIMEOUT });
    reset(customerFormValue(customer));
    return customer;
  });
  const { drawer, close } = useFormDrawer({ dirty: record.draft.dirty, saving: record.saving });
  return (
    <SdSideDrawer
      {...drawer}
      title={'Cập nhật khách hàng' + (value ? ' #' + value.code : '')}
      width="600px"
      autoId="customer-update"
      onClosed={onClosed}
      footer={
        <SdButton
          title="Lưu"
          prefixIcon="save"
          type="fill"
          color="primary"
          autoId="customer-save"
          disabled={!value}
          loading={record.saving}
          onClick={() => void record.submit()}
        />
      }
    >
      <SdDataState state={state === 'ready' ? 'success' : state} retryable onRetry={reload}>
        {value && <CustomerForm record={record} />}
      </SdDataState>
    </SdSideDrawer>
  );
}
