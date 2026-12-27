// Adapted from SDCoreJS Angular v19 at 085d4788d (components/print-sheet/src/print-sheet.component), MIT.
import type { SdPrintSheetAdapter } from './print-sheet.adapter.js';
import {
  SdPrintIsolation,
  sdAttachPrintSheet,
  sdDetachPrintSheet,
  type SdPrintSheetEntry,
} from './print-sheet.registry.js';

/** `Promise.withResolvers`, which not every supported browser has. */
function deferred() {
  let resolve!: () => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<void>((done, failed) => {
    resolve = done;
    reject = failed;
  });
  return { promise, resolve, reject };
}
const removed = () => new Error('[SdPrintSheet] The sheet was removed before it printed.');

type SessionState = 'pending' | 'active' | 'inactive';

/** The sheet on its page: only the first one of a page prints, and its style isolates it. */
export class PrintSession {
  #state: SessionState = 'pending';
  readonly #listeners = new Set<() => void>();
  #entry: SdPrintSheetEntry | null = null;
  #isolation: SdPrintIsolation | null = null;
  #css = '';
  #ready = true;
  #waiting: ReturnType<typeof deferred> | null = null;
  #printing = false;
  #job: Promise<void> | null = null;
  #cancel: ((error: Error) => void) | null = null;

  readonly state = () => this.#state;
  readonly subscribe = (listener: () => void) => {
    this.#listeners.add(listener);
    return () => void this.#listeners.delete(listener);
  };
  #set(state: SessionState) {
    this.#state = state;
    for (const listener of this.#listeners) listener();
  }

  attach(host: HTMLElement): () => void {
    const { ownerDocument: document } = host;
    const view = document.defaultView;
    // Ctrl+P is not taken over. Right before the browser prints the marks are renewed, because the sheet may have
    // moved, and a sheet that is not shown lets the browser print the page as usual.
    const beforePrint = () => {
      const isolation = this.#isolation!;
      const shown = this.#printing || isolation.hostIsShown();
      isolation.setEnabled(shown);
      if (shown) isolation.mark();
      else isolation.unmark();
    };
    const entry: SdPrintSheetEntry = {
      activate: () => {
        this.#isolation = new SdPrintIsolation(document, host);
        this.#isolation.setCss(this.#css);
        this.#isolation.mark();
        view?.addEventListener('beforeprint', beforePrint);
        this.#set('active');
      },
    };
    this.#entry = entry;
    if (sdAttachPrintSheet(document, entry)) entry.activate();
    else {
      this.#set('inactive');
      console.warn(
        '[SdPrintSheet] Another sheet is already on this page. Only the first one can print until it is removed.',
      );
    }
    return () => {
      this.#entry = null;
      this.#waiting?.reject(removed());
      this.#waiting = null;
      this.#cancel?.(removed());
      view?.removeEventListener('beforeprint', beforePrint);
      this.#isolation?.dispose();
      this.#isolation = null;
      this.#set('pending');
      sdDetachPrintSheet(document, entry);
    };
  }
  setCss(css: string) {
    this.#css = css;
    this.#isolation?.setCss(css);
  }
  setReady(ready: boolean) {
    this.#ready = ready;
    if (!ready) return;
    this.#waiting?.resolve();
    this.#waiting = null;
  }
  /** Calls during an open dialog share its promise. */
  print(adapter: () => SdPrintSheetAdapter, before: () => void): Promise<void> {
    this.#job ??= this.#print(adapter, before).finally(() => (this.#job = null));
    return this.#job;
  }
  async #print(adapter: () => SdPrintSheetAdapter, before: () => void) {
    if (!this.#entry) throw removed();
    if (this.#state !== 'active')
      throw new Error('[SdPrintSheet] Another sheet is active on this page. Only the active one prints.');
    if (!this.#ready) {
      this.#waiting ??= deferred();
      await this.#waiting.promise;
    }
    const printer = adapter();
    this.#printing = true;
    this.#isolation?.setEnabled(true);
    this.#isolation?.mark();
    before();
    const closed = deferred();
    this.#cancel = closed.reject;
    const off = printer.onAfterPrint(closed.resolve);
    try {
      printer.print();
      await closed.promise;
    } finally {
      off();
      this.#cancel = null;
      this.#printing = false;
    }
  }
}
