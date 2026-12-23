// Adapted from SDCoreJS Angular v19 at 085d4788d (components/autoid-inspector/src/autoid-inspector.component.ts), MIT.
import { SdUtilities } from '../../../utilities/extensions/index.js';
import { ValueChannel } from '../../../services/subscription.js';
import { auditAutoids } from './autoid-audit.js';
import { REQUIRED_SELECTOR } from './autoid-components.js';
import { AUTOID_EXPORT_FORMATS, serializeAutoids } from './autoid-export.js';
import { AutoidHighlight } from './autoid-highlight.js';
import type { SdAutoidInspectorConfiguration } from './autoid-inspector.configuration.js';
import type {
  AutoidAuditResult,
  AutoidBundle,
  AutoidElement,
  AutoidExportFormat,
  AutoidExportMeta,
  AutoidScannedElement,
  AutoidScanResult,
  AutoidStep,
} from './autoid-inspector.model.js';
import { INSPECTOR, scanAutoids, xpathOf } from './autoid-scanner.js';
import { observeScope, resolveScope, type AutoidScope } from './autoid-scope.js';

const STORAGE_KEY = 'sd-autoid-inspector.steps';
const RESCAN_MS = 150;
const TOAST_MS = 1800;

export interface InspectorState {
  open: boolean;
  highlightOn: boolean;
  view: 'list' | 'export';
  picking: boolean;
  filter: string;
  issuesOnly: boolean;
  /** The element of the chosen row. */
  selected?: HTMLElement;
  /** Label beside the element under the pointer. */
  label?: { text: string; top: number; left: number; above: boolean };
  toast: string;
  scope: AutoidScope;
  scan: AutoidScanResult;
  audit: AutoidAuditResult;
  /** Groups the user closed. */
  collapsed: ReadonlySet<string>;
  /** Groups the user leaves out of the export. */
  excluded: ReadonlySet<string>;
  steps: readonly AutoidStep[];
  requirement: string;
  format: AutoidExportFormat;
  /** When the export view opened. */
  generatedAt?: string;
}

const noScan: AutoidScanResult = { rows: [], regions: [] };
const initial: InspectorState = {
  open: false,
  highlightOn: true,
  view: 'list',
  picking: false,
  filter: '',
  issuesOnly: false,
  toast: '',
  scope: { roots: [], tabName: '', otherTabs: 0, path: '' },
  scan: noScan,
  audit: auditAutoids([]),
  collapsed: new Set(),
  excluded: new Set(),
  steps: [],
  requirement: '',
  format: 'md',
};

function toggled(set: ReadonlySet<string>, id: string): ReadonlySet<string> {
  const next = new Set(set);
  if (!next.delete(id)) next.add(id);
  return next;
}

/** Name of the screen: the page and the layer on top. */
export function screenName({ tabName, roots }: AutoidScope): string {
  const overlay = roots.find(({ region }) => region.kind === 'overlay');
  return overlay ? `${tabName} · ${overlay.region.title}` : tabName;
}
export function summaryOf(steps: readonly AutoidStep[]): string {
  const total = steps.reduce((count, step) => count + step.elements.length, 0);
  return steps.length ? `${steps.length} bước · ${total} phần tử` : 'Gói trống';
}
export const bundleOf = ({ steps, requirement, generatedAt }: InspectorState): AutoidBundle => ({
  steps,
  requirement,
  generatedAt: generatedAt ?? new Date().toISOString(),
  origin: globalThis.location?.origin ?? '',
});

/** What the inspector knows and does, apart from React. The page can change while it is open. */
export class InspectorSession {
  readonly state = new ValueChannel<InspectorState>(initial);
  readonly #highlight = new AutoidHighlight();
  #config: SdAutoidInspectorConfiguration = {};
  #disabled = true;
  #scanned = false;
  #stop?: () => void;
  #refreshTimer?: ReturnType<typeof setTimeout>;
  #toastTimer?: ReturnType<typeof setTimeout>;
  #cursor = '';

  /** Called with every new configuration. */
  configure(config: SdAutoidInspectorConfiguration, disabled: boolean): void {
    this.#config = config;
    this.#disabled = disabled;
    if (disabled) this.dispose();
    else this.#schedule();
  }
  /** Take every mark off the page. The bundle stays. */
  dispose(): void {
    this.closePanel();
    this.#highlight.clear();
    this.#stop?.();
    this.#stop = undefined;
    this.#scanned = false;
    clearTimeout(this.#refreshTimer);
    clearTimeout(this.#toastTimer);
    if (this.state.value.toast) this.#set({ toast: '' });
  }

  get open(): boolean {
    return this.state.value.open;
  }
  get highlightOn(): boolean {
    return this.state.value.highlightOn;
  }
  get elements(): readonly AutoidElement[] {
    return this.state.value.scan.rows.map((row) => row.element);
  }
  get audit(): AutoidAuditResult {
    return this.state.value.audit;
  }
  get steps(): readonly AutoidStep[] {
    return this.state.value.steps;
  }

  openPanel = (): void => {
    if (this.#disabled) return;
    this.#set({ open: true, view: 'list' });
    this.refresh();
  };
  closePanel = (): void => {
    this.stopPick();
    this.clearActive();
    if (this.open) this.#set({ open: false });
  };
  togglePanel = (): void => {
    if (this.open) this.closePanel();
    else this.openPanel();
  };

  refresh = (): void => {
    if (this.#disabled) return;
    clearTimeout(this.#refreshTimer);
    this.clearActive();
    this.#highlight.clear();
    const scope = resolveScope(this.#config, document);
    const required = [...new Set([REQUIRED_SELECTOR, ...(this.#config.extraRequireSelectors ?? [])])];
    const scan = scanAutoids(scope.roots, required.join(','));
    const { selected, highlightOn } = this.state.value;
    this.#set({
      scope,
      scan,
      audit: auditAutoids(scan.rows),
      selected: scan.rows.some((row) => row.node === selected) ? selected : undefined,
    });
    if (highlightOn) this.#highlight.apply(scan.rows);
    this.#scanned = true;
    this.#stop ??= observeScope(document, (overlays) => {
      if (!overlays || (this.#config.includeOverlays ?? true)) this.#schedule();
    });
  };
  toggleHighlight = (): void => {
    this.#set({ highlightOn: !this.highlightOn });
    if (this.highlightOn) return this.refresh();
    this.clearActive();
    this.#highlight.clear();
  };

  copyXpath = (autoid: string): Promise<void> => this.#copy(xpathOf(autoid), `Đã copy XPath · ${autoid}`);
  copyRow({ element }: AutoidScannedElement): Promise<void> {
    return element.autoid
      ? this.copyXpath(element.autoid)
      : this.#copy(element.xpath, 'Đã copy XPath dự phòng');
  }

  captureStep = (label?: string): AutoidStep | undefined => {
    if (this.#disabled) return;
    this.refresh();
    const { scope, scan, excluded, steps } = this.state.value;
    const rows = scan.rows.filter((row) => !excluded.has(row.element.region));
    const regions = new Set(rows.map((row) => row.element.region));
    const used = new Set(steps.map((step) => step.label));
    const base = label?.trim() || screenName(scope);
    let unique = base;
    for (let suffix = 2; used.has(unique); suffix++) unique = `${base} (${suffix})`;
    const step: AutoidStep = {
      id: SdUtilities.generateUuid(),
      label: unique,
      tabName: scope.tabName,
      meta: this.#meta(),
      regions: scan.regions.filter((region) => regions.has(region.id)),
      elements: rows.map((row) => row.element),
    };
    this.#save({ steps: [...steps, step] });
    this.#say(`Đã thêm bước ${steps.length + 1} · ${step.elements.length} phần tử`);
    return step;
  };
  removeStep = (id: string): void => this.#save({ steps: this.steps.filter((step) => step.id !== id) });
  clearSteps = (): void => this.#save({ steps: [] });
  setRequirement = (requirement: string): void => this.#save({ requirement });

  copyBundle = async (format: AutoidExportFormat): Promise<void> => {
    if (!this.steps.length) return;
    await this.#copy(
      serializeAutoids(bundleOf(this.state.value), format),
      `Đã copy ${AUTOID_EXPORT_FORMATS[format].label} · ${summaryOf(this.steps)}`,
    );
  };
  exportBundle = (format: AutoidExportFormat): void => {
    if (!this.steps.length) return;
    const { mime, extension } = AUTOID_EXPORT_FORMATS[format];
    const name = SdUtilities.changeAliasLowerCase(document.title)
      .replace(/[^a-z0-9]+/gu, '-')
      .replace(/^-|-$/gu, '');
    SdUtilities.downloadBlob(
      new Blob([serializeAutoids(bundleOf(this.state.value), format)], { type: mime }),
      `${name || 'autoid'}-${Date.now()}.${extension}`,
    );
  };
  openExport = (): void => {
    this.stopPick();
    if (!this.steps.length) this.captureStep();
    this.#set({ generatedAt: new Date().toISOString(), view: 'export' });
  };

  startPick = (): void => {
    const { open, view, picking } = this.state.value;
    if (this.#disabled || !open || view !== 'list' || picking) return;
    const { style } = document.documentElement;
    this.#cursor = style.cursor;
    style.cursor = 'crosshair';
    document.addEventListener('mouseover', this.#pickHover, true);
    document.addEventListener('click', this.#pickClick, true);
    document.addEventListener('keydown', this.#pickEscape, true);
    this.#set({ picking: true });
  };
  stopPick = (): void => {
    if (!this.state.value.picking) return;
    document.documentElement.style.cursor = this.#cursor;
    document.removeEventListener('mouseover', this.#pickHover, true);
    document.removeEventListener('click', this.#pickClick, true);
    document.removeEventListener('keydown', this.#pickEscape, true);
    this.#set({ picking: false });
    this.clearActive();
  };

  /** Read the bundle of this browser tab. */
  restore(): void {
    try {
      const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null') as {
        version?: number;
        steps?: AutoidStep[];
        requirement?: unknown;
      } | null;
      const valid =
        saved?.version === 2 &&
        Array.isArray(saved.steps) &&
        saved.steps.every(
          (step) =>
            typeof step?.id === 'string' &&
            typeof step.label === 'string' &&
            !!step.meta &&
            Array.isArray(step.regions) &&
            Array.isArray(step.elements),
        );
      if (valid)
        this.#set({
          steps: saved.steps,
          requirement: typeof saved.requirement === 'string' ? saved.requirement : '',
        });
    } catch {
      // The page can refuse storage. The bundle then lives as long as the page.
    }
  }

  patch(
    change: Pick<Partial<InspectorState>, 'filter' | 'issuesOnly' | 'view' | 'format' | 'selected'>,
  ): void {
    this.#set(change);
  }
  toggleGroup(id: string): void {
    this.#set({ collapsed: toggled(this.state.value.collapsed, id) });
  }
  toggleExport(id: string): void {
    this.#set({ excluded: toggled(this.state.value.excluded, id) });
  }
  hover({ element, node }: AutoidScannedElement): void {
    if (!node.isConnected || !element.visible) return;
    this.#highlight.applyActive(node);
    const rect = node.getBoundingClientRect();
    const above = rect.top >= 24;
    this.#set({
      label: {
        text: element.autoid || element.xpath,
        top: above ? rect.top - 6 : rect.bottom + 6,
        left: Math.max(4, rect.left),
        above,
      },
    });
  }
  clearActive = (): void => {
    this.#highlight.clearActive();
    if (this.state.value.label) this.#set({ label: undefined });
  };

  #set(change: Partial<InspectorState>): void {
    this.state.next({ ...this.state.value, ...change });
  }
  #save(change: Pick<Partial<InspectorState>, 'steps' | 'requirement'>): void {
    this.#set(change);
    const { steps, requirement } = this.state.value;
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 2, steps, requirement }));
    } catch {
      // Copy and download work without storage.
    }
  }
  #schedule(): void {
    clearTimeout(this.#refreshTimer);
    if (!this.#scanned || !(this.open || this.highlightOn)) return;
    this.#refreshTimer = setTimeout(this.refresh, RESCAN_MS);
  }
  async #copy(text: string, done: string): Promise<void> {
    try {
      await SdUtilities.copyToClipboard(text);
      this.#say(done);
    } catch {
      this.#say('Không thể ghi vào clipboard');
    }
  }
  #say(toast: string): void {
    clearTimeout(this.#toastTimer);
    this.#set({ toast });
    this.#toastTimer = setTimeout(() => this.#set({ toast: '' }), TOAST_MS);
  }
  #meta(): AutoidExportMeta {
    const { href, pathname, search } = document.location;
    const { params } = this.#config;
    return {
      pageUrl: pathname + search,
      pageTitle: document.title || 'Trang',
      timestamp: new Date().toISOString(),
      url: href,
      pathname,
      search,
      queryParams: Object.fromEntries(new URLSearchParams(search)),
      params: params && Object.keys(params).length ? { ...params } : undefined,
    };
  }

  #rowAt(target: EventTarget | null): AutoidScannedElement | undefined {
    if (!(target instanceof Element) || target.closest(INSPECTOR)) return;
    const { rows } = this.state.value.scan;
    for (let node: Element | null = target; node; node = node.parentElement) {
      const row = rows.find((item) => item.node === node);
      if (row) return row;
    }
    return;
  }
  #pickHover = (event: MouseEvent): void => {
    const row = this.#rowAt(event.target);
    if (row) this.hover(row);
    else this.clearActive();
  };
  #pickClick = (event: MouseEvent): void => {
    const row = this.#rowAt(event.target);
    if (!row) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    this.stopPick();
    const collapsed = new Set(this.state.value.collapsed);
    collapsed.delete(row.element.region);
    this.#set({ filter: '', issuesOnly: false, collapsed, selected: row.node });
    this.#picked?.(row);
  };
  #picked?: (row: AutoidScannedElement) => void;
  /** The panel brings the row into view. */
  onPicked(listener: (row: AutoidScannedElement) => void): () => void {
    this.#picked = listener;
    return () => {
      this.#picked = undefined;
    };
  }
  #pickEscape = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopImmediatePropagation();
    this.stopPick();
  };
}
