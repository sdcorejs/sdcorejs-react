// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/components/form-builder/inspector/inspector), MIT.
import type { Filter } from '@sdcorejs/utils/models';
import { SD_FORM_GENERIC_RESERVED_ACTION_NAMES } from '../../models/form-generic-schema.js';
import type {
  SdFormGenericFieldValidation,
  SdFormGenericFill,
  SdFormGenericHtml,
  SdFormGenericLayout,
  SdFormGenericOptions,
  SdFormGenericParam,
  SdFormGenericRules,
} from '../../models/form-generic-field.model.js';
import { sdIsEmptyFilter } from '../../rules/form-generic-filter.js';
import { collectButtonNames, uniqueName, type BuilderItem } from './builder-document.js';
import type { FormBuilderStore } from './builder-store.js';

/** Every property that an element can have. Its type decides which of them apply. */
export interface ItemShape {
  id: string;
  type: string;
  layout?: SdFormGenericLayout;
  hidden?: boolean;
  disabled?: boolean;
  viewed?: boolean;
  rules?: SdFormGenericRules;
  validation?: SdFormGenericFieldValidation;
  key?: string;
  label?: string;
  helperText?: string;
  placeholder?: string;
  subtype?: string;
  defaultValue?: unknown;
  options?: SdFormGenericOptions;
  multiple?: boolean;
  hyperlink?: string;
  direction?: string;
  currency?: string;
  precision?: number;
  accept?: string;
  source?: string;
  maxFiles?: number;
  maxSizeMb?: number;
  extensions?: string[];
  params?: SdFormGenericParam[];
  content?: string;
  definition?: string;
  variables?: SdFormGenericHtml['variables'];
  query?: SdFormGenericParam[];
  text?: string;
  level?: number;
  cite?: string;
  src?: string;
  alt?: string;
  width?: number;
  caption?: string;
  href?: string;
  newTab?: boolean;
  title?: string;
  color?: string;
  icon?: string;
  action?: string;
  name?: string;
  validate?: boolean;
  variant?: string;
  align?: string;
  showWhenViewed?: boolean;
  collapsible?: boolean;
}
export const shapeOf = (item: BuilderItem) => item as unknown as Readonly<ItemShape>;

const absent = (value: unknown) => value === undefined || value === null || value === '';
/** `part` of `whole` with the value, or without it when there is none. Undefined when nothing is left. */
function patched<T extends object>(whole: T | undefined, part: keyof T, value: unknown): T | undefined {
  const next = { ...whole } as T;
  if (absent(value)) delete next[part];
  else next[part] = value as T[keyof T];
  return Object.keys(next).length ? next : undefined;
}

/**
 * The changes that the inspector makes to one element. Each is one step to undo. With `typing`, the changes of one property
 * that follow each other are one step together. An empty value removes the property from the schema.
 */
export function itemEditor(store: FormBuilderStore, id: string) {
  function change(edit: (next: ItemShape) => void, typing?: string): void {
    const updater = (item: BuilderItem) => {
      const next = { ...shapeOf(item) };
      edit(next);
      for (const key of Object.keys(next) as (keyof ItemShape)[])
        if (next[key] === undefined) delete next[key];
      return next as unknown as BuilderItem;
    };
    store.update(id, updater, typing && `${id}:${typing}`);
  }
  function set<K extends keyof ItemShape>(property: K, value: ItemShape[K] | null, typing = false): void {
    change(
      (next) => {
        if (absent(value)) delete next[property];
        else next[property] = value as ItemShape[K];
      },
      typing ? property : undefined,
    );
  }
  /** A text that stays in the schema when it is empty. */
  function setText(property: 'label' | 'src' | 'alt' | 'href' | 'text' | 'name', value: string | null): void {
    change((next) => {
      next[property] = value ?? '';
    }, property);
  }
  function setValidation<K extends keyof SdFormGenericFieldValidation>(
    property: K,
    value: SdFormGenericFieldValidation[K] | null,
    typing = false,
  ): void {
    change(
      (next) => {
        next.validation = patched(next.validation, property, value);
      },
      typing ? 'validation.' + property : undefined,
    );
  }

  return {
    set,
    setText,
    setValidation,
    /** Only `true` is written. */
    setFlag(
      property: 'disabled' | 'viewed' | 'hidden' | 'newTab' | 'validate' | 'showWhenViewed',
      on: boolean,
    ) {
      set(property, on || null);
    },
    /** A group always says whether it folds. */
    setCollapsible(on: boolean) {
      change((next) => {
        next.collapsible = on;
      });
    },
    setRule(name: keyof SdFormGenericRules, filter: Filter | undefined) {
      change((next) => {
        next.rules = patched(next.rules, name, sdIsEmptyFilter(filter) ? undefined : filter);
      });
    },
    /** The expression and its message. Without both there is no `pattern`. */
    setPattern(part: 'value' | 'message', text: string) {
      change((next) => {
        const old = next.validation?.pattern;
        const value = part === 'value' ? text : (old?.value ?? '');
        const message = part === 'message' ? text : (old?.message ?? '');
        const pattern = value || message ? { value, ...(message && { message }) } : undefined;
        next.validation = patched(next.validation, 'pattern', pattern);
      }, 'validation.pattern');
    },
    /** A password keeps no default value, and its expression would be a limit that nobody sees. */
    setTextSubtype(subtype: string) {
      change((next) => {
        next.subtype = subtype;
        if (subtype === 'password') {
          next.defaultValue = undefined;
          next.validation = patched(next.validation, 'pattern', undefined);
        }
        if (subtype !== 'phone') next.validation = patched(next.validation, 'phoneCountry', undefined);
      });
    },
    setNumberSubtype(subtype: string) {
      change((next) => {
        next.subtype = subtype === 'number' ? undefined : subtype;
        next.currency = subtype === 'currency' ? next.currency || 'VND' : undefined;
        if (subtype === 'integer' || subtype === 'number') next.precision = undefined;
      });
    },
    /** The default value changes with it: one value, or a list. */
    setMultiple(multiple: boolean) {
      change((next) => {
        const value = next.defaultValue;
        next.multiple = multiple || undefined;
        if (multiple && typeof value === 'string') next.defaultValue = [value];
        if (!multiple && Array.isArray(value)) next.defaultValue = value[0];
      });
    },
    setOptions(options: SdFormGenericOptions, typing?: string) {
      change((next) => {
        next.options = options;
      }, typing);
    },
    /** A catalog, or null for a fixed list. A default value comes from the old list, so it goes. */
    setCatalog(catalog: string | null) {
      change((next) => {
        next.options = catalog ? { source: 'catalog', catalog } : { source: 'static', items: [] };
        if (catalog) next.defaultValue = undefined;
      });
    },
    setCatalogPart(part: 'params' | 'fill', value: SdFormGenericParam[] | SdFormGenericFill[]) {
      change((next) => {
        const { options } = next;
        if (options?.source === 'catalog')
          next.options = patched(options, part as keyof typeof options, value.length ? value : undefined);
      });
    },
    setExtensions(text: string) {
      const extensions = text
        .split(',')
        .map((part) => part.trim())
        .filter(Boolean);
      set('extensions', extensions.length ? extensions : null, true);
    },
    /** Content of the application, or null for a text of its own. */
    setDefinition(definition: string | null) {
      change((next) => {
        next.query = undefined;
        next.variables = undefined;
        next.definition = definition ?? undefined;
        next.content = definition ? undefined : (next.content ?? '');
      });
    },
    setHtmlVariable(key: string, value: string) {
      change((next) => {
        next.variables = patched(next.variables, key, value);
      }, 'html-variable:' + key);
    },
    /** `custom` gets a name that no other button has. The others have no name and always act the same. */
    setAction(action: string) {
      const item = store.index().get(id)?.item;
      if (!item) return;
      const current = String(shapeOf(item).name ?? '').trim();
      const base = current && !SD_FORM_GENERIC_RESERVED_ACTION_NAMES.has(current) ? current : 'action';
      const name = uniqueName(base, collectButtonNames(store.doc, id));
      change((next) => {
        next.action = action;
        next.name = action === 'custom' ? name : undefined;
        if (action !== 'custom') next.validate = undefined;
      });
    },
  };
}
export type ItemEditor = ReturnType<typeof itemEditor>;
