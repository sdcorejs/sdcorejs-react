// One page with the React library. It offers the same `window.sd` as the Angular page next to it.
import { useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import * as lib from '@sdcorejs/react';
import { SdExcelService } from '@sdcorejs/react/services/excel';
import '@sdcorejs/react/assets/css/sd-core.css';

import { Demo, demoRef, events, patch, show } from './demos';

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

function App() {
  const current = lib.useSdFormat();
  const all = lib.useSdServices();
  const handler = lib.useSdGlobalErrorHandler();
  useEffect(() => {
    format = current;
    const { api, cache, confirm, loading, notify, storage, task, unsavedChanges: unsaved, viewport } = all;
    const excel = new SdExcelService();
    Object.assign((window as unknown as { sd: object }).sd, {
      ...{ api, cache, confirm, excel, loading, notify, storage, task, unsaved, handler },
      viewport: () => viewport.value,
    });
    document.documentElement.dataset.ready = 'true';
  }, [current, all, handler]);
  return (
    <main id="stage">
      <Demo />
    </main>
  );
}

Object.assign(window, {
  sd: {
    ...lib,
    ...{ events, ref: demoRef, show, patch },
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
