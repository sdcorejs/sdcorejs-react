// Adapted from SDCoreJS Angular v19 at 085d4788d (components/view-tabs/src/view-tabs.component.ts), MIT.
import {
  Fragment,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type Ref,
} from 'react';
import { Utilities } from '@sdcorejs/utils/fns';
import { useSdI18n } from '../../../core/index.js';
import { useQueryParamState } from '../../../core/query-param.js';
import { revealInline } from '../../../core/reveal.js';
import { SdTooltip } from '../../../directives/index.js';
import { fieldFlag, type FieldFlag } from '../../../forms/models/src/field-flag.js';
import { useOptionalSdServices } from '../../../services/provider.js';
import { SdButton, SdButtonItem, SdButtonItemDivider } from '../../button/index.js';
import { glyph } from '../../icon/src/glyph.js';
import type { SdQuery } from '../../query-bar/src/query-bar.model.js';
import { SaveDialog, type SaveResult, type ViewDraft } from './save-dialog.js';
import { useStoredViews, type ViewScope } from './use-stored-views.js';
import { useTabRoom } from './use-tab-room.js';
import { useCountNews, useViewCounts } from './use-view-counts.js';
import { compactCount, fullCount } from './view-tabs.format.js';
import type {
  SdViewTab,
  SdViewTabCount,
  SdViewTabCountFn,
  SdViewTabShareScope,
  SdViewTabStore,
  SdViewTabStoreErrorEvent,
  SdViewTabsAppearance,
  SdViewTabsDensity,
} from './view-tabs.model.js';
import { splitViewTabs } from './view-tabs.overflow.js';
import { sdViewQueryEquals } from './view-tabs.query.js';
import { sdLocalViewStore } from './view-tabs.store.js';
import { ariaName } from '../../../core/aria-name.js';

export interface SdViewTabsRef {
  /** Ask `count` for every view again. The numbers stay until the new ones arrive. */
  refreshCounts(): void;
  /** Open "Save as new" for the current query. Does nothing without `storeKey`. */
  openSaveDialog(): void;
  /** Read the views of the user from the store again. */
  reloadViews(): void;
  /** DOM id of the open tab, for `aria-labelledby` of the content. */
  readonly selectedTabElementId: string | null;
}

export interface SdViewTabsProps<T = unknown> {
  /** Methods and state for code that is not in the render, such as an event handler. */
  ref?: Ref<SdViewTabsRef>;
  /** Views from code. They come first, in this order. */
  views: readonly SdViewTab<T>[];
  /** The open view. When it matches no view, the default view opens. Leave it out and the component keeps it. */
  selectedId?: string | null;
  onSelectedIdChange?: (id: string) => void;
  /** Query the table shows now. When it differs from the open view, the user can save it. */
  current?: SdQuery<T> | null;
  /** Counts the application loads itself, by view id. They win over `count`. */
  counts?: Readonly<Record<string, SdViewTabCount>>;
  /** Counts one view. At most three run at the same time. */
  count?: SdViewTabCountFn<T>;
  /** Keeps the views of the user. Defaults to this browser. Make it outside the component. */
  store?: SdViewTabStore<T> | null;
  /** Names the list in the store. Without it the user has no views and nothing to save. */
  storeKey?: string | null;
  /** People a view can be shared with, offered in the save dialog. */
  shareScopes?: readonly SdViewTabShareScope[] | null;
  /** Tabs before "More". The open tab always shows. Defaults to 6. */
  maxVisible?: number | string;
  /** Defaults to underline. */
  appearance?: SdViewTabsAppearance | null;
  density?: SdViewTabsDensity | null;
  /** `id` of the content the views filter. */
  controls?: string | null;
  /** Name of the tab list for screen readers. */
  'aria-label'?: string;
  /** The same as `aria-label`. */
  ariaLabel?: string | null;
  /** A stable name for tests. The elements carry it in `data-autoid`, after the name of the component. */
  autoId?: string | null;
  /** Keep the open view in the query parameter `view-<autoId>`. Needs `autoId`. */
  syncQueryParams?: FieldFlag;
  /** The user opened a view, or the default view opened because `selectedId` matched none. */
  onSdChange?: (view: SdViewTab<T>) => void;
  /** A view was stored: saved, renamed, or brought back by Undo. */
  onSaved?: (view: SdViewTab<T>) => void;
  /** Id of a deleted view. */
  onRemoved?: (id: string) => void;
  onStoreError?: (event: SdViewTabStoreErrorEvent) => void;
}

interface Renaming {
  readonly id: string;
  readonly value: string;
  readonly invalid?: boolean;
  readonly box: {
    readonly left: number;
    readonly top: number;
    readonly width: number;
    readonly height: number;
  };
}

const icons = { system: undefined, personal: 'person', shared: 'group' } as const;
const browserStore = /*#__PURE__*/ sdLocalViewStore<never>();
const tabsOf = (list: HTMLElement | null) => [...(list?.querySelectorAll<HTMLElement>('[role="tab"]') ?? [])];
const sameName = (a: string, b: string) => a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase();

/**
 * Saved views above a list. Each tab is a query with the number of its records. Views from code come from `views`, those
 * of the user from a store. The component never filters: opening a view calls `onSdChange`, and the application gives
 * `view.query` to its table.
 */
export function SdViewTabs<T = unknown>(props: SdViewTabsProps<T>) {
  const { ref, onSelectedIdChange, onSdChange, onSaved, onRemoved, onStoreError, controls } = props;
  const { t, locale } = useSdI18n();
  const services = useOptionalSdServices();
  const uid = useId();
  const storeKey = props.storeKey || undefined;
  const store = props.store ?? (browserStore as unknown as SdViewTabStore<T>);
  const stored = useStoredViews(store, storeKey, (event) => onStoreError?.(event));
  const listed = stored.state !== 'loading';

  const views = useMemo(() => {
    const system = props.views ?? [];
    const ids = new Set(system.map((view) => view.id));
    return [...system, ...stored.views.filter((view) => !ids.has(view.id))];
  }, [props.views, stored.views]);
  const enabled = views.filter((view) => !view.disabled);
  const fallback: SdViewTab<T> | undefined =
    enabled.find((view) => view.scope !== 'system' && view.default) ??
    enabled.find((view) => view.scope === 'system' && view.default) ??
    enabled[0] ??
    views[0];

  const [ownId, setOwnId] = useState<string | null>(null);
  const controlled = props.selectedId !== undefined;
  const selectedId = controlled ? (props.selectedId ?? null) : ownId;
  const match = selectedId === null ? undefined : views.find((view) => view.id === selectedId);
  const selected = match ?? (listed ? fallback : undefined);

  const { counts, refresh } = useViewCounts(views, props.counts, props.count);
  const news = useCountNews(views, counts);

  const autoId = props.autoId || undefined;
  const root = autoId && 'components-view-tabs-' + autoId;
  const items = views.map((view, index) => {
    const count = counts[view.id];
    const { label } = view;
    const state = typeof count === 'number' ? 'number' : count;
    const countLabel =
      typeof count === 'number'
        ? t('core.component.view-tabs.count.label', { label, count: fullCount(count, locale) })
        : count === 'loading' || count === 'error'
          ? t(`core.component.view-tabs.count.${count}`, { label })
          : label;
    return {
      view,
      state,
      countLabel,
      id: `${uid}-tab-${index}`,
      token: encodeURIComponent(view.id),
      selected: view.id === selected?.id,
      editable: !!storeKey && view.scope === 'personal' && !view.disabled,
      icon: icons[view.scope],
      name: icons[view.scope]
        ? `${countLabel}, ${t(`core.component.view-tabs.scope.${view.scope}`)}`
        : countLabel,
      count:
        typeof count === 'number'
          ? compactCount(count, locale)
          : state && (state === 'loading' ? '···' : '!'),
    };
  });
  type Item = (typeof items)[number];
  const more = (count: number) => t('core.component.view-tabs.more', { count });
  const content = JSON.stringify(items.map(({ view, count }) => [view.id, view.label, count]));
  const { host, area, copy, room } = useTabRoom(content);
  const { narrow } = room;
  const maxVisible = Number(props.maxVisible ?? 6);
  const split = splitViewTabs({
    ids: views.map((view) => view.id),
    selectedId: selected?.id ?? null,
    maxVisible: Number.isFinite(maxVisible) ? maxVisible : 6,
    widths: narrow ? null : room.widths,
    available: room.available,
    moreWidth: room.more,
  });
  const byId = new Map(items.map((item) => [item.view.id, item]));
  const visible = split.visible.map((id) => byId.get(id)!);
  const hidden = split.hidden.map((id) => byId.get(id)!);
  const scopes = [...new Set(hidden.map((item) => item.view.scope))];

  const list = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const tabElement = (id: string) => tabsOf(list.current).find((tab) => tab.dataset['viewId'] === id);
  /** Tab the arrow keys moved to, while the focus is in the list. */
  const [focusId, setFocusId] = useState<string | null>(null);
  const tabStop = [focusId, selected?.id, visible[0]?.view.id].find(
    (id) => !!id && split.visible.includes(id),
  );
  /** Focus a tab once it is on the page. Null stands for the tab stop. */
  const [wanted, focusTab] = useState<{ readonly id: string | null }>();
  useEffect(() => {
    if (!wanted) return;
    // Outside the effect: the tooltip of the button that loses the focus renders at once.
    queueMicrotask(() => {
      const tabs = tabsOf(list.current);
      const tab =
        tabs.find((tab) => tab.dataset['viewId'] === wanted.id) ?? tabs.find((tab) => tab.tabIndex === 0);
      tab?.focus();
    });
  }, [wanted]);
  const openId = selected?.id;
  useEffect(() => {
    if (openId) revealInline(scroller.current, list.current?.querySelector('[aria-selected="true"]'));
  }, [openId, narrow]);

  function select(id: string) {
    if (!controlled) setOwnId(id);
    onSelectedIdChange?.(id);
  }
  function open(view: SdViewTab<T>) {
    if (view.disabled || view.id === selected?.id) return;
    select(view.id);
    onSdChange?.(view);
  }
  const ready = listed && views.length > 0;
  const sync = fieldFlag(props.syncQueryParams);
  const linked = useRef(false);
  useQueryParamState({
    name: sync && autoId ? 'view-' + autoId : undefined,
    // The default view leaves the address clean.
    value: !selected || selected.id === fallback?.id ? null : selected.id,
    ready,
    apply(value) {
      const view = views.find((view) => view.id === value);
      if (!view || view.disabled) return;
      linked.current = true;
      open(view);
    },
  });
  useEffect(() => {
    if (sync && !autoId)
      console.warn('[SdViewTabs] syncQueryParams needs autoId: the state is not written to the URL.');
  }, [sync, autoId]);
  // Tell the application which view opened in place of an unknown one. A link has already asked for its own view.
  const missing = ready && !match && fallback ? `${selectedId ?? ''}\n${fallback.id}` : undefined;
  const announceDefault = useRef(() => {});
  useLayoutEffect(() => {
    announceDefault.current = () => {
      if (!fallback) return;
      select(fallback.id);
      onSdChange?.(fallback);
    };
  });
  const told = useRef<string>(undefined);
  useEffect(() => {
    if (!missing) {
      told.current = undefined;
      return;
    }
    if (told.current === missing) return;
    told.current = missing;
    if (!linked.current) announceDefault.current();
  }, [missing]);
  useEffect(() => {
    linked.current = false;
  });

  const query = (): SdQuery<T> => {
    const { filters, ...rest } = props.current ?? selected?.query ?? { filters: [] };
    return { ...rest, filters: [...(filters ?? [])] };
  };
  const modified = !!props.current && !!selected && !sdViewQueryEquals(props.current, selected.query);
  const editable = !!selected && !!byId.get(selected.id)?.editable;
  const { scope, isCurrent } = stored;

  function replace(view: SdViewTab<T>, previousId: string, index = -1) {
    stored.update((views) => {
      const next = views
        .filter((item) => item.id !== view.id || item.id === previousId)
        .map((item) =>
          view.default && item.default && item.id !== previousId ? { ...item, default: false } : item,
        );
      const at = next.findIndex((item) => item.id === previousId);
      if (at >= 0) next[at] = view;
      else next.splice(index < 0 ? next.length : Math.min(index, next.length), 0, view);
      return next;
    });
  }
  /** Store a view of the current list. Undefined when it failed, null when the list is no longer on the page. */
  async function persist(view: SdViewTab<T>, index?: number): Promise<SdViewTab<T> | null | undefined> {
    if (!scope.key) return null;
    try {
      const saved = await scope.store.save(scope.key, view);
      if (!isCurrent(scope)) return null;
      replace(saved, view.id, index);
      onSaved?.(saved);
      return saved;
    } catch (error) {
      if (!isCurrent(scope)) return null;
      onStoreError?.({ action: 'save', error });
      return undefined;
    }
  }
  const failed = (name: string) => services?.notify.error(t('core.component.view-tabs.save-error', { name }));
  const succeeded = (name: string) => services?.notify.success(t('core.component.view-tabs.saved', { name }));

  async function saveCurrent() {
    if (!selected || !editable) return;
    const saved = await persist({ ...selected, query: query() });
    if (saved === undefined) failed(selected.label);
    if (!saved) return;
    if (saved.id !== selected.id) select(saved.id);
    succeeded(saved.label);
  }

  const [dialog, showDialog] = useState<{ readonly scope: ViewScope<T>; readonly open: boolean }>();
  // Another list has other names. Its owner starts again.
  if (dialog?.open && dialog.scope !== scope) showDialog({ ...dialog, open: false });
  const openSaveDialog = () => {
    if (scope.key) showDialog({ scope, open: true });
  };
  async function saveNew({ name, shareScopeId, default: first }: ViewDraft): Promise<SaveResult> {
    if (!scope.key) return 'error';
    const view: SdViewTab<T> = {
      id: 'view-' + Utilities.generateUuid(),
      label: name,
      query: query(),
      scope: shareScopeId ? 'shared' : 'personal',
      ...(shareScopeId && { shareScopeId }),
      ...(first && { default: true }),
    };
    let saved: SdViewTab<T>;
    try {
      saved = await scope.store.save(scope.key, view);
    } catch (error) {
      if (!isCurrent(scope)) return 'error';
      if ((error as { code?: unknown } | null)?.code === 'name-taken') return 'name-taken';
      onStoreError?.({ action: 'save', error });
      return 'error';
    }
    if (!isCurrent(scope)) return 'error';
    replace(saved, view.id);
    // The table already shows this query, so nothing opens.
    select(saved.id);
    onSaved?.(saved);
    succeeded(saved.label);
    return 'saved';
  }

  const [renaming, rename] = useState<Renaming | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const renamedId = renaming?.id;
  if (renaming && !byId.get(renaming.id)?.editable) rename(null);
  useLayoutEffect(() => {
    if (!renamedId) return;
    queueMicrotask(() => {
      field.current?.focus();
      field.current?.select();
    });
  }, [renamedId]);
  function startRename(view: SdViewTab<T>) {
    const tab = tabElement(view.id);
    if (!tab) return;
    const { offsetLeft: left, offsetTop: top, offsetWidth, offsetHeight: height } = tab;
    rename({ id: view.id, value: view.label, box: { left, top, width: Math.max(offsetWidth, 160), height } });
  }
  function finishRename(state: Renaming, refocus: boolean) {
    rename(null);
    if (refocus) focusTab({ id: state.id });
  }
  async function commitRename(refocus = false) {
    if (!renaming) return;
    const view = byId.get(renaming.id)?.view;
    const name = renaming.value.trim();
    if (!view || !name || name === view.label) {
      finishRename(renaming, refocus);
      return;
    }
    if (views.some((other) => other.id !== view.id && sameName(other.label, name))) {
      rename({ ...renaming, invalid: true });
      services?.notify.error(t('core.component.view-tabs.dialog.name-taken', { name }));
      return;
    }
    finishRename(renaming, refocus);
    const saved = await persist({ ...view, label: name });
    if (saved === undefined) failed(name);
    else if (saved && saved.id !== view.id && view.id === selected?.id) select(saved.id);
  }

  async function remove(view: SdViewTab<T>) {
    // Deleting asks first, so it needs the dialog of SdServicesProvider.
    if (!scope.key || !services) return;
    const { label: name } = view;
    try {
      await services.confirm.confirm(t('core.component.view-tabs.delete-confirm', { name }), {
        yesTitle: t('core.component.view-tabs.delete'),
        noTitle: t('core.common.cancel'),
        yesButtonColor: 'error',
      });
    } catch {
      return;
    }
    if (!isCurrent(scope)) return;
    const index = stored.views.findIndex((item) => item.id === view.id);
    try {
      await scope.store.remove(scope.key, view.id);
    } catch (error) {
      if (!isCurrent(scope)) return;
      onStoreError?.({ action: 'remove', error });
      services.notify.error(t('core.component.view-tabs.delete-error', { name }));
      return;
    }
    if (!isCurrent(scope)) return;
    const wasOpen = view.id === selected?.id;
    stored.update((views) => views.filter((item) => item.id !== view.id));
    onRemoved?.(view.id);
    setFocusId(null);
    focusTab({ id: null });
    services.notify.success(t('core.component.view-tabs.deleted', { name }), {
      duration: 8000,
      actionLabel: t('core.component.view-tabs.undo'),
      onAction: () => void undo(view, index, wasOpen),
    });
  }
  async function undo(view: SdViewTab<T>, index: number, reopen: boolean) {
    if (!isCurrent(scope)) return;
    const saved = await persist(view, index);
    if (saved === undefined) failed(view.label);
    if (!saved || !reopen) return;
    select(saved.id);
    onSdChange?.(saved);
  }

  useImperativeHandle(ref, () => ({
    refreshCounts: refresh,
    openSaveDialog,
    reloadViews: stored.reload,
    selectedTabElementId: (selected && byId.get(selected.id)?.id) ?? null,
  }));

  function onKeyDown(event: KeyboardEvent, item: Item, index: number) {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    const { length } = visible;
    const forward = getComputedStyle(event.currentTarget).direction === 'rtl' ? -1 : 1;
    let target: number;
    switch (event.key) {
      case 'ArrowRight':
        target = index + forward;
        break;
      case 'ArrowLeft':
        target = index - forward;
        break;
      case 'Home':
        target = 0;
        break;
      case 'End':
        target = length - 1;
        break;
      case 'F2':
        if (!item.editable) return;
        event.preventDefault();
        startRename(item.view);
        return;
      case 'Delete':
        if (!item.editable) return;
        event.preventDefault();
        void remove(item.view);
        return;
      default:
        return;
    }
    event.preventDefault();
    const next = visible[(target + length) % length];
    if (next) tabElement(next.view.id)?.focus();
  }

  const inner = ({ view, icon, state, count }: Item) => (
    <>
      {icon && (
        <span className="sd-view-tabs__icon" aria-hidden="true">
          {glyph(icon)}
        </span>
      )}
      <span className="sd-view-tabs__label">{view.label}</span>
      {/* The space keeps the text of the tab equal to its name. */ ' '}
      {count && (
        <span className="sd-view-tabs__count" data-state={state} aria-hidden="true">
          {count}
        </span>
      )}
    </>
  );
  const part = (name: string) => root && `${root}-${name}`;
  const button = (name: string) => autoId && `view-tabs-${autoId}-${name}`;
  const canSaveAs = modified && !!storeKey;
  const edit = editable &&
    selected && [
      <SdButtonItem
        key="rename"
        prefixIcon="edit"
        autoId={part('rename-action')}
        onClick={() => startRename(selected)}
      >
        {t('core.component.view-tabs.rename')}
      </SdButtonItem>,
      services && (
        <SdButtonItem
          key="delete"
          prefixIcon="delete"
          color="error"
          autoId={part('delete-action')}
          onClick={() => void remove(selected)}
        >
          {t('core.component.view-tabs.delete')}
        </SdButtonItem>
      ),
    ];
  return (
    <div
      ref={host}
      className="sd-view-tabs"
      data-appearance={props.appearance === 'pill' ? 'pill' : 'underline'}
      data-density={props.density === 'compact' ? 'compact' : 'default'}
      data-narrow={narrow || undefined}
      data-autoid={root}
    >
      <div ref={area} className="sd-view-tabs__tabs">
        <div ref={scroller} className="sd-view-tabs__scroller">
          <div
            ref={list}
            className="sd-view-tabs__list"
            role="tablist"
            aria-orientation="horizontal"
            aria-label={ariaName(props)}
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) setFocusId(null);
            }}
          >
            {visible.map((item, index) => {
              const { view } = item;
              const tab = (
                <button
                  type="button"
                  role="tab"
                  id={item.id}
                  className="sd-view-tabs__tab"
                  aria-selected={item.selected}
                  aria-controls={(item.selected && controls) || undefined}
                  aria-disabled={view.disabled || undefined}
                  aria-label={item.name}
                  tabIndex={view.id === tabStop ? 0 : -1}
                  data-renaming={view.id === renamedId || undefined}
                  data-autoid={part('tab-' + item.token)}
                  data-view-id={view.id}
                  data-scope={view.scope}
                  onClick={() => open(view)}
                  onFocus={() => setFocusId(view.id)}
                  onKeyDown={(event) => onKeyDown(event, item, index)}
                >
                  {inner(item)}
                </button>
              );
              return (
                <Fragment key={view.id}>
                  {view.disabled && view.disabledReason ? (
                    <SdTooltip content={view.disabledReason} position="top">
                      {tab}
                    </SdTooltip>
                  ) : (
                    tab
                  )}
                </Fragment>
              );
            })}
          </div>
          {renaming && (
            <input
              ref={field}
              type="text"
              className="sd-view-tabs__rename"
              maxLength={120}
              style={renaming.box}
              value={renaming.value}
              aria-label={t('core.component.view-tabs.rename')}
              aria-invalid={renaming.invalid || undefined}
              data-autoid={part('rename')}
              onChange={(event) => rename({ ...renaming, value: event.target.value, invalid: false })}
              onKeyDown={(event) => {
                event.stopPropagation();
                if (event.nativeEvent.isComposing) return;
                if (event.key === 'Enter') void commitRename(true);
                else if (event.key === 'Escape') finishRename(renaming, true);
                else return;
                event.preventDefault();
              }}
              onBlur={() => void commitRename()}
            />
          )}
        </div>
        {hidden.length > 0 && (
          <SdButton type="text" title={more(hidden.length)} autoId={button('more')}>
            {scopes.flatMap((scope) => [
              scopes.length > 1 && (
                <SdButtonItemDivider key={scope} title={t(`core.component.view-tabs.scope.${scope}`)} />
              ),
              ...hidden
                .filter((item) => item.view.scope === scope)
                .map(({ view, icon, countLabel, token }) => (
                  <SdButtonItem
                    key={'view:' + view.id}
                    prefixIcon={icon}
                    disabled={view.disabled}
                    tooltip={view.disabled ? view.disabledReason : undefined}
                    autoId={part('more-' + token)}
                    onClick={() => {
                      open(view);
                      focusTab({ id: view.id });
                    }}
                  >
                    {countLabel}
                  </SdButtonItem>
                )),
            ])}
          </SdButton>
        )}
        {narrow && (editable || canSaveAs) && (
          <SdButton
            type="text"
            prefixIcon="more_vert"
            tooltip={t('core.component.view-tabs.actions')}
            autoId={button('actions')}
          >
            {modified && editable && (
              <SdButtonItem prefixIcon="save" autoId={part('save')} onClick={() => void saveCurrent()}>
                {t('core.component.view-tabs.save')}
              </SdButtonItem>
            )}
            {canSaveAs && (
              <SdButtonItem prefixIcon="bookmark_add" autoId={part('save-as')} onClick={openSaveDialog}>
                {t('core.component.view-tabs.save-as')}
              </SdButtonItem>
            )}
            {canSaveAs && editable && <SdButtonItemDivider />}
            {edit}
          </SdButton>
        )}
      </div>
      <div className="sd-view-tabs__tools">
        {stored.state === 'error' ? (
          <span className="sd-view-tabs__note" data-error data-autoid={part('load-error')}>
            {glyph('error')}
            {t('core.component.view-tabs.load-error')}
          </span>
        ) : (
          stored.state === 'ready' &&
          !stored.views.length &&
          !modified && (
            <span className="sd-view-tabs__note" data-autoid={part('empty')}>
              {t('core.component.view-tabs.empty')}
            </span>
          )
        )}
        <span className="sd-view-tabs__status" role="status">
          {modified && (
            <span className="sd-view-tabs__note" data-modified data-autoid={part('modified')}>
              {t('core.component.view-tabs.modified')}
            </span>
          )}
        </span>
        {!narrow && modified && editable && (
          <SdButton
            type="text"
            color="primary"
            title={t('core.component.view-tabs.save')}
            autoId={button('save')}
            onClick={() => void saveCurrent()}
          />
        )}
        {!narrow && canSaveAs && (
          <SdButton
            type="outline"
            title={t('core.component.view-tabs.save-as')}
            autoId={button('save-as')}
            onClick={openSaveDialog}
          />
        )}
        {!narrow && editable && (
          <SdButton
            type="text"
            prefixIcon="more_horiz"
            tooltip={t('core.component.view-tabs.actions')}
            autoId={button('actions')}
          >
            {edit}
          </SdButton>
        )}
      </div>
      <div className="sd-view-tabs__news" aria-live="polite" aria-atomic="true">
        {news}
      </div>
      <div className="sd-view-tabs__measure" aria-hidden="true">
        <div ref={copy} className="sd-view-tabs__copy">
          {items.map((item) => (
            <span key={item.view.id} className="sd-view-tabs__tab" data-view={item.view.id}>
              {inner(item)}
            </span>
          ))}
          <span className="sd-view-tabs__more">{more(Math.max(10, views.length))}</span>
        </div>
      </div>
      {dialog && (
        <SaveDialog
          open={dialog.open}
          autoId={autoId && 'view-tabs-' + autoId}
          shareScopes={props.shareScopes ?? []}
          taken={views.map((view) => view.label)}
          save={saveNew}
          close={() => showDialog((dialog) => dialog && { ...dialog, open: false })}
          onClosed={() => showDialog(undefined)}
        />
      )}
    </div>
  );
}
