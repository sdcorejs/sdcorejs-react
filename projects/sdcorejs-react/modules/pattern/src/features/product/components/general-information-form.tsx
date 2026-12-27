import { SdSection } from '../../../../../../components/section/index.js';
import { SdInput } from '../../../../../../forms/input/index.js';
import { SdInputNumber } from '../../../../../../forms/input-number/index.js';
import type { RecordForm } from '../../../utils/use-record-form.js';
import type { ProductSaveReq } from '../services/product.model.js';
import { ProductStatusSelect } from './product-status-select.js';

export interface GeneralInformationFormProps {
  record: RecordForm<ProductSaveReq>;
  /** The code of a product stays what it was when it was created. */
  editing?: boolean;
}

/** The part "Thông tin chung" of the product form, for create and update. */
export function GeneralInformationForm({ record, editing }: GeneralInformationFormProps) {
  const { form, draft, errors } = record;
  const { value, patch } = draft;
  return (
    <SdSection title="Thông tin chung">
      <div className="sd-pattern-grid">
        <SdInput
          form={form}
          name="code"
          label="Mã sản phẩm"
          autoId="product-code"
          model={value.code}
          onModelChange={(code) => patch({ code: code ?? '' })}
          disabled={editing}
          inlineError={errors['code']}
          maxlength={20}
          required
        />
        <SdInput
          form={form}
          name="name"
          label="Tên sản phẩm"
          autoId="product-name"
          model={value.name}
          onModelChange={(name) => patch({ name: name ?? '' })}
          inlineError={errors['name']}
          maxlength={100}
          required
        />
        <SdInput
          form={form}
          name="unit"
          label="Đơn vị tính"
          autoId="product-unit"
          model={value.unit}
          onModelChange={(unit) => patch({ unit: unit ?? '' })}
          maxlength={20}
        />
        <SdInputNumber
          form={form}
          name="price"
          label="Giá bán (₫)"
          autoId="product-price"
          type="positive"
          precision={0}
          model={value.price}
          onModelChange={(price) => patch({ price })}
          inlineError={errors['price']}
          required
        />
        <ProductStatusSelect form={form} model={value.status} onModelChange={(status) => patch({ status })} />
      </div>
    </SdSection>
  );
}
