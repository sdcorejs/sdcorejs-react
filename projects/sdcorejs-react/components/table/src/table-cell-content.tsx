// Adapted from SDCoreJS Angular v19 at 085d4788d (components/table/src/services/table-format, components/desktop-cell), MIT.
import { useMemo, type KeyboardEvent, type ReactNode } from 'react';
import { SdHoverCopy } from '../../../directives/src/hover-copy.js';
import { sdSafeHtml } from '../../../pipes/src/safe-html.js';
import type { SdBadgeData } from '../../badge/index.js';
import type { SdTableColumnNormal } from './table.types.js';

const reported = new WeakSet<object>();
/** Runs a callback of the application for one cell. A failure costs that cell its extra, not the table its rows. */
export function attempt<V>(column: { field: string }, run: () => V): V | undefined {
  try {
    return run();
  } catch (error) {
    if (!reported.has(column)) {
      reported.add(column);
      console.error('[SdTable] Column "' + column.field + '" could not show a cell.', error);
    }
    return undefined;
  }
}

/** HTML of the application. Scripts, event handlers, styles and unsafe addresses are removed. */
export function SafeHtml({ html, onClick, title }: { html: string; onClick?: () => void; title?: string }) {
  const content = useMemo(() => sdSafeHtml(html), [html]);
  const button = onClick && {
    role: 'button',
    tabIndex: 0,
    onClick,
    onKeyDown: (event: KeyboardEvent) => {
      if (event.target !== event.currentTarget || (event.key !== 'Enter' && event.key !== ' ')) return;
      event.preventDefault();
      onClick();
    },
  };
  return (
    <span
      {...button}
      title={title}
      className={'sd-table__html' + (onClick ? ' sd-table__html--link' : '')}
      dangerouslySetInnerHTML={content}
    />
  );
}

/** The badge of a cell, with the text it shows. An empty text has no badge. */
export function cellBadge<T>(
  column: SdTableColumnNormal<T>,
  value: unknown,
  row: T,
  text: string | undefined,
  items: readonly Record<string, unknown>[],
): SdBadgeData | undefined {
  const { useBadge: describe } = column;
  const badge = describe && attempt(column, () => describe(value, row, items));
  if (badge) {
    const title =
      badge.title === undefined || badge.title === null || badge.title === '' ? text : badge.title;
    return title === undefined || title === '' ? undefined : { ...badge, type: badge.type ?? 'round', title };
  }
  if (column.type !== 'boolean' || !text) return undefined;
  return { type: 'round', color: isTrue(value) ? 'success' : 'error', title: text };
}
export const isTrue = (value: unknown) => value === true || value === 1 || value === 'true';

/** What the copy button takes: the value of the field, not its text. */
function copied(value: unknown): string | number | undefined {
  if (typeof value === 'string' || typeof value === 'number') return value;
  if (Array.isArray(value))
    return value
      .map(copied)
      .filter((item) => item !== undefined)
      .join(', ');
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? undefined : value.toISOString();
  return typeof value === 'boolean' || typeof value === 'bigint' ? String(value) : undefined;
}
export function CopyCell({ value, end, children }: { value: unknown; end: boolean; children: ReactNode }) {
  return (
    <SdHoverCopy text={copied(value)} className={end ? 'sd-table__copy--end' : undefined}>
      {children}
    </SdHoverCopy>
  );
}
