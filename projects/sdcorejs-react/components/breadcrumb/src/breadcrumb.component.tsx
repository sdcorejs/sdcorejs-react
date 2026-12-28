import { Fragment, useEffect, useMemo, useState, type MouseEvent, type ReactNode } from 'react';
import {
  isPromiseLike,
  isSubscribableLike,
  type MaterialIconFontSet,
  type MaybeAsync,
} from '@sdcorejs/utils/models';
import { safeViewLink } from '../../../forms/input/src/input.adapter.js';
import { glyph } from '../../icon/src/glyph.js';
import { ariaName } from '../../../core/aria-name.js';

type Text = string | null | undefined;
/** Text, a promise, a subscribable that may emit again, or a function that returns one of them. */
export type SdBreadcrumbLabel = MaybeAsync<Text> | (() => MaybeAsync<Text>);
export interface SdBreadcrumbItem {
  readonly label: SdBreadcrumbLabel;
  readonly url?: string;
  readonly icon?: ReactNode;
  readonly fontSet?: MaterialIconFontSet | 'lucide';
  readonly disabled?: boolean;
  /** Render a button for an item without an address. */
  readonly clickable?: boolean;
}
export interface SdBreadcrumbResolvedItem extends Omit<SdBreadcrumbItem, 'label'> {
  readonly label: string;
  readonly source: SdBreadcrumbItem;
}
export interface SdBreadcrumbProps {
  items?: readonly SdBreadcrumbItem[] | null;
  /** Longest trail before the middle folds into an ellipsis. At least 3, 5 by default. */
  maxItems?: number | string | null;
  'aria-label'?: string;
  /** The same as `aria-label`. */
  ariaLabel?: string;
  /** Named icon or node between two items. */
  separator?: ReactNode;
  renderItem?: (item: SdBreadcrumbResolvedItem) => ReactNode;
  /**
   * A user activated an item. Call event.preventDefault() to navigate with your router instead of
   * loading the address. Leave clicks with Ctrl, Cmd or Shift to the browser, so they open a new tab.
   */
  onItemActivate?: (item: SdBreadcrumbItem, event: MouseEvent<HTMLElement>) => void;
}

const clean = (value: Text) => String(value ?? '').trim();

/** Resolve the labels of one list. Entries stay hidden until they have text. A failed label stays hidden. */
function useLabels(items: readonly SdBreadcrumbItem[]) {
  const initial = useMemo(
    () => ({ items, labels: items.map(({ label }) => (typeof label === 'string' ? clean(label) : '')) }),
    [items],
  );
  const [resolved, resolve] = useState(initial);
  useEffect(() => {
    const labels = [...initial.labels];
    let active = true;
    const stops: (() => void)[] = [];
    items.forEach(({ label }, index) => {
      if (label == null || typeof label === 'string') return;
      const set = (value: Text) => {
        if (!active) return;
        labels[index] = clean(value);
        resolve({ items, labels: [...labels] });
      };
      const fail = () => set('');
      try {
        const source = typeof label === 'function' ? label() : label;
        if (isPromiseLike<Text>(source)) source.then(set, fail);
        else if (isSubscribableLike<Text>(source)) {
          const stop = source.subscribe({ next: set, error: fail });
          stops.push(() => (typeof stop === 'function' ? stop() : stop?.unsubscribe?.()));
        } else set(source as Text);
      } catch {
        fail();
      }
    });
    return () => {
      active = false;
      for (const stop of stops) stop();
    };
  }, [items, initial]);
  return resolved.items === items ? resolved.labels : initial.labels;
}

const none: readonly SdBreadcrumbItem[] = [];
const limit = (value: SdBreadcrumbProps['maxItems']) => {
  const count = Number(value);
  return Number.isFinite(count) ? Math.max(3, Math.floor(count)) : 5;
};

/** The path to the current page. The last item is the page itself and is never a link. */
export function SdBreadcrumb({
  items,
  maxItems = 5,
  separator = 'chevron_right',
  renderItem,
  onItemActivate,
  ...names
}: SdBreadcrumbProps) {
  const source = items ?? none;
  const labels = useLabels(source);
  const trail = source.flatMap((item, index): (SdBreadcrumbResolvedItem & { key: number })[] =>
    labels[index] ? [{ ...item, key: index, label: labels[index], source: item }] : [],
  );
  const max = limit(maxItems);
  const folded = trail.length > max;
  const shown = folded ? [...trail.slice(0, 1), ...trail.slice(2 - max)] : trail;

  function content(item: SdBreadcrumbResolvedItem) {
    if (renderItem) return renderItem(item);
    const icon = glyph(item.icon, item.fontSet);
    return (
      <>
        {icon && (
          <span className="sd-breadcrumb__icon" aria-hidden="true">
            {icon}
          </span>
        )}
        <span className="sd-breadcrumb__text" title={item.label}>
          {item.label}
        </span>
      </>
    );
  }
  const activate = (item: SdBreadcrumbResolvedItem) => (event: MouseEvent<HTMLElement>) =>
    onItemActivate?.(item.source, event);
  const divider = (
    <span className="sd-breadcrumb__separator" aria-hidden="true">
      {glyph(separator)}
    </span>
  );
  return (
    <nav className="sd-breadcrumb" aria-label={ariaName(names) ?? 'Breadcrumb'}>
      <ol>
        {shown.map((item, index) => {
          const last = index === shown.length - 1;
          const href = safeViewLink(item.url);
          return (
            <Fragment key={item.key}>
              {folded && index === 1 && (
                <li className="sd-breadcrumb__fold">
                  <span aria-hidden="true">…</span>
                  {divider}
                </li>
              )}
              <li>
                {!last && !item.disabled && href ? (
                  <a className="sd-breadcrumb__item" href={href} onClick={activate(item)}>
                    {content(item)}
                  </a>
                ) : !last && !item.disabled && item.clickable ? (
                  <button type="button" className="sd-breadcrumb__item" onClick={activate(item)}>
                    {content(item)}
                  </button>
                ) : (
                  <span
                    className="sd-breadcrumb__item"
                    data-disabled={item.disabled || undefined}
                    aria-current={last ? 'page' : undefined}
                  >
                    {content(item)}
                  </span>
                )}
                {!last && divider}
              </li>
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
}
