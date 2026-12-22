import type { ReactNode } from 'react';
import { Button } from 'antd';
import {
  GlyphChevronLeft,
  GlyphChevronRight,
  GlyphChevronsLeft,
  GlyphChevronsRight,
} from '../../icon/src/lucide.js';
import { useSdI18n } from '../../../core/index.js';
import type { SdTableFilterRequest, SdTableOptionPaginate } from './table.types.js';
import { defaultPageSizes, type TablePage } from './table-data.js';

export function TablePager<T>({
  page,
  request,
  update,
  option,
  actions,
}: {
  page?: TablePage<T>;
  request: SdTableFilterRequest<T>;
  option?: SdTableOptionPaginate;
  update: (next: SdTableFilterRequest<T>) => void;
  /** Table actions before the pages. They stay when there is one page. */
  actions?: ReactNode;
}) {
  const { t } = useSdI18n();
  const { pageSize, pageNumber } = request;
  if (option?.hidden || !page || (pageNumber === 0 && !page.hasMore))
    return actions ? <div className="sd-table__pager">{actions}</div> : null;
  const sizes = [...new Set([pageSize, ...(option?.pages ?? defaultPageSizes)])]
    .filter((n) => n > 0 && Number.isSafeInteger(n))
    .sort((a, b) => a - b);
  const last = page.total === undefined ? undefined : Math.max(0, Math.ceil(page.total / pageSize) - 1);
  const jump = (index: number) => update({ ...request, pageNumber: index });
  const start = pageSize * pageNumber;
  const step = (label: string, icon: ReactNode, index: number, disabled: boolean) => (
    <Button icon={icon} disabled={disabled} onClick={() => jump(index)} aria-label={label} title={label} />
  );
  return (
    <div className="sd-table__pager">
      {actions}
      <span className="sd-table__range" aria-live="polite">
        {page.rows.length ? start + 1 : 0}–{start + page.rows.length}
        {page.total !== undefined && ' / ' + page.total}
      </span>
      {!option?.hidePageSize && (
        <label>
          {t('core.component.table.paginator.items-per-page')}{' '}
          <select
            className="sd-table__select"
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
      <span className="sd-table__steps">
        {option?.showFirstLastButtons &&
          step(t('core.component.table.paginator.first-page'), <GlyphChevronsLeft />, 0, !pageNumber)}
        {step(
          t('core.component.table.paginator.previous-page'),
          <GlyphChevronLeft />,
          pageNumber - 1,
          !pageNumber,
        )}
        <span className="sd-table__page">
          {pageNumber + 1}
          {last !== undefined && ' / ' + (last + 1)}
        </span>
        {step(
          t('core.component.table.paginator.next-page'),
          <GlyphChevronRight />,
          pageNumber + 1,
          !page.hasMore,
        )}
        {option?.showFirstLastButtons &&
          last !== undefined &&
          step(t('core.component.table.paginator.last-page'), <GlyphChevronsRight />, last, !page.hasMore)}
      </span>
    </div>
  );
}
