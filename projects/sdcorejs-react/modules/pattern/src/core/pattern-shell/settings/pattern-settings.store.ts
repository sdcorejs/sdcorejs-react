// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/core/pattern-shell/settings), MIT.
import { ValueChannel, type SdValueObserver } from '../../../../../../services/subscription.js';
import type { PatternMockApiState } from '../../mock-api/mock-api.state.js';
import { readSessionValue, writeSessionValue } from '../../session-state.js';

/** Settings of `order` ("Tùy chỉnh hiển thị"): the parts of `SdPageList` + `SdTable` to show. */
export interface PatternOrderSettings {
  /** Status tabs in `subheader`. */
  readonly tabs: boolean;
  /** Score cards above the table. */
  readonly score: boolean;
  /** Keyword box of the search bar (off: `search.hideTerm`). */
  readonly keyword: boolean;
  /** "Kho xuất" dropdown of the search bar (`search.filters`). */
  readonly warehouse: boolean;
  /** Filter row under the columns (`hideInlineFilter: false`). */
  readonly inlineFilter: boolean;
  /** `hideInlineFilter: 'auto'`: hide the filter row while there are at most 10 rows. */
  readonly autoHide: boolean;
  /** The other filters of the search bar: fields without a column (`search.filters`). */
  readonly moreFilters: boolean;
  /** `filter.applyOn`: `'search'` adds the search button to the search bar. */
  readonly applyOn: 'commit' | 'search';
  /** `selector.visible`. */
  readonly selector: boolean;
  /** `reload.visible`, `export`, `config.visible`. */
  readonly footerButtons: boolean;
  /** Records the mock API serves (the first N of the seed). */
  readonly records: 0 | 3 | 20 | 128;
  /** `paginate.pageSize`. */
  readonly pageSize: 10 | 20 | 50;
  /** Read state the mock API forces on the list request. */
  readonly read: 'normal' | 'loading' | 'error';
  /** `autoCompact` of `SdPageList`. */
  readonly autoCompact: boolean;
  /** `detail` of `SdPageList`. */
  readonly detail: 'drawer' | 'page';
}

export const PATTERN_ORDER_SETTINGS_DEFAULTS: PatternOrderSettings = {
  tabs: false,
  score: false,
  keyword: true,
  warehouse: true,
  inlineFilter: true,
  autoHide: false,
  moreFilters: false,
  applyOn: 'commit',
  selector: false,
  footerButtons: true,
  records: 128,
  pageSize: 20,
  read: 'normal',
  autoCompact: true,
  detail: 'drawer',
};

const STORAGE_KEY = 'sd-pattern.order.settings';

/** `?cfg=<json>` of the address, so a link (or an e2e test) opens the screen with given settings. */
function fromUrl(url: string): Partial<PatternOrderSettings> {
  try {
    const raw = new URLSearchParams(url.split('#')[0]!.split('?')[1] ?? '').get('cfg');
    return raw ? object(JSON.parse(raw)) : {};
  } catch {
    return {};
  }
}

/** Anything but an object gives no settings. Names nobody knows are dropped. */
function object(value: unknown): Partial<PatternOrderSettings> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).filter(([key]) => key in PATTERN_ORDER_SETTINGS_DEFAULTS));
}

/**
 * State of the "Tùy chỉnh hiển thị" drawer, kept for the browser tab. Only the pattern screens have it: the order list
 * reads it to build its table option, the way a real screen would hard-code one choice.
 */
export class PatternSettingsStore {
  readonly #mock: Pick<PatternMockApiState, 'setReadOverride'> | null;
  readonly #settings: ValueChannel<PatternOrderSettings>;
  readonly #open = new ValueChannel(false);

  /** `url` is the address the screens open with. */
  constructor(mock: Pick<PatternMockApiState, 'setReadOverride'> | null, url = '') {
    this.#mock = mock;
    this.#settings = new ValueChannel<PatternOrderSettings>({
      ...PATTERN_ORDER_SETTINGS_DEFAULTS,
      ...object(readSessionValue<unknown>(STORAGE_KEY, {})),
      ...fromUrl(url),
    });
    // At once, before the first list request of the screen reads the mock API.
    this.#applyReadOverride();
  }

  get settings(): SdValueObserver<PatternOrderSettings> {
    return this.#settings;
  }

  /** The drawer is open (its button looks active). */
  get open(): SdValueObserver<boolean> {
    return this.#open;
  }

  readonly setOpen = (open: boolean): void => this.#open.next(open);

  set(change: Partial<PatternOrderSettings>): void {
    this.#settings.next({ ...this.#settings.value, ...change });
    writeSessionValue(STORAGE_KEY, this.#settings.value);
    this.#applyReadOverride();
  }

  /** "Mặc định": every setting back to its default. */
  reset(): void {
    this.#settings.next(PATTERN_ORDER_SETTINGS_DEFAULTS);
    writeSessionValue(STORAGE_KEY, undefined);
    this.#applyReadOverride();
  }

  /** "Số bản ghi" and "Trạng thái đọc" act on the mock API, not on the screen. */
  #applyReadOverride(): void {
    const { records, read } = this.#settings.value;
    this.#mock?.setReadOverride(
      'orders',
      records === 128 && read === 'normal' ? undefined : { limit: records, mode: read },
    );
  }
}
