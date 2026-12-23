// The tree of both pages. The React page imports this file too, so both get the same option.

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- a scenario sends plain data, and the two option types differ
type Plain = Record<string, any>;
type Tell = (name: string, value?: unknown) => void;

const item = (id: string, label: string, children?: Plain[], more: Plain = {}) => ({
  id,
  label,
  data: { id },
  ...(children ? { children } : {}),
  ...more,
});
const company = () => [
  item('hn', 'Hà Nội', [
    item('hn-1', 'Kinh doanh', [
      item('hn-1-1', 'Bán lẻ'),
      item('hn-1-2', 'Bán buôn', undefined, { count: 1200 }),
    ]),
    item('hn-2', 'Kế toán', undefined, { count: 0 }),
  ]),
  item('hue', 'Huế'),
  item('sg', 'Sài Gòn', [item('sg-1', 'Kho vận'), item('sg-2', 'Bán hàng')], { count: 2 }),
];
const found = (id: string, items: Plain[] = company()): Plain | undefined => {
  for (const entry of items) {
    const inside = entry['id'] === id ? entry : found(id, entry['children'] ?? []);
    if (inside) return inside;
  }
  return undefined;
};
const lazy = ({ children, ...entry }: Plain): Plain => ({ ...entry, hasChildren: !!children });
const pause = (ms = 30) => new Promise((done) => setTimeout(done, ms));
const pathOf = (id: string) => id.split('-').map((_, index, parts) => parts.slice(0, index + 1).join('-'));

/** `kind` is `static`, `lazy`, `empty` or `fails`. `more` holds what a scenario sets on top. */
export function treeOption({ kind = 'static', tree, commands, actions, ...more }: Plain, on: Tell): Plain {
  const ids = (items: Plain[]) => items.map((entry) => entry['id']);
  let failures = kind === 'fails' ? 1 : 0;
  const toggled = (name: string) => (event: Plain) => on(name, [event['item'].id, event['expanded']]);
  const option: Plain = {
    autoId: 'demo',
    tree: { loadType: kind === 'lazy' ? 'lazy' : 'static', ...tree },
    items: async () => {
      await pause();
      if (failures-- > 0) throw new Error('nope');
      return kind === 'empty' ? [] : kind === 'lazy' ? company().map(lazy) : company();
    },
    onSelectedItemsChange: (items: Plain[]) => on('selected', ids(items)),
    onSelect: (event: Plain) =>
      on('select', [event['item'].id, event['selected'], ids(event['selectedItems'])]),
    onExpand: toggled('expand'),
    onCollapse: toggled('collapse'),
    onActivate: (event: Plain) => on('activate', event['item'].id),
    ...more,
  };
  if (kind === 'lazy') {
    let broken = 1;
    Object.assign(option['tree'], {
      onExpandChildren: async (entry: Plain) => {
        on('children', entry['id']);
        await pause();
        if (entry['id'] === 'sg' && broken-- > 0) throw new Error('nope');
        return (found(entry['id'])?.['children'] ?? []).map(lazy);
      },
      onResolvePath: async (id: string) => {
        on('path', id);
        await pause();
        return found(id) ? pathOf(id) : [];
      },
    });
    if (tree?.onSearch)
      option['tree'].onSearch = async (text: string) => {
        on('search', text);
        await pause();
        const hits = ['hn-1-1', 'hn-1-2', 'sg-2'].filter((id) => found(id)!['label'].includes(text));
        return hits.map((id) => ({ path: pathOf(id).map((part) => lazy(found(part)!)) }));
      };
  }
  if (more['selector'])
    option['selector'] = {
      ...more['selector'],
      disabled: (entry: Plain) => entry['id'] === 'hn-2',
      ...(actions
        ? {
            message: (items: Plain[]) => `Đã chọn ${items.length} mục`,
            actions: [
              { title: 'Chuyển', click: (items: Plain[]) => on('move', ids(items)) },
              { title: 'Ẩn', hidden: (items: Plain[]) => items.length < 3, click: () => on('hide') },
            ],
          }
        : {}),
    };
  if (commands)
    option['commands'] = [
      { key: 'rename', title: 'Đổi tên', icon: 'edit', click: (entry: Plain) => on('rename', entry['id']) },
      {
        key: 'remove',
        title: (entry: Plain) => 'Xoá ' + entry['id'],
        disabled: (entry: Plain) => entry['id'] === 'hn',
        hidden: (entry: Plain) => entry['id'] === 'hue',
        click: (entry: Plain) => on('remove', entry['id']),
      },
    ];
  return option;
}
