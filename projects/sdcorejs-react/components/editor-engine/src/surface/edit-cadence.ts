/**
 * When the changes of an editor go to the application. Letters that an input method still composes stop the clock, and
 * the finished text takes their place.
 */
abstract class EditCadence {
  protected deadline: number | undefined;
  protected composing = false;
  #timer: ReturnType<typeof setTimeout> | undefined;

  constructor(
    protected readonly send: (value: string) => void,
    protected readonly wait: number,
  ) {}

  abstract push(value: string): void;
  protected abstract due(): void;

  protected stop() {
    clearTimeout(this.#timer);
    this.#timer = undefined;
  }
  protected schedule() {
    this.stop();
    if (this.deadline === undefined || this.composing) return;
    this.#timer = setTimeout(() => this.due(), Math.max(0, this.deadline - Date.now()));
  }
}

/** Sends the last text once there were no changes for a while. */
export class EditDebounce extends EditCadence {
  #value = '';

  push(value: string) {
    this.#value = value;
    if (!this.composing || this.deadline === undefined) this.deadline = Date.now() + this.wait;
    this.schedule();
  }
  compose(composing: boolean) {
    this.composing = composing;
    this.schedule();
  }
  /** The document is another one now. */
  cancel() {
    this.stop();
    this.deadline = undefined;
  }
  /** Sends what waits, without the rest of the pause. */
  flush() {
    if (this.deadline === undefined || this.composing) return;
    this.stop();
    this.due();
  }
  protected due() {
    this.deadline = undefined;
    this.send(this.#value);
  }
}

/** Sends the first text at once and then the last one of each span of time. */
export class EditThrottle extends EditCadence {
  #trailing: string | undefined;
  /** The text gets another format. A text of the old one is of no use any more. */
  #converting = false;

  push(value: string) {
    if (this.composing || this.#converting || this.deadline !== undefined) this.#trailing = value;
    else this.#open(value);
  }
  compose(composing: boolean) {
    this.composing = composing;
    if (composing) this.stop();
    else this.#goOn();
  }
  cancel() {
    this.stop();
    this.#converting = false;
    this.deadline = undefined;
    this.#trailing = undefined;
  }
  convert() {
    this.stop();
    this.#converting = true;
  }
  /** `value` is the text in the new format, when it is not the one that the application has. */
  converted(value: string | undefined) {
    this.#converting = false;
    this.#trailing = undefined;
    if (value !== undefined) this.push(value);
    if (this.deadline !== undefined) this.schedule();
  }
  protected override schedule() {
    if (!this.#converting) super.schedule();
  }
  protected due() {
    this.deadline = undefined;
    this.#goOn();
  }
  #goOn() {
    if (this.#converting) return;
    const value = this.#trailing;
    if (this.deadline !== undefined) this.schedule();
    else if (value !== undefined) {
      this.#trailing = undefined;
      this.#open(value);
    }
  }
  /** The application can replace the document in `send`, so the time starts before it. */
  #open(value: string) {
    this.deadline = Date.now() + this.wait;
    this.schedule();
    this.send(value);
  }
}
