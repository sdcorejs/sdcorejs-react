export interface SdViewportBreakpoints {
  mobile: number;
  tablet: number;
  desktop: number;
}
export type SdViewportBreakpoint = keyof SdViewportBreakpoints;

/** The part of `window` the service reads. */
export interface SdViewport {
  innerWidth: number;
  innerHeight?: number;
  addEventListener(type: 'resize', listener: () => void): void;
  removeEventListener(type: 'resize', listener: () => void): void;
}
export interface ISdViewportConfiguration {
  /** Smallest width of each breakpoint. Values that do not increase fall back to the defaults. */
  readonly breakpoints?: Readonly<SdViewportBreakpoints>;
  /** Defaults to the window of the provider document. */
  readonly viewport?: SdViewport | null;
}
/** One reading. Without a window it describes a very large desktop. */
export interface SdViewportSnapshot {
  readonly width: number;
  readonly height: number;
  readonly currentBreakpoint: SdViewportBreakpoint;
  readonly isMobile: boolean;
  readonly isTablet: boolean;
  readonly isDesktop: boolean;
}

export const SD_VIEWPORT_DEFAULT_BREAKPOINTS: Readonly<SdViewportBreakpoints> = Object.freeze({
  mobile: 0,
  tablet: 768,
  desktop: 1024,
});

/** Round the breakpoints down. Missing, negative or unordered values return the defaults. */
export function sdNormalizeViewportBreakpoints(
  value: Readonly<SdViewportBreakpoints>,
): Readonly<SdViewportBreakpoints> {
  const [mobile, tablet, desktop] = [value.mobile, value.tablet, value.desktop].map((width) =>
    Number.isFinite(width) && width >= 0 ? Math.floor(width) : NaN,
  ) as [number, number, number];
  // A comparison with NaN is false.
  return mobile < tablet && tablet < desktop
    ? Object.freeze({ mobile, tablet, desktop })
    : SD_VIEWPORT_DEFAULT_BREAKPOINTS;
}
