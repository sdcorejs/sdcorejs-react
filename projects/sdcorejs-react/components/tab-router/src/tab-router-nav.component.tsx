// Adapted from SDCoreJS Angular v19 at 085d4788d (components/tab-router: nav, item and list item), MIT.
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type RefObject,
} from 'react';
import { useSdI18n } from '../../../core/index.js';
import { revealInline } from '../../../core/reveal.js';
import { SdTooltip } from '../../../directives/index.js';
import { glyph } from '../../icon/src/glyph.js';
import { PopupPanel, sdPopoverMode } from '../../popup/src/popup-panel.js';
import { useReorder } from '../../table/src/use-reorder.js';
import type { SdTabInfo, SdTabRouterTab } from './tab-router.model.js';
import type { SdTabRouterService } from './tab-router.service.js';

/** Width of the fade at both ends of a bar that scrolls. */
const FADE = 32;
const idOf = (key: string) => 'sd-tab-router-tab-' + key;
const focusTab = (key: string) => document.getElementById(idOf(key))?.focus();
const focusPage = (key: string) => document.getElementById(key)?.focus({ preventScroll: true });

function TabIcon({ info: { icon, color = 'primary' } }: { info: SdTabInfo }) {
  return (
    icon && (
      <span className="sd-tab-router__icon" data-icon={icon} data-color={color} aria-hidden="true">
        {glyph(icon)}
      </span>
    )
  );
}

interface TabItemProps {
  tab: SdTabRouterTab;
  stop: boolean;
  held: boolean;
  /** No tooltip while a menu is open or a tab moves. */
  quiet: boolean;
  onOpen: () => void;
  onClose: () => void;
}
function TabItem({
  tab: { key, isActive, info },
  stop,
  held,
  quiet,
  onOpen,
  onClose,
  ...surface
}: TabItemProps & ReturnType<ReturnType<typeof useReorder>['surface']>) {
  const { t } = useSdI18n();
  const name = useRef<HTMLSpanElement>(null);
  const [cut, setCut] = useState(false);
  const measure = () => {
    const el = name.current;
    setCut(!!el && el.scrollWidth > el.clientWidth);
  };
  return (
    <SdTooltip content={!quiet && (info.tooltip || (cut && info.name))}>
      <div
        role="presentation"
        className="sd-tab-router__item"
        data-reorder={key}
        data-active={isActive}
        data-dirty={!!info.dirty}
        data-held={held || undefined}
        onMouseEnter={measure}
        onFocus={measure}
        onMouseDown={(event) => {
          // The middle button would scroll the page.
          if (event.button === 1) event.preventDefault();
        }}
        onAuxClick={(event) => {
          if (event.button === 1) onClose();
        }}
        {...surface}
      >
        <button
          type="button"
          role="tab"
          id={idOf(key)}
          className="sd-tab-router__tab"
          aria-selected={isActive}
          aria-controls={key}
          aria-keyshortcuts="Delete"
          tabIndex={stop ? 0 : -1}
          onClick={onOpen}
        >
          <TabIcon info={info} />
          <span ref={name} className="sd-tab-router__name">
            {info.name}
          </span>
          {info.dirty && ' '}
          {info.dirty && (
            <span className="sd-tab-router__hidden">{t('core.component.tab-router.unsaved')}</span>
          )}
        </button>
        {/* The keyboard closes a tab with Delete, so this is no stop of its own. */}
        <button
          type="button"
          className="sd-tab-router__close"
          tabIndex={-1}
          aria-label={t('core.component.tab-router.close-tab') + ' ' + info.name}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={onClose}
        >
          {info.dirty && <span className="sd-tab-router__dirty" />}
          {glyph('close')}
        </button>
      </div>
    </SdTooltip>
  );
}

function TabRow({
  tab: { isActive, info },
  onPick,
  onClose,
}: {
  tab: SdTabRouterTab;
  onPick: () => void;
  onClose: () => void;
}) {
  const { t } = useSdI18n();
  const id = useId();
  return (
    <div role="listitem" className="sd-tab-router__row" data-active={isActive}>
      <button
        type="button"
        className="sd-tab-router__pick"
        aria-current={isActive ? 'page' : undefined}
        onClick={onPick}
      >
        <TabIcon info={info} />
        <span id={id} className="sd-tab-router__name">
          {info.name}
        </span>
      </button>
      <button
        type="button"
        className="sd-tab-router__close"
        aria-label={t('core.component.tab-router.close-tab')}
        aria-describedby={id}
        onClick={onClose}
      >
        {glyph('close')}
      </button>
    </div>
  );
}

/** Put the focus back when its button left the list with the tab. */
function useKeptFocus(
  root: RefObject<HTMLElement | null>,
  selector: string,
  count: number,
  elsewhere?: () => void,
) {
  const held = useRef(-1);
  const latest = useRef(elsewhere);
  useLayoutEffect(() => {
    latest.current = elsewhere;
  });
  useLayoutEffect(() => {
    const list = root.current;
    if (!list || held.current < 0 || list.contains(list.ownerDocument.activeElement)) return;
    const items = list.querySelectorAll<HTMLElement>(selector);
    const next = items[Math.min(held.current, items.length - 1)];
    if (latest.current) latest.current();
    else next?.focus();
  }, [root, selector, count]);
  return {
    onFocus() {
      const items = [...(root.current?.querySelectorAll(selector) ?? [])];
      const place = document.activeElement?.closest('[data-reorder], [role="listitem"]');
      held.current = items.findIndex((item) => item === document.activeElement || place?.contains(item));
    },
    onBlur(event: { target: Element }) {
      // A removed button also reports a blur in some browsers. It is out of the document by then.
      if (event.target.isConnected) held.current = -1;
    },
  };
}

function OpenTabs({
  items,
  title,
  onPick,
  onClose,
}: {
  items: readonly SdTabRouterTab[];
  title: string;
  onPick: (tab: SdTabRouterTab) => void;
  onClose: (tab: SdTabRouterTab) => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const focus = useKeptFocus(root, '.sd-tab-router__pick', items.length);
  return (
    <>
      <div className="sd-tab-router__title" aria-hidden="true">
        {title}
      </div>
      <div ref={root} role="list" className="sd-tab-router__rows" {...focus}>
        {items.map((tab) => (
          <TabRow key={tab.key} tab={tab} onPick={() => onPick(tab)} onClose={() => onClose(tab)} />
        ))}
      </div>
    </>
  );
}

interface MenuPlace {
  readonly key: string;
  /** Where the pointer was. Without it the menu opens under the tab. */
  readonly point?: { readonly x: number; readonly y: number };
}
function TabMenu({
  place: { key, point },
  name,
  dismiss,
  onClose,
  onCloseOthers,
}: {
  place: MenuPlace;
  name: string;
  dismiss: (returnFocus?: boolean) => void;
  onClose: () => void;
  onCloseOthers: () => void;
}) {
  const { t } = useSdI18n();
  const panel = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const menu = panel.current;
    if (!menu) return;
    menu.showPopover?.();
    const tab = document.getElementById(idOf(key))?.getBoundingClientRect();
    const { width, height } = menu.getBoundingClientRect();
    const { clientWidth, clientHeight } = document.documentElement;
    const x = point?.x ?? tab?.left ?? 0;
    const y = point?.y ?? (tab ? tab.bottom + 4 : 0);
    const above = point?.y ?? (tab ? tab.top - 4 : 0);
    const top = y + height > clientHeight - 8 && above - height >= 8 ? above - height : y;
    menu.style.left = Math.max(8, Math.min(x, clientWidth - width - 8)) + 'px';
    menu.style.top = Math.max(8, Math.min(top, clientHeight - height - 8)) + 'px';
    menu.querySelector('button')?.focus({ preventScroll: true });
    return () => menu.hidePopover?.();
  }, [key, point]);
  useEffect(() => {
    const outside = (event: Event) => {
      if (event.target instanceof Node && !panel.current?.contains(event.target)) dismiss();
    };
    document.addEventListener('pointerdown', outside, true);
    return () => document.removeEventListener('pointerdown', outside, true);
  }, [dismiss]);
  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    const items = [...event.currentTarget.querySelectorAll('button')];
    const at = items.findIndex((item) => item === event.target);
    const next = {
      ArrowDown: items[(at + 1) % items.length],
      ArrowUp: items.at(at - 1),
      Home: items[0],
      End: items.at(-1),
    }[event.key];
    event.stopPropagation();
    if (next) {
      event.preventDefault();
      next.focus();
    } else if (event.key === 'Escape' || event.key === 'Tab') {
      event.preventDefault();
      dismiss(true);
    }
  }
  return (
    <div
      ref={panel}
      role="menu"
      aria-label={name}
      className="sd-popup sd-tab-router__menu"
      popover={sdPopoverMode}
      onKeyDown={navigate}
      onContextMenu={(event) => event.preventDefault()}
    >
      <button type="button" role="menuitem" tabIndex={-1} className="sd-tab-router__action" onClick={onClose}>
        {glyph('close')}
        <span>{t('core.component.tab-router.close-tab')}</span>
      </button>
      <button
        type="button"
        role="menuitem"
        tabIndex={-1}
        className="sd-tab-router__action"
        data-plain
        onClick={onCloseOthers}
      >
        {t('core.component.tab-router.close-others')}
      </button>
    </div>
  );
}

const nothingHidden = { overflowing: false, start: false, end: false };

/** The bar with the tabs. It hides while one page is open. */
export function TabRouterNav({
  tabs,
  items,
}: {
  tabs: SdTabRouterService;
  items: readonly SdTabRouterTab[];
}) {
  const { t } = useSdI18n();
  const listId = useId();
  const nav = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const count = items.length;
  const openKey = items.find((tab) => tab.isActive)?.key;
  const [focused, setFocused] = useState<string>();
  const stop = [focused, openKey].find((key) => items.some((tab) => tab.key === key)) ?? items[0]?.key;
  const [menu, setMenu] = useState<MenuPlace>();
  const [listed, setListed] = useState(false);

  // One tab hides the bar. The page is the place to go on then.
  const alone = count === 0 || (count === 1 && !!openKey);
  const kept = useKeptFocus(
    scroller,
    '[role="tab"]',
    count,
    alone && openKey ? () => focusPage(openKey) : undefined,
  );
  // The last tab opens after the other one has closed. The bar with the focused tab hides then.
  useLayoutEffect(() => {
    if (alone && openKey && nav.current?.contains(document.activeElement)) focusPage(openKey);
  }, [alone, openKey]);

  const [hidden, setHidden] = useState(nothingHidden);
  const measure = useCallback(() => {
    const list = scroller.current;
    const bar = nav.current;
    if (!list || !bar) return;
    const { scrollLeft, scrollWidth, clientWidth } = list;
    const next = {
      // Against the whole bar, so the button of the list does not make room for itself.
      overflowing: scrollWidth > bar.clientWidth,
      start: scrollLeft > 0,
      end: scrollLeft + clientWidth < scrollWidth - 1,
    };
    setHidden((last) =>
      last.overflowing === next.overflowing && last.start === next.start && last.end === next.end
        ? last
        : next,
    );
  }, [scroller]);
  const reveal = useCallback(() => {
    revealInline(scroller.current, scroller.current?.querySelector('[data-active="true"]'), FADE);
  }, [scroller]);
  useLayoutEffect(measure, [measure, count]);
  useEffect(reveal, [reveal, openKey, count, hidden.overflowing]);
  useEffect(() => {
    const list = scroller.current;
    if (!list) return;
    let width = list.clientWidth;
    const observer =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(() => {
            measure();
            if (width !== list.clientWidth) reveal();
            width = list.clientWidth;
          });
    observer?.observe(list);
    // React listens to the wheel without the right to stop the page from scrolling.
    const roll = (event: WheelEvent) => {
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX) || list.scrollWidth <= list.clientWidth) return;
      event.preventDefault();
      list.scrollLeft += event.deltaY * (event.deltaMode === 1 ? 16 : 1);
    };
    list.addEventListener('wheel', roll, { passive: false });
    return () => {
      observer?.disconnect();
      list.removeEventListener('wheel', roll);
    };
  }, [scroller, measure, reveal]);

  const reorder = useReorder({
    list: scroller,
    line: true,
    keys: items.map(({ key }) => key),
    label: (key) => items.find((tab) => tab.key === key)?.info.name ?? key,
    order: (keys) => tabs.order(keys),
  });

  const close = (tab: SdTabRouterTab) => void tabs.close(tab);
  const dismissMenu = useCallback(
    (returnFocus?: boolean) => {
      setMenu(undefined);
      if (returnFocus && menu) focusTab(menu.key);
    },
    [menu],
  );
  const closeList = useCallback((returnFocus?: boolean) => {
    setListed(false);
    if (returnFocus) nav.current?.querySelector<HTMLElement>('.sd-tab-router__more > button')?.focus();
  }, []);
  const tabOf = (event: { target: EventTarget }) => {
    const key = (event.target as Element).closest<HTMLElement>('[data-reorder]')?.dataset['reorder'];
    return items.find((tab) => tab.key === key);
  };
  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    const tab = tabOf(event);
    if (!tab || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    const at = items.indexOf(tab);
    if (event.key === 'Delete') return close(tab);
    const next = {
      ArrowRight: items[(at + 1) % count],
      ArrowLeft: items.at(at - 1),
      Home: items[0],
      End: items.at(-1),
    }[event.key];
    if (!next) return;
    event.preventDefault();
    focusTab(next.key);
  }
  function openMenu(event: MouseEvent<HTMLDivElement>) {
    const tab = tabOf(event);
    if (!tab) return;
    event.preventDefault();
    // Shift+F10 and the menu key have no pointer. Browsers then report the middle of the tab, or nothing.
    const byPointer = event.button === 2 && (event.nativeEvent as PointerEvent).pointerType !== '';
    setMenu({ key: tab.key, point: byPointer ? { x: event.clientX, y: event.clientY } : undefined });
  }

  const target = menu && items.find((tab) => tab.key === menu.key);
  const title = t('core.component.tab-router.open-tabs', { count });
  return (
    <div ref={nav} className="sd-tab-router__bar" data-hidden={alone || undefined}>
      {/* A tab list may own tabs only. The buttons that close are siblings, so a separate node lists the tabs. */}
      <span
        role="tablist"
        aria-label={t('core.component.tab-router.tab-list')}
        aria-owns={items.map(({ key }) => idOf(key)).join(' ')}
      />
      <div className="sd-tab-router__tabs">
        <div
          ref={scroller}
          className="sd-tab-router__scroller"
          data-moving={!!reorder.held || undefined}
          onScroll={measure}
          onKeyDown={navigate}
          onContextMenu={openMenu}
          onFocus={(event) => {
            kept.onFocus();
            setFocused(tabOf(event)?.key);
          }}
          onBlur={(event) => {
            kept.onBlur(event);
            setFocused(undefined);
          }}
        >
          {items.map((tab) => (
            <TabItem
              key={tab.key}
              tab={tab}
              stop={tab.key === stop}
              held={tab.key === reorder.held}
              quiet={!!menu || !!reorder.held}
              onOpen={() => tabs.select(tab)}
              onClose={() => close(tab)}
              {...reorder.surface(tab.key)}
            />
          ))}
        </div>
        {hidden.start && <span className="sd-tab-router__fade" data-side="start" />}
        {hidden.end && <span className="sd-tab-router__fade" data-side="end" />}
      </div>
      {hidden.overflowing && !alone && (
        <div className="sd-tab-router__more">
          <button
            type="button"
            aria-label={`${count} ${t('core.component.tab-router.tab-list')}`}
            aria-haspopup="dialog"
            aria-expanded={listed}
            aria-controls={listed ? listId : undefined}
            onClick={() => setListed(!listed)}
          >
            <span>{count}</span>
            {glyph('expand_more')}
          </button>
          {listed && (
            <PopupPanel
              id={listId}
              className="sd-tab-router__open-tabs"
              label={title}
              anchor="button"
              close={closeList}
            >
              <OpenTabs
                items={items}
                title={title}
                onPick={(tab) => {
                  closeList(true);
                  tabs.select(tab);
                }}
                onClose={close}
              />
            </PopupPanel>
          )}
        </div>
      )}
      {menu && target && (
        <TabMenu
          place={menu}
          name={target.info.name}
          dismiss={dismissMenu}
          onClose={() => {
            dismissMenu(true);
            close(target);
          }}
          onCloseOthers={() => {
            dismissMenu(true);
            void tabs.closeOthers(target);
          }}
        />
      )}
    </div>
  );
}
