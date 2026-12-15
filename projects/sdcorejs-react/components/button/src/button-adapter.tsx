import {
  BellOutlined,
  CheckOutlined,
  CloseOutlined,
  DeleteOutlined,
  DownOutlined,
  DownloadOutlined,
  EditOutlined,
  EllipsisOutlined,
  ExportOutlined,
  EyeOutlined,
  FilterOutlined,
  HistoryOutlined,
  MessageOutlined,
  MoreOutlined,
  PlusOutlined,
  QuestionOutlined,
  RightOutlined,
  SaveOutlined,
  SearchOutlined,
  SendOutlined,
  SettingOutlined,
  ShoppingCartOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import type { ReactNode } from 'react';
import type { SdButtonProps } from './button.types.js';

export const variants = { fill: 'solid', light: 'filled', outline: 'outlined', text: 'text' } as const;
export const sizes = { sm: 'small', md: 'medium', lg: 'large' } as const;
export const colors = {
  primary: 'primary',
  secondary: 'default',
  black: 'default',
  error: 'danger',
  warning: 'orange',
  success: 'green',
  info: 'cyan',
} as const;

export function flag(value: SdButtonProps['disabled']) {
  return value != null && value !== false && value !== 'false';
}

export function indicatorText(value: SdButtonProps['indicator'], limit: SdButtonProps['indicatorMax']) {
  if (value === true) return '';
  if (typeof value !== 'number' || !(value >= 1)) return null;
  const count = Math.floor(value);
  const max = limit != null && Number.isFinite(limit) && limit >= 1 ? Math.floor(limit) : 99;
  return count > max ? `${max}+` : String(count);
}

const icons = new Map<string, typeof SaveOutlined>(
  Object.entries({
    add: PlusOutlined,
    save: SaveOutlined,
    check: CheckOutlined,
    close: CloseOutlined,
    edit: EditOutlined,
    delete: DeleteOutlined,
    search: SearchOutlined,
    notifications: BellOutlined,
    settings: SettingOutlined,
    visibility: EyeOutlined,
    filter_list: FilterOutlined,
    filter_alt: FilterOutlined,
    download: DownloadOutlined,
    file_download: DownloadOutlined,
    more_vert: MoreOutlined,
    more_horiz: EllipsisOutlined,
    chevron_right: RightOutlined,
    expand_more: DownOutlined,
    open_in_new: ExportOutlined,
    send: SendOutlined,
    shopping_cart: ShoppingCartOutlined,
    chat: MessageOutlined,
    bolt: ThunderboltOutlined,
    restore: HistoryOutlined,
  }),
);

export function icon(value: ReactNode, fontSet?: SdButtonProps['fontSet']) {
  if (value == null || value === '' || typeof value === 'boolean') return null;
  let content = value;
  if (typeof value === 'string') {
    const Glyph = icons.get(value) ?? QuestionOutlined;
    content = fontSet && fontSet !== 'lucide' ? <span className={fontSet}>{value}</span> : <Glyph />;
  }
  return (
    <span className="sd-button__icon" aria-hidden="true">
      {content}
    </span>
  );
}
