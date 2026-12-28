// Adapted from SDCoreJS Angular v19 at 085d4788d (components/map-panel), MIT.
import {
  useContext,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from 'react';
import { useSdI18n } from '../../../core/index.js';
import { useOwn } from '../../../core/use-own.js';
import { SdCheckbox } from '../../../forms/checkbox/index.js';
import { SdSegmentedComponent } from '../../../forms/segmented/index.js';
import { SdBadge } from '../../badge/index.js';
import { SdButton } from '../../button/index.js';
import { SdDataState } from '../../data-state/index.js';
import { GlyphX } from '../../icon/src/lucide.js';
import { SdInform } from '../../inform/index.js';
import {
  SD_MAP_PANEL_ADAPTER,
  type SdMapPanelAdapter,
  type SdMapPanelDensity,
  type SdMapPanelDetailContext,
  type SdMapPanelItem,
  type SdMapPanelItemContext,
  type SdMapPanelLayer,
  type SdMapPanelMapState,
  type SdMapPanelSelectEvent,
} from './map-panel.model.js';
import { MapPanelSession } from './map-panel.session.js';
import {
  mapPanelAgo,
  mapPanelChipText,
  mapPanelLayerCounts,
  mapPanelMarkers,
  mapPanelNoPositionCount,
  mapPanelPosition,
  mapPanelSameSet,
  mapPanelStaleIds,
  mapPanelTime,
  mapPanelUnique,
  mapPanelVisibleItems,
} from './map-panel.utils.js';
import { ariaName } from '../../../core/aria-name.js';

export interface SdMapPanelRef {
  /** Asks the adapter to show all markers. The round button does the same. */
  fitBounds(): void;
  /** Removes the map, if there is one, and mounts the adapter again. */
  retryMap(): void;
}
export interface SdMapPanelProps<T = unknown> {
  /** Methods and state for code that is not in the render, such as an event handler. */
  ref?: Ref<SdMapPanelRef>;
  /** Keep the array stable: another one goes to the map again. */
  items: readonly SdMapPanelItem<T>[];
  /** Leave it out and the panel keeps the selection itself. */
  selectedId?: string | null;
  /** Also `null`, when the selected item left `items`. */
  onSelectedIdChange?: (id: string | null) => void;
  /** @defaultValue the adapter of `SD_MAP_PANEL_ADAPTER` */
  adapter?: SdMapPanelAdapter | null;
  /** `disabled` never mounts the map. @defaultValue 'auto' */
  mapState?: SdMapPanelMapState | null;
  /** Shows a checkbox with the number of markers for each layer. */
  layers?: readonly SdMapPanelLayer[] | null;
  /** Layers in the list and on the map. `null` is every layer. Leave it out and the panel keeps it itself. */
  visibleLayers?: readonly string[] | null;
  onVisibleLayersChange?: (ids: readonly string[]) => void;
  /** Milliseconds after which a position counts as old. */
  staleAfter?: number | null;
  /** Width of the list beside the map in pixels. @defaultValue 340 */
  listWidth?: number;
  /** Rows of at least 56 or 44 pixels. @defaultValue 'default' */
  density?: SdMapPanelDensity | null;
  /** Name of the list. @defaultValue "List" in the language of the user */
  'aria-label'?: string;
  /** The same as `aria-label`. */
  ariaLabel?: string | null;
  /** A stable name for tests. The elements carry it in `data-autoid`, after the name of the component. */
  autoId?: string | null;
  /** Above the list, for example the filters of the application. */
  toolbar?: ReactNode;
  /** Takes the place of the title and the subtitle in the list. It must not hold a button or a link. */
  renderItem?: (context: SdMapPanelItemContext<T>) => ReactNode;
  /** The card of the selected item, under its title. The actions go here. */
  renderDetail?: (context: SdMapPanelDetailContext<T>) => ReactNode;
  renderEmpty?: () => ReactNode;
  /** The user picked an item in the list or on the map. */
  onSelect?: (event: SdMapPanelSelectEvent<T>) => void;
  /** The map could not be mounted, reported an error or threw one. */
  onMapError?: (error: unknown) => void;
}

/** A narrower panel shows the list or the map. */
const NARROW = 900;
const LIST_WIDTH = 340;
/** How often the age of the positions is looked at. */
const CHECK_EVERY = 30_000;
const NO_LAYERS: readonly SdMapPanelLayer[] = [];
const CONTROLS = 'button, a[href], input, select, textarea, [tabindex], [contenteditable="true"]';
const currentTime = () => Date.now();
const plain = (event: KeyboardEvent) => !event.altKey && !event.ctrlKey && !event.metaKey;

/** The warnings of all panels, each one once. */
const warned = new Set<string>();
function warn(message: string) {
  if (warned.has(message)) return;
  warned.add(message);
  console.warn('[SdMapPanel] ' + message);
}

/** "No position" or "Old position", in words, so nobody needs the color. */
function PositionBadge({ ago, hasPosition }: { ago: string | null; hasPosition: boolean }) {
  const { t } = useSdI18n();
  if (!hasPosition)
    return <SdBadge type="round" color="secondary" title={t('core.component.map-panel.no-position')} />;
  if (ago === null) return null;
  return <SdBadge type="round" color="warning" title={t('core.component.map-panel.stale', { ago })} />;
}

interface LayersProps {
  items: readonly SdMapPanelItem[];
  layers: readonly SdMapPanelLayer[];
  visible: readonly string[] | null;
  inline?: boolean;
  onChange: (ids: readonly string[]) => void;
}
function Layers({ items, layers, visible, inline, onChange }: LayersProps) {
  const { t } = useSdI18n();
  const title = useId();
  const counts = mapPanelLayerCounts(items, layers);
  const shown = new Set(visible ?? layers.map(({ id }) => id));
  return (
    <div className="sd-map-panel__layers" data-inline={inline} role="group" aria-labelledby={title}>
      <div className="sd-map-panel__layers-title" id={title}>
        {t('core.component.map-panel.layers')}
      </div>
      {layers.map(({ id, label, color }) => (
        <div key={id} className="sd-map-panel__layer">
          <span className="sd-map-panel__swatch" aria-hidden="true" data-color={color ?? 'secondary'} />
          <SdCheckbox
            size="sm"
            label={`${label} (${counts.get(id) ?? 0})`}
            model={shown.has(id)}
            onSdChange={(checked) =>
              onChange(
                layers
                  .map((layer) => layer.id)
                  .filter((key) => (key === id ? checked === true : shown.has(key))),
              )
            }
          />
        </div>
      ))}
    </div>
  );
}

/** A list in step with a map that an adapter of the application draws. Core brings no map engine and no key. */
export function SdMapPanel<T = unknown>({
  ref,
  items,
  selectedId,
  onSelectedIdChange,
  adapter: givenAdapter,
  mapState,
  layers: givenLayers,
  visibleLayers,
  onVisibleLayersChange,
  staleAfter,
  listWidth = LIST_WIDTH,
  density,
  autoId,
  toolbar,
  renderItem,
  renderDetail,
  renderEmpty,
  onSelect,
  onMapError,
  ...names
}: SdMapPanelProps<T>) {
  const { t, locale } = useSdI18n();
  const title = useId();
  const root = useRef<HTMLElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const slot = useRef<HTMLDivElement>(null);
  const layers = givenLayers ?? NO_LAYERS;

  // The items, the layers and the age of the positions.
  const { items: unique, duplicates } = useMemo(() => mapPanelUnique(items), [items]);
  const [layerIds, setLayerIds] = useOwn<readonly string[] | null>(visibleLayers, null);
  const [age, setAge] = useState(() => {
    const now = currentTime();
    return { unique, staleAfter, now, stale: mapPanelStaleIds(unique, staleAfter, now) };
  });
  if (age.unique !== unique || age.staleAfter !== staleAfter) {
    const now = currentTime();
    setAge({ unique, staleAfter, now, stale: mapPanelStaleIds(unique, staleAfter, now) });
  }
  const { now, stale } = age;
  const visible = useMemo(() => mapPanelVisibleItems(unique, layers, layerIds), [unique, layers, layerIds]);
  const markers = useMemo(() => mapPanelMarkers(visible, stale), [visible, stale]);
  const describe = (item: SdMapPanelItem<T>) => {
    const hasPosition = mapPanelPosition(item.position) !== null;
    const time = hasPosition && stale.has(item.id) ? mapPanelTime(item.updatedAt) : null;
    return { hasPosition, stale: time !== null, ago: time === null ? null : mapPanelAgo(time, now, locale) };
  };
  useEffect(() => {
    if (typeof staleAfter !== 'number' || !Number.isFinite(staleAfter)) return;
    const timer = setInterval(() => {
      const next = currentTime();
      setAge((old) => {
        const found = mapPanelStaleIds(old.unique, staleAfter, next);
        // The same set keeps the markers, and the map does not hear of a text that only the list shows.
        const same = mapPanelSameSet(found, old.stale);
        const text = (at: number) =>
          old.unique
            .filter(({ id }) => found.has(id))
            .map(({ updatedAt }) => mapPanelAgo(mapPanelTime(updatedAt) ?? at, at, locale))
            .join('\n');
        if (same && text(old.now) === text(next)) return old;
        return { ...old, now: next, stale: same ? old.stale : found };
      });
    }, CHECK_EVERY);
    return () => clearInterval(timer);
  }, [staleAfter, locale]);

  // The selection. An item that is gone is not selected any more.
  const [wanted, setWanted] = useOwn<string | null>(selectedId, null);
  const chosen = wanted === null ? undefined : unique.find(({ id }) => id === wanted);
  const selected = chosen?.id ?? null;
  const [active, setActive] = useState<string | null>(null);
  const [closed, setClosed] = useState<string | null>(null);
  if (closed !== null && closed !== selected) setClosed(null);
  const detail = closed === null ? chosen : undefined;
  const [said, setSaid] = useState('');
  const change = (id: string | null) => {
    if (id !== null) setClosed(null);
    setWanted(id);
    if (id !== wanted) onSelectedIdChange?.(id);
  };
  const tabStop = [active, selected].find((id) => id !== null && visible.some((item) => item.id === id));
  const stop = Math.max(
    0,
    visible.findIndex(({ id }) => id === tabStop),
  );

  // Where there is little room, one of the two shows. `undefined` until the panel is measured.
  const [narrow, setNarrow] = useState<boolean>();
  const [view, setView] = useState<'list' | 'map'>('list');
  const provided = useContext(SD_MAP_PANEL_ADAPTER);
  const adapter = mapState === 'disabled' ? null : (givenAdapter ?? provided);
  const mapShown = !!adapter && (!narrow || view === 'map');
  const listShown = !adapter || !narrow || view === 'list';

  const [session] = useState(() => new MapPanelSession<T>());
  const status = useSyncExternalStore(session.subscribe, session.snapshot, session.snapshot);
  useLayoutEffect(() => {
    session.listen({
      select(id) {
        const item = unique.find((one) => one.id === id);
        if (!item) return;
        change(id);
        setSaid(t('core.component.map-panel.selected', { title: item.title }));
        onSelect?.({ item, source: 'map' });
      },
      error: (error) => onMapError?.(error),
    });
  });

  useLayoutEffect(() => {
    const node = root.current;
    if (!node) return;
    const measure = () => {
      const width = node.offsetWidth;
      // Nothing is known of a panel in a hidden tab.
      setNarrow((old) => (width > 0 ? width < NARROW : (old ?? false)));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const measured = narrow !== undefined;
  useEffect(() => session.show(markers), [session, markers]);
  useEffect(() => session.select(selected), [session, selected]);
  useEffect(() => {
    if (measured) session.use(adapter, mapShown ? slot.current : null);
  }, [session, measured, adapter, mapShown]);
  // Before the element goes away.
  useLayoutEffect(() => () => session.stop(), [session]);
  useEffect(() => {
    const node = slot.current;
    if (!adapter || !node || typeof ResizeObserver === 'undefined') return;
    // Also when the map shows again.
    const observer = new ResizeObserver(() => {
      if (node.offsetWidth > 0 && node.offsetHeight > 0) session.resize();
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [session, adapter]);
  const retry = () => {
    session.stop();
    session.use(adapter, mapShown ? slot.current : null);
  };
  useImperativeHandle(ref, () => ({ fitBounds: () => session.fit(), retryMap: retry }));

  // The parent hears of a selection that is gone, whoever keeps it.
  const gone = wanted !== null && !chosen;
  const [lost, setLost] = useState(0);
  const report = useRef(onSelectedIdChange);
  useLayoutEffect(() => {
    report.current = onSelectedIdChange;
  });
  if (gone && selectedId === undefined) {
    setWanted(null);
    setLost(lost + 1);
  }
  useEffect(() => {
    if (gone || lost) report.current?.(null);
  }, [gone, lost]);

  useEffect(() => {
    if (!adapter && mapState !== 'disabled')
      warn('No adapter: pass `adapter` or give one with SD_MAP_PANEL_ADAPTER. The map is off.');
  }, [adapter, mapState]);
  useEffect(() => {
    for (const id of duplicates) warn(`Two items have the id "${id}". Only the first one shows.`);
    for (const { id, position } of unique)
      if (position && !mapPanelPosition(position)) warn(`The position of the item "${id}" is not valid.`);
  }, [unique, duplicates]);
  useEffect(() => {
    if (renderItem && list.current?.querySelector(`.sd-map-panel__content :is(${CONTROLS})`))
      warn('`renderItem` draws inside a list option. Put buttons and links in `renderDetail`.');
  }, [renderItem, visible]);

  const close = () => setClosed(selected);
  /** The detail has the focus. It takes the focus with it when it closes, so give it back. */
  const inDetail = useRef(false);
  useLayoutEffect(() => {
    if (!inDetail.current || detail) return;
    inDetail.current = false;
    if (document.activeElement !== document.body) return;
    const index = visible.findIndex(({ id }) => id === selected);
    const target = listShown
      ? list.current?.children[index < 0 ? stop : index]
      : root.current?.querySelector('.sd-map-panel__switch [role="radio"][aria-checked="true"]');
    if (target instanceof HTMLElement) target.focus();
  });

  const pick = (item: SdMapPanelItem<T>) => {
    setActive(item.id);
    change(item.id);
    session.pan(item.id);
    onSelect?.({ item, source: 'list' });
  };
  const move = (event: KeyboardEvent) => {
    const item = visible[stop];
    if (!item || !plain(event)) return;
    const last = visible.length - 1;
    const next = {
      ArrowDown: Math.min(last, stop + 1),
      ArrowUp: Math.max(0, stop - 1),
      Home: 0,
      End: last,
    }[event.key];
    if (next !== undefined) {
      const option = list.current?.children[next];
      if (option instanceof HTMLElement) option.focus();
    } else if (event.key === 'Enter' || event.key === ' ') pick(item);
    else if (event.key === 'Escape' && selected !== null) {
      // First the card, then the selection.
      event.stopPropagation();
      if (detail) setClosed(selected);
      else change(null);
    } else return;
    event.preventDefault();
  };

  const missing = mapPanelNoPositionCount(visible);
  const changeLayers = (ids: readonly string[]) => {
    setLayerIds(ids);
    onVisibleLayersChange?.(ids);
  };
  const layerCard = (inline: boolean) =>
    layers.length > 0 && (
      <Layers items={unique} layers={layers} visible={layerIds} inline={inline} onChange={changeLayers} />
    );
  return (
    <section
      ref={root}
      className="sd-map-panel"
      data-narrow={narrow || undefined}
      data-density={density ?? 'default'}
      data-map-status={adapter ? status : 'disabled'}
      data-autoid={autoId ? 'components-map-panel-' + autoId : undefined}
      style={
        { '--sd-map-panel-list-width': (listWidth > 0 ? listWidth : LIST_WIDTH) + 'px' } as CSSProperties
      }
    >
      {!adapter && (
        <div className="sd-map-panel__inform">
          <SdInform info description={t('core.component.map-panel.disabled')} />
        </div>
      )}
      {adapter && narrow && (
        <div className="sd-map-panel__switch">
          <SdSegmentedComponent
            size="lg"
            ariaLabel={`${t('core.component.map-panel.view.list')} | ${t('core.component.map-panel.view.map')}`}
            option={{ stretch: true }}
            items={[
              { value: 'list', label: t('core.component.map-panel.view.list') },
              { value: 'map', label: t('core.component.map-panel.view.map') },
            ]}
            model={view}
            onSdChange={(value) => setView(value === 'map' ? 'map' : 'list')}
          />
        </div>
      )}

      <div className="sd-map-panel__pane" hidden={!listShown}>
        {toolbar && <div className="sd-map-panel__toolbar">{toolbar}</div>}
        {!adapter && layerCard(true)}
        {missing > 0 && (
          <div className="sd-map-panel__summary">
            <SdBadge
              type="round"
              color="secondary"
              title={t('core.component.map-panel.no-position-count', { count: missing })}
            />
          </div>
        )}
        {visible.length ? (
          <div
            ref={list}
            className="sd-map-panel__list"
            role="listbox"
            aria-label={ariaName(names) || t('core.component.map-panel.view.list')}
            onKeyDown={move}
          >
            {visible.map((item, index) => {
              const state = describe(item);
              const isSelected = item.id === selected;
              return (
                <div
                  key={item.id}
                  className="sd-map-panel__option"
                  role="option"
                  aria-selected={isSelected}
                  tabIndex={index === stop ? 0 : -1}
                  data-item-id={item.id}
                  data-stale={state.stale || undefined}
                  data-no-position={!state.hasPosition || undefined}
                  onClick={() => pick(item)}
                  onFocus={() => {
                    setActive(item.id);
                    session.focus(item.id);
                  }}
                  onBlur={() => session.focus(null)}
                  onMouseEnter={() => session.hover(item.id)}
                  onMouseLeave={() => session.hover(null)}
                >
                  <span
                    className="sd-map-panel__chip"
                    aria-hidden="true"
                    data-color={item.color ?? 'secondary'}
                  >
                    {mapPanelChipText(item)}
                  </span>
                  <span className="sd-map-panel__option-body">
                    <span className="sd-map-panel__content">
                      {renderItem ? (
                        renderItem({
                          item,
                          selected: isSelected,
                          stale: state.stale,
                          hasPosition: state.hasPosition,
                        })
                      ) : (
                        <>
                          <span className="sd-map-panel__title">{item.title}</span>{' '}
                          {item.subtitle && <span className="sd-map-panel__subtitle">{item.subtitle}</span>}
                        </>
                      )}
                    </span>{' '}
                    <PositionBadge {...state} />
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="sd-map-panel__empty">
            {renderEmpty ? renderEmpty() : <SdDataState state="empty" compact />}
          </div>
        )}
      </div>

      {adapter && (
        <div className="sd-map-panel__stage" hidden={!mapShown}>
          <div
            ref={slot}
            className="sd-map-panel__slot"
            role="region"
            aria-label={t('core.component.map-panel.map-label', { count: markers.length })}
            tabIndex={-1}
          />
          {status === 'loading' && (
            <div className="sd-map-panel__overlay">
              <SdDataState state="loading" compact title={t('core.component.map-panel.loading')} message="" />
            </div>
          )}
          {status === 'error' && (
            <div className="sd-map-panel__overlay">
              <SdDataState
                state="error"
                compact
                retryable
                title={t('core.component.map-panel.error')}
                message=""
                retryLabel={t('core.component.map-panel.retry')}
                onRetry={() => {
                  // The button goes away with the message.
                  slot.current?.focus();
                  retry();
                }}
              />
            </div>
          )}
          {layerCard(false)}
          {status === 'ready' && (
            <div className="sd-map-panel__fit">
              <SdButton
                type="light"
                color="secondary"
                prefixIcon="fit_screen"
                tooltip={t('core.component.map-panel.fit')}
                onClick={() => session.fit()}
              />
            </div>
          )}
        </div>
      )}

      {detail && (
        <section
          className="sd-map-panel__detail"
          aria-labelledby={title}
          onFocus={() => {
            inDetail.current = true;
          }}
          onBlur={(event) => {
            inDetail.current = event.currentTarget.contains(event.relatedTarget);
          }}
          onKeyDown={(event) => {
            if (event.key !== 'Escape' || !plain(event)) return;
            event.preventDefault();
            event.stopPropagation();
            close();
          }}
        >
          <div className="sd-map-panel__detail-header">
            <div className="sd-map-panel__detail-title" id={title}>
              {detail.title}
            </div>
            <button
              type="button"
              className="sd-map-panel__detail-close"
              aria-label={t('core.common.close')}
              onClick={close}
            >
              <GlyphX aria-hidden="true" />
            </button>
          </div>
          <div className="sd-map-panel__detail-body">
            {renderDetail ? (
              renderDetail({ item: detail, close })
            ) : (
              <>
                {detail.subtitle && <div className="sd-map-panel__subtitle">{detail.subtitle}</div>}
                <PositionBadge {...describe(detail)} />
              </>
            )}
          </div>
        </section>
      )}
      <span className="sd-map-panel__said" role="status">
        {said}
      </span>
    </section>
  );
}
