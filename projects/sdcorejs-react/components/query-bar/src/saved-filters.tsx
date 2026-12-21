// Adapted from SDCoreJS Angular v19 at 085d4788d (components/query-bar/src/components/saved-filters-menu), MIT.
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import {
  GlyphBrushCleaning,
  GlyphCircleAlert,
  GlyphFunnel,
  GlyphSave,
  GlyphTrash2,
} from '../../icon/src/lucide.js';
import { useSdI18n } from '../../../core/index.js';
import { useOptionalSdServices } from '../../../services/provider.js';
import { PopupPanel } from '../../popup/src/popup-panel.js';

/** localStorage key of a standalone bar's saved filters, unchanged since the first release. */
export const sdSavedFiltersStorageKey = (key: string): string => `sd-query-bar:savedFilters:${key}`;
/** Most saved filters in one list. A longer old list still reads, it only accepts no more. */
export const SD_SAVED_FILTERS_MAX = 10;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
/** Only the `Date#toJSON` form becomes a Date again; a typed day such as `2026-11-09` stays text. */
export const reviveDate = (_: string, value: unknown): unknown =>
  typeof value === 'string' && ISO_DATE.test(value) ? new Date(value) : value;

export interface SavedFilterRecord {
  id: string;
  name: string;
}

export const isSavedQuery = (record: Record<string, unknown>): boolean => {
  const query = record['query'];
  if (!query || typeof query !== 'object') return false;
  const { filters } = query as { filters?: unknown };
  return filters === undefined || Array.isArray(filters);
};

/** Parse a stored list. Entries without `id` or `name`, or refused by `isRecord`, are dropped one by one. */
export function readSavedFilters<T extends SavedFilterRecord>(
  raw: string | null,
  isRecord: (record: SavedFilterRecord & Record<string, unknown>) => boolean,
): { filters: T[]; error: boolean } {
  if (raw === null || raw === '') return { filters: [], error: false };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw, reviveDate);
  } catch {
    return { filters: [], error: true };
  }
  if (!Array.isArray(parsed)) return { filters: [], error: true };
  const filters = parsed.filter((value: unknown) => {
    if (!value || typeof value !== 'object') return false;
    const record = value as SavedFilterRecord & Record<string, unknown>;
    return (
      typeof record.id === 'string' && !!record.id && typeof record.name === 'string' && isRecord(record)
    );
  });
  return { filters: filters as T[], error: false };
}

/** What a saved-filter list belongs to: where it is stored, what a record holds, what picking one does. */
export interface SavedFiltersSource<T extends SavedFilterRecord = SavedFilterRecord> {
  storageKey: string;
  isRecord: (record: SavedFilterRecord & Record<string, unknown>) => boolean;
  /** The values to save, read after the user named them. */
  content: () => Omit<T, 'id' | 'name'>;
  apply: (record: T) => void;
}

export interface SavedFiltersLead {
  label: string;
  disabled?: boolean;
  autoId?: string;
}

function readList<T extends SavedFilterRecord>(source: SavedFiltersSource<T>) {
  try {
    return readSavedFilters<T>(localStorage.getItem(source.storageKey), source.isRecord);
  } catch {
    return { filters: [] as T[], error: true };
  }
}

export interface SavedFiltersPanelProps<T extends SavedFilterRecord> {
  id: string;
  source: SavedFiltersSource<T>;
  canSave: boolean;
  lead?: SavedFiltersLead;
  autoId?: string;
  /** Selector of the trigger within the panel's parent. */
  anchor: string;
  close: (returnFocus?: boolean) => void;
  onClear: () => void;
}

/**
 * The saved-filter menu without its trigger: Clear, Save current filter, then the list with its count. Owns
 * localStorage, the limit of 10, the name prompt, delete with Undo and the keyboard.
 */
export function SavedFiltersPanel<T extends SavedFilterRecord>(props: SavedFiltersPanelProps<T>) {
  const { id, source, canSave, lead, autoId, anchor, close, onClear } = props;
  const { t } = useSdI18n();
  // Without SdServicesProvider there is no dialog to name a filter and no toast: saving is off, deleting has no undo.
  const services = useOptionalSdServices();
  const confirm = services?.confirm;
  const notify = services?.notify;
  const headingId = useId();
  const root = useRef<HTMLDivElement>(null);
  const [state, setState] = useState(() => readList(source));
  const { filters, error } = state;
  const coarse = typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;
  const full = filters.length >= SD_SAVED_FILTERS_MAX;
  const max = String(SD_SAVED_FILTERS_MAX);
  const fullLabel = t('core.component.query-bar.saved-filters.full', { max });
  const of = (role: string) => (autoId ? `${autoId}-${role}` : undefined);
  const focusAfterDelete = useRef<number | null>(null);
  useEffect(() => {
    const index = focusAfterDelete.current;
    if (index === null || !root.current) return;
    focusAfterDelete.current = null;
    const applies = Array.from(root.current.querySelectorAll<HTMLButtonElement>('.sd-saved-filters__apply'));
    (
      applies[index] ??
      root.current.querySelector<HTMLButtonElement>('.sd-saved-filters__save:not(:disabled)') ??
      applies.at(-1) ??
      root.current
    ).focus();
  });

  /** The list to change: what is stored now. Another tab may have written since. */
  const stored = () => {
    const read = readList(source);
    return read.error ? filters : read.filters;
  };
  function write(next: T[], previous = filters): boolean {
    setState({ filters: next, error: false });
    try {
      localStorage.setItem(source.storageKey, JSON.stringify(next));
    } catch {
      setState({ filters: previous, error });
      notify?.error(t('core.component.query-bar.saved-filters.write-error'));
      return false;
    }
    return true;
  }
  async function save() {
    close(true);
    let name: string | undefined;
    try {
      name = await confirm!.withInput(t('core.component.query-bar.saved-filters.name-label'), {
        title: t('core.component.query-bar.saved-filters.save'),
        required: true,
      });
    } catch {
      return;
    }
    if (!name?.trim()) return;
    const read = readList(source);
    const list = read.error ? [] : read.filters;
    if (list.length >= SD_SAVED_FILTERS_MAX) {
      notify?.error(fullLabel);
      return;
    }
    const record = {
      id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
      name: name.trim(),
      ...source.content(),
    } as unknown as T;
    try {
      localStorage.setItem(source.storageKey, JSON.stringify([...list, record]));
    } catch {
      notify?.error(t('core.component.query-bar.saved-filters.write-error'));
    }
  }
  function remove(index: number) {
    const removed = filters[index];
    if (!removed) return;
    const storage = source.storageKey;
    if (!write(stored().filter((item) => item.id !== removed.id))) return;
    focusAfterDelete.current = index;
    notify?.info(removed.name, {
      title: t('core.component.query-bar.saved-filters.deleted'),
      actionLabel: t('core.component.query-bar.saved-filters.undo'),
      onAction: () => {
        if (storage !== source.storageKey) return;
        const list = readList(source).filters;
        if (list.some((item) => item.id === removed.id)) return;
        const at = Math.min(index, list.length);
        try {
          localStorage.setItem(storage, JSON.stringify([...list.slice(0, at), removed, ...list.slice(at)]));
        } catch {
          notify?.error(t('core.component.query-bar.saved-filters.write-error'));
        }
      },
    });
  }
  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const node = root.current;
    const target = event.target as HTMLElement;
    if (!node) return;
    // Delete buttons are menu items too, but outside the arrow-key cycle.
    const items = Array.from(
      node.querySelectorAll<HTMLButtonElement>(
        '.sd-saved-filters__clear:not(:disabled), .sd-saved-filters__save:not(:disabled), .sd-saved-filters__apply',
      ),
    );
    const row = target.closest<HTMLElement>('.sd-saved-filters__row');
    const rows = Array.from(node.querySelectorAll('.sd-saved-filters__row'));
    const index = row ? rows.indexOf(row) : -1;
    const onApply = target.classList.contains('sd-saved-filters__apply');
    const onDelete = target.classList.contains('sd-saved-filters__delete');
    const current = onDelete
      ? items.indexOf(row!.querySelector<HTMLButtonElement>('.sd-saved-filters__apply')!)
      : items.indexOf(target as HTMLButtonElement);
    const focus = (position: number) => items[(position + items.length) % Math.max(items.length, 1)]?.focus();
    switch (event.key) {
      case 'ArrowDown':
        focus(current + 1);
        break;
      case 'ArrowUp':
        focus(current < 0 ? -1 : current - 1);
        break;
      case 'Home':
        focus(0);
        break;
      case 'End':
        focus(-1);
        break;
      case 'ArrowRight':
        if (!onApply) return;
        row!.querySelector<HTMLButtonElement>('.sd-saved-filters__delete')!.focus();
        break;
      case 'ArrowLeft':
        if (!onDelete) return;
        row!.querySelector<HTMLButtonElement>('.sd-saved-filters__apply')!.focus();
        break;
      case 'Tab':
        if (onApply && !event.shiftKey)
          row!.querySelector<HTMLButtonElement>('.sd-saved-filters__delete')!.focus();
        else if (onDelete && event.shiftKey)
          row!.querySelector<HTMLButtonElement>('.sd-saved-filters__apply')!.focus();
        else return;
        event.stopPropagation();
        break;
      case 'Delete':
        if (!onApply) return;
        remove(index);
        break;
      default:
        return;
    }
    event.preventDefault();
  }
  const count = String(filters.length);
  return (
    <PopupPanel
      id={id}
      role="menu"
      className="sd-saved-filters"
      label={t('core.component.query-bar.saved-filters.heading')}
      anchor={anchor}
      close={close}
      autoId={of('saved-filters')?.replace(/-saved-filters$/, '')}
    >
      <div
        ref={root}
        className="sd-saved-filters__list"
        data-coarse={coarse || undefined}
        data-autoid={of('panel-saved-filters')}
        onKeyDown={onKeyDown}
      >
        {lead && (
          <button
            type="button"
            role="menuitem"
            className="sd-saved-filters__clear"
            disabled={lead.disabled}
            data-autoid={lead.autoId}
            onClick={() => {
              close(true);
              onClear();
            }}
          >
            <GlyphBrushCleaning aria-hidden="true" />
            <span>{lead.label}</span>
          </button>
        )}
        <button
          type="button"
          role="menuitem"
          className="sd-saved-filters__save"
          disabled={!canSave || full || !confirm}
          data-autoid={of('saved-filters-save')}
          onClick={() => void save()}
        >
          <GlyphSave aria-hidden="true" />
          <span>{t('core.component.query-bar.saved-filters.save')}</span>
          {full && <span className="sd-saved-filters__full">{fullLabel}</span>}
        </button>
        <div className="sd-saved-filters__divider" role="separator" />
        <div className="sd-saved-filters__heading" id={headingId}>
          <span>{t('core.component.query-bar.saved-filters.heading')}</span>
          <span className="sd-saved-filters__count" aria-hidden="true">
            {count}/{max}
          </span>
          <span className="sd-filter-sr">
            {t('core.component.query-bar.saved-filters.count', { count, max })}
          </span>
        </div>
        {error && (
          <div className="sd-saved-filters__state sd-saved-filters__state--error">
            <GlyphCircleAlert aria-hidden="true" />
            <span>{t('core.component.query-bar.saved-filters.read-error')}</span>
          </div>
        )}
        {filters.map((filter, index) => (
          <div key={filter.id} className="sd-saved-filters__row" role="none">
            <button
              type="button"
              role="menuitem"
              className="sd-saved-filters__apply"
              data-autoid={of('saved-filter-' + index)}
              onClick={() => {
                close(true);
                source.apply(filter);
              }}
            >
              <GlyphFunnel aria-hidden="true" />
              <span className="sd-saved-filters__name">{filter.name}</span>
            </button>
            <button
              type="button"
              role="menuitem"
              tabIndex={-1}
              className="sd-saved-filters__delete"
              aria-label={t('core.component.query-bar.saved-filters.delete', { name: filter.name })}
              data-autoid={of('saved-filter-' + index + '-delete')}
              onClick={() => remove(index)}
            >
              <GlyphTrash2 aria-hidden="true" />
            </button>
          </div>
        ))}
        {!filters.length && !error && (
          <div className="sd-saved-filters__state">{t('core.component.query-bar.saved-filters.empty')}</div>
        )}
      </div>
    </PopupPanel>
  );
}
