// Adapted from SDCoreJS Angular v19 at f10b97102 (components/tab-router/src/components/tab-router-outlet), MIT.
import {
  memo,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { useSdI18n } from '../../../core/index.js';
import { QueryContext } from '../../../core/navigation.js';
import { PageScopeContext } from '../../../core/page-scope.js';
import { fieldFlag, type FieldFlag } from '../../../forms/models/src/field-flag.js';
import { useOptionalSdServices } from '../../../services/provider.js';
import { useObserved } from '../../../services/use-observed.js';
import { TabContext } from './tab-router.context.js';
import type { SdTabInfo, SdTabNavigateOptions } from './tab-router.model.js';
import { SdTabRouterService, tabKeyOf, type TabEntry } from './tab-router.service.js';
import { TabRouterNav } from './tab-router-nav.component.js';

/** More tabs than this are hard to use, and every one of them keeps its page. */
const MANY = 30;

export interface SdTabRouterOutletProps {
  /** Current address of the router: path, query and fragment. */
  url: string;
  /** Page of that address, for example `useOutlet()` of React Router. An empty value opens no tab. */
  children?: ReactNode;
  /** State of the navigation, for example `location.state`. See SdTabNavigationState. */
  state?: unknown;
  /** Different for every navigation, for example `location.key`. Reloading the open page needs it. */
  navigationKey?: string;
  /** Go to an address. `navigate` of React Router fits. */
  onNavigate: (url: string, options: SdTabNavigateOptions) => void;
  /** Name and icon of the page, such as the `handle` of its route. The page itself can say more with `useSdTab`. */
  info?: Partial<SdTabInfo>;
  /** Show the page alone, without tabs. */
  disabled?: FieldFlag;
  /** Follow the open tab in the title of the browser: "Order 12 – Portal". The title of now is the part at the end. */
  syncBrowserTitle?: FieldFlag;
  /** Your own list of tabs, to reach it outside the outlet. Keep it outside the component. */
  service?: SdTabRouterService;
  /** A class on the outer element. */
  className?: string;
  /** Styles on the outer element. */
  style?: CSSProperties;
}

const Pane = memo(function Pane({
  tabs,
  entry: { tab, page },
  children,
}: {
  tabs: SdTabRouterService;
  entry: TabEntry;
  children?: ReactNode;
}) {
  const context = useMemo(() => ({ tabs, page, tab }), [tabs, page, tab]);
  return (
    <div
      role="tabpanel"
      id={tab.key}
      aria-labelledby={'sd-tab-router-tab-' + tab.key}
      tabIndex={0}
      className="sd-tab-router__pane"
      data-active={tab.isActive}
    >
      <TabContext.Provider value={context}>
        <PageScopeContext.Provider value={page}>
          <QueryContext.Provider value={page.query.store}>{children}</QueryContext.Provider>
        </PageScopeContext.Provider>
      </TabContext.Provider>
    </div>
  );
});

/**
 * Open every page of the router in a tab of its own. A page keeps its state while another one is shown. Put it where the
 * outlet of the router is.
 */
export function SdTabRouterOutlet({
  url,
  children,
  state,
  navigationKey,
  onNavigate,
  info,
  service,
  className,
  style,
  ...props
}: SdTabRouterOutletProps) {
  const { t } = useSdI18n();
  const services = useOptionalSdServices();
  const [own] = useState(() => new SdTabRouterService());
  const tabs = service ?? own;
  const disabled = fieldFlag(props.disabled);
  const stored = useObserved(tabs.snapshot);
  const found = children !== null && children !== undefined && typeof children !== 'boolean';
  // Ahead of the store, so a slow page keeps the old one on the screen while the router waits for it.
  const shown = disabled ? stored : tabs.visit(stored, { url, navigationKey, state, info, found });
  const open = shown.entries.find(({ tab }) => tab.isActive);
  const here = found && open?.tab.key === tabKeyOf(url);

  useLayoutEffect(() => {
    if (!disabled) tabs.commit(shown, state, here ? children : open?.page.element, navigationKey);
  });
  const unsaved = services?.unsavedChanges;
  useLayoutEffect(() => {
    if (disabled) return;
    tabs.attach({
      navigate: onNavigate,
      confirmClose: (page) => unsaved?.confirmClose(page) ?? true,
      ask: (page, question) => (unsaved ? unsaved.askAbout(page, question) : question()),
    });
    return () => tabs.attach(undefined);
  }, [tabs, disabled, onNavigate, unsaved]);
  useEffect(() => tabs.mount(), [tabs]);
  // After the effects of a closed page have ended, so it does not block the way to the next one.
  useEffect(() => tabs.settle());

  const notify = services?.notify;
  const count = shown.entries.length;
  const before = useRef(count);
  useEffect(() => {
    if (count > before.current && count > MANY) notify?.warning(t('core.component.tab-router.too-many-tabs'));
    before.current = count;
  }, [count, notify, t]);

  const [application] = useState(() => (typeof document === 'undefined' ? '' : document.title));
  const look = open?.tab.info;
  const title =
    fieldFlag(props.syncBrowserTitle) && !disabled && look
      ? `${look.dirty ? '● ' : ''}${look.name} – ${application}`
      : undefined;
  useEffect(() => {
    if (title === undefined) return;
    document.title = title;
    return () => {
      document.title = application;
    };
  }, [title, application]);

  return (
    <div className={'sd-tab-router ' + (className ?? '')} style={style}>
      {disabled ? (
        <div className="sd-tab-router__single">{children}</div>
      ) : (
        <>
          <TabRouterNav tabs={tabs} items={shown.entries.map(({ tab }) => tab)} />
          <div className="sd-tab-router__pages">
            {/* In the order they opened. Moving a page in the document would lose its scroll position. */}
            {[...shown.entries]
              .sort((a, b) => a.page.id - b.page.id)
              .map((entry) => (
                <Pane key={entry.page.id} tabs={tabs} entry={entry}>
                  {here && entry === open ? children : entry.page.element}
                </Pane>
              ))}
          </div>
        </>
      )}
    </div>
  );
}
