import type { ReactNode } from 'react';
import { EMPTY_STR } from '@sdcorejs/utils/constants';
import { SdHref } from '../../../directives/src/href.js';
import { safeViewLink } from '../../../forms/input/src/input.adapter.js';

export interface SdViewValueContext<T = unknown> {
  readonly display: unknown;
  readonly value: unknown;
  readonly selectedItems: readonly T[] | undefined;
  /** First selected item, or null. */
  readonly selectedItem: T | null;
}
/** Read-only display of one value. The owner formats it and passes the result in display. */
export interface SdViewProps<T = unknown> {
  label?: string | null;
  /** Raw value for renderValue. It is not shown on its own. */
  value?: unknown;
  /** Text to show. Empty values show a placeholder, and lists are joined with commas. */
  display: unknown;
  /** Show the value as a link. Only http, https, mailto, tel and relative addresses are accepted. */
  hyperlink?: string | null;
  selectedItems?: readonly T[];
  renderLabel?: () => ReactNode;
  renderValue?: (context: SdViewValueContext<T>) => ReactNode;
}

function text(value: unknown): string {
  if (value == null || value === '' || Number.isNaN(value)) return EMPTY_STR;
  if (Array.isArray(value)) return value.length ? value.map(text).join(', ') : EMPTY_STR;
  return String(value);
}

/** Show a labelled value as text, a link or custom content. */
export function SdView<T = unknown>({
  label,
  value,
  display,
  hyperlink,
  selectedItems,
  renderLabel,
  renderValue,
}: SdViewProps<T>) {
  const href = safeViewLink(hyperlink);
  return (
    <div className="sd-view">
      {renderLabel ? renderLabel() : label && <div className="sd-view__label">{label}</div>}
      {renderValue ? (
        renderValue({ display, value, selectedItems, selectedItem: selectedItems?.[0] ?? null })
      ) : href ? (
        <SdHref className="sd-view__value" url={href}>
          {text(display)}
        </SdHref>
      ) : (
        <div className="sd-view__value">{text(display)}</div>
      )}
    </div>
  );
}
