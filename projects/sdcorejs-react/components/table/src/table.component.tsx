import {
  useCallback,
  useContext,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from 'react';
import { Table, type TableProps } from 'antd';
import { useSdI18n } from '../../../core/index.js';
import { QueryContext } from '../../../core/navigation.js';
import { readQueryParam, useQueryParamState } from '../../../core/query-param.js';
import { fieldFlag } from '../../../forms/models/src/field-flag.js';
import { useSdDateTime } from '../../../services/date-time/index.js';
import { SdButton } from '../../button/index.js';
import { GlyphSettings } from '../../icon/src/lucide.js';
import type { SdTableGroupDefContext, SdTableProps } from './table.types.js';
import {
  defaultPageSizes,
  fieldValue,
  initialPageSize,
  type TableRow,
  type TableStart,
} from './table-data.js';
import {
  aggregateFormat,
  cellNumber,
  cellRenderer,
  cellText,
  dataColumns,
  type CellContext,
} from './table-adapter.js';
import {
  hasIconCommands,
  RowCommands,
  shownCommands,
  tableCommands,
  useCommandHidden,
} from './table-commands.js';
import { HeaderCell, HeaderOnly, widthVariable } from './table-heading.js';
import {
  GroupHeading,
  lineColumns,
  TotalRow,
  TreeCell,
  type RowColumn,
  type RowColumnGroup,
} from './table-line-cells.js';
import type { GroupLine, RowGroup, RowLine, TableLine } from './table-lines.js';
import { columnWidths, hasCustomSetup, leafColumns, tableLayout, withColumnWidth } from './table-layout.js';
import { TableSetup, tableFilterSetup, type TableSetupChange } from './table-setup.js';
import { parseTableUrl, serializeTableUrl, tableUrlContext } from './table-url.js';
import { TableCards, TableSort, usePhone } from './table-cards.js';
import { TablePager } from './table-pager.js';
import { TableQueryBar, useTableQueryContext } from './table-query-bar.js';
import { useRowOrder } from './use-row-order.js';
import { useTableData } from './use-table-data.js';
import { useTableExpand } from './use-table-expand.js';
import { useTableLines } from './use-table-lines.js';
import { useTableSelection } from './use-table-selection.js';
import { useBrowserReady, useTableStore } from './use-table-store.js';
import { useCellLabels } from './use-cell-labels.js';
import { useConfiguredOption } from './table.configuration.js';
import { TableSearchBar } from './filter/filter-controls.js';
import {
  isTableFilterFieldActive,
  tableFilterState,
  type TableFilterField,
  type TableFilterState,
} from './filter/filter-fields.js';
import { tableActiveQueryKeys } from './filter/filter-query.js';
import { isEmptyFilterValue } from './filter/filter-value.js';
import {
  filterStateOf,
  tableFieldsOf,
  tableFilterDefaults,
  tableViewOf,
  useTableFilter,
  withoutUnplaced,
} from './filter/use-table-filter.js';

const headerCell = { header: { cell: HeaderCell } };
/** What the table opened with, and what that means for the user and for stored values. */
interface Opening<T> extends TableStart<T> {
  dropped: TableFilterField[];
  /** The values come from a link, or lost a condition: store them again. */
  store: boolean;
}

/** Displays a local collection or a single remotely processed page of rows. */
export function SdTable<T extends object>(given: SdTableProps<T>) {
  const { option, images } = useConfiguredOption(given.option);
  const props = { ...given, option };
  const { ref, hideReadError } = props;
  const autoId = props.autoId ? 'components-table-' + props.autoId : '';
  const i18n = useSdI18n();
  const { t } = i18n;
  const dateTime = useSdDateTime();
  const ready = useBrowserReady();
  const store = useTableStore(option, autoId, ready);
  const phone = usePhone();
  const cards = phone && !!option.mobile?.template;
  // Columns filter without a `filter` option; only `filter.disabled` turns filtering off.
  const filterOn = !option.filter?.disabled;
  const leaves = leafColumns(option.columns);
  const layout = useMemo(() => tableLayout(option.columns, store.setup), [option.columns, store.setup]);
  // Phone cards have no header, so their filters live in the query bar and every edit applies.
  const view = tableViewOf(option, store.filter.mode, cards);
  const fields = useMemo(() => tableFieldsOf(option, view, layout.shown), [option, view, layout]);
  const defaults = useMemo(() => tableFilterDefaults(option), [option]);

  const address = useContext(QueryContext);
  const sync = fieldFlag(props.syncQueryParams);
  const parameter = sync && props.autoId ? 'table-' + props.autoId : undefined;
  const linkContext = useMemo(
    () =>
      tableUrlContext(option, defaults, initialPageSize(option), option.paginate?.pages ?? defaultPageSizes),
    [option, defaults],
  );
  /** The filters the table can show. Conditions without a place would filter unseen. */
  const place = (state: TableFilterState) => withoutUnplaced(state, fields, defaults, dateTime);
  function start(): Opening<T> {
    const raw = ready && parameter ? readQueryParam(address, parameter) : null;
    const link = raw === null ? undefined : parseTableUrl(raw, linkContext);
    const { next, dropped } = place(link ? tableFilterState(link) : store.readValues(defaults));
    return {
      filters: next,
      columns: layout.shown,
      sort: link?.sort,
      pageNumber: link?.pageNumber,
      pageSize: link?.pageSize,
      dropped,
      store: !!link || dropped.length > 0,
    };
  }
  const data = useTableData(props, ready, start);
  const { page, request, read, update, readState, copy, retryRead, origin } = data;
  const offset = request.pageNumber * request.pageSize;
  const session = useTableFilter({
    option,
    view,
    fields,
    defaults,
    visible: store.filter.visible,
    applied: useMemo(() => filterStateOf(request), [request]),
    origin,
    write: (next, readNow) => {
      data.writeFilter(next, readNow);
      store.saveValues(next);
    },
    reads: data.reads,
  });
  const opened = useRef<object>(undefined);
  useEffect(() => {
    if (!ready || opened.current === origin) return;
    opened.current = origin;
    session.announce(origin.dropped);
    if (origin.store) store.saveValues(origin.filters);
  });

  const { orderBy, orderDirection } = request;
  const link = useMemo(
    () =>
      serializeTableUrl(
        {
          ...filterStateOf(request),
          sort:
            orderBy && orderDirection
              ? { field: orderBy, direction: orderDirection === 'DESC' ? 'desc' : 'asc' }
              : undefined,
          pageNumber: request.pageNumber,
          pageSize: request.pageSize,
        },
        linkContext,
      ),
    [request, orderBy, orderDirection, linkContext],
  );
  useQueryParamState({
    name: parameter,
    value: link,
    ready,
    apply(raw) {
      const parsed = parseTableUrl(raw, linkContext);
      if (!parsed) return;
      const { next, dropped } = place(tableFilterState(parsed));
      const { sort, pageNumber, pageSize } = parsed;
      if (serializeTableUrl({ ...next, sort, pageNumber, pageSize }, linkContext) === link) return;
      session.restore(next);
      data.open({ filters: next, sort, pageNumber, pageSize });
      store.saveValues(next);
      session.announce(dropped);
    },
  });
  useEffect(() => {
    if (sync && !props.autoId)
      console.warn('[SdTable] syncQueryParams needs autoId: the state is not written to the URL.');
  }, [sync, props.autoId]);

  // The setup window starts from the current setup each time it opens.
  const [setupWindow, setSetupWindow] = useState({ open: false, count: 0 });
  /** One change of the setup is one read at most. */
  function configure(change: TableSetupChange, reset = false) {
    const setup = reset ? undefined : (change.setup ?? store.setup);
    const before = store.filter.visible;
    const filter = change.filter ? store.saveFilter(change.filter) : store.filter;
    const off = (option.filter?.search?.filters ?? []).filter(
      ({ field, invisible }) =>
        !reset && (before[field] ?? !invisible) && !(filter.visible[field] ?? !invisible),
    );
    if (setup !== store.setup) store.saveSetup(setup);
    const next = tableLayout(option.columns, setup);
    session.settle(
      tableFieldsOf(option, tableViewOf(option, filter.mode, cards), next.shown),
      new Set(off.map(({ field }) => field)),
    );
    if (setup !== store.setup) data.show(next.shown);
  }
  function resize(field: string, width: string) {
    const setup = withColumnWidth(option.columns, store.setup, field, width);
    store.saveSetup(setup);
    const { shown } = tableLayout(option.columns, setup);
    data.show(shown);
    option.config?.onResize?.(field, width, columnWidths(shown));
  }

  const queryContext = useTableQueryContext(option, session, layout.shown);
  const queryBar =
    filterOn && view !== 'search-bar' && (queryContext.fields.length > 0 || queryContext.search);
  // A header icon asks the query bar to open the chip of its column.
  const [openRequest, setOpenRequest] = useState<{ key: string; count: number }>();
  const openField = useCallback(
    (key: string) => setOpenRequest((current) => ({ key, count: (current?.count ?? 0) + 1 })),
    [],
  );
  const hintId = autoId ? autoId + '-required' : undefined;
  const { rows, lines, tree, groups, total, toggleGroup } = useTableLines({
    option,
    page,
    view: data.view,
    source: data.source,
    offset,
    columns: layout.shown,
    dateTime,
    prepare: data.prepare,
  });
  const numbers = new Map(lines.flatMap((line) => (line.kind === 'row' ? [[line.key, line.number]] : [])));
  function rowLabel(row: TableRow<T>) {
    const label = option.mobile?.rowLabel?.(row.item);
    if (label) return label;
    const key = cards && option.rowKey ? fieldValue(row.item, option.rowKey) : undefined;
    return typeof key === 'string' && key
      ? key
      : t('core.component.table.mobile.row', { index: numbers.get(row.key) ?? '' });
  }
  const selection = useTableSelection({
    option,
    view: data.view,
    rows,
    shown: tree ? lines.flatMap((line) => (line.kind === 'row' ? [line.row] : [])) : rows,
    label: rowLabel,
  });
  const { selectedItems } = selection;
  const known = useCellLabels(
    leaves,
    useMemo(() => rows.map((row) => row.item), [rows]),
  );
  const cellContext: CellContext = {
    toFormat: (value, format) => dateTime.toFormat(value as Date, format),
    ...known,
  };
  const format = aggregateFormat<T>(i18n, cellContext);
  const list = useRef<HTMLElement>(null);
  const order = useRowOrder({
    option,
    rows: page?.rows ?? [],
    groups,
    list,
    label: rowLabel,
    autoId,
    reorder: data.reorder,
  });
  const treeControls = tree && {
    autoId,
    loading: ({ row }: { row: TableRow<T> }) => tree.loading(row),
    toggle: ({ row, open }: { row: TableRow<T>; open: boolean }) => void tree.toggle(row, !open),
  };
  /** The values of a group, as their columns show them. */
  function groupLabel({ values, rows: [first] }: RowGroup<T>) {
    const texts = Object.entries(values).map(([field, value]) => {
      const column = leaves.find((leaf) => leaf.field === field);
      return column && first
        ? cellText(first, column, value, cellNumber(i18n.locale), cellContext)
        : typeof value === 'object'
          ? ''
          : String(value ?? '');
    });
    return texts.filter(Boolean).join(', ') || '—';
  }
  function heading({ group, open }: GroupLine<T>) {
    const label = groupLabel(group);
    const state = selection.stateOf(group.rows);
    const context: SdTableGroupDefContext<T> = {
      data: group.rows.map((row) => row.item),
      key: group.key,
      values: group.values,
      isExpanded: open,
      isSelected: state.all,
      indeterminate: state.some,
      toggleExpand: () => {
        if (option.group?.collapsible) toggleGroup(group.key);
      },
      toggleSelect: () => selection.changeAll?.(group.rows),
    };
    const check = option.group?.selectable?.(context.data) === false ? null : selection.group;
    return (
      <GroupHeading
        option={option}
        context={context}
        label={label}
        check={check?.(group.rows, label)}
        autoId={autoId}
      />
    );
  }
  const activeKeys = queryBar ? tableActiveQueryKeys(session.draft, queryContext) : undefined;
  const hidden = useCommandHidden<T>();
  const expand = useTableExpand(option, rows, rowLabel, autoId);
  // Tools that stay in view at both ends would leave no room for the data on a phone.
  const end = phone ? undefined : ('end' as const);
  const treeCell = (line: RowLine<T>, content: ReactNode) =>
    treeControls && (
      <TreeCell line={line} tree={treeControls} label={rowLabel(line.row)}>
        {content}
      </TreeCell>
    );
  type Columns = NonNullable<TableProps<TableLine<T>>['columns']>;
  function rowColumns(): (RowColumn<T> | RowColumnGroup<T>)[] {
    const pinned = layout.shown.some((column) => column.fixed);
    // The columns before the data stay in place with it.
    const lead = pinned ? ('start' as const) : undefined;
    const commands = tableCommands(option);
    const left = option.command?.align === 'left';
    const tools: RowColumn<T> = {
      key: 'commands',
      title: t('core.component.table.mobile.tools'),
      fixed: left ? lead : hasIconCommands(commands) ? end : undefined,
      render: (_, { row }) => (
        <RowCommands
          row={row}
          commands={shownCommands(commands, row, hidden)}
          autoId={autoId ? autoId + '-command-' + row.key.slice(row.key.indexOf(':') + 1) : undefined}
        />
      ),
    };
    const { index } = option;
    return [
      ...(order
        ? [
            {
              key: 'reorder',
              title: '',
              width: 40,
              fixed: lead,
              className: 'sd-table__reorder',
              render: (_: unknown, line: RowLine<T>) => order.handle(line),
            },
          ]
        : []),
      ...(selection.column
        ? [
            {
              ...selection.column,
              fixed: lead,
              title: selection.all && <HeaderOnly>{selection.all}</HeaderOnly>,
            },
          ]
        : []),
      ...(commands.length && left ? [tools] : []),
      ...(index?.enabled
        ? [
            {
              key: 'index',
              title: index.title ?? '#',
              width: index.width ?? '50px',
              align: treeControls ? ('left' as const) : ('right' as const),
              fixed: lead,
              className: 'sd-table__index',
              render: (_: unknown, line: RowLine<T>) =>
                treeControls ? treeCell(line, line.number) : line.number,
            },
          ]
        : []),
      ...dataColumns({
        option,
        layout,
        request,
        update,
        i18n,
        autoId,
        total: page?.total,
        filters: {
          session,
          view,
          columnKeys: queryBar ? queryContext.columnKeys : undefined,
          activeKeys,
          openField,
        },
        context: cellContext,
        onResize: option.config?.resizable ? resize : undefined,
        lead: treeControls && !index?.enabled ? treeCell : undefined,
      }),
      ...(option.filler?.enabled ? [{ key: 'filler', title: '', className: 'sd-table__filler' }] : []),
      ...(expand.column ? [{ ...expand.column, fixed: end }] : []),
      ...(commands.length && !left ? [tools] : []),
    ];
  }
  const ownColumns = cards ? [] : rowColumns();
  const columns: Columns = lineColumns(ownColumns, heading, format);
  // Fixed columns need the measured widths of a scrolling table. The content still wraps as without it.
  const scrolls = columns.some((column) => column.fixed);
  const sized = !!option.config?.visible || !!option.config?.resizable;
  const widths = Object.fromEntries(
    layout.shown.flatMap(({ field, width, cell }) =>
      width && (sized || cell?.truncate?.enable)
        ? [[widthVariable(leaves.findIndex((leaf) => leaf.field === field)), width]]
        : [],
    ),
  ) as CSSProperties;
  useImperativeHandle(ref, () => ({
    dataItems: page?.rows.map((row) => row.item) ?? [],
    selectedItems,
    readState,
    getFilterRequest: copy,
    retryRead,
    reload: () => {
      session.flush(false);
      data.reload();
    },
    reloadFirstPage: () => {
      session.flush(false);
      data.reload(true);
    },
    clearFilter: session.reset,
    setFilter: session.set,
  }));
  const busy = readState.status === 'loading';
  const failed = readState.status === 'error';
  const readFilter = filterStateOf(read);
  const filtered =
    read.pageNumber !== 0 ||
    !!readFilter.search.term.trim() ||
    Object.values(readFilter.columnFilter).some((value) => !isEmptyFilterValue(value)) ||
    session.fields.some((field) => isTableFilterFieldActive(field, readFilter));
  const required = (session.search?.filters ?? [])
    .filter((item) => item.required && isEmptyFilterValue(readFilter.search.filters[item.field]))
    .map((item) => item.title);
  const requiredHint = required.length
    ? t('core.component.query-bar.required', { label: required.join(', ') })
    : '';
  const picture = requiredHint ? images?.filterRequired : filtered ? images?.filterEmpty : images?.dataEmpty;
  const message = busy ? (
    <span role="status">{t('core.component.data-state.loading.title')}</span>
  ) : failed ? (
    hideReadError ? null : (
      <div role="alert" className="sd-table__message">
        {t('core.component.table.error-occurred')}
        <SdButton size="sm" type="outline" title={t('core.common.retry')} onClick={retryRead} />
      </div>
    )
  ) : (
    <>
      {picture && <img className="sd-table__picture" src={picture} alt="" />}
      {requiredHint ? (
        <span role="status" id={hintId} className="sd-table__required-hint">
          {requiredHint}
        </span>
      ) : (
        <span role="status">
          {t(filtered ? 'core.component.table.no-results' : 'core.component.table.no-data')}
        </span>
      )}
    </>
  );
  const { selector } = option;
  const actions = selector?.actions?.filter((action) => !action.hidden) ?? [];
  const bulk = selectedItems.length > 0 && (actions.length > 0 || !!selector?.message);
  const count = t('core.component.table.mobile.selected', { count: selectedItems.length });
  const summary =
    typeof selector?.message === 'function' ? selector.message(selectedItems) : selector?.message || count;
  return (
    <div
      className="sd-table"
      data-autoid={autoId || undefined}
      aria-busy={busy}
      data-cards={cards}
      data-grouped={layout.grouped || undefined}
      data-reorderable={!!order || undefined}
      style={tree ? { ...widths, ...({ '--sd-table-indent': tree.indent + 'px' } as CSSProperties) } : widths}
    >
      {filterOn && view === 'search-bar' && session.row && (
        <TableSearchBar session={session} autoId={autoId} />
      )}
      {queryBar && (
        <TableQueryBar
          option={option}
          session={session}
          context={queryContext}
          autoId={autoId}
          mobile={view === 'mobile'}
          hintId={requiredHint ? hintId : undefined}
          openRequest={openRequest}
        />
      )}
      {cards && (
        <div className="sd-table__sortbar">
          {selection.all}
          <TableSort option={option} shown={layout.shown} request={request} update={update} />
        </div>
      )}
      {bulk && (
        <div className="sd-table__bulk" role="group" aria-label={count}>
          <strong role="status">{summary}</strong>
          {actions.map((action, index) => (
            <SdButton
              key={index}
              size="sm"
              type={action.type ?? 'text'}
              color={action.color ?? 'primary'}
              title={action.title}
              tooltip={action.tooltip}
              prefixIcon={action.icon}
              onClick={() => action.click(selectedItems)}
            />
          ))}
          <span className="sd-table__bulk-clear">
            <SdButton
              size="sm"
              type="text"
              title={t('core.component.table.mobile.clear-field')}
              onClick={selection.clear}
            />
          </span>
        </div>
      )}
      {cards ? (
        lines.length ? (
          <TableCards
            option={option}
            lines={lines}
            list={list as RefObject<HTMLUListElement | null>}
            cell={cellRenderer<T>(i18n, autoId, cellContext)}
            choice={selection.choice}
            selected={selection.has}
            label={rowLabel}
            hidden={hidden}
            tree={treeControls}
            heading={heading}
            handle={order?.handle}
            held={order?.held}
            total={total}
            format={format}
          />
        ) : (
          <div className="sd-table__empty">{message}</div>
        )
      ) : (
        <div className="sd-table__scroll" ref={list as RefObject<HTMLDivElement | null>}>
          <Table
            columns={columns}
            components={headerCell}
            expandable={expand.expandable}
            scroll={scrolls ? { x: '100%' } : undefined}
            tableLayout="auto"
            dataSource={lines}
            pagination={false}
            rowKey="key"
            size="small"
            rowClassName={(line) =>
              line.kind !== 'row'
                ? 'sd-table__row--' + line.kind
                : selection.has(line.row)
                  ? 'sd-table__row--selected'
                  : ''
            }
            onRow={(line) => {
              if (line.kind !== 'row') return {};
              const attributes: Record<string, unknown> = {
                'data-level': tree && line.level,
                'data-reorder': order && !line.level ? line.key : undefined,
                'data-held': order?.held === line.key || undefined,
              };
              return attributes;
            }}
            summary={total && (() => <TotalRow columns={ownColumns} cells={total} format={format} />)}
            locale={{ emptyText: <div className="sd-table__empty">{message}</div> }}
          />
        </div>
      )}
      {order && (
        <span className="sd-table__live" role="status">
          {order.message}
        </span>
      )}
      <TablePager
        option={option.paginate}
        page={page}
        request={request}
        update={update}
        actions={
          option.config?.visible && !cards ? (
            <SdButton
              type="text"
              size="sm"
              title={t('core.component.table.setup-short')}
              prefixIcon={<GlyphSettings />}
              indicator={hasCustomSetup(option, store.setup, store.filter)}
              indicatorLabel={t('core.component.table.config.customized')}
              autoId={autoId && autoId + '-config'}
              onClick={() => setSetupWindow(({ count }) => ({ open: true, count: count + 1 }))}
            />
          ) : undefined
        }
      />
      {setupWindow.count > 0 && !cards && (
        <TableSetup
          key={setupWindow.count}
          option={option}
          setup={store.setup}
          filter={store.filter}
          filterSetup={tableFilterSetup(option, fields)}
          autoId={autoId}
          open={setupWindow.open}
          onOpenChange={(open) => setSetupWindow((current) => ({ ...current, open }))}
          onApply={configure}
          onReset={() => configure({ filter: { visible: {} } }, true)}
        />
      )}
    </div>
  );
}
