// One page with the Angular library. It offers the same `window.sd` as the React page next to it.
import {
  Component,
  createEnvironmentInjector,
  EnvironmentInjector,
  Injector,
  runInInjectionContext,
  viewChild,
} from '@angular/core';
import {
  HTTP_INTERCEPTORS,
  HttpClient,
  HttpErrorResponse,
  provideHttpClient,
  withInterceptors,
  withInterceptorsFromDi,
} from '@angular/common/http';
import { bootstrapApplication, DomSanitizer } from '@angular/platform-browser';
import { FormControl } from '@angular/forms';
import { provideAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { LucideCheck, LucideTrash2, LucideX } from '@lucide/angular';
import { firstValueFrom, take, type Observable } from 'rxjs';
import { provideSdCore } from '@sdcorejs/angular/core';
import { SD_AI_CHAT_ADAPTER } from '@sdcorejs/angular/components/ai-chat';
import * as contracts from '@sdcorejs/angular/components/api-contract-builder';
import { sdBuildAuditDiff } from '@sdcorejs/angular/components/audit-diff';
import { SD_BARCODE_ENCODER } from '@sdcorejs/angular/components/barcode';
import * as forms from '@sdcorejs/angular/components/form-generic';
import { SD_PAPERS, SD_PRINT_SHEET_ADAPTER } from '@sdcorejs/angular/components/print-sheet';
import {
  sdLocalViewStore,
  sdViewQueryEquals,
  sdViewsFromSavedFilters,
} from '@sdcorejs/angular/components/view-tabs';
import { normalizePickerKeys } from '@sdcorejs/angular/forms/entity-picker';
import { SdGlobalErrorHandler } from '@sdcorejs/angular/handlers';
import { SdNoInternetInterceptor, SdUnauthorizedInterceptor } from '@sdcorejs/angular/interceptors';
import {
  SD_AUTH_CONFIGURATION,
  SdAuthGuard,
  SdAuthService,
  SdPortalGuard,
} from '@sdcorejs/angular/modules/auth';
import {
  provideSdGeneric,
  provideSdGenericEntity,
  sdGenericRoutes,
  validateSdGenericSchema,
} from '@sdcorejs/angular/modules/generic';
import * as icons from '@sdcorejs/angular/modules/icon';
import {
  SD_PERMISSION_CONFIGURATION,
  SD_PERMISSION_PUBLIC,
  SdPermissionGuard,
  SdPermissionService,
} from '@sdcorejs/angular/modules/permission';
import * as layoutModule from '@sdcorejs/angular/modules/layout';
import { SD_BADGE_ICON_PRESET, SD_BADGE_TYPE_OPTIONS } from '@sdcorejs/angular/components/badge';
import * as queryBar from '@sdcorejs/angular/components/query-bar';
import * as queryBuilder from '@sdcorejs/angular/components/query-builder';
import { I18N_MESSAGES, I18nService } from '@sdcorejs/angular/i18n';
import { SdKeycloakInterceptor, SdKeycloakService } from '@sdcorejs/angular/modules/keycloak';
import { provideSdPatterns, SD_PATTERN_ROUTES } from '@sdcorejs/angular/modules/pattern';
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

import { Demo, OrderPage, TabPage, writing } from './demos';
import { formOption } from './form-option';
import { genericOption } from './generic-option';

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

let permissions: unknown = { loadPermissions: () => [] };
/** The demo says what a form loads. It exists once the application runs. */
let tell: (name: string, value: unknown) => void = () => undefined;
const generic = genericOption((name, value) => tell(name, value));
let layout: { configuration?: unknown; runtime?: unknown; namespace?: unknown } = {};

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
    // The page may set it up after the start, before the first component asks.
    { provide: SD_PERMISSION_CONFIGURATION, useFactory: () => permissions },
    { provide: layoutModule.SD_LAYOUT_CONFIGURATION, useFactory: () => layout.configuration },
    {
      provide: layoutModule.SD_LAYOUT_CONTEXT_RUNTIME,
      useFactory: () => layout.runtime ?? layoutModule.createSdLayoutContextBrowserRuntime(window),
    },
    { provide: layoutModule.SD_LAYOUT_STORAGE_NAMESPACE, useFactory: () => layout.namespace },
    contracts.provideSdApiContract(contracts.SD_API_CONTRACT_SAMPLE_ENVIRONMENT),
    forms.provideSdFormGeneric(formOption((name, value) => tell(name, value)) as never),
    { provide: SD_BARCODE_ENCODER, useValue: writing.qr },
    { provide: SD_PRINT_SHEET_ADAPTER, useValue: writing.printer },
    { provide: SD_AI_CHAT_ADAPTER, useValue: writing.adapter },
    { provide: SD_CACHE_CONFIGURATION, useValue: setup['cache'] ?? {} },
    { provide: SD_STORAGE_CONFIGURATION, useValue: setup['storage'] ?? {} },
    SdGlobalErrorHandler,
    provideRouter([
      { path: 'tab/:name', component: TabPage },
      { path: 'order/:id', component: OrderPage },
      {
        path: 'forbidden',
        loadChildren: () => layoutModule.ForbiddenModule,
      },
      { path: 'lost', loadChildren: () => layoutModule.NotFoundModule },
      { path: 'home', loadChildren: () => layoutModule.HomeModule },
      {
        path: 'pattern',
        providers: [provideSdPatterns({ latencyMs: 0, storage: 'none' })],
        children: SD_PATTERN_ROUTES,
      },
      {
        path: '',
        providers: [
          provideSdGeneric({ adapters: [generic.adapter] } as never),
          ...generic.entities.map((entity) => provideSdGenericEntity(entity as never)),
        ],
        children: sdGenericRoutes(),
      },
      { path: '**', children: [] },
    ]),
    icons.provideSdIcon({
      defaultFontSet: 'material-icons-outlined',
      lucideIcons: [...icons.SD_DATA_TYPE_LUCIDE_ICONS, LucideCheck, LucideTrash2, LucideX],
    }),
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
  tell = (name, value) => demo.on(name, value);
  const viewport = app.injector.get(SdViewportService);
  const read = (value: unknown) => (typeof value === 'function' ? value() : value);
  Object.assign(window, {
    sd: {
      ...extensions,
      ...persistence,
      ...queryBar,
      ...queryBuilder,
      ...{ SD_BADGE_ICON_PRESET, SD_BADGE_TYPE_OPTIONS },
      translate: (key: string, params?: Record<string, string>) => injector.get(I18nService).t(key, params),
      /** A new service for signing in, and requests that carry its token. */
      signIn: () => {
        const own = createEnvironmentInjector(
          [SdKeycloakService, provideHttpClient(withInterceptors([SdKeycloakInterceptor]))],
          injector,
        );
        return {
          service: own.get(SdKeycloakService),
          get: (url: string) => firstValueFrom(own.get(HttpClient).get(url)),
        };
      },
      VI_MESSAGES: I18N_MESSAGES.vi,
      EN_MESSAGES: I18N_MESSAGES.en,
      JA_MESSAGES: I18N_MESSAGES.ja,
      KO_MESSAGES: I18N_MESSAGES.ko,
      ZH_MESSAGES: I18N_MESSAGES.zh,
      isSdTaskTerminal,
      ...{ adaptLegacySdCacheCallbacks, SD_CACHE_DEFAULT_MAX_MEMORY_ENTRIES },
      ...{ SD_VIEWPORT_DEFAULT_BREAKPOINTS, sdNormalizeViewportBreakpoints },
      ...{ createSdUnsavedChangesCloseGuard, sdSerializeDataValue },
      ...contracts,
      ...{ normalizePickerKeys, sdBuildAuditDiff, validateSdGenericSchema },
      generic: generic.set,
      SD_FORM_GENERIC_BREAKPOINTS: forms.SD_FORM_GENERIC_BREAKPOINTS,
      SD_PAPERS,
      ...{ sdLocalViewStore, sdViewQueryEquals, sdViewsFromSavedFilters },
      ...{ SD_PERMISSION_PUBLIC, SD_DATA_TYPE_ICON: icons.SD_DATA_TYPE_ICON },
      ...{ SD_DATA_TYPE_LABEL_KEY: icons.SD_DATA_TYPE_LABEL_KEY, sdDataTypeIcon: icons.sdDataTypeIcon },
      /** Services with a configuration of the scenario. The routes ask the guards. */
      permission: (configuration: unknown) => {
        const own = Injector.create({
          parent: injector,
          providers: [
            { provide: SD_PERMISSION_CONFIGURATION, useValue: configuration },
            SdPermissionService,
            SdPermissionGuard,
          ],
        });
        const guard = own.get(SdPermissionGuard);
        return Object.assign(own.get(SdPermissionService), {
          page: (data: object, url: string) => guard.canActivateChild({ data } as never, { url } as never),
        });
      },
      /** The permissions that the page itself uses. */
      pagePermission: (configuration: unknown) => {
        permissions = configuration;
        return app.injector.get(SdPermissionService);
      },
      /** The layout of the page, before its first component asks. */
      pageLayout(configuration: Record<string, unknown>) {
        const { contextRuntime: runtime, storageNamespace: namespace } = configuration;
        layout = { configuration, runtime, namespace };
      },
      /** What the page does with the layout from outside. */
      layoutService: () => {
        const service = app.injector.get(layoutModule.SdLayoutService);
        const storage = app.injector.get(layoutModule.SdLayoutStorageService);
        return {
          sidebar: (value: never) => service.sidebar.set(value),
          userInfo: (value: never) => service.userInfo.set(value),
          clear: () => storage.clear(),
          context: () => app.injector.get(layoutModule.SdLayoutContextService).getCurrentContext(),
        };
      },
      layout: {
        ...layoutModule,
        filter: (menus: never, allowed: string[]) => {
          const own = Injector.create({
            parent: injector,
            providers: [
              {
                provide: SdPermissionService,
                useValue: { hasPermission: (code: string) => allowed.includes(code) },
              },
              layoutModule.MenuPipe,
            ],
          });
          return own.get(layoutModule.MenuPipe).transform(menus);
        },
      },
      auth: (configuration: unknown) => {
        const own = Injector.create({
          parent: injector,
          providers: [
            { provide: SD_AUTH_CONFIGURATION, useValue: configuration },
            SdAuthService,
            SdAuthGuard,
            SdPortalGuard,
          ],
        });
        const service = own.get(SdAuthService);
        const guards = { auth: own.get(SdAuthGuard), portal: own.get(SdPortalGuard) };
        const ask = (name: 'auth' | 'portal') => (url: string) =>
          guards[name].canActivate({} as never, { url } as never);
        return {
          user: () => service.getAuthInfo?.(),
          auth: ask('auth'),
          portal: ask('portal'),
          signout: () => service.signout(),
          changePassword: () => service.changePassword(),
          onSignout: (listener: () => void) => service.signout$?.subscribe(listener),
        };
      },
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
      ref: () => demo.piece()?.held() ?? demo.ref(),
      form: () => demo.piece()?.form,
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
