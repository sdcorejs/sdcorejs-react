// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/category), MIT.
import { SdButton } from '../../../../../../components/button/index.js';
import { SdSideDrawer } from '../../../../../../components/side-drawer/index.js';
import { useSdNotify } from '../../../../../../services/notify/index.js';
import { useApiService } from '../../../core/pattern-runtime.js';
import { useFormDrawer } from '../../../utils/use-form-drawer.js';
import { useRecordForm } from '../../../utils/use-record-form.js';
import type { CategoryDto } from '../services/category.model.js';
import { CategoryService } from '../services/category.service.js';
import { CategoryForm, categorySaveReq, EMPTY_CATEGORY } from './category-form.js';

export interface CreateDrawerProps {
  /** The category to add one below. Null adds one at the top. */
  parent: Pick<CategoryDto, 'id' | 'name'> | null;
  onClosed: () => void;
}

export function CreateDrawer({ parent, onClosed }: CreateDrawerProps) {
  const categories = useApiService(CategoryService);
  const notify = useSdNotify();
  const record = useRecordForm({
    id: 'category-create',
    initial: EMPTY_CATEGORY,
    save: (value) => categories.create(categorySaveReq(value, parent?.id ?? null)),
    onSaved(category) {
      notify.success(`Đã tạo danh mục ${category.name}.`);
      close();
    },
  });
  const { drawer, close } = useFormDrawer({ dirty: record.draft.dirty, saving: record.saving });
  return (
    <SdSideDrawer
      {...drawer}
      title={parent ? 'Thêm danh mục con của ' + parent.name : 'Tạo danh mục'}
      autoId="category-create"
      onClosed={onClosed}
      footer={
        <SdButton
          title="Tạo danh mục"
          prefixIcon="save"
          type="fill"
          color="primary"
          autoId="category-save"
          loading={record.saving}
          onClick={() => void record.submit()}
        />
      }
    >
      <CategoryForm record={record} parentName={parent?.name} />
    </SdSideDrawer>
  );
}
