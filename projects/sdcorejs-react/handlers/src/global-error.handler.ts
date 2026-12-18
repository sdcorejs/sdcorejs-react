import { useEffect, useMemo } from 'react';
import { useSdI18n } from '../../core/index.js';
import { VI_MESSAGES, type SdI18n } from '../../i18n/index.js';

/** A file of the previous build is gone after a deployment. Browsers and bundlers word it differently. */
const outdated = [
  'loading chunk',
  'importing a module script failed',
  'failed to fetch dynamically imported module',
  'error loading dynamically imported module',
  'missing source map',
];

function messageOf(error: unknown): string {
  if (typeof error === 'string') return error.toLowerCase();
  if (typeof error !== 'object' || error === null) return '';
  if ('message' in error && error.message) return String(error.message).toLowerCase();
  return 'rejection' in error ? messageOf(error.rejection) : '';
}

/**
 * Last stop for errors nobody handled. An error from an outdated build asks the user to reload the page.
 * Every other error is written to the console.
 */
export class SdGlobalErrorHandler {
  readonly #t: SdI18n['t'];
  #reloading = false;

  /** Pass a translator for other languages than Vietnamese. */
  constructor(t: SdI18n['t'] = (key) => VI_MESSAGES[key]) {
    this.#t = t;
  }

  /** Fits `onUncaughtError` and `onCaughtError` of `createRoot`. */
  handleError = (error: unknown): void => {
    const message = messageOf(error);
    if (!outdated.some((part) => message.includes(part))) {
      console.error('Application error:', error);
      return;
    }
    if (typeof window === 'undefined' || this.#reloading) return;
    const question = [
      this.#t('core.handler.global-error.update-title'),
      this.#t('core.handler.global-error.update-body'),
    ].join('\n\n');
    if (!window.confirm(question)) return;
    this.#reloading = true;
    window.location.reload();
  };

  /** Handle the uncaught errors and rejected promises of the page. Returns the function that stops it. */
  listen = (): (() => void) => {
    if (typeof window === 'undefined') return () => {};
    const failed = (event: ErrorEvent) => {
      // Without an error object there is nothing to inspect, as for a script of another origin.
      if (event.error == null) return;
      // The handler writes the error itself.
      event.preventDefault();
      this.handleError(event.error);
    };
    const rejected = (event: PromiseRejectionEvent) => {
      event.preventDefault();
      this.handleError(event.reason);
    };
    window.addEventListener('error', failed);
    window.addEventListener('unhandledrejection', rejected);
    return () => {
      window.removeEventListener('error', failed);
      window.removeEventListener('unhandledrejection', rejected);
    };
  };
}

/**
 * Handle uncaught errors of the page in the current language. Call it once, inside SdCoreProvider.
 * React reports an error without a boundary to the page, so it arrives here as well.
 */
export function useSdGlobalErrorHandler(): SdGlobalErrorHandler {
  const { t } = useSdI18n();
  const handler = useMemo(() => new SdGlobalErrorHandler(t), [t]);
  useEffect(() => handler.listen(), [handler]);
  return handler;
}
