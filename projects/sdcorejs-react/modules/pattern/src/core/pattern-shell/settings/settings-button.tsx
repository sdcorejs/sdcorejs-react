// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/core/pattern-shell/settings), MIT.
import { SdButton } from '../../../../../../components/button/index.js';
import { SdSideDrawer } from '../../../../../../components/side-drawer/index.js';
import { SdSegmentedComponent, type SdSegmentedItem } from '../../../../../../forms/segmented/index.js';
import { SdSwitch } from '../../../../../../forms/switch/index.js';
import { useObserved } from '../../../../../../services/use-observed.js';
import { usePatternRuntime } from '../../pattern-runtime.js';
import { usePatternShell } from '../shell/pattern-shell-context.js';
import type { PatternOrderSettings } from './pattern-settings.store.js';

type Key = keyof PatternOrderSettings;
type BooleanKey = { [K in Key]: PatternOrderSettings[K] extends boolean ? K : never }[Key];

interface Row {
  readonly key: Key;
  readonly label: string;
  /** The option behind it. */
  readonly hint: string;
  /** Without choices the row is a switch. */
  readonly items?: readonly SdSegmentedItem<string | number>[];
  /** Setting that must be on for this one to apply. */
  readonly requires?: BooleanKey;
}

const numbers = (values: readonly number[]) => values.map((value) => ({ value, label: String(value) }));

const GROUPS: readonly { readonly title: string; readonly rows: readonly Row[] }[] = [
  {
    title: 'Vùng của trang',
    rows: [
      { key: 'tabs', label: 'Tab trạng thái', hint: 'subheader · SdViewTabs' },
      { key: 'score', label: 'Score card', hint: 'nội dung phía trên SdTable' },
    ],
  },
  {
    title: 'SdTable · tìm và lọc',
    rows: [
      { key: 'keyword', label: 'Ô từ khoá', hint: 'filter.search' },
      { key: 'warehouse', label: 'Dropdown Kho xuất', hint: 'search.filters' },
      { key: 'moreFilters', label: 'Ô lọc không có cột', hint: 'search.filters' },
      { key: 'inlineFilter', label: 'Filter dưới cột', hint: 'hideInlineFilter: false' },
      {
        key: 'autoHide',
        label: 'Tự ẩn khi ≤ 10 dòng',
        hint: "hideInlineFilter: 'auto'",
        requires: 'inlineFilter',
      },
      {
        key: 'applyOn',
        label: 'Áp dụng bộ lọc',
        hint: 'filter.applyOn',
        items: [
          { value: 'commit', label: 'Khi chọn' },
          { value: 'search', label: 'Nút Tìm kiếm' },
        ],
      },
    ],
  },
  {
    title: 'SdTable · chọn và footer',
    rows: [
      { key: 'selector', label: 'Cột chọn nhiều', hint: 'selector.visible' },
      {
        key: 'footerButtons',
        label: 'Nút Tải lại / Xuất dữ liệu / Thiết lập',
        hint: 'reload.visible · export · config.visible',
      },
    ],
  },
  {
    title: 'Dữ liệu và trạng thái',
    rows: [
      {
        key: 'records',
        label: 'Số bản ghi',
        hint: 'mock API cắt dữ liệu mẫu',
        items: numbers([0, 3, 20, 128]),
      },
      {
        key: 'pageSize',
        label: 'Số dòng mỗi trang',
        hint: 'paginate.pageSize',
        items: numbers([10, 20, 50]),
      },
      {
        key: 'read',
        label: 'Trạng thái đọc',
        hint: 'mock API',
        items: [
          { value: 'normal', label: 'Bình thường' },
          { value: 'loading', label: 'Đang tải' },
          { value: 'error', label: 'Lỗi' },
        ],
      },
      { key: 'autoCompact', label: 'Thu gọn khi thấp', hint: 'autoCompact' },
    ],
  },
  {
    title: 'Chi tiết',
    rows: [
      {
        key: 'detail',
        label: 'Mở chi tiết',
        hint: 'detail của SdPageList',
        items: [
          { value: 'drawer', label: 'Drawer' },
          { value: 'page', label: 'Trang' },
        ],
      },
    ],
  },
];

export interface SettingsButtonProps {
  /** A status link shows the tabs for this list only. The switch follows without saving a preference. */
  tabsFromLink: boolean;
  /** The user decided about the tabs: the link no longer does. */
  onTabsFromLinkChange: (value: boolean) => void;
}

/**
 * "Tuỳ chỉnh hiển thị" of the order list: a button for the header of the list and a 340px drawer inside the frame of the
 * patterns, so the list keeps scrolling. Only the pattern screens have it; it is not part of the feature code.
 */
export function SettingsButton({ tabsFromLink, onTabsFromLinkChange }: SettingsButtonProps) {
  const { settings: store } = usePatternRuntime();
  const { body } = usePatternShell();
  const settings = useObserved(store.settings);
  const open = useObserved(store.open);

  function change(key: Key, value: unknown) {
    if (key === 'tabs') onTabsFromLinkChange(false);
    store.set({ [key]: value });
  }

  return (
    <>
      <SdButton
        title="Tuỳ chỉnh hiển thị"
        prefixIcon="tune"
        autoId="pattern-settings"
        type={open ? 'light' : 'outline'}
        color={open ? 'primary' : 'secondary'}
        onClick={() => store.setOpen(!open)}
      />
      <SdSideDrawer
        open={open}
        onOpenChange={store.setOpen}
        title="Tuỳ chỉnh hiển thị"
        width="340px"
        autoId="pattern-settings"
        container={body}
        headerRight={
          <SdButton
            title="Mặc định"
            type="text"
            autoId="pattern-settings-reset"
            onClick={() => {
              onTabsFromLinkChange(false);
              store.reset();
            }}
          />
        }
      >
        <div className="sd-pattern-settings">
          {GROUPS.map((group) => (
            <div
              key={group.title}
              className="sd-pattern-settings__group"
              role="group"
              aria-label={group.title}
            >
              <div className="sd-pattern-settings__title">{group.title}</div>
              {group.rows.map(({ key, label, hint, items, requires }) => {
                const disabled = !!requires && !settings[requires];
                const value = settings[key];
                return (
                  <div key={key} className="sd-pattern-settings__row" data-disabled={disabled || undefined}>
                    <div className="sd-pattern-settings__text">
                      <span>{label}</span>
                      <span className="sd-pattern-settings__hint">{hint}</span>
                    </div>
                    {items ? (
                      <SdSegmentedComponent
                        size="sm"
                        ariaLabel={label}
                        autoId={'pattern-setting-' + key}
                        disabled={disabled}
                        items={items}
                        model={value as string | number}
                        onSdChange={(next) => change(key, next)}
                      />
                    ) : (
                      <SdSwitch
                        size="sm"
                        aria-label={label}
                        autoId={'pattern-setting-' + key}
                        disabled={disabled}
                        model={!!value || (key === 'tabs' && tabsFromLink)}
                        onModelChange={(next) => change(key, !!next)}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </SdSideDrawer>
    </>
  );
}
