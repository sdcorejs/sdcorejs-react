// One page with the React library. It offers the same `window.sd` as the Angular page next to it.
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import * as lib from '@sdcorejs/react';
import { SdKeycloakInterceptor, SdKeycloakService } from '@sdcorejs/react/modules/keycloak';
import { SdExcelService } from '@sdcorejs/react/services/excel';
import '@sdcorejs/react/assets/css/sd-core.css';

import { currentLayout, Demo, demoRef, events, generic, pageLayout, patch, show } from './demos';

const query = new URLSearchParams(location.search);
/** Configuration that a scenario sets before the page loads. */
const setup = (window as unknown as { paritySetup?: Record<string, never> }).paritySetup ?? {};
const services: lib.SdServicesConfiguration = {
  api: setup.api,
  cache: setup.cache,
  storage: setup.storage,
  interceptors: setup.interceptors
    ? [
        (context) => new lib.SdNoInternetInterceptor(context),
        () => new lib.SdUnauthorizedInterceptor({ signout: setup.signout }),
      ]
    : undefined,
};
const configuration = {
  language: (query.get('lang') ?? 'vi') as 'vi',
  timeZone: query.get('zone') ?? 'local',
  format: { number: (query.get('number') ?? undefined) as undefined },
};

/** Render once and read the result. */
async function rendered(node: React.ReactNode): Promise<HTMLElement> {
  const host = document.createElement('div');
  const root = createRoot(host);
  flushSync(() => root.render(<lib.SdCoreProvider configuration={configuration}>{node}</lib.SdCoreProvider>));
  await new Promise((resolve) => setTimeout(resolve, 0));
  return host;
}

let format: lib.SdFormat;
/** The value of an observer, or the value itself. */
const read = (value: unknown) =>
  typeof value === 'object' && value && 'subscribe' in value && 'value' in value ? value.value : value;

let page = new lib.SdPermissionService({ loadPermissions: () => [] });
let replace: (service: lib.SdPermissionService) => void = () => {};

function App() {
  const [permission, setPermission] = useState(page);
  const current = lib.useSdFormat();
  const all = lib.useSdServices();
  const handler = lib.useSdGlobalErrorHandler();
  const { t: translate } = lib.useSdI18n();
  useEffect(() => {
    format = current;
    const { api, cache, confirm, loading, notify, storage, task, unsavedChanges: unsaved, viewport } = all;
    const excel = new SdExcelService();
    Object.assign((window as unknown as { sd: object }).sd, {
      ...{ api, cache, confirm, excel, loading, notify, storage, task, unsaved, handler, translate },
      viewport: () => viewport.value,
    });
    replace = setPermission;
    document.documentElement.dataset.ready = 'true';
  }, [current, all, handler, translate]);
  return (
    <main id="stage">
      <lib.SdPermissionProvider service={permission}>
        <Demo />
      </lib.SdPermissionProvider>
    </main>
  );
}

Object.assign(window, {
  sd: {
    ...lib,
    ...{ events, ref: demoRef, show, patch },
    generic: generic.set,
    permission: (configuration: lib.ISdPermissionConfiguration) => {
      const service = new lib.SdPermissionService(configuration);
      return Object.assign(service, { page: service.canActivateChild });
    },
    pagePermission: (configuration: lib.ISdPermissionConfiguration) => {
      page = new lib.SdPermissionService(configuration);
      replace(page);
      return page;
    },
    pageLayout,
    layoutService: () => {
      const service = currentLayout();
      return {
        sidebar: (value: lib.ISdSidebarConfiguration) => service.setSidebar(value),
        userInfo: (value: lib.SdLayoutUserInfo) => service.setUserInfo(value),
        clear: () => service.storage.clear(),
        context: () => service.context.getCurrentContext(),
      };
    },
    layout: {
      ...lib,
      filter: (menus: lib.SdLayoutMenu[], allowed: string[]) =>
        lib.filterLayoutMenus(menus, (code) => allowed.includes(code as string)),
    },
    auth: (configuration: lib.ISdAuthConfiguration) => {
      const service = new lib.SdAuthService(configuration);
      service.connect();
      const { signout, changePassword, onSignout } = service;
      return {
        ...{ signout, changePassword, onSignout },
        user: () => service.authInfo.value,
        auth: (url: string) => service.canActivate('auth', url),
        portal: (url: string) => service.canActivate('portal', url),
      };
    },
    read,
    watch: (source: lib.SdValueObserver<unknown>, listen: (value: unknown) => void) =>
      source.subscribe(listen),
    failure: (error: unknown) =>
      error instanceof lib.SdApiHttpError
        ? { status: error.status, body: error.status ? error.body : undefined }
        : undefined,
    format: {
      date: (value: unknown, pattern?: string) => format.date(value, pattern),
      datetime: (value: unknown, pattern?: string) => format.datetime(value, pattern),
      number: (value: unknown, digits?: number, pattern?: '1,234,567.89') =>
        format.number(value, digits, pattern),
      view: lib.sdView,
      empty: lib.sdEmpty,
    },
    /** A new service for signing in, and requests that carry its token. */
    signIn: () => {
      const service = new SdKeycloakService();
      const interceptor = new SdKeycloakInterceptor(service);
      return {
        service,
        get: async (url: string) => (await interceptor.intercept(url, {}, fetch)).json() as Promise<unknown>,
      };
    },
    html: async (value: string, trusted?: boolean) =>
      (
        await rendered(<div className="probe" dangerouslySetInnerHTML={lib.sdSafeHtml(value, trusted)} />)
      ).querySelector('.probe')!.innerHTML,
    age: async (value: unknown, pattern: string, different: 'day') =>
      (await rendered(<lib.SdTimeDifferent value={value} format={pattern} different={different} />))
        .textContent,
  },
});

createRoot(document.getElementById('root')!).render(
  <lib.SdCoreProvider configuration={configuration}>
    <lib.SdServicesProvider configuration={services}>
      <App />
    </lib.SdServicesProvider>
  </lib.SdCoreProvider>,
);
