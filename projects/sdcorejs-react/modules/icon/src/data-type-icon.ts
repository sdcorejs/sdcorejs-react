// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/icon/src/data-type-icon.ts), MIT.
import {
  AlignJustify,
  Banknote,
  Binary,
  Braces,
  Calculator,
  CalendarDays,
  CalendarRange,
  CircleChevronDown,
  Clock,
  Hash,
  Link,
  ListChecks,
  LockKeyhole,
  Mail,
  Network,
  Percent,
  Phone,
  SquareCheck,
  Tag,
  Text,
  Upload,
} from 'lucide-react';
import type { SdLucideIconRegistration } from '../../../components/icon/src/icon-config.js';

/**
 * Data types with an icon of their own. A key names the meaning of the data, not a form control. A type that holds
 * several values ends in `-multiple`.
 */
export type SdDataTypeIconKey =
  | 'string'
  | 'string-multiple'
  | 'email'
  | 'phone'
  | 'url'
  | 'password'
  | 'text'
  | 'number'
  | 'integer'
  | 'decimal'
  | 'currency'
  | 'percent'
  | 'boolean'
  | 'date'
  | 'date-multiple'
  | 'datetime'
  | 'time'
  | 'enum'
  | 'enum-multiple'
  | 'relation'
  | 'json'
  | 'file';

/** Material icon name of each data type. Lucide draws it through the default aliases. */
export const SD_DATA_TYPE_ICON: Readonly<Record<SdDataTypeIconKey, string>> = {
  string: 'text_fields',
  'string-multiple': 'label',
  email: 'mail',
  phone: 'call',
  url: 'link',
  password: 'lock',
  text: 'notes',
  number: 'numbers',
  integer: 'pin',
  decimal: 'calculate',
  currency: 'payments',
  percent: 'percent',
  boolean: 'check_box',
  date: 'calendar_month',
  'date-multiple': 'event_note',
  datetime: 'schedule',
  time: 'access_time',
  enum: 'arrow_drop_down_circle',
  'enum-multiple': 'checklist',
  relation: 'hub',
  json: 'data_object',
  file: 'upload_file',
};

/** Translation key of each data type name. Translate it with `useSdI18n().t`. */
export const SD_DATA_TYPE_LABEL_KEY = /*#__PURE__*/ labelKeys();
function labelKeys() {
  const keys = Object.keys(SD_DATA_TYPE_ICON) as SdDataTypeIconKey[];
  return Object.fromEntries(keys.map((key) => [key, `core.data-type.${key}`])) as {
    readonly [Key in SdDataTypeIconKey]: `core.data-type.${Key}`;
  };
}

/** The Lucide icons of all data types. They are built in, so the application does not have to register them. */
export const SD_DATA_TYPE_LUCIDE_ICONS: readonly SdLucideIconRegistration[] = [
  AlignJustify,
  Banknote,
  Binary,
  Braces,
  Calculator,
  CalendarDays,
  CalendarRange,
  CircleChevronDown,
  Clock,
  Hash,
  Link,
  ListChecks,
  LockKeyhole,
  Mail,
  Network,
  Percent,
  Phone,
  SquareCheck,
  Tag,
  Text,
  Upload,
];

/** Icon name of a data type. An empty or unknown key gives `tune`, as in the query bar and the query builder. */
export function sdDataTypeIcon(key: SdDataTypeIconKey | (string & {}) | null | undefined): string {
  return key && Object.hasOwn(SD_DATA_TYPE_ICON, key) ? SD_DATA_TYPE_ICON[key as SdDataTypeIconKey] : 'tune';
}
