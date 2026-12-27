// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/category), MIT.
import { SdButton } from '../../../../../../components/button/index.js';
import { SdDataState } from '../../../../../../components/data-state/index.js';
import { SdSideDrawer } from '../../../../../../components/side-drawer/index.js';
import { useSdNotify } from '../../../../../../services/notify/index.js';
import { useApiService } from '../../../core/pattern-runtime.js';
import { RECORD_TIMEOUT } from '../../../core/routing/pattern-record.js';
import { useFormDrawer } from '../../../utils/use-form-drawer.js';
import { useRecordForm } from '../../../utils/use-record-form.js';
import { useResource } from '../../../utils/use-resource.js';
import { CategoryService } from '../services/category.service.js';
import { CategoryForm, categoryFormValue, categorySaveReq, EMPTY_CATEGORY } from './category-form.js';

/** Updates a category. The drawer opens at once and reads the record itself, not the row of the table. */
export function UpdateDrawer({ id, onClosed }: { id: string; onClosed: () => void }) {
  const categories = useApiService(CategoryService);
  const notify = useSdNotify();
  const record = useRecordForm({
    id: 'category-update',
    initial: EMPTY_CATEGORY,
    save: (value) => categories.update(id, categorySaveReq(value, category?.parentId ?? null)),
    onSaved() {
      notify.success('Đã cập nhật danh mục.');
      close();
    },
  });
  const { reset } = record.draft;
  const {
    state,
    value: category,
    reload,
  } = useResource(id, async (signal) => {
    const found = await categories.detail(id, { signal, timeout: RECORD_TIMEOUT });
    reset(categoryFormValue(found));
    return found;
  });
  const parentId = category?.parentId ?? null;
  const parent = useResource(parentId, (signal) => categories.detail(parentId ?? '', { signal }));
  const { drawer, close } = useFormDrawer({ dirty: record.draft.dirty, saving: record.saving });
  return (
    <SdSideDrawer
      {...drawer}
      title={'Cập nhật danh mục' + (category ? ' ' + category.code : '')}
      autoId="category-update"
      onClosed={onClosed}
      footer={
        <SdButton
          title="Lưu"
          prefixIcon="save"
          type="fill"
          color="primary"
          autoId="category-save"
          disabled={!category}
          loading={record.saving}
          onClick={() => void record.submit()}
        />
      }
    >
      <SdDataState state={state === 'ready' ? 'success' : state} retryable onRetry={reload}>
        {category && <CategoryForm record={record} parentName={parent.value?.name} editing />}
      </SdDataState>
    </SdSideDrawer>
  );
}
