// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/category), MIT.
import { useMemo, useRef, useState } from 'react';
import { SdButton } from '../../../../../../components/button/index.js';
import { SdTable, type SdTableOption, type SdTableRef } from '../../../../../../components/table/index.js';
import { useSdConfirm } from '../../../../../../services/confirm/index.js';
import { useSdNotify } from '../../../../../../services/notify/index.js';
import { SdPageList } from '../../../../../layout/index.js';
import { SdPermission, useSdPermission } from '../../../../../permission/index.js';
import { useApiService } from '../../../core/pattern-runtime.js';
import { ReloadAfterChanges } from '../../../services/record-changes.js';
import { apiErrorMessage } from '../../../utils/api-error.js';
import { CreateDrawer } from '../components/create-drawer.js';
import { UpdateDrawer } from '../components/update-drawer.js';
import {
  CATEGORY_MAX_LEVEL,
  CATEGORY_STATUS_OPTIONS,
  categoryStatusBadge,
  type CategoryDto,
  type CategoryNodeDto,
  type CategoryStatus,
} from '../services/category.model.js';
import { CategoryService } from '../services/category.service.js';

/** The drawer over the tree: a new category, below `parent` or at the top, or the one to update. */
type CategoryDrawer =
  | { readonly type: 'create'; readonly parent: Pick<CategoryDto, 'id' | 'name'> | null }
  | { readonly type: 'update'; readonly id: string };

/**
 * Categories in a tree of three levels. The name opens the drawer that updates. Each row can get a category below it, up
 * to the third level, and can be deleted. The API refuses while there are categories below it.
 */
export default function ListPage() {
  const categories = useApiService(CategoryService);
  const confirm = useSdConfirm();
  const notify = useSdNotify();
  const { hasPermission } = useSdPermission();
  const table = useRef<SdTableRef<CategoryNodeDto>>(null);
  const [drawer, setDrawer] = useState<CategoryDrawer | null>(null);
  const canCreate = hasPermission('PATTERN_CATEGORY_C_CREATE');
  const canUpdate = hasPermission('PATTERN_CATEGORY_U_UPDATE');
  const canDelete = hasPermission('PATTERN_CATEGORY_D_DELETE');

  const option = useMemo<SdTableOption<CategoryNodeDto>>(() => {
    async function remove(category: CategoryNodeDto) {
      try {
        await confirm.confirm(`Xóa danh mục ${category.name}?`, {
          title: 'Xóa danh mục',
          yesTitle: 'Xóa',
          noTitle: 'Không xóa',
          yesButtonColor: 'error',
        });
      } catch {
        return;
      }
      try {
        await categories.delete(category.id);
        notify.success(`Đã xóa danh mục ${category.name}.`);
      } catch (error) {
        notify.error(apiErrorMessage(error, 'Không xóa được danh mục.'));
      }
    }
    return {
      type: 'local',
      rowKey: 'id',
      items: () => categories.tree(),
      // Three levels are few enough to show them all. A new category shows below its parent at once.
      tree: {
        loadType: 'static',
        childrenKey: 'children',
        maxDepth: CATEGORY_MAX_LEVEL,
        defaultExpanded: true,
      },
      filter: {
        search: { containFields: ['code', 'name'], placeholder: 'Tìm theo mã hoặc tên danh mục' },
      },
      paginate: { pageSize: 50 },
      columns: [
        {
          field: 'name',
          title: 'Tên danh mục',
          type: 'string',
          minWidth: '260px',
          cell: {
            templateRef: ({ item }) =>
              canUpdate ? (
                <button
                  type="button"
                  className="sd-pattern-link"
                  onClick={() => setDrawer({ type: 'update', id: item.id })}
                >
                  {item.name}
                </button>
              ) : (
                item.name
              ),
          },
        },
        { field: 'code', title: 'Mã', type: 'string', width: '160px' },
        { field: 'productCount', title: 'Số sản phẩm', type: 'number', width: '140px' },
        {
          field: 'status',
          title: 'Trạng thái',
          type: 'values',
          width: '150px',
          option: { items: CATEGORY_STATUS_OPTIONS, valueField: 'id', displayField: 'name' },
          useBadge: (status) => categoryStatusBadge(status as CategoryStatus),
        },
      ],
      command: {
        commands: [
          {
            title: 'Thêm danh mục con',
            icon: 'add',
            hidden: ({ level }) => !canCreate || level >= CATEGORY_MAX_LEVEL,
            click: (parent) => setDrawer({ type: 'create', parent }),
          },
          {
            title: 'Xóa',
            icon: 'delete',
            color: 'error',
            hidden: !canDelete,
            click: (category) => void remove(category),
          },
        ],
      },
    };
  }, [categories, confirm, notify, canCreate, canUpdate, canDelete]);

  const close = () => setDrawer(null);
  return (
    <>
      <SdPageList
        title="Danh mục"
        description="Danh mục sản phẩm ba cấp."
        headerRight={
          <SdPermission permission="PATTERN_CATEGORY_C_CREATE">
            <SdButton
              title="Tạo danh mục"
              prefixIcon="add"
              type="fill"
              color="primary"
              autoId="category-create"
              onClick={() => setDrawer({ type: 'create', parent: null })}
            />
          </SdPermission>
        }
      >
        {/* The tree reads again after a save, once the drawer is gone. */}
        <ReloadAfterChanges changes={categories.changes} table={table} waits={!!drawer} />
        <SdTable ref={table} autoId="categories" option={option} />
      </SdPageList>
      {drawer?.type === 'create' && <CreateDrawer parent={drawer.parent} onClosed={close} />}
      {drawer?.type === 'update' && <UpdateDrawer id={drawer.id} onClosed={close} />}
    </>
  );
}
