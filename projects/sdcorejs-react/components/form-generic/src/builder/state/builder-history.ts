// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/components/form-builder/state/builder-history), MIT.
import type { BuilderDocument } from './builder-document.js';

export interface HistoryRecordOptions {
  /**
   * Joins changes with the same key, such as typing a label, into one undo step, as long as they follow within
   * `coalesceMs` and nothing else comes between.
   */
  readonly coalesceKey?: string | null;
  /** The time in ms. Tests can set it. */
  readonly now?: number;
}

/**
 * The undo and redo steps of one builder. It keeps the documents themselves, which share their parts, up to a limit.
 */
export class BuilderHistory {
  #past: BuilderDocument[] = [];
  #future: BuilderDocument[] = [];
  #lastKey: string | null = null;
  #lastTime = 0;

  constructor(
    readonly limit = 100,
    readonly coalesceMs = 1200,
  ) {}

  get canUndo(): boolean {
    return this.#past.length > 0;
  }

  get canRedo(): boolean {
    return this.#future.length > 0;
  }

  get size(): { past: number; future: number } {
    return { past: this.#past.length, future: this.#future.length };
  }

  /** Remembers the document before a change. Returns true for a new step. */
  record(before: BuilderDocument, options: HistoryRecordOptions = {}): boolean {
    const now = options.now ?? Date.now();
    const key = options.coalesceKey ?? null;
    const coalesce =
      key !== null &&
      key === this.#lastKey &&
      now - this.#lastTime <= this.coalesceMs &&
      this.#past.length > 0;
    this.#future = [];
    this.#lastTime = now;
    if (coalesce) return false;
    this.#lastKey = key;
    this.#past.push(before);
    if (this.#past.length > this.limit) this.#past.splice(0, this.#past.length - this.limit);
    return true;
  }

  /** Ends the joining of changes, for example when a field loses the focus. */
  seal(): void {
    this.#lastKey = null;
  }

  undo(current: BuilderDocument): BuilderDocument | null {
    const previous = this.#past.pop();
    if (!previous) return null;
    this.#future.push(current);
    this.seal();
    return previous;
  }

  redo(current: BuilderDocument): BuilderDocument | null {
    const next = this.#future.pop();
    if (!next) return null;
    this.#past.push(current);
    this.seal();
    return next;
  }

  clear(): void {
    this.#past = [];
    this.#future = [];
    this.seal();
  }
}
