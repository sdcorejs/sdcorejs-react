import type { SdForm } from '../../../../../../forms/models/index.js';
import { SdSelect } from '../../../../../../forms/select/index.js';
import { CUSTOMER_TYPE_OPTIONS, type CustomerType } from '../services/customer.model.js';

export interface CustomerTypeSelectProps {
  form?: SdForm;
  model: CustomerType | null | undefined;
  onModelChange: (type: CustomerType) => void;
}

export function CustomerTypeSelect({ onModelChange, ...props }: CustomerTypeSelectProps) {
  return (
    <SdSelect
      {...props}
      name="type"
      label="Loại khách hàng"
      items={CUSTOMER_TYPE_OPTIONS}
      valueField="id"
      displayField="name"
      required
      clearable={false}
      onModelChange={(type) => onModelChange(type as CustomerType)}
    />
  );
}
