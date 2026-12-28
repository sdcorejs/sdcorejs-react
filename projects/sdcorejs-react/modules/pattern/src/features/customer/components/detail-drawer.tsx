// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/customer), MIT.
import { useState } from 'react';
import { SdBadge } from '../../../../../../components/badge/index.js';
import { SdButton } from '../../../../../../components/button/index.js';
import { SdDataState } from '../../../../../../components/data-state/index.js';
import { SdSideDrawer } from '../../../../../../components/side-drawer/index.js';
import { useSdConfirm } from '../../../../../../services/confirm/index.js';
import { useSdNotify } from '../../../../../../services/notify/index.js';
import { SdPermission } from '../../../../../permission/index.js';
import { useApiService } from '../../../core/pattern-runtime.js';
import { RECORD_TIMEOUT } from '../../../core/routing/pattern-record.js';
import { apiErrorMessage, recordFailure } from '../../../utils/api-error.js';
import { useResource } from '../../../utils/use-resource.js';
import { customerStatusBadge, customerTypeName } from '../services/customer.model.js';
import { CustomerService } from '../services/customer.service.js';
import { CustomerView } from './customer-view.js';

export interface DetailDrawerProps {
  id: string;
  /** The list shows the drawer that updates in place of this one, so two never lie over each other. */
  onUpdate: () => void;
  /** The list closes this drawer and opens the page of the profile. */
  onProfile: () => void;
  onClosed: () => void;
}

/**
 * The details of a customer in a drawer over the list. It opens at once and reads the record itself, not the row of the
 * table. Deleting is rare and cannot be undone: a red icon in the header, next to the close button. The footer has what
 * is used often. There is no button to close: the header has one.
 */
export function DetailDrawer({ id, onUpdate, onProfile, onClosed }: DetailDrawerProps) {
  const customers = useApiService(CustomerService);
  const confirm = useSdConfirm();
  const notify = useSdNotify();
  const [open, setOpen] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const {
    state,
    value: customer,
    error,
    reload,
  } = useResource(id, (signal) => customers.detail(id, { signal, timeout: RECORD_TIMEOUT }));

  const failure = recordFailure(error);

  async function remove() {
    if (!customer) return;
    try {
      await confirm.confirm(`Xóa khách hàng ${customer.name}? Thao tác không hoàn tác được.`, {
        title: 'Xóa khách hàng',
        yesTitle: 'Xóa',
        noTitle: 'Không xóa',
        yesButtonColor: 'error',
      });
    } catch {
      return;
    }
    setDeleting(true);
    try {
      await customers.delete(customer.id);
      notify.success(`Đã xóa khách hàng ${customer.name}.`);
      setOpen(false);
    } catch (error) {
      notify.error(apiErrorMessage(error, 'Không xóa được khách hàng.'));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <SdSideDrawer
      open={open}
      onOpenChange={setOpen}
      width="600px"
      autoId="customer-detail"
      title="Chi tiết khách hàng"
      headerLeft={
        customer && (
          <div className="sd-pattern-two-lines">
            <span className="sd-pattern-actions">
              <span>{`Chi tiết khách hàng #${customer.code}`}</span>
              <SdBadge {...customerStatusBadge(customer.status)} />
            </span>
            <small>{`${customerTypeName(customer.type)} · ${customer.phone}`}</small>
          </div>
        )
      }
      headerRight={
        <SdPermission permission="PATTERN_CUSTOMER_D_DELETE">
          <SdButton
            prefixIcon="delete"
            tooltip="Xóa khách hàng"
            type="text"
            color="error"
            autoId="customer-delete"
            disabled={!customer}
            loading={deleting}
            onClick={() => void remove()}
          />
        </SdPermission>
      }
      onClosed={onClosed}
      footer={
        <>
          <SdButton
            title="Hồ sơ 360°"
            prefixIcon="contact_page"
            type="outline"
            autoId="customer-profile"
            disabled={!customer}
            onClick={onProfile}
          />
          <SdPermission permission="PATTERN_CUSTOMER_U_UPDATE">
            <SdButton
              title="Cập nhật khách hàng"
              prefixIcon="edit"
              type="fill"
              color="primary"
              autoId="customer-update"
              disabled={!customer}
              onClick={onUpdate}
            />
          </SdPermission>
        </>
      }
    >
      <SdDataState
        state={state === 'ready' ? 'success' : state === 'error' ? failure : 'loading'}
        retryable={failure === 'error'}
        onRetry={reload}
      >
        {customer && <CustomerView customer={customer} />}
      </SdDataState>
    </SdSideDrawer>
  );
}
