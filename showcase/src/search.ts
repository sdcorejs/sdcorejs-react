/** Other words that readers type for a page. The names, the groups and the descriptions are searched anyway. */
const words: Record<string, string> = {
  start: 'cai dat install npm bat dau getting started font',
  theme: 'theme mau sac color dark mode che do toi font chu',
  i18n: 'translation locale dich',
  forms: 'form bieu mau validate validation kiem tra luu useSdForm submit',
  button: 'nut bam click menu',
  badge: 'nhan tag trang thai status',
  avatar: 'anh dai dien user',
  modal: 'dialog hop thoai popup cua so',
  'side-drawer': 'drawer ngan keo panel',
  confirm: 'dialog hop thoai xac nhan alert',
  notify: 'toast thong bao message snackbar',
  tooltip: 'goi y popover',
  layout: 'menu sidebar thanh ben navigation',
  tab: 'tabs the',
  stepper: 'wizard buoc quy trinh',
  table: 'bang grid danh sach datagrid list loc filter phan trang',
  'query-bar': 'filter bo loc tim kiem',
  'query-builder': 'filter bo loc dieu kien rule',
  tree: 'cay phan cap',
  input: 'textbox text field o nhap van ban',
  'input-number': 'so tien number',
  textarea: 'nhieu dong van ban',
  select: 'dropdown combobox chon danh sach',
  autocomplete: 'dropdown combobox goi y',
  'tree-select': 'dropdown cay',
  'entity-picker': 'dropdown lookup tra cuu',
  date: 'datepicker ngay lich',
  datetime: 'datepicker ngay gio lich',
  'date-range': 'datepicker khoang ngay tu den lich',
  time: 'timepicker gio',
  checkbox: 'o chon tick',
  radio: 'lua chon option',
  switch: 'toggle bat tat',
  'upload-file': 'tep dinh kem attachment',
  'import-excel': 'nhap excel xlsx',
  excel: 'xuat export xlsx',
  calendar: 'lich su kien event',
  scheduler: 'lich timeline',
  icon: 'bieu tuong lucide material',
  permission: 'quyen role',
  auth: 'dang nhap login',
  keycloak: 'dang nhap login sso',
  editor: 'soan thao rich text wysiwyg',
};

/** Without accents and case, so "bieu mau" finds "Biểu mẫu". */
export const plain = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd').replaceAll('Đ', 'D').toLowerCase();

export interface Entry {
  path: string;
  name: string;
  group: string;
  description: string;
}

function rank({ path, name, group, description }: Entry, query: string) {
  const title = plain(name);
  const names = [title, title.replace(/^sd/, ''), path];
  if (names.includes(query)) return 0;
  if (names.some((text) => text.startsWith(query))) return 1;
  if (names.some((text) => text.includes(query))) return 2;
  const known = plain(words[path] ?? '');
  if (` ${known}`.includes(' ' + query)) return 3;
  if (plain(group).includes(query)) return 4;
  // Every word, in any order.
  const all = [title, path, known, plain(group), plain(description)].join(' ');
  return query.split(/\s+/).every((word) => all.includes(word)) ? 5 : undefined;
}

/** The pages that fit, the closest names first. All of them in their own order without a query. */
export function find<T extends Entry>(pages: readonly T[], text: string): readonly T[] {
  const query = plain(text).trim();
  if (!query) return pages;
  return pages
    .map((page, index) => ({ page, index, rank: rank(page, query) }))
    .filter((item) => item.rank !== undefined)
    .sort((a, b) => a.rank! - b.rank! || a.index - b.index)
    .map(({ page }) => page);
}
