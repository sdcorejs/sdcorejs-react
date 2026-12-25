// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/customer), MIT.
import type { ReactNode } from 'react';
import { SdInform } from '../../../../../../components/inform/index.js';
import { SdSection } from '../../../../../../components/section/index.js';
import { SdInput } from '../../../../../../forms/input/index.js';
import { SdSwitch } from '../../../../../../forms/switch/index.js';
import { SdTextarea } from '../../../../../../forms/textarea/index.js';
import type { RecordForm } from '../../../utils/use-record-form.js';
import type { CustomerDto, CustomerSaveReq, CustomerType } from '../services/customer.model.js';
import { CustomerTypeSelect } from './customer-type-select.js';

/** What the form shows. VIP and active are switches here, and text in the request. */
export interface CustomerFormValue {
  readonly name: string;
  readonly type: CustomerType;
  readonly taxCode: string;
  readonly vip: boolean;
  readonly email: string;
  readonly phone: string;
  readonly address: string;
  readonly active: boolean;
  readonly note: string;
}

export const EMPTY_CUSTOMER: CustomerFormValue = {
  name: '',
  type: 'individual',
  taxCode: '',
  vip: false,
  email: '',
  phone: '',
  address: '',
  active: true,
  note: '',
};

export const customerFormValue = (customer: CustomerDto): CustomerFormValue => ({
  name: customer.name,
  type: customer.type,
  taxCode: customer.taxCode ?? '',
  vip: customer.tier === 'vip',
  email: customer.email,
  phone: customer.phone,
  address: customer.address,
  active: customer.status === 'active',
  note: customer.note ?? '',
});

export const customerSaveReq = ({
  vip,
  active,
  taxCode,
  note,
  ...value
}: CustomerFormValue): CustomerSaveReq => ({
  ...value,
  tier: vip ? 'vip' : 'standard',
  status: active ? 'active' : 'inactive',
  // Only a business has a tax code.
  taxCode: value.type === 'business' ? taxCode : null,
  note: note || null,
});

interface GroupProps {
  title: string;
  /** Shown while a field of the group stops the save. */
  warning?: string;
  autoId?: string;
  children: ReactNode;
}
function Group({ title, warning, autoId, children }: GroupProps) {
  return (
    <SdSection title={title}>
      <div className="sd-pattern-fields">
        {warning && <SdInform warning description={warning} autoId={autoId} />}
        {children}
      </div>
    </SdSection>
  );
}

/** The customer form in three groups, for the drawers that create and update. */
export function CustomerForm({ record }: { record: RecordForm<CustomerFormValue> }) {
  const { form, draft, errors, wrong, host } = record;
  const { value, patch } = draft;
  const stops = (...fields: (keyof CustomerFormValue)[]) => fields.some((field) => wrong.includes(field));
  return (
    <div ref={host} className="sd-pattern-stack">
      <Group
        title="Thông tin chung"
        warning={stops('name', 'type', 'taxCode', 'vip') ? 'Kiểm tra tên và loại khách hàng.' : undefined}
        autoId="customer-general-warning"
      >
        <SdInput
          form={form}
          name="name"
          label="Tên khách hàng"
          autoId="customer-name"
          model={value.name}
          onModelChange={(name) => patch({ name: name ?? '' })}
          inlineError={errors['name']}
          maxlength={120}
          required
        />
        <CustomerTypeSelect form={form} model={value.type} onModelChange={(type) => patch({ type })} />
        {value.type === 'business' && (
          <SdInput
            form={form}
            name="taxCode"
            label="Mã số thuế"
            autoId="customer-tax-code"
            model={value.taxCode}
            onModelChange={(taxCode) => patch({ taxCode: taxCode ?? '' })}
            inlineError={errors['taxCode']}
            maxlength={14}
            required
          />
        )}
        <SdSwitch
          form={form}
          name="vip"
          label="Khách VIP"
          model={value.vip}
          onModelChange={(vip) => patch({ vip: !!vip })}
        />
      </Group>
      <Group
        title="Liên hệ"
        warning={stops('email', 'phone', 'address') ? 'Kiểm tra email và số điện thoại.' : undefined}
        autoId="customer-contact-warning"
      >
        <SdInput
          form={form}
          name="email"
          label="Email"
          autoId="customer-email"
          model={value.email}
          onModelChange={(email) => patch({ email: email ?? '' })}
          inlineError={errors['email']}
          pattern="EMAIL"
          required
        />
        <SdInput
          form={form}
          name="phone"
          label="Điện thoại"
          autoId="customer-phone"
          model={value.phone}
          onModelChange={(phone) => patch({ phone: phone ?? '' })}
          inlineError={errors['phone']}
          maxlength={15}
          required
        />
        <SdInput
          form={form}
          name="address"
          label="Địa chỉ"
          autoId="customer-address"
          model={value.address}
          onModelChange={(address) => patch({ address: address ?? '' })}
          maxlength={200}
        />
      </Group>
      <Group title="Khác">
        <SdSwitch
          form={form}
          name="active"
          label="Đang hoạt động"
          model={value.active}
          onModelChange={(active) => patch({ active: !!active })}
        />
        <SdTextarea
          form={form}
          name="note"
          label="Ghi chú"
          model={value.note}
          onModelChange={(note) => patch({ note: note ?? '' })}
          maxlength={500}
        />
      </Group>
    </div>
  );
}
