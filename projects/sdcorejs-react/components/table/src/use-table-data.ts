import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useSdDateTime } from '../../../services/date-time/index.js';
import type { SdReadState, SdTableFilterRequest, SdTableOption, SdTableProps } from './table.types.js';
import {
  createRowKey,
  initialRequest,
  localPage,
  prepareRows,
  serverPage,
  type TablePage,
} from './table-data.js';
import { isSearchValueComplete, SdConvertToPagingReq } from './filter/filter-request.js';
import { cloneFilterValue } from './filter/filter-value.js';
import type { TableFilterState } from './filter/filter-fields.js';
import { tableFilterDefaults } from './filter/use-table-filter.js';

function copyRequest<T>(request: SdTableFilterRequest<T>): SdTableFilterRequest<T> {
  return {
    ...request,
    rawColumnFilter: cloneFilterValue(request.rawColumnFilter),
    columnOperator: { ...request.columnOperator },
    ...(request.search ? { search: cloneFilterValue(request.search) } : {}),
    visibledColumns: request.visibledColumns?.map((c) => ({ ...c })),
  };
}
function begin<T>(option: SdTableOption<T>) {
  const request = initialRequest(option, tableFilterDefaults(option));
  return {
    option,
    /** Applied values: what the controls, export and `getFilterRequest()` see. */
    request,
    /** The values of the last read. A filter stored without a read changes `request` only. */
    read: request,
    revision: 0,
    retry: undefined as SdTableFilterRequest<T> | undefined,
  };
}
type Load<T> = {
  option: SdTableOption<T>;
  revision: number;
  request?: SdTableFilterRequest<T>;
  retry?: SdTableFilterRequest<T>;
};
type Result<T> = {
  load: Load<T>;
  page?: TablePage<T>;
  state: SdReadState;
  failed?: SdTableFilterRequest<T>;
};
const loading: SdReadState = { operation: 'TABLE', status: 'loading' };

export function useTableData<T extends object>({ option, onReadStateChange }: SdTableProps<T>) {
  const dateTime = useSdDateTime();
  const [query, setQuery] = useState(() => begin(option));
  if (query.option !== option) setQuery(begin(option));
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
            page = { rows: [], total: 0, hasMore: false };
          } else {
            const response = await option.items(
              copyRequest(snapshot),
              SdConvertToPagingReq(snapshot, { columns: option.columns, search, dateTime }),
            );
            if (!active) return;
            const data = serverPage(response, snapshot, option.paginate?.total === 'unknown');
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
  }, [load, option, remote, retry, keyOf, search, dateTime]);

  const current = result?.load === load ? result : undefined;
  const page = useMemo(() => {
    if (!current?.page) return;
    if (option.type !== 'local') return current.page;
    if (!isSearchValueComplete(search, read.search)) return { rows: [], total: 0, hasMore: false };
    return localPage(current.page.rows, option, read, dateTime);
  }, [current, option, read, search, dateTime]);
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
  function reload(first = false) {
    reads.current++;
    setQuery((state) => {
      const next = first ? { ...state.request, pageNumber: 0 } : state.request;
      return { ...state, request: next, read: next, revision: state.revision + 1, retry: undefined };
    });
  }
  function retryRead() {
    if (current?.state.status === 'error')
      setQuery({ ...query, retry: current.failed, revision: revision + 1 });
  }
  return {
    page,
    request,
    read,
    update,
    writeFilter,
    reads: () => reads.current,
    readState: current?.state ?? loading,
    copy: () => copyRequest(request),
    retryRead,
    reload,
  };
}
