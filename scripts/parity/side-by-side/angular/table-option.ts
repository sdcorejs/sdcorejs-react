// The table of both pages. The React page imports this file too, so both get the same option.

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- a scenario sends plain data, and the two option types differ
type Plain = Record<string, any>;
type Tell = (name: string, value?: unknown) => void;

const states = [
  { id: 'new', name: 'Mới' },
  { id: 'sent', name: 'Đã gửi' },
];
const rows = Array.from({ length: 25 }, (_, index) => ({
  id: index + 1,
  code: 'DH-' + (index + 1),
  customer: ['An', 'Bình', 'Chi'][index % 3],
  price: (index + 1) * 10,
  quantity: index % 4,
  state: states[index % 2]!.id,
  note: 'Ghi chú ' + (index + 1),
}));

const part = (id: number, price: number | null, children?: Plain[]) => ({
  id,
  code: 'DH-' + id,
  customer: ['An', 'Bình', 'Chi'][id % 3],
  price,
  quantity: id % 4,
  state: states[id % 2]!.id,
  done: id % 3 ? id % 2 === 0 : null,
  day: `2026-0${(id % 9) + 1}-15`,
  ...(children ? { children } : {}),
});
/** Rows below rows. Every price differs, so a total tells which rows it took. */
const branches = () => [
  part(1, 100, [part(11, 10), part(12, 20, [part(121, 1.5), part(122, null)])]),
  part(2, 1000),
  part(3, 10_000, [part(31, 300)]),
];
const flat = () => [
  part(1, 5),
  part(2, 7.25),
  part(3, null),
  part(4, 40),
  part(5, 1),
  part(6, 60),
  part(7, 2),
];
const local: Record<string, () => Plain[]> = { local: () => rows, tree: branches, flat };

/** What the loader is asked for, without what the two sides write in another way. */
function asked(request: Plain, paging: Plain) {
  const { rawColumnFilter, columnOperator, search, orderBy, orderDirection, pageNumber, pageSize } = request;
  return {
    rawColumnFilter,
    columnOperator,
    search: search && {
      term: search.term,
      filters: Object.fromEntries(Object.entries(search.filters).sort()),
    },
    order: orderBy ? [orderBy, orderDirection] : null,
    page: [pageNumber, pageSize],
    // Angular lists the group too, and the columns of a group last. It keeps an older spelling.
    columns: (request['visibleColumns'] ?? request['visibledColumns'])
      ?.filter((column: Plain) => column['type'] !== 'children')
      .map((column: Plain) => column['field'])
      .sort(),
    filters: paging['filters'],
    orders: paging['orders'],
  };
}

/** `answers`: what the first reads give, `fail` or `empty`. `more` holds what a scenario sets on top. */
export function tableOption(
  { kind = 'server', columns = {}, slow = 0, answers = [], ...more }: Plain,
  on: Tell,
): Plain {
  let reads = 0;
  const own = (field: string, column: Plain) => ({ field, ...column, ...columns[field] });
  const option: Plain = {
    type: local[kind] ? 'local' : 'server',
    sort: { enable: true },
    paginate: { pageSize: 5, pages: [5, 10] },
    columns: [
      own('code', { type: 'string', title: 'Mã đơn', width: '120px', sortable: true }),
      own('customer', { type: 'string', title: 'Khách hàng', width: '160px', sortable: true }),
      own('money', {
        type: 'children',
        title: 'Nhóm tiền',
        children: [
          own('price', { type: 'number', title: 'Đơn giá', width: '110px', sortable: true }),
          own('quantity', { type: 'number', title: 'Số lượng', width: '110px' }),
        ],
      }),
      own('state', {
        type: 'values',
        title: 'Trạng thái',
        width: '140px',
        option: { items: states, valueField: 'id', displayField: 'name' },
      }),
      own('note', { type: 'string', title: 'Ghi chú', width: '160px', invisible: true }),
    ],
    ...more,
    items: local[kind]
      ? (() => {
          const items = local[kind]();
          return () => items;
        })()
      : async (request: Plain, paging: Plain) => {
          on('items', asked(request, paging));
          if (slow) await new Promise((done) => setTimeout(done, slow));
          const answer = answers[reads++];
          if (answer === 'fail') throw new Error('offline');
          if (answer === 'empty') return { items: [], total: 0 };
          const start = request['pageNumber'] * request['pageSize'];
          return { items: rows.slice(start, start + request['pageSize']), total: rows.length };
        },
  };
  if (more['expand'])
    option['expand'] = {
      ...more['expand'],
      disabled: (row: Plain) => row['id'] === 3,
      onExpand: async (row: Plain) => {
        on('expand', row['id']);
        await new Promise((done) => setTimeout(done, 20));
        return 'chi tiết ' + row['id'];
      },
    };
  if (more['tree']?.loadType === 'lazy')
    option['tree'] = {
      ...more['tree'],
      hasChildren: (row: Plain) => row['id'] !== 2,
      onExpandChildren: async (row: Plain) => {
        on('children', row['id']);
        await new Promise((done) => setTimeout(done, 20));
        return row['id'] === 1 ? [part(11, 10), part(12, 20)] : [];
      },
    };
  if (more['selector']) {
    const ids = (items?: Plain[]) => (items ?? []).map((item) => item['id']);
    option['selector'] = {
      ...more['selector'],
      disabled: (row?: Plain) => row?.['id'] === 4,
      onSelect: (row: Plain, items: Plain[]) => on('select', [row['id'], ids(items)]),
      onSelectAll: (items: Plain[]) => on('select all', ids(items)),
    };
  }
  if (more['rowReorder'])
    option['rowReorder'] = {
      ...more['rowReorder'],
      disabled: (row: Plain) => row['id'] === 5,
      onChange: (items: Plain[], moved: Plain, from: number, to: number) =>
        on('order', [items.map((item) => item['id']), moved['id'], from, to]),
    };
  if (more['content']) {
    const colors: Plain = { new: 'primary', sent: 'success' };
    option['columns'] = [
      {
        field: 'code',
        type: 'string',
        title: 'Mã đơn',
        useBadge: (value: string) => ({
          type: 'tag',
          color: 'warning',
          title: value === 'DH-2' ? 'Hai' : '',
        }),
        click: (value: string) => on('click', value),
      },
      {
        field: 'state',
        type: 'values',
        title: 'Trạng thái',
        option: { items: states, valueField: 'id', displayField: 'name' },
        useBadge: (value: string, _: Plain, items: Plain[]) => ({
          color: colors[value],
          label: String(items.length),
        }),
      },
      {
        field: 'done',
        type: 'boolean',
        title: 'Xong',
        option: { displayOnTrue: 'Có', displayOnFalse: 'Chưa' },
      },
      {
        field: 'customer',
        type: 'string',
        title: 'Khách hàng',
        htmlTemplate: (value: string) => `<b onclick="x()">${value}</b><script>y()</script>`,
      },
      { field: 'quantity', type: 'number', title: 'Số lượng', transform: (value: number) => value + ' kiện' },
      { field: 'price', type: 'number', title: 'Đơn giá', cell: { copiable: true } },
    ];
  }
  if (more['export'])
    option['export'] = {
      ...more['export'],
      ...(more['export'].type === 'custom' && {
        onExport: async (request: Plain) =>
          on('export', [request['pageNumber'], request['pageSize'], request['rawColumnFilter']]),
      }),
      ...(more['export'].mapped && {
        mapping: (items: Plain[]) => {
          on('mapping', items.length);
          return items.map((item) => ({ ...item, note: 'Riêng ' + item['id'] }));
        },
        columns: [{ field: 'note', title: 'Ghi chú riêng', transform: (value: string) => value + '!' }],
      }),
    };
  if (more['reload'])
    option['reload'] = {
      ...more['reload'],
      onReload: (items: Plain[], args?: Plain) => on('reload', [items.length, args?.['fromSource'] ?? null]),
    };
  if (more['style']?.rows)
    option['style'] = {
      ...more['style'],
      rowCss: (row: Plain, index: number, state?: Plain) => ({
        color: row['id'] % 2 ? 'rgb(1, 2, 3)' : `rgb(${index}, ${state?.['level'] ?? 0}, 9)`,
      }),
    };
  if (more['mobile']?.card)
    option['mobile'] = {
      ...more['mobile'],
      rowLabel: (row: Plain) => row['code'],
      template: {
        data: (row: Plain) => ({
          title: 'code',
          subtitle: { text: 'Khách ' + row['customer'] },
          badge: { title: 'Nhãn ' + row['id'], color: 'info' },
          highlight: 'price',
          fields: ['quantity', 'state', 'note', 'customer'],
          ...more['mobile'].card,
        }),
      },
    };
  if (more['config'])
    option['config'] = {
      ...more['config'],
      onResize: (field: string, width: string, widths: Plain) =>
        on('resize', [field, width, Object.keys(widths).sort()]),
    };
  if (more['commands']) {
    const click = (name: string) => (row: Plain) => on(name, row['id']);
    const commands = [
      { title: 'Sửa', icon: 'edit', click: click('edit') },
      {
        title: 'Khác',
        icon: 'more_vert',
        children: [
          {
            title: 'In phiếu',
            icon: 'print',
            hidden: async (row: Plain) => row['id'] === 2,
            click: click('print'),
          },
          { title: 'Xoá', icon: 'delete', disabled: (row: Plain) => row['id'] === 1, click: click('remove') },
        ],
      },
      { title: 'Ẩn', icon: 'block', hidden: true, click: click('never') },
    ];
    delete option['commands'];
    option['command'] = { ...more['commands'], commands };
  }
  return option;
}
