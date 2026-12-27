import { useCallback, useState } from 'react';

/**
 * Tells a new document of the application from a text that the editor gave out itself. The own text can come back late,
 * when the user has already typed on, and must not replace the newer one. `source` is another object for each new
 * document, also when it has the same text as an earlier one.
 */
export function useSource(value: string) {
  const [state, set] = useState({
    value,
    emitted: undefined as string | undefined,
    source: { content: value },
  });
  if (state.value !== value)
    set(
      value === state.emitted
        ? { ...state, value }
        : { value, emitted: undefined, source: { content: value } },
    );
  const emitted = useCallback((text: string) => set((last) => ({ ...last, emitted: text })), []);
  return [state.source, emitted] as const;
}
