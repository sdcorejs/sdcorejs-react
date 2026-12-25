// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/components/form-builder/state/builder-commands), MIT.
import { sdWithNewRow, sdWithSpan } from '../../layout/form-generic-layout.js';
import type {
  SdFormGenericGroup,
  SdFormGenericPage,
  SdFormGenericSchema,
  SdFormGenericVariable,
} from '../../models/form-generic-schema.model.js';
import { sdRenameKey } from '../../rules/form-generic-references.js';
import {
  type BuilderDocument,
  type BuilderItem,
  canDuplicate,
  childrenOf,
  cloneJson,
  collectButtonNames,
  collectKeys,
  type ContainerId,
  createId,
  documentFromSchema,
  documentToSchema,
  indexDocument,
  isButton,
  isGroup,
  isUnknown,
  replaceItem,
  uniqueKey,
  uniqueName,
  withChildren,
} from './builder-document.js';
import {
  buildRows,
  type DropIntent,
  type DropResult,
  ensureRowStart,
  type LayoutMode,
  layoutOf,
  planDrop,
  withLayout,
} from './builder-layout.js';

const LAYOUT_LEVELS: readonly LayoutMode[] = ['desktop', 'tablet', 'mobile'];

/**
 * The commands of the builder take a document and return a new one. Each is one undo step. A new row is the flag
 * `layout.newRow` of the element itself, never an element of its own.
 */

/** "A new row at the end of the container". */
export const endOf = (parentId: ContainerId): DropIntent => ({ kind: 'row', parentId, beforeRowKey: null });

/** Clone a whole supported page, rewriting structured references only inside its ownership boundary. */
export const clonePage = (doc: BuilderDocument, source: SdFormGenericPage): SdFormGenericPage | null => {
  if (!source.elements.every(canDuplicate)) return null;
  const copy = cloneJson(source);
  copy.id = createId();
  const takenKeys = collectKeys(doc);
  const renames: [string, string][] = [];
  const members = copy.elements.flatMap((item) =>
    isGroup(item) ? [item, ...(item.elements ?? [])] : [item],
  );
  for (const member of members) {
    member.id = createId();
    if (isGroup(member) || !('key' in member) || !member.key) continue;
    const nextKey = uniqueKey(member.key.replace(/_\d+$/, '') || 'field', takenKeys);
    takenKeys.add(nextKey);
    renames.push([member.key, nextKey]);
  }
  let scratch: SdFormGenericSchema = { pages: [copy] };
  for (const [from, to] of renames) scratch = sdRenameKey(scratch, from, to);
  return scratch.pages[0] ?? null;
};

/** "A new row right after the row that holds `id`". */
export const rowAfter = (doc: BuilderDocument, id: string, mode: LayoutMode): DropIntent | null => {
  const location = indexDocument(doc).get(id);
  if (!location) return null;
  const rows = buildRows(childrenOf(doc, location.parentId), mode);
  const position = rows.findIndex((row) => row.items.some((item) => item.id === id));
  if (position < 0) return null;
  return { kind: 'row', parentId: location.parentId, beforeRowKey: rows[position + 1]?.key ?? null };
};

/**
 * Where a press on the palette adds an element, by the same rules as a drop:
 * - nothing selected: a new row at the end of the form;
 * - a group selected: a new row at the end of it (a new group goes after it, as groups do not nest);
 * - a field selected: a new row right after its row (a new group goes after the group of the field).
 */
export const insertionIntentFor = (
  doc: BuilderDocument,
  selectedId: string | null,
  adding: BuilderItem,
  mode: LayoutMode,
): DropIntent => {
  const location = selectedId ? indexDocument(doc).get(selectedId) : undefined;
  if (!location) return endOf(null);
  if (isGroup(location.item)) {
    return isGroup(adding) ? (rowAfter(doc, location.item.id, mode) ?? endOf(null)) : endOf(location.item.id);
  }
  if (isGroup(adding) && location.parentId !== null)
    return rowAfter(doc, location.parentId, mode) ?? endOf(null);
  return rowAfter(doc, location.item.id, mode) ?? endOf(location.parentId);
};

/** Adds a new element, as a drop from the palette does. */
export const insertItem = (
  doc: BuilderDocument,
  item: BuilderItem,
  intent: DropIntent,
  mode: LayoutMode,
): DropResult => planDrop(doc, intent, { kind: 'new', item }, mode);

/**
 * Removes an element, a group with its fields. The rows around it do not move up at any level: `newRow` is set where
 * that needs it, as when an element is dragged away.
 */
export const removeItem = (doc: BuilderDocument, id: string): BuilderDocument => {
  const location = indexDocument(doc).get(id);
  if (!location) return doc;
  const siblings = childrenOf(doc, location.parentId);
  const next = siblings.filter((item) => item.id !== id);
  for (const level of LAYOUT_LEVELS) {
    const rows = buildRows(siblings, level);
    const position = rows.findIndex((row) => row.items.some((item) => item.id === id));
    const row = rows[position];
    const held = [row?.key === id ? row.items[1] : undefined, rows[position + 1]?.items[0]];
    for (const item of held) {
      const index = item ? next.findIndex((candidate) => candidate.id === item.id) : -1;
      if (index > 0) ensureRowStart(next, index, level);
    }
  }
  return withChildren(doc, location.parentId, next);
};

/**
 * Takes a group apart: its fields take its place on the page as they are. The rows around it do not move up at any level,
 * as a group fills its row on every device.
 */
export const ungroup = (doc: BuilderDocument, groupId: string): BuilderDocument => {
  const location = indexDocument(doc).get(groupId);
  if (!location || !isGroup(location.item) || location.parentId !== null) return doc;
  const children = [...(location.item.elements ?? [])] as BuilderItem[];
  const sequence = [...doc.elements];
  sequence.splice(location.index, 1, ...children);
  if (children.length) {
    for (const level of LAYOUT_LEVELS) {
      ensureRowStart(sequence, location.index, level);
      ensureRowStart(sequence, location.index + children.length, level);
    }
  }
  return { ...doc, elements: sequence };
};

/** Swaps an element with the one before or after it in the same container. */
export const moveBy = (doc: BuilderDocument, id: string, delta: -1 | 1): BuilderDocument => {
  const location = indexDocument(doc).get(id);
  if (!location) return doc;
  const siblings = [...childrenOf(doc, location.parentId)];
  const target = location.index + delta;
  const other = siblings[target];
  if (!other) return doc;
  siblings[target] = location.item;
  siblings[location.index] = other;
  return withChildren(doc, location.parentId, siblings);
};

/** Moves an element to the end of another container. The button for what a drag does. */
export const moveToContainer = (
  doc: BuilderDocument,
  id: string,
  parentId: ContainerId,
  mode: LayoutMode,
): DropResult => planDrop(doc, endOf(parentId), { kind: 'move', id }, mode);

/**
 * Sets the span of one level, or clears it with `null`. Other elements keep theirs: a row that is too full wraps as it
 * does in the form.
 */
export const setSpan = (
  doc: BuilderDocument,
  id: string,
  span: number | null,
  mode: LayoutMode,
): BuilderDocument =>
  replaceItem(doc, id, (item) =>
    isGroup(item) || isUnknown(item) ? item : withLayout(item, sdWithSpan(layoutOf(item), mode, span)),
  );

/** Sets "start a new row" of an element. An element of an unknown type is not changed. */
export const setNewRow = (doc: BuilderDocument, id: string, newRow: boolean): BuilderDocument =>
  replaceItem(doc, id, (item) => {
    if (isGroup(item) || isUnknown(item) || !!layoutOf(item)?.newRow === newRow) return item;
    return withLayout(item, sdWithNewRow(layoutOf(item), newRow));
  });

/** A copy with new ids and keys. References inside the copy point to the copy. */
export const cloneWithNewIdentity = (item: BuilderItem, takenKeys: Set<string>): BuilderItem => {
  const copy = cloneJson(item);
  const members: BuilderItem[] = isGroup(copy) ? [copy, ...(copy.elements ?? [])] : [copy];
  const renames: [string, string][] = [];
  for (const member of members) {
    member.id = createId();
    const key = (member as { key?: unknown }).key;
    if (isGroup(member) || typeof key !== 'string' || !key) continue;
    const next = uniqueKey(key.replace(/_\d+$/, '') || 'field', takenKeys);
    takenKeys.add(next);
    renames.push([key, next]);
  }
  if (!renames.length) return copy;
  // sdRenameKey changes the references too. It runs on a schema with only the copy, so references to fields outside of it
  // stay.
  let scratch: SdFormGenericSchema = { pages: [{ id: 'clone', elements: [copy] }] };
  for (const [from, to] of renames) scratch = sdRenameKey(scratch, from, to);
  const result = scratch.pages[0]!.elements[0] as BuilderItem;
  // sdRenameKey only knows fields of known types. Others, such as one in a copied group, get their new key here.
  const renamed = new Map(renames);
  for (const member of isGroup(result) ? [result, ...(result.elements ?? [])] : [result]) {
    const record = member as { key?: unknown };
    if (isUnknown(member) && typeof record.key === 'string' && renamed.has(record.key))
      record.key = renamed.get(record.key);
  }
  return result;
};

/**
 * The copy of a custom button gets a name of its own (`save-draft` becomes `save-draft_2`), so that two buttons do not
 * report the same action. A submit or reset button has no name.
 */
const withUniqueButtonNames = (item: BuilderItem, taken: Set<string>): BuilderItem => {
  const rename = (member: BuilderItem): BuilderItem => {
    if (
      !isButton(member) ||
      member.action !== 'custom' ||
      typeof member.name !== 'string' ||
      !member.name.trim()
    )
      return member;
    const name = uniqueName(member.name.trim().replace(/_\d+$/, ''), taken);
    taken.add(name);
    return { ...member, name };
  };
  if (isGroup(item))
    return { ...item, elements: (item.elements ?? []).map((child) => rename(child) as typeof child) };
  return rename(item);
};

/** Puts a copy in a new row right after the row of the original. */
export const duplicateItem = (doc: BuilderDocument, id: string, mode: LayoutMode): DropResult => {
  const location = indexDocument(doc).get(id);
  if (!location) return { ok: false, reason: 'not-found' };
  const copy = withUniqueButtonNames(
    cloneWithNewIdentity(location.item, collectKeys(doc)),
    collectButtonNames(doc),
  );
  const intent = rowAfter(doc, id, mode) ?? endOf(location.parentId);
  return planDrop(doc, intent, { kind: 'new', item: copy }, mode);
};

/** One line of the dialog for variables: the variable it was, if any, with its new key and label. */
export interface VariableEdit {
  readonly source?: SdFormGenericVariable;
  readonly key: string;
  readonly label: string;
}

/**
 * Replaces the variables, in the order of the dialog. A new key changes the references to it too, as for a field. The
 * references to a variable that goes away stay: the user agreed to that. New keys are already checked: unique, and not
 * the key of a field.
 */
export const applyVariables = (doc: BuilderDocument, edits: readonly VariableEdit[]): BuilderDocument => {
  const kept = doc.variables.filter((variable) => edits.some((edit) => edit.source === variable));
  const renames = edits.filter((edit) => edit.source?.key && edit.source.key !== edit.key);
  let schema = documentToSchema({ ...doc, variables: kept });
  if (renames.length) {
    // Rename by way of temporary keys first. Two variables that swap their keys would run into each other.
    const taken = new Set([...collectKeys(doc), ...edits.map((edit) => edit.key)]);
    const temporary = renames.map(() => {
      const key = uniqueKey('_sd_variable', taken);
      taken.add(key);
      return key;
    });
    renames.forEach((edit, index) => (schema = sdRenameKey(schema, edit.source!.key, temporary[index]!)));
    renames.forEach((edit, index) => (schema = sdRenameKey(schema, temporary[index]!, edit.key)));
  }
  const variables = edits.map((edit) => ({ ...(edit.source ?? {}), key: edit.key, label: edit.label }));
  return { ...documentFromSchema(schema), variables };
};

/** The groups of the page, for "move into a group". */
export const groupsOf = (doc: BuilderDocument): SdFormGenericGroup[] =>
  doc.elements.filter(isGroup) as SdFormGenericGroup[];
