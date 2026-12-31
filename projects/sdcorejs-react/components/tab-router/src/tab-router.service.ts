// Adapted from SDCoreJS Angular v19 at f10b97102 (components/tab-router: outlet and service), MIT.
import type { ReactNode } from 'react';
import { createQueryStore } from '../../../core/navigation.js';
import type { PageScope } from '../../../core/page-scope.js';
import { ValueChannel, type SdValueObserver } from '../../../services/subscription.js';
import { SdUtilities } from '../../../utilities/extensions/index.js';
import type {
  SdTabInfo,
  SdTabNavigateOptions,
  SdTabNavigationState,
  SdTabRouterTab,
} from './tab-router.model.js';

/** What a page says about its tab. */
export interface SdTabOptions extends Partial<SdTabInfo> {
  /**
   * Asked before the tab closes. Only true closes it. Without it, a page with unsaved changes asks about them.
   */
  readonly beforeClose?: () => boolean | PromiseLike<boolean>;
}

let sequence = 0;
/** What stays the same while a tab is open, however its address and its look change. */
export class TabPage implements PageScope {
  readonly id = ++sequence;
  /** The query string of this page. In the background it changes without the address of the browser. */
  readonly query;
  /** By the component that said it. */
  readonly notes = new Map<string, SdTabOptions>();
  active = true;
  /** The page as it was last shown. */
  element: ReactNode;
  constructor(search: string, write: (page: TabPage, search: string) => void) {
    this.query = createQueryStore(search);
    this.query.connect((next) => write(this, next));
  }
}
export interface TabEntry {
  readonly tab: SdTabRouterTab;
  readonly page: TabPage;
  /** What the application says about the page. */
  readonly base: Partial<SdTabInfo>;
  readonly hash: string;
}
export interface TabsSnapshot {
  readonly entries: readonly TabEntry[];
  /** The navigation these tabs belong to. */
  readonly visited?: string;
}
/** Where the router is. */
export interface TabVisit {
  readonly url: string;
  readonly navigationKey?: string;
  readonly state?: unknown;
  readonly info?: Partial<SdTabInfo>;
  /** False while the address has no page. No tab is open then. */
  readonly found: boolean;
}
/** The outlet, as the service needs it. */
export interface TabsHost {
  navigate(url: string, options: SdTabNavigateOptions): void;
  /** True when the page has nothing to lose. */
  confirmClose(page: TabPage): true | Promise<boolean>;
  /** Run the question of a page. */
  ask<T>(page: TabPage, question: () => T): T;
}

function split(url: string) {
  const [address = '', fragment] = url.split(/(#.*)/s);
  const [path = '', search] = address.split(/(\?.*)/s);
  return { path, search: search && search !== '?' ? search : '', hash: fragment ?? '' };
}
export const tabKeyOf = (url: string): string => SdUtilities.hash({ url: split(url).path });

const parts = ['name', 'icon', 'tooltip', 'color', 'dirty'] as const;
const sameInfo = (a: Partial<SdTabInfo>, b: Partial<SdTabInfo>) => parts.every((part) => a[part] === b[part]);
/** The page overrules the application, and the address is the last resort for a name. */
function infoOf(url: string, base: Partial<SdTabInfo>, { notes }: TabPage): SdTabInfo {
  const info: Record<string, unknown> = {};
  for (const source of [base, ...notes.values()])
    for (const part of parts) if (source[part] !== undefined) info[part] = source[part];
  return { ...info, name: (info['name'] as string) || url };
}
function withTab(entry: TabEntry, change: Partial<SdTabRouterTab>): TabEntry {
  return { ...entry, tab: { ...entry.tab, ...change } };
}
/** The last address of a tab. */
const addressOf = ({ tab, hash }: TabEntry) => tab.url + tab.search + hash;
function described(entry: TabEntry): TabEntry {
  const info = infoOf(entry.tab.url, entry.base, entry.page);
  return sameInfo(info, entry.tab.info) ? entry : withTab(entry, { info });
}
function replaceAt<T>(items: readonly T[], at: number, item: T): readonly T[] {
  return items.map((other, index) => (index === at ? item : other));
}
const stateOf = (state: unknown) => (typeof state === 'object' && state ? state : {}) as SdTabNavigationState;

/** The open tabs. Create one outside the components to reach them from anywhere, and give it to the outlet. */
export class SdTabRouterService {
  readonly #snapshot = new ValueChannel<TabsSnapshot>({ entries: [] });
  readonly #tabs = new ValueChannel<readonly SdTabRouterTab[]>([]);
  /** Tabs whose question is open. */
  readonly #asking = new Set<TabPage>();
  /**
   * Navigations that are done. Back and Forward bring the state of an entry again, and with it what the first navigation
   * asked of the tabs.
   */
  readonly #done = new Set<string>();
  #host?: TabsHost;
  #state?: unknown;
  /** Where to go once the closed page is gone. */
  #next?: string;
  #mounts = 0;

  /** In the order of the bar. */
  get tabs(): SdValueObserver<readonly SdTabRouterTab[]> {
    return this.#tabs;
  }
  get currentTab(): SdTabRouterTab | undefined {
    return this.#tabs.value.find((tab) => tab.isActive);
  }
  get currentKey(): string | null {
    return this.currentTab?.key ?? null;
  }
  /** Open the page of a tab, with its last query string. */
  select(tab: SdTabRouterTab): void {
    const entry = this.#find(tab.key);
    if (entry && !entry.tab.isActive) this.#host?.navigate(addressOf(entry), { state: { switchTab: true } });
  }
  /**
   * Close a tab, or the open one. Resolves to false when the page wants to stay. The tab on the right opens, or else the
   * one on the left.
   */
  async close(tab: SdTabRouterTab | undefined = this.currentTab): Promise<boolean> {
    const entry = tab && this.#find(tab.key);
    if (!entry || !this.#host) return false;
    const allowed = this.#mayClose(entry);
    if (allowed !== true && !(await allowed)) return false;
    const { entries } = this.#snapshot.value;
    const at = entries.findIndex(({ page }) => page === entry.page);
    if (at >= 0) this.#remove(new Set([entry.page]), (entries[at + 1] ?? entries[at - 1])?.page);
    return true;
  }
  /**
   * Close every tab but this one, or the open one. Pages are asked one after the other, and those that refuse stay. No tab
   * closes when the one to keep closed or started again meanwhile.
   */
  async closeOthers(tab: SdTabRouterTab | undefined = this.currentTab): Promise<void> {
    const keep = tab && this.#find(tab.key);
    if (!keep || !this.#host) return;
    const isOpen = (page: TabPage) => this.#snapshot.value.entries.some((entry) => entry.page === page);
    const closing = new Set<TabPage>();
    for (const entry of this.#snapshot.value.entries) {
      if (entry.page === keep.page || !isOpen(entry.page)) continue;
      const allowed = this.#mayClose(entry);
      const yes = allowed === true || (await allowed);
      if (!this.#host || !isOpen(keep.page)) return;
      if (yes) closing.add(entry.page);
    }
    if (closing.size) this.#remove(closing, keep.page);
  }

  /** @internal */
  get snapshot(): SdValueObserver<TabsSnapshot> {
    return this.#snapshot;
  }
  /** @internal The tabs after a navigation. It only answers, so a render can ask. */
  visit(current: TabsSnapshot, { url, navigationKey, state, info = {}, found }: TabVisit): TabsSnapshot {
    const visited = `${found} ${navigationKey ?? ''} ${url}`;
    const { entries } = current;
    if (!found) {
      if (visited === current.visited) return current;
      const waiting = entries.map((entry) =>
        entry.tab.isActive ? withTab(entry, { isActive: false }) : entry,
      );
      return { visited, entries: waiting };
    }
    const { path, search, hash } = split(url);
    const key = tabKeyOf(url);
    const at = entries.findIndex(({ tab }) => tab.key === key);
    const existing = entries[at];
    if (visited === current.visited) {
      // The address is not new, so a tab that was closed stays closed.
      if (!existing?.tab.isActive || sameInfo(existing.base, info)) return current;
      return { visited, entries: replaceAt(entries, at, described({ ...existing, base: info })) };
    }
    const again = navigationKey !== undefined && this.#done.has(navigationKey);
    const { replaceTab, forceReload } = stateOf(again ? undefined : state);
    let next: TabEntry;
    if (existing && forceReload !== true) {
      const { tab, base } = existing;
      const same = tab.isActive && tab.search === search && existing.hash === hash && sameInfo(base, info);
      next = same
        ? existing
        : described(withTab({ ...existing, base: info, hash }, { search, isActive: true }));
    } else {
      const page = new TabPage(search, this.#write);
      next = {
        page,
        base: info,
        hash,
        tab: { key, url: path, search, isActive: true, info: infoOf(path, info, page) },
      };
    }
    const others = entries.flatMap((entry) => {
      if (entry === existing) return [next];
      if (!entry.tab.isActive) return [entry];
      return replaceTab ? [] : [withTab(entry, { isActive: false })];
    });
    return { visited, entries: existing ? others : [...others, next] };
  }
  /** @internal The outlet shows these tabs now. */
  commit(shown: TabsSnapshot, state: unknown, element: ReactNode, navigationKey?: string) {
    const before = this.#snapshot.value;
    if (navigationKey !== undefined) this.#done.add(navigationKey);
    const active = shown.entries.find(({ tab }) => tab.isActive);
    this.#state = state;
    if (active) active.page.element = element;
    if (shown === before) return;
    // The pages render before their outlet. What they said about their tabs is there by now.
    this.#publish({ ...shown, entries: shown.entries.map(described) });
    if (active && shown.visited !== before.visited) active.page.query.receive(active.tab.search);
  }
  /** @internal A component of the page speaks about its tab. */
  describe(page: TabPage, by: string, options: SdTabOptions | undefined) {
    if (options) page.notes.set(by, options);
    else page.notes.delete(by);
    const { entries, visited } = this.#snapshot.value;
    const at = entries.findIndex((entry) => entry.page === page);
    if (at < 0) return;
    const next = described(entries[at]!);
    if (next !== entries[at]) this.#publish({ visited, entries: replaceAt(entries, at, next) });
  }
  /** @internal Keys in their new order. */
  order(keys: readonly string[]) {
    const { entries, visited } = this.#snapshot.value;
    // A tab that opened meanwhile is not among the keys. It stays at the end.
    const place = ({ tab }: TabEntry) => (keys.includes(tab.key) ? keys.indexOf(tab.key) : keys.length);
    this.#publish({ visited, entries: [...entries].sort((a, b) => place(a) - place(b)) });
  }
  /** @internal */
  attach(host: TabsHost | undefined) {
    this.#host = host;
  }
  /** @internal Go on to the next tab. The closed page is gone, so nothing asks about it again. */
  settle() {
    const next = this.#next;
    this.#next = undefined;
    if (next !== undefined) this.#host?.navigate(next, { state: { switchTab: true } });
  }
  /** @internal The pages end with their outlet, and so do the tabs. */
  mount() {
    this.#mounts++;
    return () => {
      this.#mounts--;
      // React StrictMode attaches the same outlet again at once.
      queueMicrotask(() => {
        if (!this.#mounts) this.#publish({ entries: [] });
      });
    };
  }

  #find(key: string) {
    return this.#snapshot.value.entries.find(({ tab }) => tab.key === key);
  }

  #mayClose({ page }: TabEntry): true | Promise<boolean> {
    if (this.#asking.has(page)) return Promise.resolve(false);
    const questions = [...page.notes.values()].flatMap(({ beforeClose }) =>
      beforeClose ? [beforeClose] : [],
    );
    if (!questions.length) {
      const answer = this.#host!.confirmClose(page);
      if (answer === true) return true;
      questions.push(() => answer);
    }
    const ask = async () => {
      this.#asking.add(page);
      try {
        for (const question of questions) {
          // The outlet can go away while the user thinks. Its pages are gone then.
          const answer = this.#host?.ask(page, question);
          if ((await answer) !== true) return false;
        }
        return true;
      } catch {
        // A question that fails must not lose the page.
        return false;
      } finally {
        this.#asking.delete(page);
      }
    };
    return ask();
  }
  #remove(closing: ReadonlySet<TabPage>, next: TabPage | undefined) {
    const { entries, visited } = this.#snapshot.value;
    const closesOpen = entries.some(({ tab, page }) => tab.isActive && closing.has(page));
    const target = entries.find(({ page }) => page === next);
    if (closesOpen) this.#next = target ? addressOf(target) : '/';
    this.#publish({ visited, entries: entries.filter(({ page }) => !closing.has(page)) });
  }
  /** A component of the page changed the query string. */
  readonly #write = (page: TabPage, search: string) => {
    const { entries, visited } = this.#snapshot.value;
    const at = entries.findIndex((entry) => entry.page === page);
    const entry = entries[at];
    if (!entry) return;
    this.#publish({ visited, entries: replaceAt(entries, at, withTab(entry, { search })) });
    if (!entry.tab.isActive) return;
    // The address keeps the state of the application. What it asked of the tabs is done.
    const { replaceTab, forceReload, ...state } = stateOf(this.#state) as Record<string, unknown>;
    void [replaceTab, forceReload];
    this.#host?.navigate(entry.tab.url + search + entry.hash, { replace: true, state });
  };
  #publish(next: TabsSnapshot) {
    const before = this.#snapshot.value.entries;
    for (const { page } of before) page.active = false;
    for (const { page, tab } of next.entries) page.active = tab.isActive;
    const tabs = next.entries.map(({ tab }) => tab);
    this.#snapshot.next(next);
    if (tabs.length !== this.#tabs.value.length || tabs.some((tab, at) => tab !== this.#tabs.value[at]))
      this.#tabs.next(tabs);
  }
}
