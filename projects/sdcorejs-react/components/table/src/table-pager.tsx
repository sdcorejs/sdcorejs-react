import { Button } from 'antd';
import { useSdI18n } from '../../../core/index.js';
import type { SdTableFilterRequest, SdTableOptionPaginate } from './table.types.js';
import type { TablePage } from './table-data.js';

export function TablePager<T>({
  page,
  request,
  update,
  option,
}: {
  page?: TablePage<T>;
  request: SdTableFilterRequest<T>;
  option?: SdTableOptionPaginate;
  update: (next: SdTableFilterRequest<T>) => void;
}) {
  const { t } = useSdI18n();
  const { pageSize, pageNumber } = request;
  if (option?.hidden || !page || (pageNumber === 0 && !page.hasMore)) return null;
  const sizes = [...new Set([pageSize, ...(option?.pages ?? [20, 50, 100, 200])])]
    .filter((n) => n > 0 && Number.isSafeInteger(n))
    .sort((a, b) => a - b);
  const last = page.total === undefined ? undefined : Math.max(0, Math.ceil(page.total / pageSize) - 1);
  const jump = (index: number) => update({ ...request, pageNumber: index });
  const start = pageSize * pageNumber;
  return (
    <div className="sd-table__pager">
      {!option?.hidePageSize && (
        <label>
          {t('core.component.table.paginator.items-per-page')}{' '}
          <select
            value={pageSize}
            onChange={(e) => update({ ...request, pageSize: Number(e.target.value), pageNumber: 0 })}
          >
            {sizes.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
      )}
      <span aria-live="polite">
        {page.rows.length ? start + 1 : 0}–{start + page.rows.length}
        {page.total !== undefined && ' / ' + page.total}
      </span>
      {option?.showFirstLastButtons && (
        <Button
          disabled={!pageNumber}
          onClick={() => jump(0)}
          aria-label={t('core.component.table.paginator.first-page')}
        >
          «
        </Button>
      )}
      <Button
        disabled={!pageNumber}
        onClick={() => jump(pageNumber - 1)}
        aria-label={t('core.component.table.paginator.previous-page')}
      >
        ‹
      </Button>
      <Button
        disabled={!page.hasMore}
        onClick={() => jump(pageNumber + 1)}
        aria-label={t('core.component.table.paginator.next-page')}
      >
        ›
      </Button>
      {option?.showFirstLastButtons && last !== undefined && (
        <Button
          disabled={!page.hasMore}
          onClick={() => jump(last)}
          aria-label={t('core.component.table.paginator.last-page')}
        >
          »
        </Button>
      )}
    </div>
  );
}
