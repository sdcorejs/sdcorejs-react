// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/layout/components/sidebar-v4), MIT.
import { useEffect, useId, useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import { GlyphSearch, GlyphX } from '../../../../components/icon/src/lucide.js';
import { useSdI18n } from '../../../../core/index.js';
import { useBrowser } from '../../../../core/use-browser.js';
import { searchMenus, type MenuSearchResult } from '../menu/menu-nodes.js';
import type { SdLayoutRootMenu } from '../menu/menu.model.js';
import { useSidebar } from '../shared/sidebar.context.js';

export interface MenuSearch {
  /** The list has this id, and each result adds its place to it. */
  readonly id: string;
  readonly text: string;
  readonly results: readonly MenuSearchResult[];
  /** Place of the result that Enter opens, or -1. */
  readonly focused: number;
  change(text: string): void;
  move(step: number): void;
}
/** Scroll the list only. `scrollIntoView` would also move the page. */
function reveal(list: HTMLElement | null, option: HTMLElement | null) {
  if (!list || !option) return;
  const view = list.getBoundingClientRect();
  const { top, bottom } = option.getBoundingClientRect();
  const below = bottom - view.bottom;
  if (top < view.top) list.scrollBy?.(0, top - view.top);
  else if (below > 0) list.scrollBy?.(0, below);
}

/** The search over the whole menu. A new text starts at the top of `list`, the part that scrolls. */
export function useMenuSearch(list: RefObject<HTMLElement | null>): MenuSearch {
  const id = useId();
  const { menus } = useSidebar();
  const [{ text, at }, setState] = useState({ text: '', at: 0 });
  const results = searchMenus(menus, text);
  const focused = Math.min(at, results.length - 1);
  return {
    id,
    text,
    results,
    focused,
    change(next) {
      setState({ text: next, at: 0 });
      list.current?.scrollTo?.(0, 0);
    },
    move(step) {
      const next = Math.min(Math.max(focused + step, 0), results.length - 1);
      setState({ text, at: next });
      reveal(list.current, document.getElementById(id + '-' + next));
    },
  };
}

export interface SearchFieldV4Props {
  search: MenuSearch;
  /** Keys that lead here from everywhere in the application. */
  shortcut?: { readonly hint: string; readonly keys: string };
  onChoose: (menu: SdLayoutRootMenu) => void;
}
export function SearchFieldV4({ search, shortcut, onChoose }: SearchFieldV4Props) {
  const { t } = useSdI18n();
  const input = useRef<HTMLInputElement>(null);
  const { id, text, results, focused } = search;
  const label = t('core.module.layout.sidebar.v4-search-placeholder');
  function pressed(event: KeyboardEvent) {
    if (event.nativeEvent.isComposing) return;
    const result = results[focused];
    if (event.key === 'Escape' && text) search.change('');
    else if (event.key === 'ArrowDown' && result) search.move(1);
    else if (event.key === 'ArrowUp' && result) search.move(-1);
    else if (event.key === 'Enter' && result) onChoose(result.menu);
    else return;
    event.preventDefault();
  }
  return (
    <div className="sd-layout-v4__search">
      <div className="sd-layout-v4__field">
        <GlyphSearch />
        <input
          ref={input}
          type="text"
          role="combobox"
          autoComplete="off"
          spellCheck={false}
          placeholder={label}
          aria-label={label}
          aria-autocomplete="list"
          aria-keyshortcuts={shortcut?.keys}
          aria-expanded={focused >= 0}
          aria-controls={id}
          aria-activedescendant={focused >= 0 ? id + '-' + focused : undefined}
          value={text}
          onChange={(event) => search.change(event.target.value)}
          onKeyDown={pressed}
        />
        {text ? (
          <button
            type="button"
            className="sd-layout-v4__clear"
            aria-label={t('core.module.layout.sidebar.clear-search')}
            onClick={() => {
              search.change('');
              input.current?.focus();
            }}
          >
            <GlyphX />
          </button>
        ) : (
          shortcut && (
            <kbd className="sd-layout-v4__shortcut" aria-hidden="true">
              {shortcut.hint}
            </kbd>
          )
        )}
      </div>
    </div>
  );
}

function onApple() {
  const { platform, userAgentData } = navigator as Navigator & { userAgentData?: { platform?: string } };
  return /mac|iphone|ipad|ipod/i.test(userAgentData?.platform || platform || '');
}
/** On a keyboard without Latin letters the place of the key counts. */
function isShortcut(event: globalThis.KeyboardEvent, apple: boolean) {
  const { key, code, altKey, shiftKey, metaKey, ctrlKey } = event;
  if (altKey || shiftKey || (apple ? !metaKey || ctrlKey : !ctrlKey || metaKey)) return false;
  return /^[a-z]$/i.test(key) ? key.toLowerCase() === 'k' : code === 'KeyK';
}
/** Ctrl+K, or ⌘K on Apple. It leaves someone alone who works in a dialog or a menu over the page. */
export function useSearchShortcut(focus: () => void): { readonly hint: string; readonly keys: string } {
  const apple = useBrowser() && onApple();
  const latest = useRef(focus);
  useEffect(() => {
    latest.current = focus;
  });
  useEffect(() => {
    const pressed = (event: globalThis.KeyboardEvent) => {
      if (event.defaultPrevented || !isShortcut(event, apple)) return;
      if (document.activeElement?.closest('[aria-modal="true"], [role="dialog"], [role="menu"]')) return;
      event.preventDefault();
      latest.current();
    };
    document.addEventListener('keydown', pressed);
    return () => document.removeEventListener('keydown', pressed);
  }, [apple]);
  return apple ? { hint: '⌘K', keys: 'Meta+K' } : { hint: 'Ctrl K', keys: 'Control+K' };
}
