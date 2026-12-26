// Adapted from SDCoreJS Angular v19 at 085d4788d (components/autoid-inspector/src/models), MIT.

/** State the component writes beside `data-autoid`. Every value is the text of the attribute. */
export interface AutoidElementState {
  disabled?: string;
  loading?: string;
  empty?: string;
  invalid?: string;
  opened?: string;
  count?: string;
  /** Text of `data-value`. `AutoidElement.text` has the text a person sees. */
  dataValue?: string;
  required?: string;
  maxlength?: string;
  minlength?: string;
  pattern?: string;
  errorMessage?: string;
  /** Kind, title and message of a toast. */
  type?: string;
  title?: string;
  message?: string;
}

export interface AutoidRegion {
  id: string;
  kind: 'overlay' | 'page' | 'table' | 'shell';
  title: string;
  scope?: string;
}

export interface AutoidElement {
  region: string;
  visible: boolean;
  /** Position in the list, from 1. */
  stt: number;
  name: string;
  autoid: string;
  /** The component around the element, for example `sd-input`. Otherwise its HTML tag. */
  tag: string;
  /** Text of the element or value of the native field, at most 80 characters of text. */
  text: string;
  xpath: string;
  duplicate: boolean;
  state: AutoidElementState;
  /** `data-autoid` of the table around the element. */
  tableScope?: string;
  /** The element should have a `data-autoid` and has none. Its `xpath` depends on its position. */
  missingAutoid?: boolean;
  warning?: string;
}

export interface AutoidMissing {
  tag: string;
  selector: string;
  outerHtmlPreview: string;
  nameHint: string;
}

export interface AutoidAuditResult {
  total: number;
  /** How often each repeated `data-autoid` occurs. */
  duplicates: Readonly<Record<string, number>>;
  duplicateCount: number;
  missing: readonly AutoidMissing[];
  missingCount: number;
}

export interface AutoidExportMeta {
  pageUrl: string;
  pageTitle: string;
  timestamp: string;
  url: string;
  pathname: string;
  search: string;
  queryParams: Record<string, string>;
  params?: Record<string, string>;
}

export type AutoidExportFormat = 'md' | 'json' | 'csv';

/** One screen of the bundle. */
export interface AutoidStep {
  id: string;
  label: string;
  tabName?: string;
  meta: AutoidExportMeta;
  regions: AutoidRegion[];
  elements: AutoidElement[];
}

export interface AutoidBundle {
  steps: readonly AutoidStep[];
  requirement?: string;
  generatedAt: string;
  origin: string;
}

export interface AutoidScanRoot {
  region: AutoidRegion;
  el: HTMLElement;
  /** Parts of the root that belong to another region, or to none. */
  excluded?: readonly HTMLElement[];
}

export interface AutoidScannedElement {
  element: AutoidElement;
  node: HTMLElement;
  root: HTMLElement;
}

export interface AutoidScanResult {
  rows: readonly AutoidScannedElement[];
  regions: readonly AutoidRegion[];
}
