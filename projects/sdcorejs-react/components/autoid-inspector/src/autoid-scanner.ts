// Adapted from SDCoreJS Angular v19 at 085d4788d (components/autoid-inspector/src/services/autoid-scanner.service.ts), MIT.
import { needsNoAutoid, ownerAt, ownerOf } from './autoid-components.js';
import type {
  AutoidElement,
  AutoidElementState,
  AutoidRegion,
  AutoidScannedElement,
  AutoidScanResult,
  AutoidScanRoot,
} from './autoid-inspector.model.js';

export const INSPECTOR = '.sd-autoid-inspector';

const STATE: Readonly<Record<keyof AutoidElementState, string>> = {
  disabled: 'data-disabled',
  loading: 'data-loading',
  empty: 'data-empty',
  invalid: 'data-invalid',
  opened: 'data-opened',
  count: 'data-count',
  dataValue: 'data-value',
  required: 'data-required',
  maxlength: 'data-maxlength',
  minlength: 'data-minlength',
  pattern: 'data-pattern',
  errorMessage: 'data-error-message',
  type: 'data-type',
  title: 'data-title',
  message: 'data-message',
};
function readState(node: HTMLElement): AutoidElementState {
  const state: AutoidElementState = {};
  for (const [key, attribute] of Object.entries(STATE)) {
    const value = node.getAttribute(attribute);
    if (value !== null) state[key as keyof AutoidElementState] = value;
  }
  return state;
}

const textOf = (el: Element | null | undefined) => el?.textContent?.replace(/\s+/gu, ' ').trim() ?? '';

/** Text of the elements a list of IDs names. */
export function textById(ids: string | null | undefined, root: ParentNode): string {
  return (ids?.trim().split(/\s+/u) ?? [])
    .map((id) => id && textOf(root.querySelector(`[id="${CSS.escape(id)}"]`)))
    .filter(Boolean)
    .join(' ');
}

function nameOf(node: HTMLElement, root: HTMLElement): string {
  // Another tab of the page can repeat an ID, so look in the root only.
  const label = node.id && textOf(root.querySelector(`label[for="${CSS.escape(node.id)}"]`));
  return (
    label ||
    textById(node.getAttribute('aria-labelledby'), root) ||
    ['aria-label', 'placeholder', 'title'].map((name) => node.getAttribute(name)?.trim()).find(Boolean) ||
    ''
  );
}

function valueOf(node: HTMLElement): string {
  // A password does not belong in an export.
  if (node instanceof HTMLInputElement && node.type === 'password') return '';
  const { value } = node as HTMLInputElement;
  if (typeof value === 'string' && value) return value;
  return (node.textContent ?? '').trim().slice(0, 80);
}

const visible = (node: HTMLElement) =>
  node.checkVisibility?.({ checkOpacity: false, checkVisibilityCSS: true }) ??
  node.getClientRects().length > 0;

const quoted = (value: string) => (value.includes('"') ? `'${value}'` : `"${value}"`);
export const xpathOf = (autoid: string) => `//*[@data-autoid=${quoted(autoid)}]`;

/** An XPath by position in the document, for an element without `data-autoid`. */
function fallbackXpath(node: HTMLElement): string {
  const owner = ownerAt(node);
  const path = owner
    ? `//*[contains(concat(" ", normalize-space(@class), " "), " ${owner.className} ")]`
    : '//' + node.tagName.toLowerCase();
  const same = node.ownerDocument.querySelectorAll(owner ? '.' + owner.className : node.tagName);
  return `(${path})[${[...same].indexOf(node) + 1}]`;
}

/** List the elements with a `data-autoid`, and the ones that need one. */
export function scanAutoids(roots: readonly AutoidScanRoot[], required = ''): AutoidScanResult {
  const rows: AutoidScannedElement[] = [];
  const regions: AutoidRegion[] = [];
  const counts = new Map<string, number>();

  for (const root of roots) {
    const groups = new Map<string, AutoidScannedElement[]>([[root.region.id, []]]);
    const tables = new Map<HTMLElement, AutoidRegion>();
    const ordinals = new Map<string, number>();
    regions.push(root.region);

    /** The elements of a table are a group of their own. The table itself belongs to the page. */
    const regionOf = (node: HTMLElement) => {
      if (root.region.kind === 'shell' || node.matches('.sd-table')) return root.region;
      const table = node.closest<HTMLElement>('.sd-table');
      const scope = table?.getAttribute('data-autoid');
      if (!table || !scope || !root.el.contains(table)) return root.region;
      let region = tables.get(table);
      if (!region) {
        const ordinal = (ordinals.get(scope) ?? 0) + 1;
        ordinals.set(scope, ordinal);
        region = { id: `${root.region.id}:table:${scope}:${ordinal}`, title: 'Bảng', kind: 'table', scope };
        tables.set(table, region);
        regions.push(region);
        groups.set(region.id, []);
      }
      return region;
    };
    const add = (node: HTMLElement, autoid: string) => {
      const region = regionOf(node);
      const owner = autoid ? ownerOf(node, root.el) : ownerAt(node);
      const element: AutoidElement = {
        region: region.id,
        visible: visible(node),
        stt: 0,
        name: nameOf(node, root.el),
        autoid,
        tag: owner?.tag ?? node.tagName.toLowerCase(),
        text: valueOf(node),
        xpath: autoid ? xpathOf(autoid) : fallbackXpath(node),
        duplicate: false,
        state: readState(node),
        tableScope: region.scope,
      };
      if (autoid) counts.set(autoid, (counts.get(autoid) ?? 0) + 1);
      else {
        element.missingAutoid = true;
        element.warning = 'Thiếu data-autoid — dùng xpath fallback theo vị trí (dev nên bổ sung autoid)';
      }
      groups.get(region.id)!.push({ element, node, root: root.el });
    };
    const inScope = (node: HTMLElement) =>
      !node.closest(INSPECTOR) && !root.excluded?.some((excluded) => excluded.contains(node));

    if (root.el.dataset['autoid'] && inScope(root.el)) add(root.el, root.el.dataset['autoid']);
    for (const node of root.el.querySelectorAll<HTMLElement>('[data-autoid]')) {
      const autoid = node.getAttribute('data-autoid');
      if (autoid && inScope(node)) add(node, autoid);
    }
    if (required) {
      for (const node of root.el.querySelectorAll<HTMLElement>(required)) {
        if (node.hasAttribute('data-autoid') || node.querySelector('[data-autoid]')) continue;
        if (inScope(node) && !needsNoAutoid(node)) add(node, '');
      }
    }
    for (const group of groups.values()) rows.push(...group);
  }

  rows.forEach(({ element }, index) => {
    element.stt = index + 1;
    element.duplicate = (counts.get(element.autoid) ?? 0) > 1;
  });
  return { rows, regions };
}
