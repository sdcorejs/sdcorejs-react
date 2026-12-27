// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/models/form-generic-schema), MIT.
import { Utilities } from '@sdcorejs/utils/fns';
import type { SdFormGenericButton, SdFormGenericStatic } from './form-generic-element.model.js';
import type { SdFormGenericField } from './form-generic-field.model.js';
import type { SdFormGenericGroup, SdFormGenericSchema } from './form-generic-schema.model.js';

// Pure grammar helpers shared by the renderer and the builder — no DI, no DOM, never mutate input.

/** The field types of this version. Other types are kept as they are but not rendered. */
export const SD_FORM_GENERIC_FIELD_TYPES: ReadonlySet<string> = new Set([
  'textfield',
  'textarea',
  'number',
  'select',
  'radio',
  'checkbox',
  'datetime',
  'chip-string',
  'chip-calendar',
  'upload',
  'time',
  'json',
  'html',
]);

/** The static types: they only show text, an image or a link, and have no key. Internal. */
const SD_FORM_GENERIC_STATIC_TYPES: ReadonlySet<string> = new Set([
  'heading',
  'paragraph',
  'quote',
  'image',
  'link',
  'divider',
  'notice',
]);

/** The static types that need `text`. */
const STATIC_TYPES_WITH_TEXT: ReadonlySet<string> = new Set([
  'heading',
  'paragraph',
  'quote',
  'link',
  'notice',
]);

const BUTTON_ACTIONS: ReadonlySet<string> = new Set(['submit', 'reset', 'custom']);

/**
 * Names a custom button cannot use: the name is the reported action, so it must not pose as submit or reset.
 */
export const SD_FORM_GENERIC_RESERVED_ACTION_NAMES: ReadonlySet<string> = new Set(['submit', 'reset']);

const HEADING_LEVELS: ReadonlySet<unknown> = new Set([2, 3, 4]);

/**
 * Keys that no field or variable can have: the names on `Object.prototype` (`__proto__`, `constructor`,
 * `toString`…) and `prototype`. The value is a plain object: these names read an inherited property, and
 * writing `__proto__` changes the prototype of the object.
 */
export const SD_FORM_GENERIC_RESERVED_KEYS: ReadonlySet<string> = new Set([
  ...Object.getOwnPropertyNames(Object.prototype),
  'prototype',
]);

export type SdFormGenericSchemaIssueCode =
  | 'pages-missing'
  | 'schema-version'
  | 'group-nested'
  | 'break-element'
  | 'id-missing'
  | 'id-duplicate'
  | 'key-missing'
  | 'key-reserved'
  | 'key-duplicate'
  | 'key-variable-conflict'
  // static elements and buttons
  | 'text-missing'
  | 'heading-level-invalid'
  | 'button-action-invalid'
  | 'button-name-missing'
  | 'button-name-reserved';

export interface SdFormGenericSchemaIssue {
  code: SdFormGenericSchemaIssueCode;
  /** The path in the JSON, such as `pages[0].elements[2]`. */
  path: string;
  id?: string;
  key?: string;
}

type JsonRecord = Record<string, unknown>;

const isRecord = (value: unknown): value is JsonRecord =>
  !!value && typeof value === 'object' && !Array.isArray(value);
const hasId = (node: JsonRecord): boolean => typeof node['id'] === 'string' && node['id'].trim() !== '';
const listOf = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

export const sdIsGroup = (element: unknown): element is SdFormGenericGroup =>
  isRecord(element) && element['type'] === 'group';

export const sdIsField = (element: unknown): element is SdFormGenericField =>
  isRecord(element) &&
  typeof element['type'] === 'string' &&
  SD_FORM_GENERIC_FIELD_TYPES.has(element['type']);

/** A static element: heading, paragraph, quote, image, link, divider or notice. */
export const sdIsStatic = (element: unknown): element is SdFormGenericStatic =>
  isRecord(element) &&
  typeof element['type'] === 'string' &&
  SD_FORM_GENERIC_STATIC_TYPES.has(element['type']);

export const sdIsButton = (element: unknown): element is SdFormGenericButton =>
  isRecord(element) && element['type'] === 'button';

const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '';

/** The grammar faults of one static element or button, without its id. An empty list means valid. */
export const sdNonFieldIssues = (
  element: SdFormGenericStatic | SdFormGenericButton,
): SdFormGenericSchemaIssueCode[] => {
  const record = element as unknown as JsonRecord;
  const issues: SdFormGenericSchemaIssueCode[] = [];
  if (sdIsButton(element)) {
    if (!isText(record['label'])) issues.push('text-missing');
    if (!BUTTON_ACTIONS.has(record['action'] as string)) issues.push('button-action-invalid');
    else if (record['action'] === 'custom') {
      if (!isText(record['name'])) issues.push('button-name-missing');
      else if (SD_FORM_GENERIC_RESERVED_ACTION_NAMES.has((record['name'] as string).trim()))
        issues.push('button-name-reserved');
    }
    return issues;
  }
  if (STATIC_TYPES_WITH_TEXT.has(element.type) && !isText(record['text'])) issues.push('text-missing');
  if (element.type === 'heading' && record['level'] !== undefined && !HEADING_LEVELS.has(record['level']))
    issues.push('heading-level-invalid');
  return issues;
};

/** Check the grammar. An empty list means valid. A type this version does not know is no fault. */
export const sdValidateSchema = (schema: unknown): SdFormGenericSchemaIssue[] => {
  if (!isRecord(schema)) return [{ code: 'pages-missing', path: 'pages' }];
  const issues: SdFormGenericSchemaIssue[] = [];
  if (Object.hasOwn(schema, 'schemaVersion')) issues.push({ code: 'schema-version', path: 'schemaVersion' });
  const pages = schema['pages'];
  if (!Array.isArray(pages) || pages.length === 0) {
    issues.push({ code: 'pages-missing', path: 'pages' });
    return issues;
  }

  const seenIds = new Set<string>();
  const seenKeys = new Set<string>();
  const variableKeys = new Set(
    listOf(schema['variables'])
      .filter(isRecord)
      .map((variable) => variable['key'])
      .filter((key): key is string => typeof key === 'string'),
  );
  listOf(schema['variables']).forEach((variable, index) => {
    const key = isRecord(variable) ? variable['key'] : undefined;
    if (typeof key === 'string' && SD_FORM_GENERIC_RESERVED_KEYS.has(key))
      issues.push({ code: 'key-reserved', path: `variables[${index}]`, key });
  });
  const visitId = (node: JsonRecord, path: string) => {
    if (!hasId(node)) {
      issues.push({ code: 'id-missing', path });
      return;
    }
    const id = node['id'] as string;
    if (seenIds.has(id)) issues.push({ code: 'id-duplicate', path, id });
    seenIds.add(id);
  };
  const visitElement = (element: unknown, path: string, insideGroup: boolean) => {
    if (!isRecord(element)) {
      issues.push({ code: 'id-missing', path });
      return;
    }
    visitId(element, path);
    if (element['type'] === 'break') issues.push({ code: 'break-element', path });
    if (element['type'] === 'group') {
      if (insideGroup) issues.push({ code: 'group-nested', path, id: element['id'] as string });
      listOf(element['elements']).forEach((child, index) =>
        visitElement(child, `${path}.elements[${index}]`, true),
      );
      return;
    }
    // Static elements and buttons hold no value, so they never take part in key checks.
    if (sdIsStatic(element) || sdIsButton(element)) {
      for (const code of sdNonFieldIssues(element)) issues.push({ code, path, id: element['id'] as string });
      return;
    }
    const key = element['key'];
    if (typeof key !== 'string' || key === '') {
      // A field that stores a value needs a key (html shows content only; unknown types decide themselves).
      if (sdIsField(element) && element['type'] !== 'html')
        issues.push({ code: 'key-missing', path, id: element['id'] as string });
      return;
    }
    if (SD_FORM_GENERIC_RESERVED_KEYS.has(key)) issues.push({ code: 'key-reserved', path, key });
    if (seenKeys.has(key)) issues.push({ code: 'key-duplicate', path, key });
    seenKeys.add(key);
    if (variableKeys.has(key)) issues.push({ code: 'key-variable-conflict', path, key });
  };

  pages.forEach((page, pageIndex) => {
    const path = `pages[${pageIndex}]`;
    if (!isRecord(page)) {
      issues.push({ code: 'id-missing', path });
      return;
    }
    visitId(page, path);
    listOf(page['elements']).forEach((element, index) =>
      visitElement(element, `${path}.elements[${index}]`, false),
    );
  });
  return issues;
};

/**
 * A normalized copy: at least one page, and a new id for every page, group or element whose `id` is missing or
 * used before. Elements of unknown types keep every property.
 *
 * The id is the key of every builder command and of every rendered item. Two elements with one id (JSON copied
 * by hand) would both be hit by one delete or edit.
 */
export const sdNormalizeSchema = (
  schema: SdFormGenericSchema,
  createId: () => string = () => Utilities.randomId('id'),
): SdFormGenericSchema => {
  const clone: JsonRecord = isRecord(schema) ? structuredClone(schema as unknown as JsonRecord) : {};
  const seen = new Set<string>();
  const ensureId = (node: JsonRecord) => {
    if (!hasId(node) || seen.has(node['id'] as string)) node['id'] = createId();
    seen.add(node['id'] as string);
  };
  const pages =
    Array.isArray(clone['pages']) && clone['pages'].length > 0 ? clone['pages'] : [{ elements: [] }];
  for (const page of pages) {
    if (!isRecord(page)) continue;
    ensureId(page);
    if (!Array.isArray(page['elements'])) page['elements'] = [];
    for (const element of page['elements'] as unknown[]) {
      if (!isRecord(element)) continue;
      ensureId(element);
      if (element['type'] !== 'group') continue;
      if (!Array.isArray(element['elements'])) element['elements'] = [];
      for (const child of element['elements'] as unknown[]) if (isRecord(child)) ensureId(child);
    }
  }
  clone['pages'] = pages;
  return clone as unknown as SdFormGenericSchema;
};

/** Every field of a known type in document order, those in groups included. */
export const sdSchemaFields = (schema: SdFormGenericSchema | null | undefined): SdFormGenericField[] => {
  const fields: SdFormGenericField[] = [];
  for (const page of schema?.pages ?? []) {
    for (const element of page?.elements ?? []) {
      if (sdIsGroup(element)) {
        for (const child of element.elements ?? []) if (sdIsField(child)) fields.push(child);
      } else if (sdIsField(element)) {
        fields.push(element);
      }
    }
  }
  return fields;
};

/** JSON with a fixed order of keys. Drops `undefined` and functions like `JSON.stringify`. */
export const sdStableStringify = (value: unknown): string => {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  if (Array.isArray(value))
    return `[${value.map((item) => (item === undefined ? 'null' : sdStableStringify(item))).join(',')}]`;
  const record = value as JsonRecord;
  const keys = Object.keys(record)
    .filter((key) => record[key] !== undefined && typeof record[key] !== 'function')
    .sort();
  return `{${keys.map((key) => `${JSON.stringify(key)}:${sdStableStringify(record[key])}`).join(',')}}`;
};

/** Whether two schemas have the same content, whatever the order of their properties. */
export const sdSameSchema = (left: unknown, right: unknown): boolean =>
  left === right || sdStableStringify(left) === sdStableStringify(right);
