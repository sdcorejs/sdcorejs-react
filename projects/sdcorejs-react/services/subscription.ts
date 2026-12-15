/** Synchronous observer. A new listener receives the current snapshot immediately. */
export interface SdValueObserver<T> {
  readonly value: T;
  readonly closed: boolean;
  subscribe(listener: (value: T) => void): () => void;
}

/** Internal, with a read-only public surface on cache and storage handles. */
export class ValueChannel<T> implements SdValueObserver<T> {
  #listeners = new Set<(value: T) => void>();
  #closed = false;
  #value: T;
  constructor(initial: T) {
    this.#value = initial;
  }
  get closed() {
    return this.#closed;
  }
  get value() {
    return this.#value;
  }
  subscribe(listener: (value: T) => void) {
    if (this.#closed) return () => {};
    const relay = (value: T) => listener(value);
    this.#listeners.add(relay);
    try {
      listener(this.#value);
    } catch (error) {
      this.#listeners.delete(relay);
      throw error;
    }
    return () => {
      this.#listeners.delete(relay);
    };
  }
  next(value: T) {
    if (this.#closed) return;
    this.#value = value;
    for (const listener of [...this.#listeners]) if (this.#listeners.has(listener)) listener(value);
  }
  complete() {
    this.#closed = true;
    this.#listeners.clear();
  }
}
