import type { SdForm } from '../../../../../../forms/models/index.js';
import { SdSelect } from '../../../../../../forms/select/index.js';
import { PRODUCT_STATUS_OPTIONS, type ProductStatus } from '../services/product.model.js';

export interface ProductStatusSelectProps {
  form?: SdForm;
  name?: string;
  label?: string;
  required?: boolean;
  model: ProductStatus | null | undefined;
  onModelChange: (status: ProductStatus) => void;
}

/** The status of a product. The choices and their labels belong to the feature, a screen only binds the value. */
export function ProductStatusSelect({
  name = 'status',
  label = 'Trạng thái',
  required = true,
  onModelChange,
  ...props
}: ProductStatusSelectProps) {
  return (
    <SdSelect
      {...props}
      name={name}
      label={label}
      items={PRODUCT_STATUS_OPTIONS}
      valueField="id"
      displayField="name"
      required={required}
      clearable={false}
      onModelChange={(status) => onModelChange(status as ProductStatus)}
    />
  );
}
