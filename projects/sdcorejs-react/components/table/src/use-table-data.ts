import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { SdReadState, SdTableFilterRequest, SdTableOption, SdTableProps } from './table.types.js';
import {
  createRowKey,
  initialRequest,
  localPage,
  pagingRequest,
  prepareRows,
  serverPage,
  type TablePage,
} from './table-data.js';

function copyRequest<T>(request: SdTableFilterRequest<T>): SdTableFilterRequest<T> {
  return {
    ...request,
    rawColumnFilter: { ...request.rawColumnFilter },
    rawExternalFilter: structuredClone(request.rawExternalFilter),
    columnOperator: { ...request.columnOperator },
    ...(request.quickSearch ? { quickSearch: { ...request.quickSearch } } : {}),
    visibledColumns: request.visibledColumns?.map((c) => ({ ...c })),
  };
}
function begin<T>(option: SdTableOption<T>) {
  return {
    option,
    request: initialRequest(option),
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
type Result<T> = { load: Load<T>; page?: TablePage<T>; state: SdReadState; failed?: SdTableFilterRequest<T> };
const loading: SdReadState = { operation: 'TABLE', status: 'loading' };

export function useTableData<T extends object>({ option, onSdReadStateChange }: SdTableProps<T>) {
  const [query, setQuery] = useState(() => begin(option));
  if (query.option !== option) setQuery(begin(option));
  const [keyOf] = useState(createRowKey);
  const [result, setResult] = useState<Result<T>>();
  const notify = useRef(onSdReadStateChange);
  useLayoutEffect(() => {
    notify.current = onSdReadStateChange;
  }, [onSdReadStateChange]);
  const { request, revision, retry } = query;
  const remote = option.type === 'server' ? request : undefined;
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
          if (!retry) option.onFilter?.(snapshot, { externalFilterValid: true, quickSearchValid: true });
          const response = await option.items(
            copyRequest(snapshot),
            pagingRequest(snapshot, option.columns, option.filter?.quickSearch),
          );
          if (!active) return;
          const data = serverPage(response, snapshot, option.paginate?.total === 'unknown');
          page = {
            rows: await prepareRows(data.items, option, keyOf),
            hasMore: data.hasMore,
            total: data.total,
          };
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
  }, [load, option, remote, retry, keyOf]);

  const current = result?.load === load ? result : undefined;
  const page = useMemo(() => {
    if (!current?.page) return;
    return option.type === 'local'
      ? localPage(current.page.rows, option.columns, request, option.filter?.quickSearch)
      : current.page;
  }, [current, option, request]);
  function update(next: SdTableFilterRequest<T>) {
    setQuery((current) => ({ ...current, request: next, retry: undefined }));
  }
  function reload(first = false) {
    // clearFilter() followed by reload() keeps the cleared filters.
    setQuery((current) => ({
      ...current,
      request: first ? { ...current.request, pageNumber: 0 } : current.request,
      revision: current.revision + 1,
      retry: undefined,
    }));
  }
  function retryRead() {
    if (current?.state.status === 'error')
      setQuery({ ...query, retry: current.failed, revision: revision + 1 });
  }
  return {
    page,
    request,
    update,
    readState: current?.state ?? loading,
    copy: () => copyRequest(request),
    retryRead,
    reload,
  };
}
