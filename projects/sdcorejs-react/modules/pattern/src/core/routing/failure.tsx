import { createContext, useContext, type ReactNode } from 'react';
import { SdDataState } from '../../../../../components/data-state/index.js';
import { PATTERN_CATALOG } from '../pattern-shell/catalog/pattern-catalog.js';
import { patternSegments } from './pattern-address.js';
import { BasePathContext, usePatternRouter } from './pattern-router.js';

/** Why a pattern screen cannot open. */
export interface SdPatternFailure {
  /** `unavailable`: the server gave no answer, or failed. */
  readonly kind: 'forbidden' | 'not-found' | 'unavailable';
  /** Tries again. Only when that can help. */
  readonly retry?: () => void;
  /** Leads to the list of the feature, or to the first page when there is no such feature. */
  readonly back?: () => void;
}
export type SdPatternFailureRenderer = (failure: SdPatternFailure) => ReactNode;

export const FailureContext = createContext<SdPatternFailureRenderer | undefined>(undefined);

/** Takes the place of a screen that cannot open. The application can draw its own page. */
export function PatternFailure({ kind, retry }: Pick<SdPatternFailure, 'kind' | 'retry'>) {
  const render = useContext(FailureContext);
  const basePath = useContext(BasePathContext);
  const { url, href, go } = usePatternRouter();
  const [feature, ...rest] = patternSegments(url, basePath) ?? [];
  // The list itself cannot open, so the way out is the first page.
  const list = feature && rest.length > 0 && PATTERN_CATALOG.some(({ key }) => key === feature);
  const back = () => go(href(list ? [feature] : []));
  if (render) return render({ kind, retry, back });
  return (
    <SdDataState
      fullPage
      state={kind === 'unavailable' ? 'error' : kind}
      retryable={!!retry}
      onRetry={retry}
      actionLabel={list ? 'Về danh sách' : 'Về trang đầu'}
      onAction={back}
    />
  );
}
