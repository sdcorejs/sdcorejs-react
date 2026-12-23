// One page with the Angular library. It offers the same `window.sd` as the React page next to it.
import { Component, EnvironmentInjector, runInInjectionContext, viewChild } from '@angular/core';
import {
  HTTP_INTERCEPTORS,
  HttpErrorResponse,
  provideHttpClient,
  withInterceptorsFromDi,
} from '@angular/common/http';
import { bootstrapApplication, DomSanitizer } from '@angular/platform-browser';
import { FormControl } from '@angular/forms';
import { provideAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { firstValueFrom, take, type Observable } from 'rxjs';
import { provideSdCore } from '@sdcorejs/angular/core';
import { sdBuildAuditDiff } from '@sdcorejs/angular/components/audit-diff';
import { normalizePickerKeys } from '@sdcorejs/angular/forms/entity-picker';
import { SdGlobalErrorHandler } from '@sdcorejs/angular/handlers';
import { SdNoInternetInterceptor, SdUnauthorizedInterceptor } from '@sdcorejs/angular/interceptors';
import { SdAuthService } from '@sdcorejs/angular/modules/auth';
import { provideSdIcon } from '@sdcorejs/angular/modules/icon';
import * as pipes from '@sdcorejs/angular/pipes';
import { SD_API_CONFIGURATION, SdApiService, SdHttpInterceptor } from '@sdcorejs/angular/services/api';
import {
  adaptLegacySdCacheCallbacks,
  SD_CACHE_CONFIGURATION,
  SD_CACHE_DEFAULT_MAX_MEMORY_ENTRIES,
  SdCacheService,
} from '@sdcorejs/angular/services/cache';
import { SdConfirmService } from '@sdcorejs/angular/services/confirm';
import { SdExcelService } from '@sdcorejs/angular/services/excel';
import { SdLoadingService } from '@sdcorejs/angular/services/loading';
import { SdNotifyService } from '@sdcorejs/angular/services/notify';
import * as persistence from '@sdcorejs/angular/services/persistence';
import { SD_STORAGE_CONFIGURATION, SdStorageService } from '@sdcorejs/angular/services/storage';
import { isSdTaskTerminal, SdTaskService } from '@sdcorejs/angular/services/task';
import {
  createSdUnsavedChangesCloseGuard,
  SdUnsavedChangesService,
} from '@sdcorejs/angular/services/unsaved-changes';
import {
  SD_VIEWPORT_DEFAULT_BREAKPOINTS,
  sdNormalizeViewportBreakpoints,
  SdViewportService,
} from '@sdcorejs/angular/services/viewport';
import { sdSerializeDataValue } from '@sdcorejs/angular/utilities/data-state';
import * as extensions from '@sdcorejs/angular/utilities/extensions';
import { combineReadStates } from '@sdcorejs/angular/utilities/read-state';
import { SD_COLOR_TOKENS, readSdTokens } from '@sdcorejs/angular/utilities/theme';

import { Demo } from './demos';

const query = new URLSearchParams(location.search);
/** Configuration that a scenario sets before the page loads. */
const setup = (window as unknown as { paritySetup?: Record<string, unknown> }).paritySetup ?? {};
const interceptors = setup['interceptors']
  ? [
      { provide: HTTP_INTERCEPTORS, useClass: SdNoInternetInterceptor, multi: true },
      { provide: HTTP_INTERCEPTORS, useClass: SdUnauthorizedInterceptor, multi: true },
      { provide: SdAuthService, useValue: { signout: setup['signout'] } },
    ]
  : [];

@Component({
  selector: 'app-root',
  imports: [Demo],
  template: '<main id="stage"><parity-demo /></main>',
})
class App {
  readonly demo = viewChild.required(Demo);
}

void bootstrapApplication(App, {
  providers: [
    provideAnimations(),
    provideHttpClient(withInterceptorsFromDi()),
    ...interceptors,
    { provide: HTTP_INTERCEPTORS, useClass: SdHttpInterceptor, multi: true },
    { provide: SD_API_CONFIGURATION, multi: true, useValue: setup['api'] ?? {} },
    { provide: SD_CACHE_CONFIGURATION, useValue: setup['cache'] ?? {} },
    { provide: SD_STORAGE_CONFIGURATION, useValue: setup['storage'] ?? {} },
    SdGlobalErrorHandler,
    provideRouter([{ path: '**', children: [] }]),
    provideSdIcon({ defaultFontSet: 'material-icons-outlined' }),
    provideSdCore({
      language: (query.get('lang') ?? 'vi') as 'vi',
      timeZone: query.get('zone') ?? 'local',
      format: { number: (query.get('number') ?? undefined) as undefined },
    }),
  ],
}).then((app) => {
  const injector = app.injector.get(EnvironmentInjector);
  const make = <T>(type: new () => T): T => runInInjectionContext(injector, () => new type());
  const date = make(pipes.SdFormatDatePipe);
  const datetime = make(pipes.SdFormatDatetimePipe);
  const number = make(pipes.SdFormatNumberPipe);
  const html = make(pipes.SdSafeHtmlPipe);
  const age = make(pipes.SdTimeDifferentPipe);
  const view = new pipes.SdViewPipe();
  const empty = new pipes.SdEmptyPipe();
  const sanitizer = app.injector.get(DomSanitizer);

  const demo = (app.components[0]!.instance as App).demo();
  const viewport = app.injector.get(SdViewportService);
  const read = (value: unknown) => (typeof value === 'function' ? value() : value);
  Object.assign(window, {
    sd: {
      ...extensions,
      ...persistence,
      isSdTaskTerminal,
      ...{ adaptLegacySdCacheCallbacks, SD_CACHE_DEFAULT_MAX_MEMORY_ENTRIES },
      ...{ SD_VIEWPORT_DEFAULT_BREAKPOINTS, sdNormalizeViewportBreakpoints },
      ...{ createSdUnsavedChangesCloseGuard, sdSerializeDataValue },
      ...{ normalizePickerKeys, sdBuildAuditDiff },
      api: app.injector.get(SdApiService),
      cache: app.injector.get(SdCacheService),
      confirm: app.injector.get(SdConfirmService),
      excel: app.injector.get(SdExcelService),
      loading: app.injector.get(SdLoadingService),
      notify: app.injector.get(SdNotifyService),
      storage: app.injector.get(SdStorageService),
      task: app.injector.get(SdTaskService),
      unsaved: app.injector.get(SdUnsavedChangesService),
      handler: app.injector.get(SdGlobalErrorHandler),
      events: demo.events,
      /** A form control for a step. */
      SdControl: (invalid: boolean) => new FormControl('', invalid ? () => ({ wrong: true }) : null),
      ref: () => demo.ref(),
      show: (name: string, props: object) => {
        demo.demo.set(name);
        demo.props.set({ ...props });
      },
      patch: (props: object) => demo.props.update((before) => ({ ...before, ...props })),
      /** The current value of a signal, or the value itself. */
      read,
      /** Follow an observable. Returns the function that stops it. */
      watch: (source: Observable<unknown>, listen: (value: unknown) => void) => {
        const subscription = source.subscribe(listen);
        return () => subscription.unsubscribe();
      },
      viewport: () =>
        Object.fromEntries(
          ['width', 'height', 'currentBreakpoint', 'isMobile', 'isTablet', 'isDesktop'].map((key) => [
            key,
            read(viewport[key as 'width']),
          ]),
        ),
      failure: (error: unknown) =>
        error instanceof HttpErrorResponse
          ? {
              status: error.status,
              body: error.status
                ? typeof error.error?.text === 'string'
                  ? error.error.text
                  : error.error
                : undefined,
            }
          : undefined,
      combineReadStates,
      SD_COLOR_TOKENS,
      readSdTokens,
      format: {
        date: (value: unknown, format?: string) => date.transform(value, format),
        datetime: (value: unknown, format?: string) => datetime.transform(value, format),
        number: (value: unknown, digits?: number, format?: '1,234,567.89') =>
          number.transform(value, digits, format),
        view: (value: unknown) => view.transform(value),
        empty: (value: unknown) => empty.transform(value),
      },
      html: (value: string, trusted?: boolean) => {
        const node = document.createElement('div');
        node.innerHTML = sanitizer.sanitize(1, html.transform(value, trusted) as string) ?? '';
        return node.innerHTML;
      },
      age: (value: unknown, format: string, different: 'day') =>
        firstValueFrom(age.transform(value, format, different).pipe(take(1))),
    },
  });
  document.documentElement.dataset['ready'] = 'true';
});
