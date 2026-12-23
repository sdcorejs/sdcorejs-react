// Adapted from SDCoreJS Angular v19 at 085d4788d (components/table/src/models/table-aggregate.model.ts), MIT.
import type { ReactNode } from 'react';
import type { SdTableColumnNormal } from './table.types.js';

/** Number columns take every operation, date and datetime columns COUNT, MIN and MAX, other columns COUNT. */
export type SdTableAggregateOperation = 'SUM' | 'AVERAGE' | 'COUNT' | 'MIN' | 'MAX';
/** What a calculation returns, at once. A missing result shows as `--`. */
export type SdTableAggregateResult = string | number | boolean | Date | null | undefined;
/** The row group of a subtotal. */
export interface SdTableAggregateGroup {
  readonly key: string;
  /** The values of `group.fields`. */
  readonly values: Readonly<Record<string, unknown>>;
}
export interface SdTableAggregateContext<T = unknown> {
  readonly column: SdTableColumnNormal<T>;
  /** The total of the table, the subtotal of a row group, or of the rows below a tree row. */
  readonly kind: 'total' | 'group' | 'tree';
  readonly scope: 'page' | 'filtered';
  /** Only for a group subtotal. */
  readonly group?: SdTableAggregateGroup;
  /** The row a tree subtotal belongs to. It is not one of the items. */
  readonly parent?: T;
  /** False when rows of the scope are not known: a filtered scope on a server table, or lazy children not read yet. */
  readonly isComplete: boolean;
}
export interface SdTableAggregateTemplateContext<
  T = unknown,
  R = SdTableAggregateResult,
> extends SdTableAggregateContext<T> {
  /** The known rows of the scope. Do not change them. */
  readonly items: readonly T[];
  /** Undefined without `calculate`, and for an operation over incomplete rows. */
  readonly value: R | undefined;
}
/** Calculates from the raw rows. It runs while the table renders, so it returns at once and changes nothing. */
export type SdTableAggregateCallback<
  T = unknown,
  R extends SdTableAggregateResult = SdTableAggregateResult,
> = (items: readonly T[], context: SdTableAggregateContext<T>) => R;
export interface SdTableAggregateDefinition<
  T = unknown,
  O extends SdTableAggregateOperation = SdTableAggregateOperation,
> {
  /**
   * COUNT counts the rows with a value: not null, blank text, an empty list or an invalid number or date. The other
   * operations skip those rows. Without a value SUM and COUNT are 0, the others are empty.
   */
  calculate?: O | SdTableAggregateCallback<T>;
  /** Renders the result. Replaces Angular's aggregate TemplateRef. */
  templateRef?: (context: SdTableAggregateTemplateContext<T>) => ReactNode;
}
/** An operation, a calculation, or an object with `calculate`, `templateRef` or both. */
export type SdTableColumnAggregate<
  T = unknown,
  O extends SdTableAggregateOperation = SdTableAggregateOperation,
> =
  | O
  | SdTableAggregateCallback<T>
  | (SdTableAggregateDefinition<T, O> &
      (
        | Required<Pick<SdTableAggregateDefinition<T, O>, 'templateRef'>>
        | Required<Pick<SdTableAggregateDefinition<T, O>, 'calculate'>>
      ));

/** The total row shows by itself when a visible column has an `aggregate`. */
export interface SdTableOptionAggregate {
  /** `page` (default) takes the rows of this page. `filtered` takes every row that passes the filter: local tables only. */
  scope?: 'page' | 'filtered';
  /** Adds a subtotal below each open row group. */
  group?: boolean;
  tree?: {
    /**
     * The rows of a tree that count: `leaves` (default), the `roots`, or `all`. A subtotal takes the same rows below its
     * parent: with `roots` the direct children.
     */
    items?: 'roots' | 'leaves' | 'all';
    /** Adds a subtotal below the children of each open row. */
    subtotal?: boolean;
  };
}
