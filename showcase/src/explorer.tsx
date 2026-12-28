import { useMemo, useState } from 'react';
import workerSrc from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import { SdBadge, SdServicesProvider, useSdServices } from '@sdcorejs/react';
import {
  SdFileExplorer,
  type SdFileExplorerColumn,
  type SdFileExplorerItem,
  type SdFileExplorerOption,
} from '@sdcorejs/react/components/file-explorer';
import { SD_PREVIEW_PDF_CONFIGURATION } from '@sdcorejs/react/components/preview';
import { picture } from './sample-picture';
import { samplePdf } from './sample-pdf';
import { Choice, Playground, Reference, Toggle } from './ui';

interface Doc {
  owner?: string;
  locked?: boolean;
}
type Item = SdFileExplorerItem<Doc>;
const day = 86_400_000;
const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(new Error('Đã dừng'));
    });
  });
const plain = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase();

/** Stands in for a server. The files stay as long as the page is open. */
function createStorage() {
  const now = Date.now();
  const folder = (id: string, parentId: string | null, name: string, hasChildren?: boolean): Item => {
    return { id, parentId, name, kind: 'folder', modifiedAt: now - 9 * day, hasChildren };
  };
  const file = (
    id: string,
    parentId: string | null,
    name: string,
    size: number,
    ago: number,
    data?: Doc,
  ): Item => {
    return { id, parentId, name, kind: 'file', size, modifiedAt: now - ago * day, data };
  };
  let items: Item[] = [
    folder('hop-dong', null, 'Hợp đồng'),
    folder('hd-2026', 'hop-dong', 'Năm 2026', false),
    folder('hd-2025', 'hop-dong', 'Năm 2025', false),
    folder('kho', null, 'Hình ảnh kho', false),
    folder('luu-tru', null, 'Lưu trữ (chỉ xem)', false),
    file('so-tay', null, 'So-tay-kho.pdf', 48_640, 0, { owner: 'Lê Thu Cúc' }),
    file('ke-hoach', null, 'Kế hoạch kiểm kê quý I năm 2027 cho toàn bộ các kho.xlsx', 182_400, 1, {
      owner: 'Trần Quốc Bảo',
    }),
    file('quy-trinh', null, 'Quy trình nhập hàng.docx', 96_300, 6, { owner: 'Lê Thu Cúc', locked: true }),
    file('gioi-thieu', null, 'Giới thiệu.pptx', 2_457_600, 40, { owner: 'Hồ Quang Vinh' }),
    file('hd-01', 'hd-2026', 'HD-2026-001 Minh Long.pdf', 51_200, 12, { owner: 'Phạm Tiến Dũng' }),
    file('hd-02', 'hd-2026', 'HD-2026-002 An Phát.pdf', 50_100, 30, {
      owner: 'Phạm Tiến Dũng',
      locked: true,
    }),
    file('hd-cu', 'hd-2025', 'HD-2025-114 Hoa Sen.pdf', 49_900, 420, { owner: 'Phạm Tiến Dũng' }),
    file('bien-ban', 'luu-tru', 'Biên bản bàn giao 2024.docx', 20_480, 700, { owner: 'Lê Thu Cúc' }),
  ];
  const pictures = [
    ['Kệ A1.png', '#1d4ed8', '#0f766e'],
    ['Kệ B2.png', '#b45309', '#7c2d12'],
    ['Cửa kho.png', '#047857', '#1e3a8a'],
    ['Xe giao hàng.png', '#6d28d9', '#be185d'],
  ] as const;
  pictures.forEach(([name, from, to], index) => {
    const thumbnailUrl = picture(name.slice(0, -4), from, to);
    items.push({ ...file('anh-' + index, 'kho', name, 640_000 + index * 9_300, index * 3), thumbnailUrl });
  });
  const sent = new Map<string, Blob>();
  let count = 0;
  const content = (item: Item) =>
    sent.get(item.id) ??
    (item.name.endsWith('.pdf')
      ? new Blob([samplePdf()], { type: 'application/pdf' })
      : new Blob([item.name], { type: 'text/plain' }));
  return {
    list: async (parentId: string | null, signal: AbortSignal) => {
      await wait(350, signal);
      return items.filter((item) => item.parentId === parentId);
    },
    search: async (keyword: string, signal: AbortSignal) => {
      await wait(350, signal);
      return items.filter(({ name }) => plain(name).includes(plain(keyword)));
    },
    preview: async (item: Item, signal: AbortSignal) => {
      await wait(400, signal);
      return item.thumbnailUrl ?? content(item);
    },
    async transfer(size: number, progress: (loaded: number, total: number) => void, signal: AbortSignal) {
      for (let step = 1; step <= 10; step++) {
        await wait(160, signal);
        progress((size * step) / 10, size);
      }
    },
    add(parentId: string | null, name: string, body?: File) {
      if (items.some((item) => item.parentId === parentId && item.name === name))
        throw new Error(`Đã có “${name}” trong thư mục này`);
      const id = 'moi-' + ++count;
      if (body) sent.set(id, body);
      items = [
        ...items,
        body
          ? { ...file(id, parentId, name, body.size, 0, { owner: 'Bạn' }), mimeType: body.type }
          : folder(id, parentId, name, false),
      ];
    },
    change(ids: readonly string[], change: Partial<Item>) {
      items = items.map((item) => (ids.includes(item.id) ? { ...item, ...change } : item));
    },
    content,
  };
}

const columns: SdFileExplorerColumn<Doc>[] = [
  { id: 'owner', title: 'Người giữ', width: '150px', render: ({ data }) => data?.owner ?? '—' },
  {
    id: 'state',
    title: 'Trạng thái',
    width: '110px',
    render: ({ data }) => (data?.locked ? <SdBadge type="tag" color="warning" title="Đã khóa" /> : null),
  },
];
const pdfFiles = { workerSrc };

function ExplorerDemo() {
  const { notify } = useSdServices();
  const [size, setSize] = useState<'rộng' | 'hẹp'>('rộng');
  const [more, setMore] = useState(false);
  const [commands, setCommands] = useState(false);
  const [message, report] = useState('');
  const [run, restart] = useState(0);
  const option = useMemo<SdFileExplorerOption<Doc>>(() => {
    const storage = createStorage();
    return {
      title: 'Tài liệu kho',
      description: 'Hợp đồng, quy trình và hình ảnh',
      rootLabel: 'Tất cả tệp',
      autoId: 'demo',
      list: ({ parentId, signal }) => storage.list(parentId, signal),
      search: ({ keyword, signal }) => storage.search(keyword, signal),
      createFolder: async ({ parentId, name }) => {
        await wait(400);
        storage.add(parentId, name);
      },
      capabilities: {
        preview: { onPreview: ({ item, signal }) => storage.preview(item, signal) },
        share: { onShare: ({ item }) => wait(500).then(() => 'https://tep.example.com/chia-se/' + item.id) },
        download: {
          downloadable: (item) => !item.data?.locked,
          onDownload: async ({ item, progress, signal }) => {
            await storage.transfer(item.size ?? 0, progress, signal);
            return storage.content(item);
          },
        },
        upload: {
          uploadable: ({ parentId }) => parentId !== 'luu-tru',
          onUpload: async ({ file, parentId, progress, signal }) => {
            await storage.transfer(file.size, progress, signal);
            storage.add(parentId, file.name, file);
          },
        },
      },
      move: {
        movable: ({ items, targetFolder }) =>
          targetFolder?.id !== 'luu-tru' && items.every(({ data }) => !data?.locked),
        onMove: async ({ items, targetFolder }) => {
          await wait(500);
          storage.change(
            items.map(({ id }) => id),
            { parentId: targetFolder?.id ?? null },
          );
        },
      },
      selector: {},
      ...(commands && {
        fileCommands: [
          {
            title: 'Đổi khóa',
            prefixIcon: 'lock',
            onClick: ({ name }) => void notify.info('Đổi khóa ' + name),
          },
          {
            title: 'Việc khác',
            children: [
              {
                title: 'Xem lịch sử',
                prefixIcon: 'history',
                onClick: ({ name }) => void notify.info('Lịch sử ' + name),
              },
              {
                title: 'Xóa',
                prefixIcon: 'delete',
                color: 'error',
                onClick: ({ name }) => void notify.warning('Xóa ' + name),
              },
            ],
          },
        ],
        folderCommands: [
          {
            tooltip: 'Phân quyền',
            prefixIcon: 'lock_open',
            onClick: ({ name }) => void notify.info('Phân quyền ' + name),
          },
        ],
      }),
    } satisfies SdFileExplorerOption<Doc>;
  }, [commands, notify]);
  return (
    <Playground
      code={`const option: SdFileExplorerOption<Doc> = {
  title: 'Tài liệu kho',
  list: ({ parentId, signal }) => api.list(parentId, signal),
  search: ({ keyword, signal }) => api.search(keyword, signal),
  preview: ({ item, signal }) => api.content(item.id, signal),
  download: ({ item, signal }) => api.content(item.id, signal),
  upload: ({ file, parentId, progress }) => api.send(file, parentId, progress),
  createFolder: ({ parentId, name }) => api.createFolder(parentId, name),
  share: ({ item }) => api.shareLink(item.id),
  move: { onMove: ({ items, targetFolder }) => api.move(items, targetFolder) },
  selector: {},
};

<div style={{ height: 640 }}>
  <SdFileExplorer option={option}${more ? ' columns={columns}' : ''} />
</div>`}
      wide
      feedback={message}
      onReset={() => {
        setSize('rộng');
        setMore(false);
        setCommands(false);
        restart(run + 1);
        report('');
      }}
      controls={
        <>
          <Choice label="Bề ngang" values={['rộng', 'hẹp'] as const} value={size} set={setSize} />
          <Toggle label="Thêm cột" value={more} set={setMore} />
          <Toggle label="Lệnh riêng" value={commands} set={setCommands} />
          <p className="note">Tệp ở lại trong trình duyệt. Thư mục “Lưu trữ” không nhận thêm tệp.</p>
        </>
      }
    >
      <SD_PREVIEW_PDF_CONFIGURATION value={pdfFiles}>
        <div style={{ width: '100%', maxWidth: size === 'hẹp' ? 420 : undefined, height: 640 }}>
          <SdFileExplorer
            key={run + '-' + commands}
            option={option}
            columns={more ? columns : undefined}
            onOpen={({ item }) => report('Đã mở ' + item.name)}
          />
        </div>
      </SD_PREVIEW_PDF_CONFIGURATION>
    </Playground>
  );
}

export function ExplorerPage() {
  return (
    <SdServicesProvider>
      <ExplorerDemo />
      <Reference name="SdFileExplorer" path="components/file-explorer" />
    </SdServicesProvider>
  );
}
