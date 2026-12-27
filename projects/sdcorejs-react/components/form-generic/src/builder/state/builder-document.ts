// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/components/form-builder/state/builder-document), MIT.
import { Utilities } from '@sdcorejs/utils/fns';
import type { SdFormGenericButton, SdFormGenericStatic } from '../../models/form-generic-element.model.js';
import type { SdFormGenericField } from '../../models/form-generic-field.model.js';
import {
  sdIsButton,
  sdIsField,
  sdIsGroup,
  sdIsStatic,
  sdNormalizeSchema,
  sdStableStringify,
} from '../../models/form-generic-schema.js';
import type {
  SdFormGenericGroup,
  SdFormGenericPage,
  SdFormGenericPageElement,
  SdFormGenericSchema,
  SdFormGenericValidation,
  SdFormGenericVariable,
} from '../../models/form-generic-schema.model.js';

/**
 * One element on the canvas: a field, group, static element or button, or an element of an unknown type, which is kept as
 * it is.
 */
export type BuilderItem = SdFormGenericPageElement;

/** What holds an element: `null` for the page, or the id of a group. */
export type ContainerId = string | null;

/**
 * The only source of the schema in the builder. Commands replace it and no component changes it. The selection, the
 * device and a drag are not part of it.
 *
 * `elements` belongs to the edited page. `base.pagePosition` preserves its serialized position; `base` keeps the
 * remaining schema data and pages.
 */
export interface BuilderDocument {
  readonly elements: readonly BuilderItem[];
  readonly variables: readonly SdFormGenericVariable[];
  readonly validations: readonly SdFormGenericValidation[];
  readonly base: {
    readonly page: Omit<SdFormGenericPage, 'elements'>;
    /** Position of the edited page in serialized pages; editor selection never changes schema order. */
    readonly pagePosition?: number;
    readonly otherPages: readonly SdFormGenericPage[];
    readonly rest: Readonly<Record<string, unknown>>;
  };
}

/** Where an element is in the document. */
export interface ItemLocation {
  readonly item: BuilderItem;
  readonly parentId: ContainerId;
  readonly index: number;
}

export const EMPTY_BUILDER_DOCUMENT: BuilderDocument = Object.freeze({
  elements: [],
  variables: [],
  validations: [],
  base: { page: { id: 'page' }, otherPages: [], rest: {} },
});

/** A schema holds only JSON data. */
export const cloneJson = <T>(value: T): T =>
  value === undefined ? value : (JSON.parse(JSON.stringify(value)) as T);

export const isGroup = (item: BuilderItem | null | undefined): item is SdFormGenericGroup => sdIsGroup(item);

/** A field of a type that the builder knows. Not a group. */
export const isField = (item: BuilderItem | null | undefined): item is SdFormGenericField => sdIsField(item);

/** A static element: heading, paragraph, quote, image, link, divider or notice. */
export const isStatic = (item: BuilderItem | null | undefined): item is SdFormGenericStatic =>
  sdIsStatic(item);

export const isButton = (item: BuilderItem | null | undefined): item is SdFormGenericButton =>
  sdIsButton(item);

/**
 * An element of a type that this version does not know. It shows as "not supported" and keeps its content.
 */
export const isUnknown = (item: BuilderItem | null | undefined): boolean =>
  !!item && !isGroup(item) && !isField(item) && !isStatic(item) && !isButton(item);

/**
 * An element of an unknown type can hold ids or keys that the builder does not know, so it cannot be copied, nor can a
 * group with one.
 */
export const canDuplicate = (item: BuilderItem | null | undefined): boolean =>
  !!item && !isUnknown(item) && !(isGroup(item) && (item.elements ?? []).some((child) => isUnknown(child)));

export const createId = (): string => Utilities.randomId('id');

/** Without entries that are no elements at all, such as `null`. They hold nothing, and no command could move them. */
const onlyElements = <T>(items: readonly T[] | null | undefined): T[] =>
  Array.isArray(items) ? items.filter((item) => typeof item === 'object' && item !== null) : [];

/**
 * Reads a schema of the application: a copy with ids where they were missing. Only entries that are no elements are
 * left out.
 */
export const documentFromSchema = (
  schema: SdFormGenericSchema | null | undefined,
  activePageId?: string,
): BuilderDocument => {
  const normalized = sdNormalizeSchema((schema ?? {}) as SdFormGenericSchema);
  const { pages, variables, validations, ...rest } = normalized;
  const pagePosition = Math.max(
    0,
    pages.findIndex((page) => page.id === activePageId),
  );
  const first = pages[pagePosition]!;
  const otherPages = pages.filter((_, index) => index !== pagePosition);
  const { elements, ...page } = first;
  return {
    elements: onlyElements(elements).map((item) =>
      isGroup(item) && item.elements ? { ...item, elements: onlyElements(item.elements) } : item,
    ),
    variables: variables ?? [],
    validations: validations ?? [],
    base: { page, otherPages, rest, ...(pagePosition ? { pagePosition } : {}) },
  };
};

/** An independent copy for the application, without empty lists of variables or validations. */
export const documentToSchema = (doc: BuilderDocument): SdFormGenericSchema => {
  const pages = cloneJson([...doc.base.otherPages]);
  pages.splice(doc.base.pagePosition ?? 0, 0, {
    ...cloneJson(doc.base.page),
    elements: cloneJson([...doc.elements]),
  });
  const schema: SdFormGenericSchema = {
    ...cloneJson(doc.base.rest),
    pages,
  };
  if (doc.variables.length) schema.variables = cloneJson([...doc.variables]);
  if (doc.validations.length) schema.validations = cloneJson([...doc.validations]);
  return schema;
};

/** Whether two documents hold the same schema, whatever the order of their keys. */
export const sameDocumentContent = (left: BuilderDocument, right: BuilderDocument): boolean =>
  left === right || sdStableStringify(documentToSchema(left)) === sdStableStringify(documentToSchema(right));

/** The place of every element by id. Groups do not nest. */
export const indexDocument = (doc: BuilderDocument): Map<string, ItemLocation> => {
  const index = new Map<string, ItemLocation>();
  doc.elements.forEach((item, position) => {
    if (!item) return;
    index.set(item.id, { item, parentId: null, index: position });
    if (isGroup(item) && Array.isArray(item.elements)) {
      item.elements.forEach((child, childPosition) => {
        if (child) index.set(child.id, { item: child, parentId: item.id, index: childPosition });
      });
    }
  });
  return index;
};

/** The elements of a container. Empty for a group that does not exist. */
export const childrenOf = (doc: BuilderDocument, parentId: ContainerId): readonly BuilderItem[] => {
  if (parentId === null) return doc.elements;
  const group = doc.elements.find((item) => item?.id === parentId);
  return isGroup(group) && Array.isArray(group.elements) ? group.elements : [];
};

/** A new document with other elements in one container. */
export const withChildren = (
  doc: BuilderDocument,
  parentId: ContainerId,
  next: readonly BuilderItem[],
): BuilderDocument => {
  if (parentId === null) return { ...doc, elements: [...next] };
  return {
    ...doc,
    elements: doc.elements.map((item) =>
      item?.id === parentId && isGroup(item)
        ? { ...item, elements: [...(next as SdFormGenericGroup['elements'])] }
        : item,
    ),
  };
};

/** Replaces one element in its place. `updater` returns a new object with the same id. */
export const replaceItem = (
  doc: BuilderDocument,
  id: string,
  updater: (item: BuilderItem) => BuilderItem,
): BuilderDocument => {
  const location = indexDocument(doc).get(id);
  if (!location) return doc;
  const next = updater(location.item);
  if (next === location.item) return doc;
  const siblings = [...childrenOf(doc, location.parentId)];
  siblings[location.index] = { ...next, id } as BuilderItem;
  return withChildren(doc, location.parentId, siblings);
};

/** All keys in use: of fields on every page, also of unknown types, and of variables. */
export const collectKeys = (doc: BuilderDocument, exceptItemId?: string): Set<string> => {
  const keys = new Set<string>();
  const visit = (items: readonly BuilderItem[]) => {
    for (const item of items) {
      if (!item) continue;
      if (isGroup(item)) {
        visit(item.elements ?? []);
        continue;
      }
      const key = (item as { key?: unknown }).key;
      if (item.id !== exceptItemId && typeof key === 'string' && key) keys.add(key);
    }
  };
  visit(doc.elements);
  for (const page of doc.base.otherPages) visit(page?.elements ?? []);
  for (const variable of doc.variables) if (variable?.key) keys.add(variable.key);
  return keys;
};

/** The names of all custom buttons on every page, so that a copy does not report the same action. */
export const collectButtonNames = (doc: BuilderDocument, exceptItemId?: string): Set<string> => {
  const names = new Set<string>();
  const visit = (items: readonly BuilderItem[]) => {
    for (const item of items) {
      if (!item) continue;
      if (isGroup(item)) visit(item.elements ?? []);
      else if (
        isButton(item) &&
        item.id !== exceptItemId &&
        item.action === 'custom' &&
        typeof item.name === 'string' &&
        item.name.trim()
      )
        names.add(item.name.trim());
    }
  };
  visit(doc.elements);
  for (const page of doc.base.otherPages) visit(page?.elements ?? []);
  return names;
};

/** `base`, `base_2`, `base_3`…: the first name that is free. */
export const uniqueName = (base: string, taken: ReadonlySet<string>): string => {
  const name = base.trim() || 'action';
  if (!taken.has(name)) return name;
  let counter = 2;
  while (taken.has(`${name}_${counter}`)) counter += 1;
  return `${name}_${counter}`;
};

/** `base`, `base_2`, `base_3`…: the first key that is free. */
export const uniqueKey = (base: string, taken: ReadonlySet<string>): string => {
  const normalized = (base || 'field').replace(/[^A-Za-z0-9_]/g, '_').replace(/^(\d)/, '_$1') || 'field';
  if (!taken.has(normalized)) return normalized;
  let counter = 2;
  while (taken.has(`${normalized}_${counter}`)) counter += 1;
  return `${normalized}_${counter}`;
};

const KEY_HASH_ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';
const KEY_HASH_LENGTH = 6;

const keyHash = (): string => {
  const bytes = new Uint8Array(KEY_HASH_LENGTH);
  if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(bytes);
  else for (let index = 0; index < bytes.length; index += 1) bytes[index] = Math.floor(Math.random() * 256);
  return Array.from(bytes, (byte) => KEY_HASH_ALPHABET[byte % KEY_HASH_ALPHABET.length]).join('');
};

/**
 * The key of a new field: `<kind>_<hash>`, such as `email_k3x9qa`. The kind is the id in the palette.
 *
 * Numbered keys (`email`, `email_2`) easily meet the keys of another form on the same data, and depend on the order of
 * adding.
 */
export const randomKey = (type: string, taken: ReadonlySet<string>): string => {
  const base = uniqueKey(type || 'field', new Set());
  let key = `${base}_${keyHash()}`;
  while (taken.has(key)) key = `${base}_${keyHash()}`;
  return key;
};

/** A key that a field can take: letters, digits, `_` and `-`, starting with a letter or `_`. */
export const SD_FORM_BUILDER_KEY_PATTERN = /^[A-Za-z_][A-Za-z0-9_-]*$/;

/** The number of fields and groups, for the overview of the form. */
export const countItems = (doc: BuilderDocument): { fields: number; groups: number } => {
  let fields = 0;
  let groups = 0;
  const visit = (items: readonly BuilderItem[]) => {
    for (const item of items) {
      if (!item) continue;
      if (isGroup(item)) {
        groups += 1;
        visit(item.elements ?? []);
      } else if (isField(item)) fields += 1;
    }
  };
  visit(doc.elements);
  return { fields, groups };
};
