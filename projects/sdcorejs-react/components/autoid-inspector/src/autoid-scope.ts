// Adapted from SDCoreJS Angular v19 at 085d4788d (components/autoid-inspector/src/services/autoid-scope.service.ts), MIT.
import type { AutoidScanRoot } from './autoid-inspector.model.js';
import type { SdAutoidInspectorConfiguration } from './autoid-inspector.configuration.js';
import { INSPECTOR, textById } from './autoid-scanner.js';

/** Dialogs, menus and lists of options, of this library and of Ant Design. */
const OVERLAY = [
  '.ant-modal-wrap',
  '.ant-drawer',
  '.ant-dropdown',
  '.ant-popover',
  '.ant-select-dropdown',
  '.ant-picker-dropdown',
  '.sd-popup',
  '.sd-window',
  '.sd-notify',
].join(',');
const TITLE = '.ant-modal-title, .ant-drawer-title';
const PANE = '.sd-tab-router__pane';
/** Pages of the tab router that wait in the background. */
const WAITING = PANE + '[data-active="false"]';

export interface AutoidScope {
  roots: readonly AutoidScanRoot[];
  tabName: string;
  /** Icon of the open tab. */
  tabIcon?: string;
  /** Open tabs whose pages are left out. */
  otherTabs: number;
  path: string;
}

/** A closed layer can stay in the document. */
function isOpen(el: HTMLElement): boolean {
  if (el.matches('[hidden], [aria-hidden="true"]') || !el.childElementCount || el.closest(INSPECTOR))
    return false;
  if (el.matches('.ant-drawer:not(.ant-drawer-open)')) return false;
  if (el.matches('.sd-notify')) return !!el.querySelector('.sd-toast');
  return el.checkVisibility?.() ?? getComputedStyle(el).display !== 'none';
}
const layers = (doc: Document) => [...doc.querySelectorAll<HTMLElement>(OVERLAY)];

function titleOf(overlay: HTMLElement): string | undefined {
  const selector = '[role="dialog"], [role="alertdialog"]';
  const dialog = overlay.matches(selector) ? overlay : overlay.querySelector(selector);
  return (
    textById(dialog?.getAttribute('aria-labelledby'), overlay.ownerDocument) ||
    overlay.querySelector(TITLE)?.textContent?.trim() ||
    dialog?.getAttribute('aria-label')?.trim() ||
    overlay.getAttribute('aria-label')?.trim() ||
    overlay.querySelector('[data-autoid]')?.getAttribute('data-autoid') ||
    undefined
  );
}

const ids = new WeakMap<HTMLElement, number>();
let sequence = 0;
function idOf(el: HTMLElement): number {
  let id = ids.get(el);
  if (!id) ids.set(el, (id = ++sequence));
  return id;
}

/** The parts of the page to scan, the newest layer first. */
export function resolveScope(config: SdAutoidInspectorConfiguration, doc: Document): AutoidScope {
  const overlays = layers(doc);
  const pane = doc.querySelector<HTMLElement>(PANE + '[data-active="true"]');
  const outlet = pane?.closest<HTMLElement>('.sd-tab-router');
  const tab = pane && doc.getElementById(pane.getAttribute('aria-labelledby') ?? '');
  const page = pane ?? config.root ?? doc.body;
  const roots: AutoidScanRoot[] = [];
  if (config.includeOverlays ?? true) {
    for (const el of overlays.filter(isOpen).reverse()) {
      const title = titleOf(el) || `Lớp nổi ${roots.length + 1}`;
      roots.push({
        el,
        region: { id: `overlay:${idOf(el)}`, kind: 'overlay', title },
        // A list of options can open inside a dialog. It has its own group.
        excluded: overlays.filter((other) => other !== el && el.contains(other)),
      });
    }
  }
  roots.push({
    el: page,
    region: { id: `page:${idOf(page)}`, kind: 'page', title: 'Trang' },
    excluded: [
      ...overlays.filter((other) => !other.contains(page)),
      // A page can hold tabs of its own.
      ...page.querySelectorAll<HTMLElement>(WAITING),
    ],
  });
  if (config.includeShell && page !== doc.body) {
    roots.push({
      el: doc.body,
      region: { id: 'shell', kind: 'shell', title: 'Khung app' },
      excluded: [...overlays, outlet ?? page],
    });
  }
  return {
    roots,
    tabName: tab?.querySelector('.sd-tab-router__name')?.textContent || doc.title || 'Trang',
    tabIcon: tab?.querySelector<HTMLElement>('[data-icon]')?.dataset['icon'],
    otherTabs: outlet?.querySelectorAll(WAITING).length ?? 0,
    path: doc.location.pathname + doc.location.search,
  };
}

/** Tell when a layer opens or closes, and when the application moves to another address. */
export function observeScope(doc: Document, onChange: (overlays: boolean) => void): () => void {
  const observed = new WeakSet<HTMLElement>();
  const read = () => {
    const all = layers(doc);
    for (const el of all) {
      if (observed.has(el)) continue;
      observed.add(el);
      observer.observe(el, {
        attributes: true,
        attributeFilter: ['class', 'style', 'hidden', 'aria-hidden'],
      });
    }
    return all.filter(isOpen);
  };
  const observer = new MutationObserver(() => {
    const next = read();
    const moved = href !== doc.location.href;
    const changed = next.length !== open.length || next.some((el, index) => el !== open[index]);
    href = doc.location.href;
    open = next;
    if (moved || changed) onChange(!moved);
  });
  let href = doc.location.href;
  let open = read();
  observer.observe(doc.body, { childList: true, subtree: true });
  return () => observer.disconnect();
}
