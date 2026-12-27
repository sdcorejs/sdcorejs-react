import { createContext, useContext, useMemo } from 'react';
import { useNavigation, type SdNavigateOptions } from '../../../../../core/navigation.js';
import { patternHref } from './pattern-address.js';

/** The address that the pattern screens are below. */
export const BasePathContext = createContext('');

export interface PatternRouter {
  /** The open address, with its query. A screen that reads the query draws again when it changes. */
  readonly url: string;
  /** Address of a pattern screen, for `SdHref`, `backLink` and `go`. */
  readonly href: (
    segments: readonly string[],
    query?: Readonly<Record<string, string | number | null | undefined>>,
  ) => string;
  /** Opens an address. Unsaved changes are asked about first. */
  readonly go: (url: string, options?: SdNavigateOptions) => void;
}

const load = (url: string, options?: SdNavigateOptions) =>
  options?.replace ? window.location.replace(url) : window.location.assign(url);

/**
 * Addresses of the pattern screens, and how to open them with the router of the application. `href` and `go` stay the same
 * when the address changes.
 */
export function usePatternRouter(): PatternRouter {
  const basePath = useContext(BasePathContext);
  const { url, navigate } = useNavigation();
  const actions = useMemo<Pick<PatternRouter, 'href' | 'go'>>(
    () => ({
      href: (segments, query) => patternHref(basePath, segments, query),
      // Without a router the browser loads the page.
      go: navigate ?? load,
    }),
    [basePath, navigate],
  );
  return { url, ...actions };
}
