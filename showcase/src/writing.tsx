// The pages about text and pictures: both editors and the image editor. Nothing leaves the browser.
import { useMemo, useRef, useState } from 'react';
import { SdButton } from '@sdcorejs/react/components/button';
import { SdEditor, type SdEditorOption, type SdEditorRef } from '@sdcorejs/react/components/editor';
import {
  SdImageEditor,
  type SdImageEditorOption,
  type SdImageEditorRef,
  type SdImageEditorState,
} from '@sdcorejs/react/components/image-editor';
import { SdMiniEditor, type SdMiniEditorOption } from '@sdcorejs/react/components/mini-editor';
import { Choice, Playground, Reference, Toggle } from './ui';

const pause = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
/** What a backend would answer with an address, the browser does here with the file itself. */
const addressOf = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error ?? new Error('read'));
    reader.readAsDataURL(file);
  });

const article = `<h2>Bàn ăn gỗ sồi</h2><p>Mặt bàn dày <strong>30 mm</strong>, phủ dầu lau gốc nước. Đóng theo kích thước, giao trong <em>14 ngày</em>.</p><ul><li><p>Dài 1,6 m đến 2,4 m</p></li><li><p>Chân thép hoặc chân gỗ</p></li></ul><table><tbody><tr><th colspan="1" rowspan="1"><p>Kích thước</p></th><th colspan="1" rowspan="1"><p>Giá</p></th></tr><tr><td colspan="1" rowspan="1"><p>1,6 m</p></td><td colspan="1" rowspan="1"><p>18.500.000 ₫</p></td></tr><tr><td colspan="1" rowspan="1"><p>2,0 m</p></td><td colspan="1" rowspan="1"><p>24.000.000 ₫</p></td></tr></tbody></table>`;
/** The editor has no place for a form, so it only shows this text. */
const foreign = '<p>Nội dung cũ</p><form action="/dat-hang"><input name="ten" /></form>';

export function EditorPage() {
  const [run, restart] = useState(0);
  return <EditorDemo key={run} onReset={() => restart(run + 1)} />;
}
function EditorDemo({ onReset }: { onReset: () => void }) {
  const editor = useRef<SdEditorRef>(null);
  const [html, setHtml] = useState(article);
  const [state, setState] = useState<'edit' | 'readonly' | 'disabled'>('edit');
  const [failing, setFailing] = useState(false);
  const [message, report] = useState('Chưa sửa gì');
  const option = useMemo<SdEditorOption>(
    () => ({
      imageConfig: {
        validation: { maxSizeMB: 2, allowedFormats: ['png', 'jpg', 'jpeg', 'webp'] },
        uploadFn: async (files) => {
          await pause(500);
          if (failing) throw new Error('offline');
          return Promise.all(
            files.map(async (file) => ({ idOrKey: file.name, name: file.name, cdn: await addressOf(file) })),
          );
        },
      },
    }),
    [failing],
  );
  const save = async () => {
    try {
      const text = await editor.current!.upload();
      report(`Đã lưu ${text.length} ký tự HTML`);
    } catch {
      report('Chưa lưu được, bài viết vẫn còn nguyên');
    }
  };
  return (
    <>
      <Playground
        wide
        code={`<SdEditor
  ref={editor}
  label="Mô tả sản phẩm"
  model={html}
  onModelChange={setHtml}
  option={{ imageConfig: { uploadFn } }}
  maxlength={500}${state === 'edit' ? '' : `\n  ${state}`}
/>

const text = await editor.current.upload();`}
        feedback={message}
        onReset={onReset}
        controls={
          <>
            <Choice
              label="Trạng thái"
              labels={{ edit: 'Sửa được', readonly: 'Chỉ đọc', disabled: 'Khóa' }}
              values={['edit', 'readonly', 'disabled'] as const}
              value={state}
              set={setState}
            />
            <Toggle label="Lưu ảnh bị lỗi" value={failing} set={setFailing} />
            <SdButton title="Nội dung không hỗ trợ" onClick={() => setHtml(foreign)} />
            <SdButton type="fill" color="primary" title="Lưu" onClick={() => void save()} />
          </>
        }
      >
        <div className="writing-frame">
          <SdEditor
            ref={editor}
            autoId="description"
            label="Mô tả sản phẩm"
            placeholder="Viết về sản phẩm…"
            model={html}
            onModelChange={(next) => {
              setHtml(next);
              report('Bài viết đã đổi, chưa lưu');
            }}
            onImportWarning={(diagnostics) => {
              if (diagnostics.length) report(`${diagnostics.length} chỗ trong nội dung không sửa được`);
            }}
            option={option}
            maxlength={500}
            maxHeight="420px"
            readonly={state === 'readonly'}
            disabled={state === 'disabled'}
          />
        </div>
      </Playground>
      <Reference name="SdEditor" path="components/editor" />
    </>
  );
}

const staff = [
  { id: 'ha', name: 'Trần Thu Hà' },
  { id: 'quan', name: 'Lê Minh Quân' },
  { id: 'anh', name: 'Phạm Ngọc Anh' },
  { id: 'binh', name: 'Vũ Thanh Bình' },
];
const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

export function MiniEditorPage() {
  const [run, restart] = useState(0);
  return <MiniEditorDemo key={run} onReset={() => restart(run + 1)} />;
}
function MiniEditorDemo({ onReset }: { onReset: () => void }) {
  const [value, setValue] = useState('<p>Gõ @ để nhắc một người.</p>');
  const [format, setFormat] = useState<'html' | 'markdown'>('html');
  const [disabled, setDisabled] = useState(false);
  const option = useMemo<SdMiniEditorOption>(
    () => ({
      outputFormat: format,
      placeholder: 'Viết bình luận…',
      maxHeight: '240px',
      enableMention: true,
      mentionConfig: {
        feeds: [
          {
            marker: '@',
            feed: async (query) => {
              await pause(200);
              return staff.filter(({ name }) => plain(name).includes(plain(query)));
            },
          },
        ],
      },
    }),
    [format],
  );
  return (
    <>
      <Playground
        code={`<SdMiniEditor
  option={{
    outputFormat: '${format}',
    enableMention: true,
    mentionConfig: { feeds: [{ marker: '@', feed: findPeople }] },
  }}
  value={comment}
  onValueChange={setComment}
  ariaLabel="Bình luận"${disabled ? '\n  disabled' : ''}
/>`}
        feedback={value || 'Chưa có nội dung'}
        onReset={onReset}
        controls={
          <>
            <Choice
              label="Giá trị là"
              labels={{ html: 'HTML', markdown: 'Markdown' }}
              values={['html', 'markdown'] as const}
              value={format}
              set={setFormat}
            />
            <Toggle label="Khóa" value={disabled} set={setDisabled} />
          </>
        }
      >
        <div className="writing-frame">
          <SdMiniEditor
            autoId="comment"
            ariaLabel="Bình luận"
            option={option}
            value={value}
            onValueChange={setValue}
            disabled={disabled}
          />
        </div>
      </Playground>
      <Reference name="SdMiniEditor" path="components/mini-editor" />
    </>
  );
}

/** A picture with clear edges, so that turning and cropping can be seen. */
function drawTable(): Promise<File> {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 800;
  const brush = canvas.getContext('2d')!;
  const wall = brush.createLinearGradient(0, 0, 1200, 800);
  wall.addColorStop(0, '#dbe7e4');
  wall.addColorStop(1, '#9dbdb6');
  brush.fillStyle = wall;
  brush.fillRect(0, 0, 1200, 800);
  brush.fillStyle = '#6b4a2f';
  brush.fillRect(0, 640, 1200, 160);
  brush.fillStyle = '#b07a45';
  brush.fillRect(230, 400, 740, 44);
  brush.fillStyle = '#8a5a30';
  brush.fillRect(280, 444, 40, 236);
  brush.fillRect(880, 444, 40, 236);
  brush.fillStyle = '#d9543a';
  brush.beginPath();
  brush.arc(760, 358, 42, 0, Math.PI * 2);
  brush.fill();
  brush.fillStyle = '#f4c95d';
  brush.beginPath();
  brush.arc(250, 160, 70, 0, Math.PI * 2);
  brush.fill();
  return new Promise((done) =>
    canvas.toBlob((blob) => done(new File([blob!], 'ban-an.png', { type: 'image/png' })), 'image/png'),
  );
}
const uses = ['free', 'avatar'] as const;
const imageOptions: Record<(typeof uses)[number], SdImageEditorOption> = {
  free: { autoId: 'picture' },
  avatar: {
    autoId: 'picture',
    aspectRatio: 1,
    lockAspectRatio: true,
    output: { format: 'image/jpeg', width: 512, height: 512, fileName: 'anh-dai-dien' },
  },
};

export function ImageEditorPage() {
  const [run, restart] = useState(0);
  return <ImageEditorDemo key={run} onReset={() => restart(run + 1)} />;
}
function ImageEditorDemo({ onReset }: { onReset: () => void }) {
  const editor = useRef<SdImageEditorRef>(null);
  const [source, setSource] = useState<File | null>(null);
  const [use, setUse] = useState<(typeof uses)[number]>('free');
  const [state, setState] = useState<SdImageEditorState>();
  const [message, report] = useState('Chưa có ảnh');
  const save = async () => {
    try {
      const { fileName, width, height, size } = await editor.current!.getResult();
      report(`${fileName}, ${width} × ${height}, ${Math.round(size / 1024)} KB`);
    } catch {
      report('Chưa xuất được ảnh');
    }
  };
  return (
    <>
      <Playground
        wide
        code={`<SdImageEditor
  ref={editor}
  source={file}${
    use === 'avatar'
      ? `
  option={{
    aspectRatio: 1,
    lockAspectRatio: true,
    output: { format: 'image/jpeg', width: 512, height: 512, fileName: 'anh-dai-dien' },
  }}`
      : ''
  }
  onStateChange={setState}
/>

const file = await editor.current.getFile();`}
        feedback={message}
        onReset={onReset}
        controls={
          <>
            <Choice
              label="Dùng cho"
              labels={{ free: 'Ảnh bất kỳ', avatar: 'Ảnh đại diện' }}
              values={uses}
              value={use}
              set={setUse}
            />
            <SdButton title="Dùng ảnh mẫu" onClick={() => void drawTable().then(setSource)} />
            <label className="file-choice">
              Chọn ảnh của bạn
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(event) => setSource(event.target.files?.[0] ?? null)}
              />
            </label>
            <SdButton
              type="fill"
              color="primary"
              title="Lưu"
              loading={state?.status === 'exporting'}
              disabled={state?.status !== 'ready'}
              onClick={() => void save()}
            />
          </>
        }
      >
        <div className="picture-frame">
          <SdImageEditor
            key={use}
            ref={editor}
            headingLevel={2}
            source={source}
            option={imageOptions[use]}
            onStateChange={setState}
          />
        </div>
      </Playground>
      <Reference name="SdImageEditor" path="components/image-editor" />
    </>
  );
}
