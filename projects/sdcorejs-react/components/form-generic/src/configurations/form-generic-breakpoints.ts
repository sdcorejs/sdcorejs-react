// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/configurations/form-generic-breakpoints), MIT.
/** The layout level of a form, chosen by the width of the form and not of the screen. */
export type SdFormGenericBreakpoint = 'mobile' | 'tablet' | 'desktop';

/** The widths (px, of the form) where the tablet and desktop levels start. */
export interface SdFormGenericBreakpoints {
  tablet: number;
  desktop: number;
}

/**
 * The defaults: mobile below 600px, tablet from 600px, desktop from 1024px. The portal can override parts of
 * them in the configuration.
 */
export const SD_FORM_GENERIC_BREAKPOINTS = Object.freeze({ tablet: 600, desktop: 1024 } as const);
