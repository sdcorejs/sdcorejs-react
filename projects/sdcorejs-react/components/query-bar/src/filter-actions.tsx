// Adapted from SDCoreJS Angular v19 at 085d4788d (components/query-bar/src/components/filter-actions), MIT.
import { useEffect, useId, useRef, useState } from 'react';
import {
  GlyphBook,
  GlyphBrushCleaning,
  GlyphChevronDown,
  GlyphSearch,
  GlyphX,
} from '../../icon/src/lucide.js';
import { useSdI18n } from '../../../core/index.js';
import { SdButton } from '../../button/index.js';
import { SavedFiltersPanel, type SavedFiltersSource } from './saved-filters.js';
import type { SavedFilterRecord } from './saved-filters.storage.js';

/** The values the buttons read and call: the table filter session, or a standalone query bar. */
export interface FilterActionsHost {
  /** `search`: a Search button; `commit`: every change applies at once. */
  applyOn: 'commit' | 'search';
  /** Filtering: the red dot, and the current filter can be saved. */
  active: boolean;
  /** Clear can be pressed. */
  canClear: boolean;
  /** Typed values differ from the applied ones: a solid Search button. */
  pending: boolean;
  /** `false`: a required field is empty or a value is invalid, Search is disabled. */
  valid: boolean;
  /** `false`: no Clear at all. */
  clearable: boolean;
  /** `undefined`: no saved-filter menu. */
  saved?: SavedFiltersSource<SavedFilterRecord & Record<string, unknown>>;
  submit: () => void;
  clear: () => void;
}

export interface FilterActionsProps {
  actions: FilterActionsHost;
  /** The owner draws Clear itself when there is no other button (the query bar: inside its input). */
  clearInBox?: boolean;
  /** `false` while the owner edits a value: hovering does not open the menu. Asked on hover. */
  menuOnHover?: () => boolean;
  autoId?: string;
  /** Suffix of the button that only opens the menu. A standalone bar keeps `saved-filters`. */
  menuRole?: string;
  /** Clear left while focused and no other button can take the focus. */
  onFocusLost?: () => void;
}

/**
 * The buttons at the end of a filter row, shared by the table forms and the standalone query bar.
 *
 * |                   | saved filters               | none                                       |
 * | ----------------- | --------------------------- | ------------------------------------------ |
 * | `applyOn: search` | Search, which opens the menu | Search, Clear joined on its left            |
 * | `applyOn: commit` | the menu button             | Clear; none with `clearInBox`              |
 */
export function FilterActions(props: FilterActionsProps) {
  const { actions, clearInBox, menuOnHover, autoId, menuRole = 'options', onFocusLost } = props;
  const { t } = useSdI18n();
  const id = useId();
  const host = useRef<HTMLSpanElement>(null);
  const hoverTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [open, setOpen] = useState<false | 'hover' | 'click'>(false);
  const searchable = actions.applyOn === 'search';
  const saved = actions.saved;
  const ownClear = actions.clearable && !saved && (searchable || !clearInBox);
  const clearLabel = t('core.component.query-bar.clear-all');
  const pendingLabel = t('core.component.query-bar.pending');
  const searchWord = t('core.component.query-bar.search');
  const searchLabel = actions.pending && !actions.active ? `${searchWord}. ${pendingLabel}` : searchWord;
  const stateLabel =
    [actions.active && t('core.component.query-bar.active'), searchable && actions.pending && pendingLabel]
      .filter(Boolean)
      .join('. ') || undefined;
  const of = (role: string) => (autoId ? `${autoId}-${role}` : undefined);
  const coarse = typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;

  // A hidden Clear loses the focus: hand it to Search, else to the owner.
  const hadClearFocus = useRef(false);
  useEffect(() => {
    if (!ownClear || actions.canClear || !hadClearFocus.current) return;
    hadClearFocus.current = false;
    const search = host.current?.querySelector<HTMLElement>(
      '.sd-filter-actions__search button:not(:disabled)',
    );
    if (search) search.focus();
    else onFocusLost?.();
  }, [ownClear, actions.canClear, onFocusLost]);
  useEffect(() => () => clearTimeout(hoverTimer.current), []);

  const searchButton = (joined: boolean) => (
    <span
      className="sd-filter-actions__search"
      data-joined-start={joined || undefined}
      onKeyDown={(event) => {
        if (saved && event.key === 'ArrowDown') {
          event.preventDefault();
          setOpen('click');
        }
      }}
    >
      <SdButton
        type={actions.pending ? 'fill' : 'light'}
        color="primary"
        prefixIcon={<GlyphSearch />}
        tooltip={searchLabel}
        disabled={!actions.valid}
        indicator={actions.active}
        indicatorLabel={stateLabel}
        autoId={of('submit')}
        onClick={() => {
          setOpen(false);
          actions.submit();
        }}
      />
    </span>
  );
  const menu = saved && (
    <span
      className="sd-filter-actions__menu"
      onMouseEnter={() => {
        if (coarse || open === 'click' || (menuOnHover && !menuOnHover())) return;
        clearTimeout(hoverTimer.current);
        hoverTimer.current = setTimeout(() => setOpen((value) => value || 'hover'), 150);
      }}
      onMouseLeave={() => {
        clearTimeout(hoverTimer.current);
        if (open === 'hover') hoverTimer.current = setTimeout(() => setOpen(false), 250);
      }}
    >
      {searchable ? (
        <>
          {searchButton(false)}
          {coarse && (
            <button
              type="button"
              className="sd-filter-actions__arrow sd-filter-actions__trigger"
              aria-haspopup="menu"
              aria-expanded={!!open}
              aria-controls={open ? id : undefined}
              aria-label={t('core.component.query-bar.saved-filters.tooltip')}
              onClick={() => setOpen(open ? false : 'click')}
            >
              <GlyphChevronDown aria-hidden="true" />
            </button>
          )}
        </>
      ) : (
        <span
          className="sd-filter-actions__trigger"
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown') {
              event.preventDefault();
              setOpen('click');
            }
          }}
        >
          <SdButton
            type="light"
            color="primary"
            prefixIcon={<GlyphBook />}
            tooltip={t('core.component.query-bar.saved-filters.tooltip')}
            indicator={actions.active}
            indicatorLabel={stateLabel}
            autoId={of(menuRole)}
            onClick={() => setOpen(open === 'click' ? false : 'click')}
          />
        </span>
      )}
      {open && (
        <SavedFiltersPanel
          id={id}
          source={saved}
          canSave={actions.active}
          anchor={searchable ? '.sd-filter-actions__search' : '.sd-filter-actions__trigger'}
          lead={
            actions.clearable
              ? { label: clearLabel, disabled: !actions.canClear, autoId: of('clear') }
              : undefined
          }
          autoId={autoId}
          close={(returnFocus) => {
            setOpen(false);
            if (returnFocus)
              host.current?.querySelector<HTMLElement>('.sd-filter-actions__menu button')?.focus();
          }}
          onClear={actions.clear}
        />
      )}
    </span>
  );
  const empty = !searchable && !saved && !ownClear;
  if (empty) return null;
  return (
    <span className="sd-filter-actions" ref={host}>
      {ownClear && (
        <span
          className="sd-filter-actions__clear"
          data-hidden={!actions.canClear || undefined}
          data-joined-end={searchable || undefined}
          onFocus={() => (hadClearFocus.current = true)}
          onBlur={() => (hadClearFocus.current = false)}
        >
          <SdButton
            type="light"
            color="primary"
            prefixIcon={searchable ? <GlyphX /> : <GlyphBrushCleaning />}
            tooltip={clearLabel}
            autoId={of('clear')}
            onClick={() => {
              hadClearFocus.current = true;
              actions.clear();
            }}
          />
        </span>
      )}
      {menu}
      {!saved && searchable && searchButton(ownClear && actions.canClear)}
    </span>
  );
}
