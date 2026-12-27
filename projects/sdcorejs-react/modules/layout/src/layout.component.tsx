// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/layout/components/layout-main), MIT.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useSdViewport } from '../../../services/viewport/index.js';
import { useOptionalSdPermission } from '../../permission/index.js';
import {
  normalizeLayoutMobileBreakpoint,
  type ISdSidebarConfiguration,
  type SdLayoutContext,
  type SdLayoutUserInfo,
} from './layout.configuration.js';
import { useLayoutService, useSdLayout } from './layout.provider.js';
import { filterLayoutMenus } from './menu/menu-filter.js';
import type { SdLayoutMenu } from './menu/menu.model.js';
import { SidebarProvider } from './shared/sidebar.context.js';
import { SidebarV1, SidebarV1Phone } from './sidebar/sidebar-v1.js';
import { SidebarV2, SidebarV2Phone } from './sidebar/sidebar-v2.js';
import { SidebarV3, SidebarV3Phone } from './sidebar/sidebar-v3.js';
import { SidebarV4, SidebarV4Phone } from './sidebar/sidebar-v4.js';

export interface SdLayoutProps {
  /**
   * The whole menu. The layout leaves out what the user may not see, so an entry needs its `permission`. Keep the array
   * outside the component or in a `useMemo`.
   */
  menus?: readonly SdLayoutMenu[] | null;
  /** The page. */
  children?: ReactNode;
}

const NOTHING = () => false;

/**
 * The frame of an application: a sidebar with the menu and the account, and the page beside it. It shows nothing until
 * the user and the sidebar are known. Needs `SdLayoutProvider`, and `SdServicesProvider` for the width of the window.
 */
export function SdLayout({ menus, children }: SdLayoutProps) {
  const { userInfo, sidebar } = useSdLayout();
  return userInfo && sidebar ? (
    <Shell userInfo={userInfo} sidebar={sidebar} menus={menus}>
      {children}
    </Shell>
  ) : null;
}

function Shell({
  userInfo,
  sidebar,
  menus,
  children,
}: SdLayoutProps & { userInfo: SdLayoutUserInfo; sidebar: ISdSidebarConfiguration }) {
  const { configuration } = useLayoutService();
  const { width } = useSdViewport();
  const permission = useOptionalSdPermission();
  const [end, setEnd] = useState<HTMLElement | null>(null);
  const allowed = useMemo(
    () => filterLayoutMenus(menus, permission?.hasPermission ?? NOTHING),
    [menus, permission],
  );
  const phone = width < normalizeLayoutMobileBreakpoint(configuration.mobileBreakpoint);
  return (
    <SidebarProvider menus={allowed} userInfo={userInfo} sidebar={sidebar} end={end}>
      {sidebar.context && <ContextWatch items={sidebar.context.items} />}
      <div className="sd-layout" data-version={sidebar.version} data-phone={phone || undefined}>
        {sidebarOf(sidebar, phone)}
        {/* The page stays when the window or the sidebar changes. */}
        <main key="page" className="sd-layout__page">
          {children}
        </main>
        <div key="end" ref={setEnd} className="sd-layout__end" />
      </div>
    </SidebarProvider>
  );
}

function sidebarOf(sidebar: ISdSidebarConfiguration, phone: boolean) {
  switch (sidebar.version) {
    case 1:
      return phone ? <SidebarV1Phone sidebar={sidebar} /> : <SidebarV1 sidebar={sidebar} />;
    case 2:
      return phone ? <SidebarV2Phone sidebar={sidebar} /> : <SidebarV2 sidebar={sidebar} />;
    case 3:
      return phone ? <SidebarV3Phone sidebar={sidebar} /> : <SidebarV3 sidebar={sidebar} />;
    default:
      return phone ? <SidebarV4Phone sidebar={sidebar} /> : <SidebarV4 sidebar={sidebar} />;
  }
}

/** Follow the choice of a context in other tabs, and check it when the items change. */
function ContextWatch({ items }: { items: readonly SdLayoutContext[] }) {
  const { context } = useLayoutService();
  useEffect(() => context.listen(), [context]);
  useEffect(() => context.syncItems(items), [context, items]);
  return null;
}
