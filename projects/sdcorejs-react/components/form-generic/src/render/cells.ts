// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/components/form-render/form-render.component), MIT.
import type { SdFormGenericBreakpoint } from '../configurations/form-generic-breakpoints.js';
import { sdPackRows, type SdFormGenericLayoutRow } from '../layout/form-generic-layout.js';
import type { SdFormGenericButton, SdFormGenericStatic } from '../models/form-generic-element.model.js';
import type { SdFormGenericField, SdFormGenericLayout } from '../models/form-generic-field.model.js';
import {
  SD_FORM_GENERIC_RESERVED_KEYS,
  sdIsButton,
  sdIsField,
  sdIsGroup,
  sdIsStatic,
  sdNonFieldIssues,
} from '../models/form-generic-schema.js';
import type {
  SdFormGenericGroup,
  SdFormGenericPageElement,
  SdFormGenericSchema,
} from '../models/form-generic-schema.model.js';
import { sdIsValidPattern } from '../presets/form-generic-presets.js';
import { sdButtonIntent, type SdFormGenericButtonIntent } from '../rules/form-generic-button.js';
import {
  sdElementState,
  sdNonFieldVisible,
  type SdFormGenericElementState,
  type SdFormGenericFieldTypes,
  type SdFormGenericRuleTarget,
  type SdFormGenericScope,
} from '../rules/form-generic-filter.js';
import { sdFormGenericImageSrc, sdFormGenericLinkHref } from '../rules/form-generic-url.js';

interface Node {
  id: string;
  type: string;
  layout?: SdFormGenericLayout;
}
interface FieldNode extends Node {
  kind: 'field';
  field: SdFormGenericField;
  state: SdFormGenericElementState;
}
interface StaticNode extends Node {
  kind: 'static';
  element: SdFormGenericStatic;
}
interface ButtonNode extends Node {
  kind: 'button';
  element: SdFormGenericButton;
  intent: SdFormGenericButtonIntent;
  disabled: boolean;
}
type LeafNode = FieldNode | StaticNode | ButtonNode;
interface GroupNode extends Node {
  kind: 'group';
  group: SdFormGenericGroup;
  children: LeafCell[];
}

/** A place in the grid of 12 columns. */
interface Place {
  row: number;
  column: string;
}
export type FieldCell = FieldNode & Place;
export type ButtonCell = ButtonNode & Place;
export type LeafCell = LeafNode & Place;
export type Cell = LeafCell | (GroupNode & Place);

export interface CellContext {
  scope: SdFormGenericScope;
  fieldTypes: SdFormGenericFieldTypes;
  /** Undefined for the zone of the machine. */
  timeZone: string | undefined;
  viewed: boolean;
  /** The only fields to show, or null for all of them. */
  keys: ReadonlySet<string> | null;
  level: SdFormGenericBreakpoint;
}

const stateOf = (target: SdFormGenericRuleTarget, { scope, fieldTypes, timeZone }: CellContext) =>
  sdElementState(target, scope, fieldTypes, timeZone);

/**
 * Rows of the layout as cells with a row and a column. The cells stay siblings in the document, so a field that moves to
 * another row keeps its focus and what was typed in it.
 */
const place = <T extends object>(rows: SdFormGenericLayoutRow<T>[]): (T & Place)[] =>
  rows.flatMap((row, index) => {
    let start = 1;
    return row.map(({ element, span }) => {
      const column = `${start} / span ${span}`;
      start += span;
      return { ...element, row: index + 1, column };
    });
  });

/** Problems that leave an element out. A heading with a wrong level still shows. */
const issuesOf = (element: SdFormGenericStatic | SdFormGenericButton) =>
  sdNonFieldIssues(element).filter((code) => code !== 'heading-level-invalid');

const reserved = (field: SdFormGenericField) => !!field.key && SD_FORM_GENERIC_RESERVED_KEYS.has(field.key);

function leaf(element: unknown, context: CellContext): LeafNode[] {
  if (sdIsStatic(element) || sdIsButton(element)) {
    const intent = sdIsButton(element) ? sdButtonIntent(element) : undefined;
    if (intent === null || issuesOf(element).length) return [];
    const state = stateOf(element, context);
    if (!sdNonFieldVisible(element, state, context)) return [];
    const { id, type, layout } = element;
    return intent && sdIsButton(element)
      ? [{ kind: 'button', id, type, layout, element, intent, disabled: state.disabled }]
      : [{ kind: 'static', id, type, layout, element: element as SdFormGenericStatic }];
  }
  if (!sdIsField(element) || reserved(element)) return [];
  if (context.keys && !(element.key && context.keys.has(element.key))) return [];
  const state = stateOf(element, context);
  const { id, type, layout } = element;
  return state.visible ? [{ kind: 'field', id, type, layout, field: element, state }] : [];
}

/** What a page shows, with the place of everything. */
export function cellsOf(elements: readonly SdFormGenericPageElement[], context: CellContext): Cell[] {
  const nodes = elements.flatMap((element): (LeafNode | GroupNode)[] => {
    if (!sdIsGroup(element)) return leaf(element, context);
    if (!stateOf(element, context).visible) return [];
    const children = (element.elements ?? []).flatMap((child) => leaf(child, context));
    return children.length
      ? [
          {
            kind: 'group',
            id: element.id,
            type: 'group',
            group: element,
            children: place(sdPackRows(children, context.level)),
          },
        ]
      : [];
  });
  return place(sdPackRows(nodes, context.level));
}

export const fieldCells = (cells: readonly Cell[]): FieldCell[] =>
  cells
    .flatMap((cell) => (cell.kind === 'group' ? cell.children : [cell]))
    .filter((cell): cell is FieldCell => cell.kind === 'field');

/** What is left out or changed because the schema is not right. For the console. */
export function schemaWarnings(schema: SdFormGenericSchema): string[] {
  const warnings = new Set<string>();
  const check = (element: unknown) => {
    if (sdIsGroup(element)) {
      (element.elements ?? []).forEach(check);
    } else if (sdIsStatic(element) || sdIsButton(element)) {
      const issues = issuesOf(element);
      const name = `${element.type} "${element.id}"`;
      if (issues.length) warnings.add(`${name} is left out: ${issues.join(', ')}.`);
      else if (element.type === 'link' && element.href?.trim() && !sdFormGenericLinkHref(element.href))
        warnings.add(`${name} has an unsafe href and shows as text.`);
      else if (element.type === 'image' && element.src?.trim() && !sdFormGenericImageSrc(element.src))
        warnings.add(`${name} has an unsafe src and does not show.`);
    } else if (!sdIsField(element)) {
      const type = String((element as { type?: unknown } | null)?.type ?? '');
      warnings.add(`Elements of type "${type}" are not known to this version and are left out.`);
    } else if (reserved(element)) {
      warnings.add(`The key "${element.key}" is a reserved name, so its field is left out.`);
    } else if (element.type === 'textfield') {
      const pattern = element.validation?.pattern?.value;
      if (pattern && !sdIsValidPattern(pattern))
        warnings.add(`The pattern of "${element.key}" is not a regular expression and is not used.`);
    }
  };
  for (const page of schema.pages) page.elements.forEach(check);
  return [...warnings];
}
