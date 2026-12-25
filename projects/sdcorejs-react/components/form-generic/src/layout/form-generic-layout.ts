// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/layout/form-generic-layout), MIT.
import {
  SD_FORM_GENERIC_BREAKPOINTS,
  type SdFormGenericBreakpoint,
  type SdFormGenericBreakpoints,
} from '../configurations/form-generic-breakpoints.js';
import type { SdFormGenericLayout } from '../models/form-generic-field.model.js';

// The ONLY place that picks the breakpoint level, resolves span inheritance and packs rows.
// The renderer and the builder canvas both call it, so the same input and level always give the same rows.

export const SD_FORM_GENERIC_COLUMNS = 12;

/** Where a level takes its span from: its own value, desktop (tablet only), or the default. */
export type SdFormGenericSpanSource = 'own' | 'desktop' | 'default';

/** What packing rows needs to know. A group always takes a full row. */
export interface SdFormGenericLayoutElement {
  type?: string;
  layout?: SdFormGenericLayout;
}

export interface SdFormGenericLayoutCell<T> {
  element: T;
  span: number;
}

export type SdFormGenericLayoutRow<T> = SdFormGenericLayoutCell<T>[];

const clampSpan = (value: number): number =>
  Math.min(SD_FORM_GENERIC_COLUMNS, Math.max(1, Math.round(value)));
const isSpan = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

/** Put overrides over `SD_FORM_GENERIC_BREAKPOINTS`. Entries that are `undefined` are skipped. */
export const sdResolveBreakpoints = (
  override?: Partial<SdFormGenericBreakpoints> | null,
): SdFormGenericBreakpoints => {
  const resolved: SdFormGenericBreakpoints = { ...SD_FORM_GENERIC_BREAKPOINTS };
  if (isSpan(override?.tablet)) resolved.tablet = override.tablet;
  if (isSpan(override?.desktop)) resolved.desktop = override.desktop;
  return resolved;
};

/** The level for a form width. A width that is not measured yet (0, NaN) counts as desktop. */
export const sdResolveBreakpoint = (
  width: number,
  breakpoints: Partial<SdFormGenericBreakpoints> = SD_FORM_GENERIC_BREAKPOINTS,
): SdFormGenericBreakpoint => {
  if (!Number.isFinite(width) || width <= 0) return 'desktop';
  const { tablet, desktop } = sdResolveBreakpoints(breakpoints);
  if (width >= desktop) return 'desktop';
  return width >= tablet ? 'tablet' : 'mobile';
};

/** A forced level (such as `breakpoint`) wins over the measured one. */
export const sdEffectiveBreakpoint = (
  forced: SdFormGenericBreakpoint | null | undefined,
  width: number,
  breakpoints?: Partial<SdFormGenericBreakpoints>,
): SdFormGenericBreakpoint => forced ?? sdResolveBreakpoint(width, breakpoints);

/**
 * desktop = `span.desktop ?? 12`; tablet = `span.tablet ?? desktop`; mobile = `span.mobile ?? 12`; from 1 to 12.
 */
export const sdResolveSpan = (
  layout: SdFormGenericLayout | null | undefined,
  level: SdFormGenericBreakpoint,
): number => {
  const span = layout?.span;
  const desktop = isSpan(span?.desktop) ? clampSpan(span.desktop) : SD_FORM_GENERIC_COLUMNS;
  if (level === 'desktop') return desktop;
  if (level === 'tablet') return isSpan(span?.tablet) ? clampSpan(span.tablet) : desktop;
  return isSpan(span?.mobile) ? clampSpan(span.mobile) : SD_FORM_GENERIC_COLUMNS;
};

export const sdSpanSource = (
  layout: SdFormGenericLayout | null | undefined,
  level: SdFormGenericBreakpoint,
): SdFormGenericSpanSource => {
  if (isSpan(layout?.span?.[level])) return 'own';
  return level === 'tablet' ? 'desktop' : 'default';
};

/** Fill rows of 12 columns in order. `newRow` always starts a row and a group takes a full one. */
export const sdPackRows = <T extends SdFormGenericLayoutElement>(
  elements: readonly T[],
  level: SdFormGenericBreakpoint,
): SdFormGenericLayoutRow<T>[] => {
  const rows: SdFormGenericLayoutRow<T>[] = [];
  let current: SdFormGenericLayoutRow<T> = [];
  let used = 0;
  const flush = () => {
    if (current.length) rows.push(current);
    current = [];
    used = 0;
  };
  for (const element of elements) {
    if (element.type === 'group') {
      flush();
      rows.push([{ element, span: SD_FORM_GENERIC_COLUMNS }]);
      continue;
    }
    const span = sdResolveSpan(element.layout, level);
    if (element.layout?.newRow || used + span > SD_FORM_GENERIC_COLUMNS) flush();
    current.push({ element, span });
    used += span;
  }
  flush();
  return rows;
};

/**
 * A layout with the span of one level. `null` removes it, so the level inherits again. Never changes the input.
 */
export const sdWithSpan = (
  layout: SdFormGenericLayout | null | undefined,
  level: SdFormGenericBreakpoint,
  value: number | null,
): SdFormGenericLayout => {
  const next: SdFormGenericLayout = { ...layout };
  const span = { ...layout?.span };
  if (value === null) delete span[level];
  else span[level] = clampSpan(value);
  if (Object.keys(span).length) next.span = span;
  else delete next.span;
  return next;
};

export const sdWithNewRow = (
  layout: SdFormGenericLayout | null | undefined,
  newRow: boolean,
): SdFormGenericLayout => {
  const next: SdFormGenericLayout = { ...layout };
  if (newRow) next.newRow = true;
  else delete next.newRow;
  return next;
};
