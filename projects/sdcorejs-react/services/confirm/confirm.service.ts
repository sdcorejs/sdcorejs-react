import type { ReactNode } from 'react';
import { ValueChannel, type SdValueObserver } from '../subscription.js';
import type {
  ConfirmField,
  ConfirmRequest,
  SdConfirmActionsOption,
  SdConfirmDateOption,
  SdConfirmDatetimeOption,
  SdConfirmInputOption,
  SdConfirmOption,
  SdConfirmRadioOption,
  SdConfirmSelectOption,
} from './confirm.model.js';

/**
 * Ask a question and wait for the answer. Every promise settles. It rejects with `'CANCEL'` when the
 * user declines, closes the question or leaves the page. SdServicesProvider shows the questions.
 */
export class SdConfirmService {
  readonly #requests = new ValueChannel<readonly ConfirmRequest[]>([]);
  #next = 0;

  /** @internal Questions on screen, oldest first. */
  get requests(): SdValueObserver<readonly ConfirmRequest[]> {
    return this.#requests;
  }
  confirm = (message: ReactNode, option?: SdConfirmOption) => this.#ask<null>(message, option);
  withInput = (message?: ReactNode, option: SdConfirmInputOption = {}) =>
    this.#ask<string>(message, option, { kind: 'input', option });
  withRadio = <TValue = string, T extends object = object>(
    message: ReactNode,
    option: SdConfirmRadioOption<T>,
  ) => this.#ask<TValue>(message, option, { kind: 'radio', option });
  withSelect = <TValue = string | number | (string | number)[], T extends object = object>(
    message: ReactNode,
    option: SdConfirmSelectOption<T>,
  ) => this.#ask<TValue>(message, option, { kind: 'select', option });
  withDate = (message?: ReactNode, option: SdConfirmDateOption = {}) =>
    this.#ask<string | Date>(message, option, { kind: 'date', option });
  withDatetime = (message?: ReactNode, option: SdConfirmDatetimeOption = {}) =>
    this.#ask<string | Date>(message, option, { kind: 'datetime', option });
  /**
   * Ask to choose one of several actions. The answer is the `value` of that action. Put the safe action
   * first and the main action last.
   */
  withActions = <TValue extends string>(
    message: ReactNode,
    option: SdConfirmActionsOption<TValue>,
  ): Promise<TValue> =>
    // Without a button the user could not close the question.
    option.actions.length
      ? this.#ask<TValue>(message, option, undefined, option.actions)
      : Promise.reject(new Error('SdConfirmService.withActions needs at least one action.'));

  destroy() {
    for (const request of this.#requests.value) request.cancel();
    this.#requests.complete();
  }

  #ask<T>(
    message: ReactNode,
    option: SdConfirmOption = {},
    field?: ConfirmField,
    actions?: ConfirmRequest['actions'],
  ): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      // The reason is a string, as in Angular.

      if (this.#requests.closed) return reject('CANCEL');
      this.#next += 1;
      const settle =
        <A extends unknown[]>(run: (...args: A) => void) =>
        (...args: A) => {
          this.#requests.next(this.#requests.value.filter((other) => other !== request));
          run(...args);
        };
      const request: ConfirmRequest = {
        id: this.#next,
        message,
        option,
        field,
        actions,
        accept: settle((value: unknown) => resolve(value as T)),

        cancel: settle(() => reject('CANCEL')),

        fail: settle(reject),
      };
      this.#requests.next([...this.#requests.value, request]);
    });
  }
}
