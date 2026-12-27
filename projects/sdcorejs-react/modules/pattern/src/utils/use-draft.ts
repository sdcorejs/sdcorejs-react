import { useCallback, useState } from 'react';
import { flushSync } from 'react-dom';

/** The values of a form. */
export interface Draft<T> {
  readonly value: T;
  /** Some field differs from the saved values. Typed back to what it was counts as no change. */
  readonly dirty: boolean;
  /** Changes some fields. A function gets the values at that moment, for a change after waiting. */
  readonly patch: (change: Partial<T> | ((value: T) => Partial<T>)) => void;
  /** Starts again from these values. */
  readonly reset: (value: T) => void;
  /**
   * The server has these values now. What the user typed meanwhile stays and counts as a change. It takes effect at once,
   * so leaving the page right after asks nothing. Call it outside rendering.
   */
  readonly saved: (value: T) => void;
}

/** Holds the values of a form and compares them with the saved ones, as `compare` reads them. */
export function useDraft<T extends object>(
  initial: T | (() => T),
  compare: (value: T) => unknown = (value) => value,
): Draft<T> {
  const [base, setBase] = useState(initial);
  const [value, setValue] = useState(base);
  const patch = useCallback<Draft<T>['patch']>(
    (change) => setValue((old) => ({ ...old, ...(typeof change === 'function' ? change(old) : change) })),
    [],
  );
  const saved = useCallback((next: T) => flushSync(() => setBase(next)), []);
  const reset = useCallback((next: T) => {
    setBase(next);
    setValue(next);
  }, []);
  const dirty = JSON.stringify(compare(value)) !== JSON.stringify(compare(base));
  return { value, dirty, patch, reset, saved };
}
