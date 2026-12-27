import { SdSection } from '../../../../../../components/section/index.js';
import { SdView } from '../../../../../../components/view/index.js';
import { SdInput } from '../../../../../../forms/input/index.js';
import { SdSwitch } from '../../../../../../forms/switch/index.js';
import type { RecordForm } from '../../../utils/use-record-form.js';
import type { CategoryDto, CategorySaveReq } from '../services/category.model.js';

export interface CategoryFormValue {
  readonly code: string;
  readonly name: string;
  readonly active: boolean;
}

export const EMPTY_CATEGORY: CategoryFormValue = { code: '', name: '', active: true };

export const categoryFormValue = ({ code, name, status }: CategoryDto): CategoryFormValue => ({
  code,
  name,
  active: status === 'active',
});

/** The drawer knows the parent. It cannot be changed in the form. */
export const categorySaveReq = (
  { code, name, active }: CategoryFormValue,
  parentId: string | null,
): CategorySaveReq => ({ code, name, parentId, status: active ? 'active' : 'inactive' });

export interface CategoryFormProps {
  record: RecordForm<CategoryFormValue>;
  parentName?: string | null;
  /** The code cannot change after the category is created. */
  editing?: boolean;
}

/** The form of a category, for the drawers that create and update. */
export function CategoryForm({ record, parentName, editing = false }: CategoryFormProps) {
  const { form, draft, errors, host } = record;
  const { value, patch } = draft;
  return (
    <div ref={host}>
      <SdSection title="Thông tin chung">
        <div className="sd-pattern-fields">
          <SdView label="Danh mục cha" display={parentName} />
          <SdInput
            form={form}
            name="code"
            label="Mã danh mục"
            autoId="category-code"
            model={value.code}
            onModelChange={(code) => patch({ code: code ?? '' })}
            inlineError={errors['code']}
            disabled={editing}
            maxlength={30}
            required
          />
          <SdInput
            form={form}
            name="name"
            label="Tên danh mục"
            autoId="category-name"
            model={value.name}
            onModelChange={(name) => patch({ name: name ?? '' })}
            inlineError={errors['name']}
            maxlength={100}
            required
          />
          <SdSwitch
            form={form}
            name="active"
            label="Đang dùng"
            model={value.active}
            onModelChange={(active) => patch({ active: !!active })}
          />
        </div>
      </SdSection>
    </div>
  );
}
