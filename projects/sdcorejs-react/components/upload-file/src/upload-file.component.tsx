// Adapted from SDCoreJS Angular v19 at 085d4788d (components/upload-file/src/upload-file.component.ts), MIT.
import {
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { useSdI18n } from '../../../core/index.js';
import { SdLabel } from '../../../forms/label/index.js';
import { fieldFlag } from '../../../forms/models/src/field-flag.js';
import { useSdFormControl } from '../../../forms/models/index.js';
import { useOptionalSdServices } from '../../../services/index.js';
import { SdUtilities } from '../../../utilities/extensions/index.js';
import {
  GlyphCircleAlert,
  GlyphDownload,
  GlyphGripVertical,
  GlyphImagePlus,
  GlyphLoading,
  GlyphRefreshCw,
  GlyphUpload,
  GlyphX,
} from '../../icon/src/lucide.js';
import { useReorder } from '../../table/src/use-reorder.js';
import { extensionOf, FileIcon, fileMeta, isDrawable } from './file-type.js';
import { FileThumb, FileViewer } from './file-viewer.js';
import { keepFile, localFile, readImage, shrinkImage } from './local-files.js';
import { useUploadConfiguration } from './upload-file.configuration.js';
import type {
  SdUploadFileDetail,
  SdUploadFileFailure,
  SdUploadFileItem,
  SdUploadFileKey,
  SdUploadFileProps,
} from './upload-file.types.js';
import { ariaName } from '../../../core/aria-name.js';

const MB = 1024 * 1024;
const isAddress = (key: SdUploadFileKey): key is string =>
  typeof key === 'string' && /^(https?:)?\/\//i.test(key);
const withoutDot = (extension: string) => extension.replace(/^\./, '').toLowerCase();
function nameOf(address: string) {
  const name = address.split(/[?#]/)[0]!.split('/').pop()!;
  try {
    return decodeURIComponent(name) || address;
  } catch {
    return name || address;
  }
}
/** Details of the server, or null when it has none. After sending, the file itself is still known. */
type Known = (SdUploadFileDetail & { file?: File }) | null;

function describe(
  key: SdUploadFileKey,
  known: ReadonlyMap<SdUploadFileKey, Known>,
  allImages: boolean,
  reads: boolean,
): SdUploadFileItem {
  const detail = known.get(key);
  const file = localFile(key) ?? detail?.file;
  const url = (isAddress(key) ? key : detail?.cdn) || undefined;
  const name = file?.name ?? (detail?.name || (url ? nameOf(url) : String(key)));
  const extension = withoutDot(detail?.extension || extensionOf(name) || extensionOf(url));
  return {
    key,
    file,
    url,
    name,
    extension,
    size: file?.size ?? detail?.size ?? undefined,
    isImage: isDrawable(extension) || (allImages && (!!file || !!url)),
    loading: !file && !url && detail === undefined && reads,
  };
}

/** Images move among images and documents among documents. The places of the others stay. */
function useFileOrder({
  list,
  keys,
  group,
  grid,
  show,
  change,
}: {
  list: RefObject<HTMLElement | null>;
  keys: readonly SdUploadFileKey[];
  group: readonly SdUploadFileItem[];
  grid?: boolean;
  /** Shows this order for as long as an item is held. */
  show: (keys: SdUploadFileKey[] | undefined) => void;
  change: (keys: SdUploadFileKey[]) => void;
}) {
  function arrange(next: readonly string[]) {
    const byText = new Map(group.map(({ key }) => [String(key), key]));
    const queue = next.map((key) => byText.get(key)!);
    return keys.map((key) => (byText.has(String(key)) ? queue.shift()! : key));
  }
  return useReorder({
    list,
    grid,
    keys: group.map(({ key }) => String(key)),
    label: (key) => group.find((item) => String(item.key) === key)?.name ?? key,
    order: (next) => show(arrange(next)),
    onDrop(_key, before, after) {
      if (after.some((key, index) => key !== before[index])) change(arrange(after));
      show(undefined);
    },
    onCancel: () => show(undefined),
  });
}

/** A field for files. It keeps new files until `upload()` sends them, and its value is the list of their ids. */
export function SdUploadFile<TArgs = unknown>({ ref, ...props }: SdUploadFileProps<TArgs>) {
  const { t, locale } = useSdI18n();
  const services = useOptionalSdServices();
  const configuration = useUploadConfiguration(props.configurationKey);
  const send = props.upload ?? configuration?.upload;
  const read = props.details ?? configuration?.details;
  const save = props.download ?? configuration?.download;
  const generated = useId();
  const autoId = props.autoId ? 'components-upload-file-' + props.autoId : undefined;
  const type = props.type ?? 'file';
  const inline = props.variant === 'inline';
  const max = props.max ?? 10;
  const extensions = (props.extensions ?? []).filter(Boolean).map(withoutDot);
  const { maxSize } = props;
  const values = (props.model ?? []).filter((key) => key != null && key !== '');

  const field = useSdFormControl<readonly SdUploadFileKey[]>({
    form: props.form,
    name: props.name || generated,
    model: values,
    empty: !values.length,
    disabled: fieldFlag(props.disabled),
    required: fieldFlag(props.required),
    requiredMessage: t('core.component.upload-file.please-upload'),
    inlineError: props.inlineError,
  });
  const { disabled } = field;
  const error = disabled ? undefined : field.visibleErrorMessage;
  const canAdd = !disabled && values.length < max;

  /** The newest value and callbacks for work that takes a while. */
  const latest = useRef({ values, disabled, props, send, read });
  useLayoutEffect(() => {
    latest.current = { values, disabled, props, send, read };
  });
  const alive = useRef(false);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const [known, setKnown] = useState<ReadonlyMap<SdUploadFileKey, Known>>(new Map());
  const learn = (entries: [SdUploadFileKey, Known][]) => setKnown((old) => new Map([...old, ...entries]));
  const unknown = values.filter((key) => !isAddress(key) && !localFile(key) && !known.has(key));
  const wanted = read ? JSON.stringify([...new Set(unknown)]) : '[]';
  useEffect(() => {
    const keys = JSON.parse(wanted) as SdUploadFileKey[];
    if (!keys.length) return;
    let current = true;
    const { read, props } = latest.current;
    (async () => {
      let details: SdUploadFileDetail[] = [];
      try {
        details = (await read?.(keys, props.args)) ?? [];
      } catch (error) {
        console.error('[SdUploadFile] The details could not be read.', error);
      }
      if (current)
        learn(
          keys.map((key) => [key, details.find(({ idOrKey }) => String(idOrKey) === String(key)) ?? null]),
        );
    })();
    return () => {
      current = false;
    };
  }, [wanted]);

  const [states, setStates] = useState<ReadonlyMap<SdUploadFileKey, 'uploading' | 'failed'>>(new Map());
  const [moving, setMoving] = useState<readonly SdUploadFileKey[]>();
  const keys = [...new Set(moving ?? values)];
  const items = keys.map((key) => ({
    ...describe(key, known, type === 'image', !!read),
    status: states.get(key),
  }));
  const images = type === 'document' ? [] : items.filter((item) => item.isImage);
  const documents = type === 'document' ? items : items.filter((item) => !item.isImage);

  function change(next: SdUploadFileKey[]) {
    // Two changes can follow each other before the next render.
    latest.current.values = next;
    field.markAsDirty();
    field.markAsTouched();
    props.onModelChange?.(next);
    props.onFilesChanged?.(next.map((key) => localFile(key) ?? key));
  }

  const [failures, setFailures] = useState<readonly SdUploadFileFailure[]>([]);
  const failure = useRef(0);
  /** The reason to refuse a file. */
  async function check(file: File): Promise<string | undefined> {
    const { name } = file;
    const reason = (text: string) => text.replace('[' + name + '] ', '');
    if (type === 'image' && !file.type.startsWith('image/'))
      return reason(t('core.component.upload-file.not-image', { name }));
    if (extensions.length && !extensions.includes(extensionOf(name)))
      return reason(t('core.component.upload-file.invalid-format', { name, exts: extensions.join(', ') }));
    if (maxSize && file.size > maxSize * MB)
      return reason(t('core.component.upload-file.size-exceeded', { name, maxSize }));
    const { maxWidth, maxHeight, imageValidator } = props;
    if (type !== 'image' || !(maxWidth || maxHeight || imageValidator)) return undefined;
    const image = await readImage(file);
    if (!image) return reason(t('core.component.upload-file.not-image', { name }));
    if (maxWidth && image.naturalWidth > maxWidth)
      return t('core.component.upload-file.width-exceeded', { maxWidth });
    if (maxHeight && image.naturalHeight > maxHeight)
      return t('core.component.upload-file.height-exceeded', { maxHeight });
    return imageValidator?.(image) || undefined;
  }
  async function add(picked: readonly File[]) {
    if (latest.current.disabled || !picked.length) return;
    const tooMany = () => services?.notify.warning(t('core.component.upload-file.too-many-files'));
    if (picked.length + latest.current.values.length > max) return void tooMany();
    const accepted: string[] = [];
    const refused: SdUploadFileFailure[] = [];
    for (const original of picked) {
      let file = original;
      if (props.scaleToPixel && file.type.startsWith('image/') && !/svg|gif/.test(file.type))
        file = await shrinkImage(file, props.scaleToPixel);
      const reason = await check(file);
      if (reason) refused.push({ id: ++failure.current, file, fileName: file.name, reason });
      else accepted.push(keepFile(file));
    }
    if (!alive.current) return;
    if (refused.length) setFailures((old) => [...old, ...refused]);
    // The value can change while the files are checked. The same file is not added twice.
    const next = [...new Set([...latest.current.values, ...accepted])];
    if (next.length === latest.current.values.length) return;
    if (next.length > max) return void tooMany();
    change(next);
  }
  const forget = ({ id }: SdUploadFileFailure) =>
    setFailures((old) => old.filter((entry) => entry.id !== id));
  const drop = (key: SdUploadFileKey) => change(latest.current.values.filter((other) => other !== key));
  async function remove(item: SdUploadFileItem) {
    try {
      await services?.confirm.confirm(t('core.component.upload-file.confirm-delete-message'), {
        title: t('core.component.upload-file.confirm-delete-title'),
        yesTitle: t('core.component.upload-file.confirm-yes'),
        noTitle: t('core.component.upload-file.confirm-no'),
      });
    } catch {
      return;
    }
    if (!alive.current) return;
    drop(item.key);
    // The button is gone with its file.
    trigger.current?.focus();
  }

  const running = useRef<Promise<readonly SdUploadFileKey[]>>(undefined);
  function upload() {
    return (running.current ??= sendFiles().finally(() => {
      running.current = undefined;
    }));
  }
  async function sendFiles(): Promise<readonly SdUploadFileKey[]> {
    const { values, send, props } = latest.current;
    const pending = [...new Set(values)].filter((key) => localFile(key));
    if (!pending.length) return values;
    if (!send) {
      const key = props.configurationKey;
      const message = key
        ? t('core.component.upload-file.no-configuration-key', { key })
        : t('core.component.upload-file.no-configuration');
      services?.notify.error(message);
      throw new Error('[SdUploadFile] ' + message);
    }
    const mark = (state?: 'uploading' | 'failed') =>
      setStates((old) => {
        const next = new Map(old);
        for (const key of pending) {
          if (state) next.set(key, state);
          else next.delete(key);
        }
        return next;
      });
    const files = pending.map((key) => localFile(key)!);
    mark('uploading');
    let ids: string[];
    try {
      ids = await send(files, props.args);
      if (!Array.isArray(ids) || ids.length !== files.length || files.some((_, index) => !ids[index]))
        throw new Error('[SdUploadFile] upload has to return one id for each file.');
    } catch (error) {
      mark('failed');
      throw error;
    }
    mark();
    learn(ids.map((idOrKey, index) => [idOrKey, { idOrKey, file: files[index] }]));
    // Files can be added, moved or removed while the others are on their way.
    const next = latest.current.values.map((key) => ids[pending.indexOf(key as string)] ?? key);
    if (alive.current) change(next);
    return next;
  }
  // The field shows the failure itself.
  const retry = () => void upload().catch(() => {});

  async function download(item: SdUploadFileItem) {
    try {
      if (save && !localFile(item.key)) await save(item.key, props.args);
      else SdUtilities.download(item.file ?? item.url, item.name);
    } catch (error) {
      console.error('[SdUploadFile] The file could not be saved.', error);
      services?.notify.error(t('core.component.upload-file.error-occurred'));
    }
  }

  const root = useRef<HTMLDivElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [viewed, setViewed] = useState<{ key: SdUploadFileKey; open: boolean }>();
  const preview = (key: SdUploadFileKey | undefined = keys[0]) =>
    key !== undefined && setViewed({ key, open: true });
  useImperativeHandle(ref, () => ({
    formControl: field,
    items,
    failures,
    upload,
    getFiles: () => latest.current.values.flatMap((key) => localFile(key) ?? []),
    add,
    browse: () => picker.current?.click(),
    preview,
    focus: () => trigger.current?.focus(),
  }));

  const depth = useRef(0);
  const [over, setOver] = useState(false);
  const mayDrop = (event: DragEvent) => canAdd && event.dataTransfer.types.includes('Files');
  function leave() {
    depth.current = 0;
    setOver(false);
  }
  const dropTarget = {
    onDragEnter(event: DragEvent) {
      if (!mayDrop(event)) return;
      event.preventDefault();
      depth.current++;
      setOver(true);
    },
    onDragOver(event: DragEvent) {
      if (!mayDrop(event)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'copy';
    },
    onDragLeave() {
      if (over && --depth.current <= 0) leave();
    },
    onDrop(event: DragEvent) {
      if (!mayDrop(event)) return;
      event.preventDefault();
      leave();
      void add([...event.dataTransfer.files]);
    },
  };

  const sorting = { list: root, keys, show: setMoving, change };
  const tiles = useFileOrder({ ...sorting, group: images, grid: true });
  const rows = useFileOrder({ ...sorting, group: documents });

  const base = generated + 'file';
  const errorId = error && !props.hideInlineError ? base + '-error' : undefined;
  const ruleId = base + '-rules';
  const exts = extensions.join(', ');
  const rules =
    props.description ||
    (exts && maxSize
      ? t('core.component.upload-file.desc-format-and-size', { exts, maxSize })
      : exts
        ? t('core.component.upload-file.desc-format', { exts })
        : maxSize
          ? t('core.component.upload-file.desc-max-size', { maxSize })
          : undefined);
  const labelled = !!props.renderLabel || !!props.label;
  const size = {
    '--tile-width': props.previewWidth ?? '72px',
    '--tile-height': props.previewHeight ?? '72px',
  } as CSSProperties;

  const removeButton = (item: SdUploadFileItem) => (
    <button
      type="button"
      className="sd-upload-file__remove"
      aria-label={t('core.component.upload-file.remove-named', { name: item.name })}
      data-autoid={autoId && autoId + '-remove-' + keys.indexOf(item.key)}
      onClick={() => (item.status === 'uploading' ? drop(item.key) : remove(item))}
    >
      <GlyphX />
    </button>
  );
  const forgetButton = (entry: SdUploadFileFailure) => (
    <button
      type="button"
      className="sd-upload-file__remove"
      aria-label={t('core.component.upload-file.remove-named', { name: entry.fileName })}
      onClick={() => forget(entry)}
    >
      <GlyphX />
    </button>
  );
  const adder = (icon: ReactNode, text: ReactNode, name: string, kind: string) =>
    canAdd && (
      <button
        ref={trigger}
        id={base}
        type="button"
        className="sd-upload-file__add"
        data-kind={kind}
        data-autoid={autoId}
        data-disabled={disabled}
        data-empty={!values.length}
        data-count={values.length}
        aria-label={name}
        aria-describedby={
          [rules && !inline && labelled && ruleId, errorId].filter(Boolean).join(' ') || undefined
        }
        onClick={() => picker.current?.click()}
      >
        {icon}
        {text}
      </button>
    );
  const parts = { canEdit: !disabled, removeButton, onOpen: preview, onRetry: retry };
  const required = error && (
    <div
      id={errorId}
      className="sd-upload-file__error"
      role="alert"
      data-hidden={inline || props.hideInlineError || undefined}
    >
      <GlyphCircleAlert /> {error}
    </div>
  );
  const picked = (
    <input
      ref={picker}
      type="file"
      hidden
      aria-label={t('core.component.upload-file.upload')}
      tabIndex={-1}
      multiple={max > 1}
      accept={
        extensions.length
          ? extensions.map((extension) => '.' + extension).join(',')
          : type === 'image'
            ? 'image/*'
            : undefined
      }
      onChange={(event) => {
        const files = [...(event.currentTarget.files ?? [])];
        // The same file can be picked again after it was removed.
        event.currentTarget.value = '';
        void add(files);
      }}
    />
  );
  const viewer = (
    <FileViewer
      items={items}
      shown={viewed?.key}
      open={!!viewed?.open && keys.includes(viewed.key)}
      onSelect={preview}
      onClose={() => setViewed((old) => old && { ...old, open: false })}
      onDownload={download}
    />
  );
  const shell = {
    ref: root,
    role: 'group',
    'aria-label': ariaName(props) || (labelled ? undefined : t('core.component.upload-file.upload')),
    'data-invalid': !!error || undefined,
    'data-over': over || undefined,
    'data-disabled': disabled || undefined,
    ...dropTarget,
  };

  if (inline) {
    const line = [...images, ...documents];
    const visible = Math.max(0, props.maxOfImage ?? 3);
    return (
      <div className="sd-upload-file" data-variant="inline" {...shell}>
        {adder(<GlyphUpload />, null, t('core.component.upload-file.upload-tile'), 'inline')}
        {line.slice(0, visible).map((item) => (
          <InlineItem key={item.key} item={item} {...parts} />
        ))}
        {failures.map((entry) => (
          <div key={entry.id} className="sd-upload-file__chip" data-state="failed" title={entry.reason}>
            <span className="sd-upload-file__open">
              <GlyphCircleAlert />
              <span className="sd-upload-file__name">{entry.fileName}</span>
              <span className="sd-upload-file__hidden">{': ' + entry.reason}</span>
            </span>
            {forgetButton(entry)}
          </div>
        ))}
        {line.length > visible && (
          <button
            type="button"
            className="sd-upload-file__more"
            aria-label={t('core.component.upload-file.view-all')}
            onClick={() => preview(line[visible]!.key)}
          >
            +{line.length - visible}
          </button>
        )}
        {!line.length && !failures.length && (
          <span className="sd-upload-file__none">{t('core.component.upload-file.no-files')}</span>
        )}
        {required}
        {picked}
        {viewer}
      </div>
    );
  }

  const limit = props.maxOfImage ?? 3;
  const shownImages = disabled ? images.slice(0, limit) : images;
  const addText = t(
    type === 'image' ? 'core.component.upload-file.add-image' : 'core.component.upload-file.upload-tile',
  );
  return (
    <div
      className="sd-upload-file"
      data-align={props.align}
      style={size}
      {...shell}
      aria-labelledby={props.label && !props.renderLabel && !ariaName(props) ? base + '-label' : undefined}
    >
      {labelled && (
        <div className="sd-upload-file__head">
          {props.renderLabel?.() ?? (
            <SdLabel
              label={props.label}
              labelId={base + '-label'}
              helperText={props.helperText}
              required={field.required}
            />
          )}
          {max > 1 && !disabled && (
            <span className="sd-upload-file__counter">
              {values.length} / {max}
            </span>
          )}
        </div>
      )}
      {labelled && rules && (
        <div id={ruleId} className="sd-upload-file__rules">
          {rules}
        </div>
      )}
      {type !== 'document' && (canAdd || images.length > 0 || (type === 'image' && failures.length > 0)) && (
        <div className="sd-upload-file__grid">
          {adder(
            type === 'image' ? <GlyphImagePlus /> : <GlyphUpload />,
            <span>{addText}</span>,
            addText,
            'tile',
          )}
          {shownImages.map((item, index) => (
            <Tile
              key={item.key}
              item={item}
              {...parts}
              more={disabled && index === limit - 1 ? images.length - limit : 0}
              drag={!disabled && images.length > 1 && item.status !== 'uploading' ? tiles : undefined}
            />
          ))}
          {type === 'image' &&
            failures.map((entry) => (
              <div key={entry.id} className="sd-upload-file__tile" data-state="failed" title={entry.fileName}>
                <span className="sd-upload-file__open">
                  <GlyphCircleAlert />
                  <span className="sd-upload-file__reason">
                    <span className="sd-upload-file__hidden">{entry.fileName + ': '}</span>
                    {entry.reason}
                  </span>
                </span>
                {forgetButton(entry)}
              </div>
            ))}
        </div>
      )}
      {type === 'document' &&
        adder(
          <GlyphUpload />,
          <span>
            {over ? (
              t('core.component.upload-file.drop-to-upload')
            ) : (
              <>
                <span className="sd-upload-file__hint">{t('core.component.upload-file.drop-hint')} </span>
                <strong>{t('core.component.upload-file.choose-file')}</strong>
              </>
            )}
          </span>,
          t('core.component.upload-file.upload'),
          'zone',
        )}
      {(documents.length > 0 || (type !== 'image' && failures.length > 0)) && (
        <div className="sd-upload-file__rows">
          {documents.map((item) => (
            <Row
              key={item.key}
              item={item}
              {...parts}
              meta={fileMeta(item.extension, item.size, locale)}
              onDownload={download}
              drag={!disabled && documents.length > 1 && item.status !== 'uploading' ? rows : undefined}
            />
          ))}
          {type !== 'image' &&
            failures.map((entry) => (
              <div key={entry.id} className="sd-upload-file__row" data-state="failed">
                <GlyphCircleAlert />
                <div className="sd-upload-file__text">
                  <span className="sd-upload-file__name">{entry.fileName}</span>
                  <span className="sd-upload-file__meta">{entry.reason}</span>
                </div>
                {forgetButton(entry)}
              </div>
            ))}
        </div>
      )}
      <span className="sd-upload-file__hidden" role="status">
        {tiles.message || rows.message}
      </span>
      {required}
      {picked}
      {viewer}
    </div>
  );
}

interface PartProps {
  item: SdUploadFileItem;
  canEdit: boolean;
  removeButton: (item: SdUploadFileItem) => ReactNode;
  onOpen: (key: SdUploadFileKey) => void;
  onRetry: () => void;
}
type Drag = ReturnType<typeof useReorder>;

function Grip({ item, drag }: { item: SdUploadFileItem; drag?: Drag }) {
  const { t } = useSdI18n();
  return (
    drag && (
      <button
        type="button"
        className="sd-upload-file__grip"
        aria-label={t('core.component.upload-file.move-named', { name: item.name })}
        {...drag.handle(String(item.key))}
      >
        <GlyphGripVertical />
      </button>
    )
  );
}
function Busy({ item }: { item: SdUploadFileItem }) {
  const { t } = useSdI18n();
  return (
    (item.status === 'uploading' || item.loading) && (
      <span className="sd-upload-file__busy" role="status">
        <GlyphLoading />
        <span className="sd-upload-file__hidden">
          {t(
            item.loading ? 'core.component.upload-file.viewer.loading' : 'core.component.upload-file.loading',
          )}
        </span>
      </span>
    )
  );
}

function Tile({
  item,
  canEdit,
  removeButton,
  onOpen,
  onRetry,
  more,
  drag,
}: PartProps & { more: number; drag?: Drag }) {
  const { t } = useSdI18n();
  const failed = item.status === 'failed';
  return (
    <div
      className="sd-upload-file__tile"
      data-reorder={String(item.key)}
      data-held={drag?.held === String(item.key) || undefined}
      data-state={item.status}
      {...drag?.surface(String(item.key))}
    >
      <button
        type="button"
        className="sd-upload-file__open"
        title={item.name}
        aria-label={failed ? t('core.component.upload-file.retry') + ', ' + item.name : item.name}
        onClick={() => (failed ? onRetry() : onOpen(item.key))}
      >
        {failed ? (
          <>
            <GlyphCircleAlert />
            <span className="sd-upload-file__reason">{t('core.component.upload-file.retry')}</span>
          </>
        ) : (
          <FileThumb item={item} />
        )}
        {more > 0 && <span className="sd-upload-file__rest">+{more}</span>}
      </button>
      <Busy item={item} />
      <Grip item={item} drag={drag} />
      {canEdit && removeButton(item)}
    </div>
  );
}

function Row({
  item,
  canEdit,
  removeButton,
  onOpen,
  onRetry,
  meta,
  onDownload,
  drag,
}: PartProps & { meta: string; onDownload: (item: SdUploadFileItem) => void; drag?: Drag }) {
  const { t } = useSdI18n();
  const { status } = item;
  return (
    <div
      className="sd-upload-file__row"
      data-reorder={String(item.key)}
      data-held={drag?.held === String(item.key) || undefined}
      data-state={status}
    >
      <Grip item={item} drag={drag} />
      {status === 'failed' ? <GlyphCircleAlert /> : <FileIcon extension={item.extension} />}
      <div className="sd-upload-file__text">
        <button
          type="button"
          className="sd-upload-file__name"
          title={item.name}
          onClick={() => onOpen(item.key)}
        >
          {item.name}
        </button>
        <span className="sd-upload-file__meta" role={status ? 'status' : undefined}>
          {status === 'uploading'
            ? t('core.component.upload-file.loading') + '…'
            : status === 'failed'
              ? t('core.component.upload-file.upload-failed')
              : item.loading
                ? t('core.component.upload-file.viewer.loading')
                : meta}
        </span>
      </div>
      {status === 'failed' && (
        <button
          type="button"
          className="sd-upload-file__action"
          aria-label={t('core.component.upload-file.retry') + ', ' + item.name}
          onClick={onRetry}
        >
          <GlyphRefreshCw />
        </button>
      )}
      {!status && (
        <button
          type="button"
          className="sd-upload-file__action"
          aria-label={t('core.component.upload-file.viewer.download') + ', ' + item.name}
          onClick={() => onDownload(item)}
        >
          <GlyphDownload />
        </button>
      )}
      {canEdit && removeButton(item)}
    </div>
  );
}

function InlineItem({ item, canEdit, removeButton, onOpen, onRetry }: PartProps) {
  const { t } = useSdI18n();
  const failed = item.status === 'failed';
  return (
    <div className="sd-upload-file__chip" data-image={item.isImage || undefined} data-state={item.status}>
      <button
        type="button"
        className="sd-upload-file__open"
        title={item.name}
        aria-label={failed ? t('core.component.upload-file.retry') + ', ' + item.name : item.name}
        onClick={() => (failed ? onRetry() : onOpen(item.key))}
      >
        {failed ? <GlyphCircleAlert /> : <FileThumb item={item} />}
        {!item.isImage && <span className="sd-upload-file__name">{item.name}</span>}
      </button>
      <Busy item={item} />
      {canEdit && removeButton(item)}
    </div>
  );
}
