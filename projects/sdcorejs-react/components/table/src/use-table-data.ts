import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useSdDateTime } from '../../../services/date-time/index.js';
import type {
  SdReadState,
  SdTableColumnNormal,
  SdTableFilterRequest,
  SdTableOption,
  SdTableProps,
} from './table.types.js';
import {
  createRowKey,
  initialRequest,
  lastPage,
  localPage,
  prepareRows,
  serverPage,
  type TablePage,
  type TableRow,
  type TableStart,
} from './table-data.js';
import { isSearchValueComplete, SdConvertToPagingReq } from './filter/filter-request.js';
import { cloneFilterValue } from './filter/filter-value.js';
import type { TableFilterState } from './filter/filter-fields.js';

function copyRequest<T>(request: SdTableFilterRequest<T>): SdTableFilterRequest<T> {
  return {
    ...request,
    rawColumnFilter: cloneFilterValue(request.rawColumnFilter),
    columnOperator: { ...request.columnOperator },
    ...(request.search ? { search: cloneFilterValue(request.search) } : {}),
    visibledColumns: request.visibledColumns?.map((c) => ({ ...c })),
  };
}
function begin<T, S extends TableStart<T>>(option: SdTableOption<T>, ready: boolean, start: S) {
  const request = initialRequest(option, start.filters, start);
  return {
    option,
    ready,
    /** What the table opened with. A new object each time it starts over. */
    origin: start,
    /** Applied values: what the controls, export and `getFilterRequest()` see. */
    request,
    /** The values of the last read. A filter stored without a read changes `request` only. */
    read: request,
    /** Counts the times the rows were asked for again. */
    revision: 0,
    retry: undefined as SdTableFilterRequest<T> | undefined,
  };
}
function toPage<T, S extends TableStart<T>>(state: ReturnType<typeof begin<T, S>>, pageNumber: number) {
  return {
    ...state,
    request: { ...state.request, pageNumber },
    read: { ...state.read, pageNumber },
    retry: undefined,
  };
}
type Load<T> = {
  option: SdTableOption<T>;
  revision: number;
  request?: SdTableFilterRequest<T>;
  retry?: SdTableFilterRequest<T>;
};
/** The rows in the order the user dragged them into. */
type Moved<T> = {
  result: Result<T>;
  /** All rows of the read. A local table keeps this order on the other pages too. */
  source: TableRow<T>[];
  /** The page that was reordered. Its order wins over the sort until the next filter, sort or page. */
  read: SdTableFilterRequest<T>;
  rows: TableRow<T>[];
};
type Result<T> = {
  load: Load<T>;
  page?: TablePage<T>;
  state: SdReadState;
  failed?: SdTableFilterRequest<T>;
};
const loading: SdReadState = { operation: 'TABLE', status: 'loading' };

/**
 * Reads the rows. `start` gives the values to open with, for a new `option` too. Nothing is read before `ready`, when
 * the setup and the address of the browser are known.
 */
export function useTableData<T extends object, S extends TableStart<T>>(
  { option, onReadStateChange }: SdTableProps<T>,
  ready: boolean,
  start: () => S,
) {
  const dateTime = useSdDateTime();
  const [query, setQuery] = useState(() => begin(option, ready, start()));
  if (query.option !== option || query.ready !== ready) setQuery(begin(option, ready, start()));
  const [keyOf] = useState(createRowKey);
  const [result, setResult] = useState<Result<T>>();
  const reads = useRef(0);
  const notify = useRef(onReadStateChange);
  useLayoutEffect(() => {
    notify.current = onReadStateChange;
  }, [onReadStateChange]);
  const { request, read, revision, retry } = query;
  const search = option.filter?.disabled ? undefined : option.filter?.search;
  const remote = option.type === 'server' ? read : undefined;
  const load = useMemo(
    () => ({ option, request: remote, revision, retry }),
    [option, remote, revision, retry],
  );
  useEffect(() => {
    if (!ready) return;
    let active = true;
    async function run() {
      if (!active) return;
      notify.current?.(loading);
      let snapshot: SdTableFilterRequest<T> | undefined;
      let next: Result<T>;
      try {
        let page: TablePage<T>;
        if (option.type === 'server' && remote) {
          snapshot = copyRequest(retry ?? remote);
          const searchValid = isSearchValueComplete(search, snapshot.search);
          if (!retry) option.onFilter?.(copyRequest(snapshot), { searchValid });
          if (!searchValid) {
            // A required field is empty: no read, and the table asks for the field.
            page = { rows: [], total: 0, hasMore: false, unread: true };
          } else {
            const response = await option.items(
              copyRequest(snapshot),
              SdConvertToPagingReq(snapshot, { columns: option.columns, search, dateTime }),
            );
            if (!active) return;
            const data = serverPage(response, snapshot, option.paginate?.total === 'unknown');
            const end = lastPage(data.total, snapshot.pageSize);
            if (end !== undefined && snapshot.pageNumber > end) {
              // The rows of the last page are gone, for example deleted. Read the page that is the last one now.
              setQuery((state) => (state.option === option ? toPage(state, end) : state));
              return;
            }
            page = {
              rows: await prepareRows(data.items, option, keyOf),
              hasMore: data.hasMore,
              total: data.total,
            };
          }
        } else if (option.type === 'local') {
          const items = await option.items();
          if (!active) return;
          page = { rows: await prepareRows(items, option, keyOf), total: items.length, hasMore: false };
        } else return;
        next = { load, page, state: { operation: 'TABLE', status: page.rows.length ? 'ready' : 'empty' } };
      } catch (error) {
        next = { load, failed: snapshot, state: { operation: 'TABLE', status: 'error', error } };
      }
      if (active) {
        setResult(next);
        notify.current?.(next.state);
      }
    }
    // Skip the transient setup discarded by StrictMode before starting a loader.
    void Promise.resolve().then(run);
    return () => {
      active = false;
    };
  }, [load, ready, option, remote, retry, keyOf, search, dateTime]);

  const settled = result?.load === load;
  // The rows on screen stay until the next ones are here. Another table, or a failed read, takes them away.
  const current = settled || (result?.page && result.load.option === option) ? result : undefined;
  const [moved, setMoved] = useState<Moved<T>>();
  const order = current && moved?.result === current ? moved : undefined;
  const source = order?.source ?? current?.page?.rows;
  const plain = useMemo((): TablePage<T> | undefined => {
    if (!current?.page || !source) return;
    if (option.type !== 'local') return current.page;
    if (!isSearchValueComplete(search, read.search))
      return { rows: [], total: 0, hasMore: false, unread: true };
    return localPage(source, option, read, dateTime);
  }, [current, source, option, read, search, dateTime]);
  const end = option.type === 'local' && !plain?.unread ? lastPage(plain?.total, read.pageSize) : undefined;
  if (end !== undefined && read.pageNumber > end) setQuery(toPage(query, end));
  const own = order?.read === read ? order.rows : undefined;
  const page = useMemo(() => (plain && own ? { ...plain, rows: own } : plain), [plain, own]);
  // A server table shows the last answer. A local one filters and sorts it for the values of now.
  const asked = option.type === 'server' && current ? (current.load.request ?? read) : read;
  /** Stays the same while the user only moves rows. */
  const view = useMemo(() => ({ current, asked }), [current, asked]);
  /** Show the rows of the page in another order. A local table swaps their places among all its rows as well. */
  function reorder(rows: TableRow<T>[]) {
    if (!current || !source || !page) return;
    const next = [...source];
    page.rows.forEach((row, index) => {
      next[source.indexOf(row)] = rows[index]!;
    });
    setMoved({ result: current, source: next, read, rows });
  }
  const prepare = useCallback((items: T[]) => prepareRows(items, option, keyOf), [option, keyOf]);
  /** Page and sort changes read at once. */
  function update(next: SdTableFilterRequest<T>) {
    reads.current++;
    setQuery((state) => ({ ...state, request: next, read: next, retry: undefined }));
  }
  /** Store applied filter values; `read` reads the first page with them. */
  function writeFilter(next: TableFilterState, readNow: boolean) {
    if (readNow) reads.current++;
    setQuery((state) => {
      const request: SdTableFilterRequest<T> = {
        ...state.request,
        rawColumnFilter: next.columnFilter as SdTableFilterRequest<T>['rawColumnFilter'],
        columnOperator: next.columnOperator as SdTableFilterRequest<T>['columnOperator'],
        ...(state.request.search || search ? { search: next.search } : {}),
        ...(readNow ? { pageNumber: 0 } : {}),
      };
      // A new `read` reads a server page again, even with the same values (Search). A local table filters what it has.
      return readNow ? { ...state, request, read: request, retry: undefined } : { ...state, request };
    });
  }
  /** Filters, sorting and page of a link. Reads once. */
  function open(next: TableStart<T>) {
    reads.current++;
    setQuery((state) => {
      const request = initialRequest(option, next.filters, {
        ...next,
        columns: state.request.visibledColumns,
      });
      return { ...state, request, read: request, retry: undefined };
    });
  }
  /** Other columns are on screen. The server is asked again only when the list of fields changed. */
  function show(columns: SdTableColumnNormal<T>[]) {
    setQuery((state) => {
      const before = new Set(state.read.visibledColumns?.map((column) => column.field));
      const same = before.size === columns.length && columns.every((column) => before.has(column.field));
      const request = { ...state.request, visibledColumns: columns };
      return same
        ? { ...state, request }
        : { ...state, request, read: { ...state.read, visibledColumns: columns }, retry: undefined };
    });
  }
  /** `filtered`: the first page when a stored filter was not read yet. */
  function reload(first: boolean | 'filtered' = false) {
    reads.current++;
    setQuery((state) => {
      const { request: values, read: before } = state;
      const unread =
        values.rawColumnFilter !== before.rawColumnFilter ||
        values.columnOperator !== before.columnOperator ||
        values.search !== before.search;
      const next = first === true || (first && unread) ? { ...values, pageNumber: 0 } : values;
      return { ...state, request: next, read: next, revision: state.revision + 1, retry: undefined };
    });
  }
  function retryRead() {
    if (settled && current?.state.status === 'error')
      setQuery({ ...query, retry: current.failed, revision: revision + 1 });
  }
  return {
    page,
    view,
    /** The read the rows come from. */
    source: current,
    /** Every row of that read. */
    rows: source,
    /** The rows before the first one on screen. */
    offset: asked.pageNumber * asked.pageSize,
    /** Another number means that the rows were asked for again, and not for another page, sort or filter. */
    revision: current?.load.revision,
    prepare,
    reorder,
    request,
    read,
    origin: query.origin,
    update,
    open,
    show,
    writeFilter,
    reads: () => reads.current,
    readState: settled ? current!.state : loading,
    copy: () => copyRequest(request),
    retryRead,
    reload,
  };
}
