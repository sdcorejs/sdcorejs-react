import { useMemo, useRef, useState } from 'react';
import {
  SdButton,
  SdInput,
  SdTree,
  type SdTreeComponentOption,
  type SdTreeItemLazy,
  type SdTreeRef,
} from '@sdcorejs/react';
import { Playground, Toggle } from './ui';

type Doc = { id: string; name: string; owner: string };
type Entry = Doc & { children?: Entry[] };
const doc = (id: string, name: string, owner: string, children?: Entry[]): Entry => ({
  id,
  name,
  owner,
  children,
});
const library: Entry[] = [
  doc('hr', 'Nhân sự', 'Mai Chi', [
    doc('hr-rules', 'Quy định', 'Mai Chi', [
      doc('hr-leave', 'Nghỉ phép 2026.pdf', 'Mai Chi'),
      doc('hr-travel', 'Công tác phí.pdf', 'Trần Sơn'),
    ]),
    doc('hr-forms', 'Biểu mẫu', 'Trần Sơn', [doc('hr-leave-form', 'Đơn nghỉ phép.docx', 'Trần Sơn')]),
  ]),
  doc('sales', 'Kinh doanh', 'An Bình', [
    doc('sales-price', 'Bảng giá quý 4.xlsx', 'An Bình'),
    doc('sales-plan', 'Kế hoạch 2027.docx', 'Nguyễn Hà'),
  ]),
  doc('readme', 'Hướng dẫn chung.pdf', 'Nguyễn Hà'),
];
const node = ({ id, name, owner, children }: Entry): SdTreeItemLazy<Doc> => ({
  id,
  label: name,
  data: { id, name, owner },
  hasChildren: !!children,
  icon: children ? undefined : 'description',
  count: children?.length,
});
/** Every entry with the entries above it. */
const paths = (entries: Entry[], above: Entry[] = []): Entry[][] =>
  entries.flatMap((entry) => [[...above, entry], ...paths(entry.children ?? [], [...above, entry])]);
const all = paths(library);
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const plain = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase();

const code = `import { SdTree, type SdTreeComponentOption, type SdTreeRef } from '@sdcorejs/react/components/tree';

const option: SdTreeComponentOption<Doc> = {
  items: () => api.roots(),
  tree: {
    loadType: 'lazy',
    onExpandChildren: ({ id }) => api.children(id),
    onResolvePath: (id) => api.parentIds(id),          // cho ref.reveal(id)
    onSearch: (text, signal) => api.search(text, signal), // tìm trên máy chủ
  },
  navigation: true,
  onActivate: ({ item }) => openDocument(item),
  commands: [{ key: 'rename', title: 'Đổi tên', icon: 'edit', click: rename }],
  selector: { visible: true, actions: [{ title: 'Tải xuống', click: download }] },
};

export function Library() {
  const tree = useRef<SdTreeRef>(null);
  return (
    <>
      <SdInput label="Tìm tài liệu" onModelChange={(text) => tree.current?.filter(text)} />
      <SdTree option={option} ref={tree} />
    </>
  );
}`;

/** A tree that opens documents: menu per row, search on the server, reveal and actions for a selection. */
export function LibraryDemo() {
  const tree = useRef<SdTreeRef>(null);
  const [active, open] = useState('');
  const [selecting, setSelecting] = useState(false);
  const [lines, setLines] = useState(false);
  const [text, search] = useState<string | null>('');
  const [message, tell] = useState('');
  const option = useMemo<SdTreeComponentOption<Doc>>(
    () => ({
      items: () => library.map(node),
      tree: {
        loadType: 'lazy',
        onExpandChildren: async ({ id }) => {
          await wait(350);
          return (all.find((path) => path.at(-1)!.id === id)?.at(-1)?.children ?? []).map(node);
        },
        onResolvePath: async (id) =>
          (all.find((path) => path.at(-1)!.id === id) ?? []).slice(0, -1).map((entry) => entry.id),
        onSearch: async (value) => {
          await wait(350);
          return all
            .filter((path) => plain(path.at(-1)!.name).includes(plain(value)))
            .map((path) => ({ path: path.map(node) }));
        },
      },
      navigation: true,
      commands: [
        { key: 'rename', title: 'Đổi tên', icon: 'edit', click: ({ name }) => tell('Đổi tên ' + name) },
        {
          key: 'remove',
          title: 'Xoá',
          icon: 'delete',
          color: 'error',
          disabled: ({ id }) => id === 'readme',
          click: ({ name }) => tell('Xoá ' + name),
        },
      ],
      selector: {
        visible: selecting,
        actions: [
          {
            title: 'Tải xuống',
            icon: 'download',
            click: (items) => tell('Tải ' + items.map((item) => item.name).join(', ')),
          },
        ],
      },
    }),
    [selecting],
  );
  return (
    <>
      <h2>Mở tài liệu, tìm trên máy chủ và menu của từng dòng</h2>
      <p className="note">Bấm một dòng để mở tài liệu. Dùng phím mũi tên để đi lại, Shift+F10 để mở menu.</p>
      <Playground
        label="Thử cây tài liệu"
        code={code}
        onReset={() => {
          open('');
          setSelecting(false);
          setLines(false);
          search('');
          tree.current?.filter('');
          tree.current?.reload();
          tell('');
        }}
        controls={
          <>
            <Toggle label="Chọn nhiều" value={selecting} set={setSelecting} />
            <Toggle label="Đường nối" value={lines} set={setLines} />
            <SdButton
              type="outline"
              size="sm"
              title="Đi tới đơn nghỉ phép"
              onClick={() => {
                search('');
                tree.current?.filter('');
                open('hr-leave-form');
              }}
            />
          </>
        }
        feedback={
          message ||
          (active
            ? 'Đang mở ' + all.find((path) => path.at(-1)!.id === active)?.at(-1)?.name
            : 'Chưa mở tài liệu')
        }
      >
        <div className="demo-stack">
          <SdInput
            label="Tìm tài liệu"
            placeholder="Ví dụ: nghi phep"
            model={text}
            onModelChange={(value) => {
              search(value ?? '');
              tree.current?.filter(value);
            }}
          />
          <div className="data-demo">
            <SdTree
              ref={tree}
              option={option}
              autoId="library"
              showLines={lines}
              activeId={active}
              onActiveIdChange={(id) => {
                open(id);
                tell('');
              }}
            />
          </div>
        </div>
      </Playground>
    </>
  );
}
