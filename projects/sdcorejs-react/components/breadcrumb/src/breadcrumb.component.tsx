import {
  Fragment,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { flushSync } from 'react-dom';
import {
  isPromiseLike,
  isSubscribableLike,
  type MaterialIconFontSet,
  type MaybeAsync,
} from '@sdcorejs/utils/models';
import { safeViewLink } from '../../../forms/input/src/input.adapter.js';
import { glyph } from '../../icon/src/glyph.js';
import { ariaName } from '../../../core/aria-name.js';
import { useSdI18n } from '../../../core/index.js';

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
  /** Longest trail before the middle folds into a button that shows it. At least 3, 5 by default. */
  maxItems?: number | string | null;
  /** The name for a screen reader when there is no visible label. */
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
  const { t } = useSdI18n();
  const max = limit(maxItems);
  // By the names, because an owner may write a new array at each render.
  const path = trail.map((item) => item.label).join('\n');
  const [opened, open] = useState<string>();
  const list = useRef<HTMLOListElement>(null);
  const folded = trail.length > max && opened !== path;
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
    <nav className="sd-breadcrumb" aria-label={ariaName(names) ?? t('core.component.breadcrumb.label')}>
      <ol ref={list}>
        {shown.map((item, index) => {
          const last = index === shown.length - 1;
          const href = safeViewLink(item.url);
          return (
            <Fragment key={item.key}>
              {folded && index === 1 && (
                <li className="sd-breadcrumb__fold">
                  <button
                    type="button"
                    className="sd-breadcrumb__item"
                    aria-label={t('core.component.breadcrumb.show-all', {
                      count: trail.length - shown.length,
                    })}
                    onClick={() => {
                      // The button goes. The first item that it hid takes the focus.
                      flushSync(() => open(path));
                      list.current?.children[1]?.querySelector<HTMLElement>('.sd-breadcrumb__item')?.focus();
                    }}
                  >
                    …
                  </button>
                  {divider}
                </li>
              )}
              <li
                style={
                  {
                    // An icon takes as much as three letters.
                    '--sd-breadcrumb-letters': Math.min(8, item.label.length) + (item.icon ? 3 : 0),
                  } as CSSProperties
                }
              >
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
                    tabIndex={opened === path ? -1 : undefined}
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
