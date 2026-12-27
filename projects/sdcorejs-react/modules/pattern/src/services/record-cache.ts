/** Keeps the records of a relation by ID: many cells and fields share one request. */
export class RecordCache<T> {
  readonly #records = new Map<string, Promise<T>>();
  readonly #load: (id: string) => Promise<T>;

  constructor(load: (id: string) => Promise<T>) {
    this.#load = load;
  }

  get(id: string): Promise<T> {
    let record = this.#records.get(id);
    if (!record) {
      record = this.#load(id);
      this.#records.set(id, record);
      // A failed request is not kept: the next one asks again.
      record.catch(() => this.#records.delete(id));
    }
    return record;
  }

  /** The record changed. */
  delete(id: string): void {
    this.#records.delete(id);
  }
}
