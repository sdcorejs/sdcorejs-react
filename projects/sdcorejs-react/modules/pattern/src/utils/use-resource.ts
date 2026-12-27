import { useEffect, useLayoutEffect, useRef, useState } from 'react';

export interface Resource<T> {
  readonly state: 'loading' | 'error' | 'ready';
  /** The last answer for this key. It stays while `reload` reads again. */
  readonly value: T | undefined;
  readonly error: unknown;
  readonly reload: () => void;
  /** Takes the place of the answer, for example the record a save returned. */
  readonly set: (value: T) => void;
}

interface Answer<T> {
  readonly key: string;
  readonly attempt: number;
  readonly value?: T;
  readonly error?: unknown;
  readonly failed?: boolean;
}

/** Reads something when a screen opens and when `key` changes. A null key reads nothing yet. */
export function useResource<T>(key: string | null, load: (signal: AbortSignal) => Promise<T>): Resource<T> {
  const [attempt, setAttempt] = useState(0);
  const [answer, setAnswer] = useState<Answer<T>>();
  const latest = useRef(load);
  useLayoutEffect(() => {
    latest.current = load;
  });
  useEffect(() => {
    if (key === null) return;
    const controller = new AbortController();
    const { signal } = controller;
    async function read(key: string) {
      try {
        const value = await latest.current(signal);
        if (!signal.aborted) setAnswer({ key, attempt, value });
      } catch (error) {
        // The old value goes with the failure: a card shows what it knows, or that it could not read it.
        if (!signal.aborted) setAnswer({ key, attempt, error, failed: true });
      }
    }
    void read(key);
    return () => controller.abort();
  }, [key, attempt]);

  const own = answer?.key === key ? answer : undefined;
  const current = own?.attempt === attempt;
  const [actions] = useState(() => ({ reload: () => setAttempt((old) => old + 1) }));
  return {
    state: !current ? 'loading' : own.failed ? 'error' : 'ready',
    value: own?.value,
    error: current ? own.error : undefined,
    reload: actions.reload,
    set: (value) => key !== null && setAnswer({ key, attempt, value }),
  };
}
