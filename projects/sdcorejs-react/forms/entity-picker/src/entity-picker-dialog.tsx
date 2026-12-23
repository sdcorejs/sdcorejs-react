// Adapted from SDCoreJS Angular v19 at 085d4788d (forms/entity-picker), MIT.
import {
  createContext,
  use,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
  type MouseEvent,
  type ReactNode,
  type Ref,
} from 'react';
import { useSdI18n } from '../../../core/index.js';
import { SdButton } from '../../../components/button/index.js';
import { SdModal } from '../../../components/modal/index.js';
import { SdQueryBar, type SdQuery, type SdQueryField } from '../../../components/query-bar/index.js';
import {
  SdTable,
  type SdTableColumnNormal,
  type SdTableOption,
  type SdTableRef,
} from '../../../components/table/index.js';
import { hasKey, isAbort, pickPage, uniqueKeys, type Picks, type Same } from './entity-picker.adapter.js';
import type { SdEntityPickerProps } from './entity-picker.types.js';

export interface PickerDialogRef {
  retry(): void;
}
interface PickerDialogProps<T extends object, K> {
  ref?: Ref<PickerDialogRef>;
  /** The props of the field. */
  field: SdEntityPickerProps<T, K>;
  id: string;
  open: boolean;
  picks: Picks<K>;
  title: string;
  autoId?: string;
  multiple: boolean;
  same: Same<K>;
  keyOf: (item: T) => K;
  displayEntity: (item: T) => string;
  entitiesOf: (keys: readonly K[]) => T[];
  query: SdQuery<T>;
  onQuery: (query: SdQuery<T>) => void;
  /** Rows came to the screen: the field remembers their names. */
  onKnown: (items: readonly T[]) => void;
  onApply: () => void;
  onCancel: () => void;
  onClosed: () => void;
}

const noFields: readonly never[] = [];
/** The content of the first cell. It comes from here, so the options of the table can stay the same. */
const RowView = createContext<(item: never) => ReactNode>(() => null);
function PickerRow({ item }: { item: object }) {
  return <>{use(RowView)(item as never)}</>;
}

/** Click anywhere on a row to pick it. Links, buttons and marked text keep their own meaning. */
function pickRow({ target, defaultPrevented }: MouseEvent) {
  if (defaultPrevented || !(target instanceof Element) || getSelection()?.toString()) return;
  if (target.closest('a, button, input, label, select, textarea, [role="button"]')) return;
  target.closest('tr')?.querySelector<HTMLInputElement>('.sd-table__selection input')?.click();
}

/** A page of entities under a query. Nothing leaves the dialog before Apply. */
export function PickerDialog<T extends object, K>(props: PickerDialogProps<T, K>) {
  const { ref, field, open, picks, multiple, autoId, query, displayEntity, onApply, onCancel } = props;
  const { t } = useSdI18n();
  const table = useRef<SdTableRef<T>>(null);
  const latest = useRef(props);
  const reading = useRef<AbortController>(undefined);
  /** The rows that the table has. */
  const page = useRef<readonly T[]>([]);
  useLayoutEffect(() => {
    latest.current = props;
  });
  useEffect(() => () => reading.current?.abort(), []);
  useImperativeHandle(ref, () => ({ retry: () => table.current?.reload() }), []);
  const keys = useSyncExternalStore(picks.subscribe, picks.keys, picks.keys);

  const { columns, displayField, renderRow, pageSize = 20 } = field;
  const custom = !!renderRow;
  const nameTitle = field.label ?? t('core.form.entity-picker.value');
  const option = useMemo((): SdTableOption<T> => {
    const cell = custom ? { templateRef: ({ item }: { item: T }) => <PickerRow item={item} /> } : undefined;
    const [first, ...others] = columns ?? [];
    const names: SdTableColumnNormal<T> = {
      type: 'string',
      field: (displayField ?? '__sdEntityPickerDisplay') as SdTableColumnNormal<T>['field'],
      title: nameTitle,
      sortable: !!displayField,
      transform: (_, item) => latest.current.displayEntity(item),
      cell,
    };
    async function items(request: {
      orderBy?: string;
      orderDirection?: 'ASC' | 'DESC';
      pageNumber: number;
      pageSize: number;
    }) {
      const { provider, onLoadError } = latest.current.field;
      reading.current?.abort();
      const controller = new AbortController();
      reading.current = controller;
      if (!provider) return { items: [], total: 0 };
      const asked = latest.current.query;
      try {
        const result = await provider.load({
          query: { ...asked, search: asked.search ?? '' },
          pageIndex: request.pageNumber,
          pageSize: request.pageSize,
          orderBy: request.orderBy || undefined,
          orderDirection: request.orderBy ? request.orderDirection : undefined,
          signal: controller.signal,
        });
        if (controller.signal.aborted) return { items: [], total: 0 };
        page.current = result.items;
        latest.current.onKnown(result.items);
        return { items: [...result.items], total: Math.max(0, result.total) };
      } catch (error) {
        // The table does not show the rows of a read that was replaced.
        if (controller.signal.aborted || isAbort(error)) return { items: [], total: 0 };
        onLoadError?.(error);
        throw error;
      }
    }
    return {
      type: 'server',
      columns: first
        ? [
            cell && first.type !== 'children' ? { ...first, cell: { ...first.cell, ...cell } } : first,
            ...others,
          ]
        : [names],
      items,
      paginate: { pageSize },
      filter: { disabled: true },
      selector: {
        visible: true,
        single: !multiple,
        defaultSelected: (item) => {
          const { keyOf, same } = latest.current;
          return hasKey(picks.keys(), keyOf(item), same);
        },
        disabled: (item) => !!item && !!latest.current.field.disabledEntity?.(item),
        onSelect: (item, selected = []) => {
          const { keyOf, same } = latest.current;
          if (!item) return;
          const key = keyOf(item);
          const own = selected.some((other) => same(keyOf(other), key));
          if (!multiple) picks.set(own ? [key] : []);
          else if (own) picks.set(uniqueKeys([...picks.keys(), key], same));
          else picks.set(picks.keys().filter((other) => !same(other, key)));
        },
        onSelectAll: (selected) => {
          const { keyOf, same } = latest.current;
          picks.set(pickPage(picks.keys(), page.current.map(keyOf), selected.map(keyOf), same));
        },
      },
    };
  }, [columns, custom, displayField, multiple, nameTitle, pageSize, picks]);

  return (
    <SdModal
      open={open}
      onOpenChange={(next) => {
        if (!next) onCancel();
      }}
      onClosed={props.onClosed}
      autoId={autoId}
      title={props.title}
      width="lg"
      footer={
        <>
          <div className="sd-overlay-footer__start sd-entity-picker__start">
            {field.onAdd && (
              <SdButton
                type="text"
                prefixIcon="plus"
                autoId={autoId && autoId + '-add'}
                title={t('core.form.entity-picker.add')}
                onClick={() => field.onAdd?.()}
              />
            )}
            {multiple && (
              <output className="sd-entity-picker__count">
                {t('core.component.table.selector-action.selected', { count: keys.length })}
              </output>
            )}
          </div>
          <SdButton
            type="outline"
            autoId={autoId && autoId + '-cancel'}
            title={t('core.form.entity-picker.cancel')}
            onClick={onCancel}
          />
          <SdButton
            type="fill"
            color="primary"
            autoId={autoId && autoId + '-apply'}
            title={t('core.form.entity-picker.apply')}
            onClick={onApply}
          />
        </>
      }
    >
      <div id={props.id} className="sd-entity-picker__body">
        <SdQueryBar<T>
          option={{
            autoId,
            fields: (field.queryFields ?? noFields) as SdQueryField<T>[],
            filters: query.filters,
            logic: query.logic,
            search: query.search ?? '',
            showSearch: true,
            applyOn: 'commit',
            onApply: (next) => {
              latest.current = { ...latest.current, query: next };
              props.onQuery(next);
              table.current?.reloadFirstPage();
            },
          }}
        />
        <div className="sd-entity-picker__table" onClick={pickRow}>
          <RowView value={(item) => (renderRow ? renderRow(item) : displayEntity(item))}>
            <SdTable<T> ref={table} option={option} autoId={autoId && autoId + '-table'} />
          </RowView>
        </div>
        {field.renderDetail && (
          <div className="sd-entity-picker__detail">
            {field.renderDetail({ entities: props.entitiesOf(keys), keys })}
          </div>
        )}
      </div>
    </SdModal>
  );
}
