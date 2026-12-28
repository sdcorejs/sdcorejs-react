import { useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import workerSrc from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import { SdButton, SdServicesProvider, useSdServices } from '@sdcorejs/react';
import { SdAuditDiff, type SdAuditDiffOptions } from '@sdcorejs/react/components/audit-diff';
import {
  SdImportExcel,
  type SdImportExcelOption,
  type SdImportExcelRef,
} from '@sdcorejs/react/components/import-excel';
import {
  SD_PREVIEW_PDF_CONFIGURATION,
  SdPreviewImage,
  SdPreviewPdf,
  SdPreviewVideo,
  type PdfScrollMode,
  type PreviewItem,
  type SdPreviewImageProps,
} from '@sdcorejs/react/components/preview';
import {
  SdUploadFile,
  type SdUploadFileDetail,
  type SdUploadFileKey,
  type SdUploadFileProps,
  type SdUploadFileRef,
} from '@sdcorejs/react/components/upload-file';
import { samplePdf } from './sample-pdf';
import { picture } from './sample-picture';
import { Choice, Playground, Reference, Toggle } from './ui';

const page = (Demo: ComponentType, name: string, path: string) =>
  function FilePage() {
    return (
      <SdServicesProvider>
        <Demo />
        <Reference name={name} path={path} />
      </SdServicesProvider>
    );
  };

const pictures: PreviewItem[] = [
  { url: picture('Kệ A1', '#1d4ed8', '#0f766e'), name: 'ke-a1.svg', caption: 'Kệ A1 sau khi sắp xếp' },
  { url: picture('Kệ B2', '#b45309', '#7c2d12'), name: 'ke-b2.svg' },
  { url: picture('Cửa kho', '#047857', '#1e3a8a', 640, 900), name: 'cua-kho.svg' },
  { url: picture('Xe giao hàng', '#6d28d9', '#be185d'), name: 'xe-giao-hang.svg' },
];

function ImageDemo() {
  const [position, setPosition] = useState<NonNullable<SdPreviewImageProps['thumbnailPosition']>>('bottom');
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [message, report] = useState('');
  return (
    <Playground
      code={`<div style={{ width: '100%', height: 480 }}>
  <SdPreviewImage items={images} thumbnailPosition="${position}" theme="${theme}" />
</div>`}
      feedback={message}
      onReset={() => {
        setPosition('bottom');
        setTheme('dark');
        report('');
      }}
      controls={
        <>
          <Choice
            label="Ảnh nhỏ"
            values={['bottom', 'top', 'left', 'right', 'dots', 'none'] as const}
            value={position}
            set={setPosition}
          />
          <Choice label="Màu nền" values={['dark', 'light'] as const} value={theme} set={setTheme} />
        </>
      }
    >
      <div style={{ width: '100%', height: 480 }}>
        <SdPreviewImage
          autoId="demo"
          title="Ảnh kho"
          items={pictures}
          thumbnailPosition={position}
          theme={theme}
          onDownload={({ item }) => report('Đã tải ' + item.name)}
        />
      </div>
    </Playground>
  );
}

/** Records two seconds of a moving box. */
async function sampleVideo(): Promise<File> {
  const canvas = Object.assign(document.createElement('canvas'), { width: 640, height: 360 });
  const paint = canvas.getContext('2d')!;
  const recorder = new MediaRecorder(canvas.captureStream(30));
  const parts: Blob[] = [];
  recorder.ondataavailable = ({ data }) => parts.push(data);
  const done = new Promise((resolve) => (recorder.onstop = resolve));
  recorder.start();
  const start = performance.now();
  await new Promise<void>((resolve) => {
    const frame = (now: number) => {
      const part = Math.min(1, (now - start) / 2000);
      paint.fillStyle = '#0f766e';
      paint.fillRect(0, 0, 640, 360);
      paint.fillStyle = '#fbbf24';
      paint.fillRect(40 + part * 440, 140, 120, 80);
      if (part < 1) requestAnimationFrame(frame);
      else resolve();
    };
    requestAnimationFrame(frame);
  });
  recorder.stop();
  await done;
  return new File(parts, 'bang-chuyen.webm', { type: recorder.mimeType });
}
function VideoDemo() {
  const [video, setVideo] = useState<File>();
  // Each new number records a video. The page starts with one.
  const [take, setTake] = useState(1);
  const [done, setDone] = useState(0);
  const busy = done < take;
  useEffect(() => {
    let current = true;
    void sampleVideo()
      .then(
        (file) => current && setVideo(file),
        // A browser that cannot record shows the empty state.
        () => undefined,
      )
      .then(() => current && setDone(take));
    return () => {
      current = false;
    };
  }, [take]);
  return (
    <Playground
      code={`<SdPreviewVideo source={file} fileName="bang-chuyen.webm" onLoadError={report} />`}
      onReset={() => {
        setVideo(undefined);
        setTake(take + 1);
      }}
      controls={
        <>
          <SdButton title="Quay video mẫu" loading={busy} onClick={() => setTake(take + 1)} />
          <SdButton
            title="Dùng tệp hỏng"
            onClick={() => setVideo(new File(['x'], 'hong.mp4', { type: 'video/mp4' }))}
          />
          <p className="note">Video chỉ phát khi người dùng bấm phát.</p>
        </>
      }
    >
      <SdPreviewVideo autoId="demo" source={video} fileName={video?.name} />
    </Playground>
  );
}

function PdfDemo() {
  const file = useMemo(
    () => new File([samplePdf()], 'warehouse-handbook.pdf', { type: 'application/pdf' }),
    [],
  );
  const [mode, setMode] = useState<PdfScrollMode>('continuous');
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [toolbar, setToolbar] = useState(true);
  const [downloadable, setDownloadable] = useState(true);
  const [source, setSource] = useState<'tệp' | 'hỏng' | 'trống'>('tệp');
  const broken = useMemo(() => new Blob(['không phải PDF']), []);
  const [message, report] = useState('');
  return (
    <Playground
      code={`import workerSrc from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';

const pdfFiles = { workerSrc };

<SD_PREVIEW_PDF_CONFIGURATION value={pdfFiles}>
  <div style={{ width: '100%', height: 640 }}>
    <SdPreviewPdf source={file} scrollMode="${mode}" theme="${theme}" />
  </div>
</SD_PREVIEW_PDF_CONFIGURATION>`}
      feedback={message}
      onReset={() => {
        setMode('continuous');
        setTheme('dark');
        setToolbar(true);
        setDownloadable(true);
        setSource('tệp');
        report('');
      }}
      controls={
        <>
          <Choice label="Cách xem" values={['continuous', 'page'] as const} value={mode} set={setMode} />
          <Choice label="Màu nền" values={['dark', 'light'] as const} value={theme} set={setTheme} />
          <Choice
            label="Tài liệu"
            values={['tệp', 'hỏng', 'trống'] as const}
            value={source}
            set={setSource}
          />
          <Toggle label="Thanh công cụ" value={toolbar} set={setToolbar} />
          <Toggle label="Cho tải tệp" value={downloadable} set={setDownloadable} />
        </>
      }
    >
      <SD_PREVIEW_PDF_CONFIGURATION value={pdfFiles}>
        <div style={{ width: '100%', height: 640 }}>
          <SdPreviewPdf
            autoId="demo"
            source={source === 'tệp' ? file : source === 'hỏng' ? broken : null}
            scrollMode={mode}
            theme={theme}
            showToolbar={toolbar}
            downloadable={downloadable}
            onLoaded={({ totalPages }) => report(`Đã mở ${totalPages} trang`)}
            onPageChange={(page) => report('Trang ' + page)}
            onLoadError={({ reason }) => report('Không mở được: ' + reason)}
          />
        </div>
      </SD_PREVIEW_PDF_CONFIGURATION>
    </Playground>
  );
}
const pdfFiles = { workerSrc };

const before = {
  code: 'PO-0192',
  status: 'draft',
  supplier: { name: 'Công ty Minh Long', phone: '0901234567' },
  note: 'Giao trước 10 giờ',
  token: 'a1b2',
  lines: [
    { id: 1, item: 'Gạo ST25', quantity: 20 },
    { id: 2, item: 'Nước mắm Phú Quốc', quantity: 12 },
  ],
};
const after = {
  code: 'PO-0192',
  status: 'approved',
  supplier: { name: 'Công ty Minh Long', phone: '0907654321' },
  token: 'c3d4',
  approvedBy: 'Trần Thị Hoa',
  lines: [
    { id: 2, item: 'Nước mắm Phú Quốc', quantity: 18 },
    { id: 1, item: 'Gạo ST25', quantity: 20 },
    { id: 3, item: 'Dầu đậu nành', quantity: 6 },
  ],
};
const auditFields: SdAuditDiffOptions['fields'] = [
  { path: 'status', label: 'Trạng thái', order: 1, enumMap: { draft: 'Nháp', approved: 'Đã duyệt' } },
  { path: 'approvedBy', label: 'Người duyệt', order: 2 },
  { path: 'code', label: 'Mã đơn' },
  { path: 'supplier.name', label: 'Nhà cung cấp' },
  { path: 'supplier.phone', label: 'Điện thoại' },
  { path: 'note', label: 'Ghi chú' },
  { path: 'token', label: 'Mã bí mật', redacted: true },
  { path: 'lines', label: 'Dòng hàng', arrayKey: 'id' },
  { path: 'lines[].id', label: 'Mã dòng' },
  { path: 'lines[].item', label: 'Tên hàng' },
  { path: 'lines[].quantity', label: 'Số lượng' },
];
function AuditDemo() {
  const [mode, setMode] = useState<'table' | 'detail-list'>('table');
  const [all, setAll] = useState(false);
  const options = useMemo(() => ({ fields: auditFields, includeUnchanged: all }), [all]);
  return (
    <Playground
      code={`<SdAuditDiff before={version1} after={version2} options={options} mode="${mode}" />`}
      onReset={() => {
        setMode('table');
        setAll(false);
      }}
      controls={
        <>
          <Choice label="Kiểu xem" values={['table', 'detail-list'] as const} value={mode} set={setMode} />
          <Toggle label="Hiện cả phần không đổi" value={all} set={setAll} />
        </>
      }
    >
      <SdAuditDiff
        ariaLabel="Thay đổi của đơn PO-0192"
        before={before}
        after={after}
        options={options}
        mode={mode}
      />
    </Playground>
  );
}

interface Customer {
  code: string;
  name: string;
  phone: string;
  birthday?: Date | string;
  tier: string;
}
function ImportDemo() {
  const importer = useRef<SdImportExcelRef>(null);
  const [message, report] = useState('');
  const option = useMemo<SdImportExcelOption<Customer>>(
    () => ({
      title: 'Nhập khách hàng',
      fileName: 'khach-hang',
      columns: [
        { field: 'code', title: 'Mã khách hàng', type: 'string', required: true, maxlength: 10 },
        { field: 'name', title: 'Tên khách hàng', type: 'string', required: true, width: '220px' },
        { field: 'phone', title: 'Điện thoại', type: 'string', pattern: '\\d{10,11}' },
        { field: 'birthday', title: 'Ngày sinh', type: 'date', format: 'dd/MM/yyyy' },
        { field: 'tier', title: 'Hạng', type: 'values', values: ['Bạc', 'Vàng'], checkValueInArray: true },
      ],
      validateItems: async (items) =>
        items.flatMap(({ code }, idx) =>
          items.findIndex((item) => item.code === code) < idx
            ? [{ idx, errorMessage: 'Mã <b>' + code + '</b> đã có ở dòng trên' }]
            : [],
        ),
      accept: async (items) => report(`Đã lưu ${items.length} khách hàng`),
    }),
    [],
  );
  return (
    <Playground
      code={`const importer = useRef<SdImportExcelRef>(null);

<SdButton title="Nhập từ Excel" onClick={() => importer.current?.open()} />
<SdImportExcel ref={importer} option={option} />`}
      feedback={message}
      onReset={() => report('')}
      controls={
        <p className="note">
          Tải tệp mẫu trong hộp thoại, điền vài dòng rồi chọn lại tệp đó. Dữ liệu ở lại trong trình duyệt.
        </p>
      }
    >
      <SdButton
        type="fill"
        color="primary"
        prefixIcon="upload"
        title="Nhập từ Excel"
        onClick={() => importer.current?.open()}
      />
      <SdImportExcel ref={importer} autoId="demo" option={option} />
    </Playground>
  );
}

/** Stands in for a server. Files stay as long as the page is open. */
function createStore() {
  const files = new Map<SdUploadFileKey, SdUploadFileDetail>([
    [
      'ke-a1',
      {
        idOrKey: 'ke-a1',
        name: 'ke-a1.svg',
        extension: 'svg',
        size: 1840,
        cdn: picture('Kệ A1', '#1d4ed8', '#0f766e'),
      },
    ],
    ['bien-ban', { idOrKey: 'bien-ban', name: 'bien-ban-kiem-ke.docx', extension: 'docx', size: 48_200 }],
  ]);
  const wait = () => new Promise((resolve) => setTimeout(resolve, 600));
  return {
    async upload(list: File[]) {
      await wait();
      return list.map((file, index) => {
        const id = 'tep-' + (files.size + index);
        files.set(id, { idOrKey: id, name: file.name, size: file.size, cdn: URL.createObjectURL(file) });
        return id;
      });
    },
    async details(ids: SdUploadFileKey[]) {
      await wait();
      return ids.flatMap((id) => files.get(id) ?? []);
    },
  };
}
function UploadDemo() {
  const { notify } = useSdServices();
  const store = useMemo(() => createStore(), []);
  const field = useRef<SdUploadFileRef>(null);
  const [type, setType] = useState<NonNullable<SdUploadFileProps['type']>>('file');
  const [variant, setVariant] = useState<NonNullable<SdUploadFileProps['variant']>>('default');
  const [disabled, setDisabled] = useState(false);
  const [model, setModel] = useState<SdUploadFileKey[]>(['ke-a1', 'bien-ban']);
  const [message, report] = useState('');
  return (
    <Playground
      code={`const field = useRef<SdUploadFileRef>(null);

<SdUploadFile
  ref={field}
  label="Chứng từ"
  type="${type}"
  variant="${variant}"
  maxSize={5}
  model={ids}
  onModelChange={setIds}
  upload={api.upload}
  details={api.details}
/>

async function save() {
  const ids = await field.current!.upload(); // gửi các tệp mới
  await api.save({ ...record, files: ids });
}`}
      feedback={message}
      onReset={() => {
        setType('file');
        setVariant('default');
        setDisabled(false);
        setModel(['ke-a1', 'bien-ban']);
        report('');
      }}
      controls={
        <>
          <Choice
            label="Loại tệp"
            values={['file', 'image', 'document'] as const}
            value={type}
            set={setType}
          />
          <Choice
            label="Kiểu hiện"
            values={['default', 'inline'] as const}
            value={variant}
            set={setVariant}
          />
          <Toggle label="Chỉ xem" value={disabled} set={setDisabled} />
        </>
      }
    >
      <div className="demo-stack">
        <SdUploadFile
          key={type}
          ref={field}
          autoId="demo"
          label="Chứng từ"
          type={type}
          variant={variant}
          maxSize={5}
          disabled={disabled}
          model={model}
          onModelChange={setModel}
          upload={store.upload}
          details={store.details}
        />
        <div>
          <SdButton
            type="fill"
            color="primary"
            title="Lưu"
            onClick={() =>
              void field.current?.upload().then(
                (ids) => report('Đã lưu: ' + (ids.join(', ') || 'không có tệp')),
                () => notify.error('Có tệp chưa gửi được'),
              )
            }
          />
        </div>
      </div>
    </Playground>
  );
}
export const ImagePage = page(ImageDemo, 'SdPreviewImage', 'components/preview');
export const VideoPage = page(VideoDemo, 'SdPreviewVideo', 'components/preview');
export const PdfPage = page(PdfDemo, 'SdPreviewPdf', 'components/preview');
export const AuditPage = page(AuditDemo, 'SdAuditDiff', 'components/audit-diff');
export const ImportPage = page(ImportDemo, 'SdImportExcel', 'components/import-excel');
export const UploadPage = page(UploadDemo, 'SdUploadFile', 'components/upload-file');
