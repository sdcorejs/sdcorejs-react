import { createContext, useContext, type ReactNode } from 'react';
import { SdDataState } from '../../../../../components/data-state/index.js';

/** Why a pattern screen cannot open. */
export interface SdPatternFailure {
  /** `unavailable`: the server gave no answer, or failed. */
  readonly kind: 'forbidden' | 'not-found' | 'unavailable';
  /** Tries again. Only when that can help. */
  readonly retry?: () => void;
}
export type SdPatternFailureRenderer = (failure: SdPatternFailure) => ReactNode;

export const FailureContext = createContext<SdPatternFailureRenderer | undefined>(undefined);

/** Takes the place of a screen that cannot open. The application can draw its own page. */
export function PatternFailure({ kind, retry }: SdPatternFailure) {
  const render = useContext(FailureContext);
  if (render) return render({ kind, retry });
  return (
    <SdDataState
      fullPage
      state={kind === 'unavailable' ? 'error' : kind}
      retryable={!!retry}
      onRetry={retry}
    />
  );
}
