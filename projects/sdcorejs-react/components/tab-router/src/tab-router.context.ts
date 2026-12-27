// Adapted from SDCoreJS Angular v19 at 085d4788d (components/tab-router: SD_TAB), MIT.
import { createContext, useContext, useEffect, useId, useLayoutEffect, useMemo } from 'react';
import type { SdTabRouterTab } from './tab-router.model.js';
import type { SdTabOptions, SdTabRouterService, TabPage } from './tab-router.service.js';

export interface TabContextValue {
  readonly tabs: SdTabRouterService;
  readonly page: TabPage;
  readonly tab: SdTabRouterTab;
}
export const TabContext = createContext<TabContextValue | null>(null);

/** The tab around a component. */
export interface SdTabHandle {
  readonly tab: SdTabRouterTab;
  /** The page is the one on the screen. False while it waits in the background. */
  readonly active: boolean;
  /** Close this tab. Resolves to false when the page wants to stay. */
  readonly close: () => Promise<boolean>;
  /** Every open tab. */
  readonly tabs: SdTabRouterService;
}

/**
 * Name the tab of this page, mark it as changed, or decide whether it may close. Null outside the tabs, so a page also
 * works alone.
 */
export function useSdTab(options?: SdTabOptions): SdTabHandle | null {
  const context = useContext(TabContext);
  const id = useId();
  const tabs = context?.tabs;
  const page = context?.page;
  // Every render, so `beforeClose` sees the current values. Nothing renders again unless the tab looks different.
  useLayoutEffect(() => {
    if (page && options) tabs?.describe(page, id, options);
  });
  const speaks = !!options;
  useEffect(() => {
    if (!tabs || !page || !speaks) return;
    return () => tabs.describe(page, id, undefined);
  }, [tabs, page, id, speaks]);
  const tab = context?.tab;
  return useMemo(
    () => (tabs && tab ? { tab, active: tab.isActive, close: () => tabs.close(tab), tabs } : null),
    [tabs, tab],
  );
}
