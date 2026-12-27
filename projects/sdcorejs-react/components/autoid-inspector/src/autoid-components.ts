/**
 * Component names by root class. The React components render plain elements, so the class takes the place of
 * the Angular tag. The names are the Angular ones: a test written from an export fits both libraries.
 */
const FIELDS: Readonly<Record<string, string>> = {
  'sd-input': 'sd-input',
  'sd-input-number': 'sd-input-number',
  'sd-textarea': 'sd-textarea',
  'sd-selection': 'sd-select',
  'sd-date': 'sd-date',
  'sd-datetime': 'sd-datetime',
  'sd-date-range': 'sd-date-range',
  'sd-time': 'sd-time',
  'sd-chip-field': 'sd-chip',
  'sd-tree-select': 'sd-tree-select',
  'sd-entity-picker': 'sd-entity-picker',
  'sd-checkbox': 'sd-checkbox',
  'sd-radio': 'sd-radio',
  'sd-switch': 'sd-switch',
};
const OTHERS = [
  'anchor',
  'audit-diff',
  'avatar',
  'badge',
  'badge-picker',
  'breadcrumb',
  'button',
  'card',
  'card-group',
  'data-state',
  'file-explorer',
  'import-excel',
  'inform',
  'inline-text',
  'input-color',
  'job-progress',
  'modal',
  'operator',
  'preview-image',
  'preview-pdf',
  'preview-video',
  'query-bar',
  'query-builder',
  'quick-action',
  'search-field',
  'section',
  'segmented',
  'side-drawer',
  'splitter',
  'stepper',
  'tab-group',
  'table',
  'tree',
  'upload-file',
  'view-tabs',
  'window',
];
const NAMES: Readonly<Record<string, string>> = {
  ...Object.fromEntries(OTHERS.map((name) => ['sd-' + name, 'sd-' + name])),
  'sd-segmented-host': 'sd-segmented',
  ...FIELDS,
};

/** The fields and the button need a `data-autoid`. */
export const REQUIRED_SELECTOR = [...Object.keys(FIELDS), 'sd-button'].map((name) => '.' + name).join(',');

export interface AutoidOwner {
  el: HTMLElement;
  /** The class that names the component. */
  className: string;
  tag: string;
}

/** The component whose root is this element. */
export function ownerAt(el: HTMLElement): AutoidOwner | undefined {
  // `sd-input` is also the frame of the other fields, which add their own class.
  let className: string | undefined;
  for (const name of el.classList) {
    if (Object.hasOwn(NAMES, name) && (!className || className === 'sd-input')) className = name;
  }
  if (!className) return;
  let tag = NAMES[className]!;
  // Three pairs share a class.
  if (className === 'sd-selection' && el.querySelector('.ant-select-auto-complete')) tag = 'sd-autocomplete';
  if (className === 'sd-chip-field' && el.querySelector('.sd-chip-calendar__trigger'))
    tag = 'sd-chip-calendar';
  if (className === 'sd-time' && el.tagName === 'FIELDSET') tag = 'sd-time-range';
  return { el, className, tag };
}

/** The closest component around an element, inside a root. */
export function ownerOf(node: HTMLElement, root: HTMLElement): AutoidOwner | undefined {
  for (let el: HTMLElement | null = node; el; el = el.parentElement) {
    const owner = ownerAt(el);
    // The frame of one side of a range belongs to the range.
    if (owner && !(owner.className === 'sd-input' && el.parentElement?.closest('.sd-time, .sd-date-range')))
      return owner;
    if (el === root) return;
  }
  return;
}

/** A field that shows its value as text, or a frame inside another field. It cannot have a `data-autoid`. */
export function needsNoAutoid(node: HTMLElement): boolean {
  if (!node.matches(REQUIRED_SELECTOR)) return false;
  if (
    node.parentElement?.closest(
      Object.keys(FIELDS)
        .map((name) => '.' + name)
        .join(','),
    )
  )
    return true;
  return !node.matches('.sd-button') && !node.querySelector('input, textarea, button, [role="combobox"]');
}
