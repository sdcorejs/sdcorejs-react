import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ComponentPropsWithRef,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from 'react';
import { Table, type TableProps } from 'antd';
import { ariaName } from '../../../core/aria-name.js';
import { useSdConfiguration, useSdI18n } from '../../../core/index.js';
import { QueryContext } from '../../../core/navigation.js';
import { readQueryParam, useQueryParamState } from '../../../core/query-param.js';
import { fieldFlag } from '../../../forms/models/src/field-flag.js';
import { useSdDateTime } from '../../../services/date-time/index.js';
import { SdButton } from '../../button/index.js';
import { SdDataState } from '../../data-state/index.js';
import { GlyphRefreshCw, GlyphSettings, GlyphX } from '../../icon/src/lucide.js';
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
  FooterRow,
  GroupHeading,
  lineColumns,
  TotalRow,
  TreeCell,
  type RowColumn,
  type RowColumnGroup,
} from './table-line-cells.js';
import { skeletonLines, type GroupLine, type RowGroup, type RowLine, type TableLine } from './table-lines.js';
import { SkeletonCards, skeletonRows, useLoadingView } from './table-loading.js';
import { useTableFill } from './table-fill.js';
import { columnWidths, hasCustomSetup, leafColumns, tableLayout, withColumnWidth } from './table-layout.js';
import { TableSetup, tableFilterSetup, type TableSetupChange } from './table-setup.js';
import { parseTableUrl, serializeTableUrl, tableUrlContext } from './table-url.js';
import { cardTemplate } from './mobile-card.js';
import { CardFooter, CardTotals, TableCards } from './table-cards.js';
import { usePhone } from './use-phone.js';
import { MobileFilterChips } from './table-mobile-filter.js';
import { canSortCards, MobileSort, MobileTools } from './table-mobile-tools.js';
import { PullRefresh } from './table-pull-refresh.js';
import { TablePager } from './table-pager.js';
import { TableQueryBar, useTableQueryContext } from './table-query-bar.js';
import { useRowOrder } from './use-row-order.js';
import { useTableData } from './use-table-data.js';
import { useTableExpand } from './use-table-expand.js';
import { ExportButton, useTableExport } from './use-table-export.js';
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
import { mobileFilterItems } from './filter/mobile-filter.js';
import {
  filterStateOf,
  tableFieldsOf,
  tableFilterDefaults,
  tableViewOf,
  useTableFilter,
  withoutUnplaced,
} from './filter/use-table-filter.js';

const TableName = createContext<string | undefined>(undefined);
const NamedTable = (props: ComponentPropsWithRef<'table'>) => (
  <table {...props} aria-label={useContext(TableName)} />
);
const elements = { table: NamedTable, header: { cell: HeaderCell } };
/** What the table opened with, and what that means for the user and for stored values. */
interface Opening<T> extends TableStart<T> {
  dropped: TableFilterField[];
  /** The values come from a link, or lost a condition: store them again. */
  store: boolean;
}

/** The rows scroll in the content of Ant's table, or in the area of the cards. The page itself stays. */
function rowsToTop(area: HTMLElement | null) {
  const content = area?.querySelector('.ant-table-content');
  if (area) area.scrollTop = 0;
  if (content) content.scrollTop = 0;
}
/** Cards make a long page, so the pager is far below the first one. Another page brings the top back into view. */
function revealTop(table: HTMLElement) {
  const root = table.ownerDocument.scrollingElement;
  // Not `scrollIntoView`: it also moves outer areas that show the top already.
  for (let box = table.parentElement; box; box = box.parentElement) {
    if (!box.scrollTop) continue;
    const padding = parseFloat(getComputedStyle(box).scrollPaddingTop) || 0;
    const edge = (box === root ? 0 : box.getBoundingClientRect().top) + padding;
    const hidden = edge - table.getBoundingClientRect().top;
    // At once: with smooth scrolling an outer area measures before the inner one has moved.
    if (hidden > 0) box.scrollTo({ top: box.scrollTop - hidden, behavior: 'instant' });
  }
}

/** Displays a local collection or a single remotely processed page of rows. */
export function SdTable<T extends object>(given: SdTableProps<T>) {
  const { option, images, loading, autoTemplate } = useConfiguredOption(given.option);
  const props = { ...given, option };
  const { ref, hideReadError, searchRight, renderState, onDataStateAction } = props;
  const name = ariaName(props);
  const autoId = props.autoId ? 'components-table-' + props.autoId : '';
  const i18n = useSdI18n();
  const { t } = i18n;
  const dateTime = useSdDateTime();
  const ready = useBrowserReady();
  const store = useTableStore(option, autoId, ready);
  const phone = usePhone();
  const template = cardTemplate(option, autoTemplate);
  const cards = phone && !!template;
  const host = useRef<HTMLDivElement>(null);
  const fill = useTableFill(host, cards);
  const scroller = useRef<HTMLDivElement>(null);
  // Columns filter without a `filter` option; only `filter.disabled` turns filtering off.
  const filterOn = !option.filter?.disabled;
  const leaves = leafColumns(option.columns);
  const layout = useMemo(() => tableLayout(option.columns, store.setup), [option.columns, store.setup]);
  // Phone cards have no header, so their filters live in sheets and every edit applies.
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
  const { offset } = data;
  const applied = useMemo(() => filterStateOf(request), [request]);
  const session = useTableFilter({
    option,
    view,
    fields,
    defaults,
    visible: store.filter.visible,
    applied,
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

  const queryContext = useTableQueryContext(option, session, layout.shown, cards);
  const queryBar =
    filterOn && view === 'query-bar' && (queryContext.fields.length > 0 || queryContext.search);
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
    numbers: useSdConfiguration().format.number,
    ...known,
  };
  const format = aggregateFormat<T>(cellContext);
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
        ? cellText(first, column, value, cellNumber(cellContext.numbers), cellContext)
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
  const files = useTableExport({
    option,
    shown: layout.shown,
    rows: data.rows,
    total: page?.total,
    copy,
    labels: known.labels,
  });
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
      title: option.command?.header ? (
        <>
          <span className="sd-table__live">{t('core.component.table.mobile.tools')}</span>
          {option.command.header()}
        </>
      ) : (
        <div className="sd-table__heading">{t('core.component.table.mobile.tools')}</div>
      ),
      className: 'sd-table__tools-cell',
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
              title: (
                <div className="sd-table__heading" data-align={treeControls ? undefined : 'right'}>
                  {index.title ?? '#'}
                </div>
              ),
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
  const columns: Columns = lineColumns(ownColumns, heading, format, layout.shown);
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
    select: selection.select,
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
    exportExcel: (columns) => files.exportFile('excel', columns),
    exportCSV: (columns) => files.exportFile('csv', columns),
    exportCustom: files.exportCustom,
  }));
  const busy = readState.status === 'loading';
  const { view: layer, told } = useLoadingView(busy, rows.length > 0, loading);
  // The user asks for the rows of what is typed, also when it waits for the Search button.
  function reload() {
    session.flush(true);
    data.reload('filtered');
  }
  const items = page?.rows.map((row) => row.item) ?? [];
  const reported = useRef<{ option: object; view: object; revision?: number; pageNumber: number }>(undefined);
  useEffect(() => {
    const before = reported.current;
    if (busy || !page || before?.view === data.view) return;
    const { pageNumber } = request;
    reported.current = { option, view: data.view, revision: data.revision, pageNumber };
    const same = before?.option === option && before.revision === data.revision;
    // Another page, sort or filter starts at its first row. The same rows again stay where they are.
    if (same) rowsToTop(cards ? scroller.current : list.current);
    if (same && cards && host.current && before.pageNumber !== pageNumber) revealTop(host.current);
    option.reload?.onReload?.(items, { fromSource: same ? 'PAGING' : 'RELOAD' });
  });
  const dataLines = lines.filter((line) => line.kind === 'row');
  function rowStyle(line: RowLine<T>) {
    try {
      return option.style?.rowCss?.(line.row.item, dataLines.indexOf(line), {
        level: line.level,
        hasChildren: line.branch,
        isExpanded: line.open,
      });
    } catch (error) {
      console.error(error);
      return undefined;
    }
  }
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
  // The message in place of the rows tells it already.
  const live =
    told === 'loading'
      ? busy && layer === 'none'
        ? ''
        : t('core.component.table.loading')
      : told === 'loaded' && items.length > 0
        ? items.length === 1
          ? t('core.component.table.loaded-one')
          : t('core.component.table.loaded', { count: items.length })
        : '';
  const message = busy ? (
    <span role="status">{t('core.component.data-state.loading.title')}</span>
  ) : renderState && !(failed ? hideReadError : requiredHint) ? (
    <SdDataState
      state={failed ? 'error' : 'empty'}
      renderState={renderState}
      onRetry={failed ? retryRead : reload}
      onAction={onDataStateAction}
    />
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
  const selecting = !!selector?.visible && selectedItems.length > 0;
  const bulk = selecting && (cards || actions.length > 0 || !!selector.message);
  const here = rows.filter(selection.has).length;
  const count = t(
    cards && here < selectedItems.length
      ? 'core.component.table.mobile.selected-across-pages'
      : 'core.component.table.mobile.selected',
    { count: selectedItems.length, here },
  );
  const summary =
    typeof selector?.message === 'function' ? selector.message(selectedItems) : selector?.message || count;
  const bulkBar = bulk && (
    <div className="sd-table__bulk" role="group" aria-label={count}>
      {cards && selection.all}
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
          // On a phone the words would take a second line.
          title={cards ? undefined : t('core.component.table.clear-selection')}
          tooltip={cards ? t('core.component.table.clear-selection') : undefined}
          prefixIcon={cards ? <GlyphX /> : undefined}
          onClick={selection.clear}
        />
      </span>
    </div>
  );
  const openSetup = () => setSetupWindow(({ count }) => ({ open: true, count: count + 1 }));
  const customSetup = hasCustomSetup(option, store.setup, store.filter);
  const exportable = items.length > 0 && files.tools.length > 0;
  const reloadable = !!option.reload?.visible;
  // Without rows a sum would be a wrong number, not a missing one.
  const footers = layer === 'skeleton' ? [] : layout.shown.filter((column) => column.footer);
  const { maxHeight, minHeight } = option.style ?? {};
  const skeleton = layer === 'skeleton';
  const cardFilters =
    cards && filterOn
      ? mobileFilterItems(fields, queryContext, applied, layout.shown, session.rowFields)
      : [];
  const sort = (chip: boolean) =>
    canSortCards(option) && (
      <MobileSort
        option={option}
        shown={layout.shown}
        request={request}
        update={update}
        owner={host}
        autoId={autoId}
        chip={chip}
      />
    );
  const styles: Record<string, string | undefined> = {
    ...(widths as Record<string, string>),
    ...(tree && { '--sd-table-indent': tree.indent + 'px' }),
    ...(maxHeight && { '--sd-table-max-height': maxHeight }),
    ...(minHeight && { '--sd-table-min-height': minHeight }),
  };
  return (
    <div
      ref={host}
      className="sd-table"
      data-autoid={autoId || undefined}
      aria-busy={busy}
      data-cards={cards}
      data-grouped={layout.grouped || undefined}
      data-reorderable={!!order || undefined}
      data-height={!!(maxHeight || minHeight) || undefined}
      data-fill={fill || undefined}
      data-refreshing={layer === 'refresh' || undefined}
      data-dim={(layer === 'refresh' && loading.dim) || undefined}
      style={styles as CSSProperties}
    >
      <span className="sd-table__live" role="status">
        {live}
      </span>
      {filterOn && view === 'search-bar' && session.row && (
        <TableSearchBar session={session} autoId={autoId} end={searchRight} />
      )}
      {queryBar && (
        <TableQueryBar
          option={option}
          session={session}
          context={queryContext}
          autoId={autoId}
          hintId={requiredHint ? hintId : undefined}
          openRequest={openRequest}
          end={searchRight}
        />
      )}
      {cards && (
        <div className="sd-table__top">
          {filterOn &&
            !!session.search &&
            (session.keyword || session.rowFields.length > 0 || !!searchRight) && (
              <TableSearchBar session={session} autoId={autoId} mobile end={searchRight} />
            )}
          {/* A finger pulls the list. A keyboard needs a button. */}
          {reloadable && (
            <span className="sd-table__top-button sd-table__top-button--reload">
              <SdButton
                type="text"
                tooltip={t('core.component.table.reload')}
                prefixIcon={<GlyphRefreshCw />}
                autoId={autoId && autoId + '-mobile-reload'}
                onClick={reload}
              />
            </span>
          )}
          {!cardFilters.length && sort(false)}
          <MobileTools
            files={files}
            exportable={exportable}
            setup={option.config?.visible ? { custom: customSetup, open: openSetup } : undefined}
            owner={host}
            autoId={autoId}
          />
        </div>
      )}
      {cardFilters.length > 0 && (
        <MobileFilterChips
          session={session}
          context={queryContext}
          items={cardFilters}
          applied={applied}
          owner={host}
          autoId={autoId}
          sort={sort(true)}
        />
      )}
      {cards ? (
        <div className="sd-table__scroll" ref={scroller}>
          {reloadable && <PullRefresh target={scroller} busy={busy} onRefresh={reload} />}
          <div className="sd-table__progress" aria-hidden="true" />
          {lines.length ? (
            <TableCards
              option={option}
              template={template}
              shown={layout.shown}
              lines={lines}
              owner={host}
              list={list as RefObject<HTMLUListElement | null>}
              autoId={autoId}
              cell={cellRenderer<T>(autoId, cellContext)}
              choice={selection.choice}
              selected={selection.has}
              selecting={selecting}
              select={selection.choice && selection.toggle}
              name={name}
              label={rowLabel}
              hidden={hidden}
              onError={files.fail}
              details={expand.details}
              tree={treeControls}
              heading={heading}
              handle={order?.handle}
              held={order?.held}
              rowStyle={option.style?.rowCss && rowStyle}
              format={format}
            />
          ) : skeleton ? (
            <SkeletonCards count={Math.min(3, loading.skeletonRows ?? 3)} />
          ) : (
            <div className="sd-table__empty">{message}</div>
          )}
          {total && <CardTotals cells={total} format={format} />}
          {footers.length > 0 && <CardFooter columns={footers} items={items} />}
        </div>
      ) : (
        <TableName value={name}>
          <div className="sd-table__scroll" ref={list as RefObject<HTMLDivElement | null>}>
            <Table
              columns={columns}
              components={elements}
              expandable={expand.expandable}
              scroll={scrolls ? { x: '100%' } : undefined}
              tableLayout="auto"
              dataSource={
                skeleton ? skeletonLines(skeletonRows(loading, request.pageSize, fill || !!maxHeight)) : lines
              }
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
                if (line.kind === 'skeleton') return { 'aria-hidden': true };
                if (line.kind !== 'row') return {};
                const style = option.style?.rowCss && rowStyle(line);
                const attributes: Record<string, unknown> = {
                  style,
                  'data-tinted': !!(style?.background || style?.backgroundColor) || undefined,
                  'data-level': tree && line.level,
                  'data-reorder': order && !line.level ? line.key : undefined,
                  'data-held': order?.held === line.key || undefined,
                };
                return attributes;
              }}
              summary={
                total || footers.length
                  ? () => (
                      <>
                        {total && <TotalRow columns={ownColumns} cells={total} format={format} />}
                        {footers.length > 0 && (
                          <FooterRow columns={ownColumns} shown={layout.shown} items={items} />
                        )}
                      </>
                    )
                  : undefined
              }
              locale={{ emptyText: <div className="sd-table__empty">{message}</div> }}
            />
          </div>
        </TableName>
      )}
      {order && (
        <span className="sd-table__live" role="status">
          {order.message}
        </span>
      )}
      {bulkBar}
      <TablePager
        option={option.paginate}
        page={page}
        request={request}
        update={update}
        offset={offset}
        busy={busy}
        phone={cards}
        actions={
          !cards && (reloadable || exportable || option.config?.visible) ? (
            <span className="sd-table__tools">
              {reloadable && (
                <SdButton
                  type="text"
                  size="sm"
                  title={t('core.component.table.reload')}
                  prefixIcon={<GlyphRefreshCw />}
                  autoId={autoId && autoId + '-reload'}
                  onClick={reload}
                />
              )}
              {exportable && <ExportButton files={files} autoId={autoId} />}
              {option.config?.visible && (
                <SdButton
                  type="text"
                  size="sm"
                  title={t('core.component.table.setup-short')}
                  prefixIcon={<GlyphSettings />}
                  indicator={customSetup}
                  indicatorLabel={t('core.component.table.config.customized')}
                  autoId={autoId && autoId + '-config'}
                  onClick={openSetup}
                />
              )}
            </span>
          ) : undefined
        }
      />
      {setupWindow.count > 0 && (
        <TableSetup
          key={setupWindow.count}
          option={option}
          setup={store.setup}
          filter={store.filter}
          // A phone has one filter form, with every field.
          filterSetup={cards ? undefined : tableFilterSetup(option, fields)}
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
