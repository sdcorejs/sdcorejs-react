// Adapted from SDCoreJS Angular v19 at 085d4788d (components/autoid-inspector/src/services/autoid-highlight.service.ts), MIT.
import { REQUIRED_SELECTOR, ownerOf } from './autoid-components.js';
import type { AutoidScannedElement } from './autoid-inspector.model.js';

const ATTRIBUTE = 'data-sd-autoid-highlight';
const PRIMARY = 'var(--sd-primary, #005cbb)';
const MARKERS = {
  ok: { color: 'var(--sd-success, #2e7d32)', background: 'var(--sd-success-light, #d8f0d3)', line: 'solid' },
  duplicate: {
    color: 'var(--sd-error, #ba1a1a)',
    background: 'var(--sd-error-light, #ffdad6)',
    line: 'solid',
  },
  missing: {
    color: 'var(--sd-warning, #a66300)',
    background: 'var(--sd-warning-light, #ffddb0)',
    line: 'dashed',
  },
} as const;
type Marker = keyof typeof MARKERS;

/** A field or a button is marked as a whole. A table or a card would cover everything inside it. */
function targetOf({ element, node, root }: AutoidScannedElement): HTMLElement {
  if (element.missingAutoid) return node;
  const owner = ownerOf(node, root)?.el;
  return owner?.matches(REQUIRED_SELECTOR) ? owner : node;
}

/** Marks elements of the application with inline styles, and puts the styles back. */
export class AutoidHighlight {
  readonly #restore = new Map<HTMLElement, () => void>();
  #active?: { node: HTMLElement; restore: () => void };

  apply(rows: readonly AutoidScannedElement[]): void {
    this.clear();
    const markers = new Map<HTMLElement, Marker>();
    for (const row of rows) {
      const target = targetOf(row);
      const marker = row.element.duplicate ? 'duplicate' : row.element.missingAutoid ? 'missing' : 'ok';
      if (!markers.has(target) || marker === 'duplicate') markers.set(target, marker);
    }
    for (const [node, marker] of markers) this.#paint(node, marker);
  }

  applyActive(node: HTMLElement): void {
    if (this.#active?.node === node) return;
    this.clearActive();
    const { outline, outlineOffset, boxShadow } = node.style;
    this.#active = { node, restore: () => Object.assign(node.style, { outline, outlineOffset, boxShadow }) };
    node.style.outline = `2px solid ${PRIMARY}`;
    node.style.outlineOffset = '2px';
    node.style.boxShadow = `0 0 0 5px color-mix(in srgb, ${PRIMARY} 18%, transparent)`;
  }

  clearActive(): void {
    this.#active?.restore();
    this.#active = undefined;
  }

  clear(): void {
    this.clearActive();
    for (const restore of this.#restore.values()) restore();
    this.#restore.clear();
  }

  #paint(node: HTMLElement, marker: Marker): void {
    const { outline, outlineOffset, backgroundColor, borderRadius } = node.style;
    this.#restore.set(node, () => {
      Object.assign(node.style, { outline, outlineOffset, backgroundColor, borderRadius });
      node.removeAttribute(ATTRIBUTE);
      if (!node.getAttribute('style')) node.removeAttribute('style');
    });
    const { color, background, line } = MARKERS[marker];
    node.style.outline = `2px ${line} ${color}`;
    node.style.outlineOffset = '2px';
    node.style.backgroundColor = background;
    if (!node.style.borderRadius) node.style.borderRadius = '6px';
    node.setAttribute(ATTRIBUTE, marker);
  }
}
