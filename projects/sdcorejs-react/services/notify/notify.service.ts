import type { ReactNode } from 'react';
import { ValueChannel, type SdValueObserver } from '../subscription.js';
import type { SdNotifyOption, SdToastData, SdToastType } from './notify.model.js';

const limit = 5;
/** Failed requests often arrive together. Wait this long and show them as one message. */
const collectMs = 500;

interface Waiting {
  readonly messages: ReactNode[];
  timer?: ReturnType<typeof setTimeout>;
}

/** Short messages in the corner of the page. SdServicesProvider shows them. */
export class SdNotifyService {
  readonly #toasts = new ValueChannel<readonly SdToastData[]>([]);
  readonly #waiting = new Map<SdToastType, Waiting>();
  #next = 0;

  /** Messages on screen, newest first. */
  get toasts(): SdValueObserver<readonly SdToastData[]> {
    return this.#toasts;
  }
  success = (message: ReactNode, option?: SdNotifyOption): void =>
    void this.#show('success', message, 3000, option);
  info = (message: ReactNode, option?: SdNotifyOption): void =>
    void this.#show('info', message, 3000, option);
  /** Warnings within half a second become one message. The options of the last call apply. */
  warning = (message: ReactNode | readonly ReactNode[], option?: SdNotifyOption) =>
    this.#collect('warning', message, option);
  /** Errors within half a second become one message. The options of the last call apply. */
  error = (message: ReactNode | readonly ReactNode[], option?: SdNotifyOption) =>
    this.#collect('error', message, option);

  /** Show one message at once, without collecting it. Returns the function that removes it. */
  show = (type: SdToastType, message: ReactNode, option?: SdNotifyOption): (() => void) => {
    const id = this.#show(type, message, type === 'warning' || type === 'error' ? 5000 : 3000, option);
    return () => this.remove(id);
  };

  remove(id: string) {
    this.#keep((toast) => toast.id !== id);
  }
  /** Remove every message, including warnings and errors that are still being collected. */
  clearAll() {
    for (const type of [...this.#waiting.keys()]) this.#forget(type);
    this.#keep(() => false);
  }
  clearByType(type: SdToastType) {
    this.#forget(type);
    this.#keep((toast) => toast.type !== type);
  }
  destroy() {
    this.clearAll();
    this.#toasts.complete();
  }

  #keep(test: (toast: SdToastData) => boolean) {
    const { value } = this.#toasts;
    const next = value.filter(test);
    if (next.length !== value.length) this.#toasts.next(next);
  }
  #forget(type: SdToastType) {
    clearTimeout(this.#waiting.get(type)?.timer);
    this.#waiting.delete(type);
  }
  #show(type: SdToastType, message: ReactNode, duration: number, option?: SdNotifyOption) {
    this.#next += 1;
    const id = String(this.#next);
    const toast = {
      ...option,
      id,
      type,
      message,
      duration: option?.duration ?? duration,
    };
    this.#toasts.next([toast, ...this.#toasts.value].slice(0, limit));
    return id;
  }
  #collect(type: SdToastType, message: ReactNode | readonly ReactNode[], option?: SdNotifyOption) {
    if (this.#toasts.closed) return;
    const waiting = this.#waiting.get(type) ?? { messages: [] };
    this.#waiting.set(type, waiting);
    waiting.messages.push(...(Array.isArray(message) ? (message as readonly ReactNode[]) : [message]));
    clearTimeout(waiting.timer);
    waiting.timer = setTimeout(() => {
      this.#waiting.delete(type);
      const messages = [...new Set(waiting.messages)];
      if (messages.length) this.#show(type, messages.length > 1 ? messages : messages[0], 5000, option);
    }, collectMs);
  }
}
