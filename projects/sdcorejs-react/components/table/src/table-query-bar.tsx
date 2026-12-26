// Adapted from SDCoreJS Angular v19 at 085d4788d (components/table query-bar form), MIT.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useSdI18n } from '../../../core/index.js';
import { SdQueryBar, type SdQueryBarRef } from '../../query-bar/src/query-bar.component.js';
import type { SdQuery } from '../../query-bar/src/query-bar.model.js';
import type { SdTableColumnNormal, SdTableOption } from './table.types.js';
import {
  editTableFilterByQuery,
  tableFilterToQuery,
  tableQueryFields,
  tableShownQueryFields,
  type TableQueryContext,
} from './filter/filter-query.js';
import type { TableFilterSession } from './filter/use-table-filter.js';

/** The query bar context of a table: fields, sources and the chip keys of header icons. */
export function useTableQueryContext<T>(
  option: SdTableOption<T>,
  session: TableFilterSession,
  shown: readonly SdTableColumnNormal<T>[],
  /** The sheets of a phone show every filter, whatever the option says about the bar. */
  mobile: boolean,
): TableQueryContext {
  const { t } = useSdI18n();
  const filters = t('core.component.table.query-bar.filters');
  const columns = t('core.component.table.query-bar.columns');
  return useMemo(
    () =>
      tableQueryFields({
        filters: session.fields,
        search: session.search,
        shownColumn: (field) => shown.some((column) => column.field === field),
        queryBar: mobile ? undefined : option.filter?.queryBar,
        labels: { filters, columns },
      }),
    [session.fields, session.search, option, shown, mobile, filters, columns],
  );
}

export interface TableQueryBarProps<T> {
  option: SdTableOption<T>;
  session: TableFilterSession;
  context: TableQueryContext;
  autoId: string;
  hintId?: string;
  /** Opens the chip of a field; a new object opens it again. */
  openRequest?: { key: string; count: number };
  /** Content of the application after the buttons. */
  end?: ReactNode;
}

/** Every field and filterable column as a condition on one input. It edits the session of the table. */
export function TableQueryBar<T>({
  option,
  session,
  context,
  autoId,
  hintId,
  openRequest,
  end,
}: TableQueryBarProps<T>) {
  const bar = useRef<SdQueryBarRef>(null);
  useEffect(() => {
    if (openRequest) bar.current?.openField(openRequest.key);
  }, [openRequest]);
  // The chips keep their order between drafts: each query is built from the previous one.
  const [built, setBuilt] = useState(() => ({
    draft: session.draft,
    context,
    query: tableFilterToQuery(session.draft, context, []),
  }));
  let query = built.query;
  if (built.draft !== session.draft || built.context !== context) {
    query = tableFilterToQuery(session.draft, context, built.query.filters);
    setBuilt({ draft: session.draft, context, query });
  }
  const shown = query.filters;
  const fields = useMemo(() => tableShownQueryFields(context, session.draft), [context, session.draft]);
  /** Chips and keyword of the bar → the typed values of the session. */
  const edit = (next: SdQuery) => {
    const state = editTableFilterByQuery(shown, next.filters, context, session.draft);
    return context.search ? { ...state, search: { ...state.search, term: next.search ?? '' } } : state;
  };
  const host = {
    ...session.actions,
    onEnter: (next?: SdQuery) => {
      if (next) session.replace(edit(next), { wait: true });
      session.submit();
    },
  };
  return (
    <div className="sd-table__query-bar">
      <SdQueryBar
        ref={bar}
        query={query}
        host={host}
        end={end && <div className="sd-table__search-right">{end}</div>}
        option={{
          autoId: autoId ? autoId + '-query-bar' : undefined,
          fields,
          mode: option.filter?.queryBar?.editor === 'popover' ? 'popover' : 'inline',
          showSearch: context.search,
          searchPlaceholder: session.search?.placeholder,
          invalidHintId: hintId,
          showOperatorOnChip: 'auto',
          onQueryChange: (next: SdQuery) => session.replace(edit(next)),
        }}
      />
    </div>
  );
}
