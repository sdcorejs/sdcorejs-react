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
import { defaultPageSizes, lastPage, type TablePage } from './table-data.js';

export function TablePager<T>({
  page,
  request,
  update,
  option,
  actions,
  offset,
  busy,
  phone,
}: {
  page?: TablePage<T>;
  request: SdTableFilterRequest<T>;
  option?: SdTableOptionPaginate;
  update: (next: SdTableFilterRequest<T>) => void;
  /** Table actions before the pages. They stay when there is one page. */
  actions?: ReactNode;
  /** Rows before the ones on screen. */
  offset: number;
  /** The rows of `request` are not here yet. `page` is the one before. */
  busy: boolean;
  /** Only what fits: the range and a step back and forth. */
  phone?: boolean;
}) {
  const { t, locale } = useSdI18n();
  const { format } = new Intl.NumberFormat(locale);
  const { pageSize, pageNumber } = request;
  // The rows on one page still say how many they are. A phone has no room for that.
  const pages = !!pageNumber || !!offset || !!page?.hasMore;
  if (option?.hidden || !page || (!pages && (phone || !page.rows.length)))
    return actions ? <div className="sd-table__pager">{actions}</div> : null;
  const known = page.total ?? offset + page.rows.length + (page.hasMore ? 1 : 0);
  const sizes = [...new Set([pageSize, ...(option?.pages ?? defaultPageSizes)])]
    .filter((n) => n > 0 && Number.isSafeInteger(n))
    .sort((a, b) => a - b);
  const last = lastPage(page.total, pageSize);
  // Stays after a larger size put all rows on one page, so that the way back is there.
  const resizable = !option?.hidePageSize && !phone && (pages || known > sizes[0]!);
  const jump = (index: number) => update({ ...request, pageNumber: index });
  // Without a total nobody knows whether there is a page after the one that is being read.
  const more = busy ? last !== undefined && pageNumber < last : page.hasMore;
  const ends = option?.showFirstLastButtons && !phone;
  const step = (label: string, icon: ReactNode, index: number, disabled: boolean) => (
    <Button icon={icon} disabled={disabled} onClick={() => jump(index)} aria-label={label} title={label} />
  );
  return (
    <div className="sd-table__pager">
      {actions}
      <span className="sd-table__range" aria-live="polite">
        {page.rows.length ? format(offset + 1) + '–' + format(offset + page.rows.length) : 0}
        {page.total !== undefined && ' / ' + format(page.total)}
      </span>
      {(pages || resizable) && (
        // One group, so that a narrow table takes both to the next line.
        <span className="sd-table__paging">
          {resizable && (
            <label className="sd-table__page-size">
              {t('core.component.table.paginator.items-per-page')}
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
          {pages && (
            <span className="sd-table__steps">
              {ends &&
                step(t('core.component.table.paginator.first-page'), <GlyphChevronsLeft />, 0, !pageNumber)}
              {step(
                t('core.component.table.paginator.previous-page'),
                <GlyphChevronLeft />,
                pageNumber - 1,
                !pageNumber,
              )}
              <span className="sd-table__page">
                {format(pageNumber + 1)}
                {last !== undefined && ' / ' + format(last + 1)}
              </span>
              {step(
                t('core.component.table.paginator.next-page'),
                <GlyphChevronRight />,
                pageNumber + 1,
                !more,
              )}
              {ends &&
                last !== undefined &&
                step(t('core.component.table.paginator.last-page'), <GlyphChevronsRight />, last, !more)}
            </span>
          )}
        </span>
      )}
    </div>
  );
}
