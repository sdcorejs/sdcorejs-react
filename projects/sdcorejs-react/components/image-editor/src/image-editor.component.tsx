// Adapted from SDCoreJS Angular v19 at 085d4788d (components/image-editor/src/image-editor.component), MIT.
import {
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type Ref,
} from 'react';
import { useSdI18n } from '../../../core/index.js';
import { useWidth } from '../../../core/use-width.js';
import { SdTooltip } from '../../../directives/index.js';
import { SdInputNumber } from '../../../forms/input-number/index.js';
import { SdSelect } from '../../../forms/select/index.js';
import type { I18nKey } from '../../../i18n/index.js';
import { useObserved } from '../../../services/use-observed.js';
import { SdButton } from '../../button/index.js';
import {
  GlyphCrop,
  GlyphFlipHorizontal2,
  GlyphFlipVertical2,
  GlyphImage,
  GlyphImageOff,
  GlyphInfo,
  GlyphListRestart,
  GlyphLock,
  GlyphLockOpen,
  GlyphMaximize,
  GlyphRedo2,
  GlyphRotateCcwSquare,
  GlyphRotateCwSquare,
  GlyphScaling,
  GlyphSlidersHorizontal,
  GlyphUndo2,
  GlyphZoomIn,
  GlyphZoomOut,
} from '../../icon/src/lucide.js';
import { sdImageEditorColorToHex, sdImageEditorFormatBytes } from './image-editor.export.js';
import {
  sdImageEditorCompose,
  sdImageEditorImageToStage,
  sdImageEditorOrientationMatrix,
  sdImageEditorScale,
  sdImageEditorViewMatrix,
  type SdImageEditorCropHandle,
} from './image-editor.geometry.js';
import type {
  SdImageEditorError,
  SdImageEditorOption,
  SdImageEditorRect,
  SdImageEditorRef,
  SdImageEditorSize,
  SdImageEditorState,
} from './image-editor.model.js';
import { FORMAT_LABELS, ImageEditorSession } from './image-editor.session.js';
import { sdImageEditorClampResize, sdImageEditorRatioLabel } from './image-editor.state.js';
import { MIN_ZOOM, describe, formatsOf, positive, type ImageEditorState } from './image-editor.view.js';

export interface SdImageEditorProps {
  /** The `File` or `Blob` of a still JPEG, PNG or WebP. Another one drops the edits. It is only read. */
  source?: Blob | null;
  option?: SdImageEditorOption | null;
  /** Of the titles in the panel. */
  headingLevel?: number;
  /** After each change, for a save button of the application. */
  onStateChange?: (state: SdImageEditorState) => void;
  /** The image can not be edited. The editor shows the same message. */
  onFailed?: (error: SdImageEditorError) => void;
  /** Methods and state for code that is not in the render, such as an event handler. */
  ref?: Ref<SdImageEditorRef>;
}

/** Below this width of the editor the panel stands under the image. */
const COMPACT_WIDTH = 720;
const RATIOS: NonNullable<SdImageEditorOption['aspectRatios']> = [
  ...[{ value: null }, { value: 1 }, { value: 4 / 3 }, { value: 16 / 9 }, { value: 3 / 4 }],
];
const HANDLES: readonly SdImageEditorCropHandle[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
const ARROWS: Record<string, readonly [x: number, y: number]> = {
  ...{ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] },
};

const isSame = (a: number | null, b: number | null) =>
  a === b || (a !== null && b !== null && Math.abs(a - b) < 1e-6);
const isTyping = (target: EventTarget) =>
  target instanceof HTMLElement && (target.matches('input, textarea, select') || target.isContentEditable);
const place = ({ x, y, width, height }: SdImageEditorRect) => ({ left: x, top: y, width, height });

/** Preview pixels → pixels of the image → turned and flipped → on the stage. */
function transformOf(state: ImageEditorState, { viewport, edits }: ReturnType<typeof describe>) {
  const { loaded, preview } = state;
  if (!loaded || !viewport || !edits) return undefined;
  const { width, height } = loaded.info;
  const matrix = sdImageEditorCompose(
    sdImageEditorViewMatrix(viewport),
    sdImageEditorOrientationMatrix(loaded.info, edits),
    sdImageEditorScale(width / preview.width, height / preview.height),
  );
  return `matrix(${matrix.map((value) => Math.round(value * 1e6) / 1e6).join(', ')})`;
}

/**
 * Crop, turn, flip and resize one image. It has no save button: the application asks for the result with
 * `getResult()`, `getFile()` or `getBlob()` of the ref, and stores it.
 */
export function SdImageEditor({
  source = null,
  option,
  headingLevel = 3,
  onStateChange,
  onFailed,
  ref,
}: SdImageEditorProps) {
  const { t: translate, locale } = useSdI18n();
  const t = (name: string, params?: Record<string, string | number>) =>
    translate(('core.component.image-editor.' + name) as I18nKey, params);
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const cropArea = useRef<HTMLDivElement>(null);
  const width = useWidth(root);

  const [session] = useState(() => new ImageEditorSession());
  const state = useObserved(session.state);
  const facts = describe(state, option);
  const { status, edits, output, isInteractive, viewport, bounds, rules, key, maxZoom } = facts;
  useLayoutEffect(() => session.use({ option, locale, t: translate, onStateChange, onFailed }));
  useLayoutEffect(() => session.attach(stage.current!, canvas.current!), [session]);
  useEffect(() => {
    void session.load(source);
    return () => session.stop();
  }, [session, source]);
  useEffect(() => session.measure(key), [session, key]);
  useEffect(() => session.tell(), [session, state, option]);

  const autoId = option?.autoId ? 'components-image-editor-' + option.autoId : undefined;
  const auto = (name: string) => autoId && `${autoId}-${name}`;
  const { isDirty, canUndo, canRedo } = facts;
  const { loaded, error, view } = state;
  useImperativeHandle(
    ref,
    () => ({
      autoId,
      get state() {
        return session.public;
      },
      getResult: () => session.getResult(),
      getFile: (fileName) => session.getFile(fileName),
      getBlob: () => session.getBlob(),
      reset: () => session.reset(),
      undo: () => session.undo(),
      redo: () => session.redo(),
      rotate: (direction) => session.operate(direction === 'left' ? 'rotate-ccw' : 'rotate-cw'),
      flip: (axis) => session.operate(axis === 'horizontal' ? 'flip-horizontal' : 'flip-vertical'),
      fitToView: () => session.fitToView(),
    }),
    [session, autoId],
  );

  const isShown = status === 'ready' || status === 'exporting';
  const isFit = view.zoom === 1 && view.panX === 0 && view.panY === 0;
  const isCompact = !!width && width < COMPACT_WIDTH;

  function shortcut(event: KeyboardEvent) {
    if (event.defaultPrevented || !isInteractive || event.altKey || isTyping(event.target)) return;
    const pressed = event.key.toLowerCase();
    if (event.ctrlKey || event.metaKey) {
      if (pressed === 'y' || (pressed === 'z' && event.shiftKey)) session.redo();
      else if (pressed === 'z') session.undo();
      else return;
    } else if (pressed === '+' || pressed === '=') session.zoom('in');
    else if (pressed === '-' || pressed === '_') session.zoom('out');
    else if (pressed === '0') session.fitToView();
    else return;
    event.preventDefault();
  }
  function moveCrop(event: KeyboardEvent) {
    const arrow = ARROWS[event.key];
    if (!arrow || !isInteractive || event.altKey) return;
    event.preventDefault();
    const step = event.shiftKey ? 10 : 1;
    session.nudge(arrow[0] * step, arrow[1] * step, event.ctrlKey || event.metaKey);
  }
  function dragCrop(event: PointerEvent, handle?: SdImageEditorCropHandle) {
    event.stopPropagation();
    if (session.drag(event.nativeEvent, handle ? 'resize' : 'move', handle))
      cropArea.current?.focus({ preventScroll: true });
  }

  const tool = (name: string, icon: ReactNode, isDisabled: boolean, onClick: () => void) => (
    <span key={name} className="sd-image-editor__tool" data-autoid={auto(name)}>
      <SdButton
        type="text"
        size="sm"
        prefixIcon={icon}
        tooltip={t(name)}
        disabled={isDisabled}
        onClick={onClick}
      />
    </span>
  );
  return (
    <div
      ref={root}
      className="sd-image-editor"
      data-compact={isCompact || undefined}
      data-dragging={state.dragging ?? undefined}
      data-autoid={autoId}
      aria-busy={status === 'loading' || status === 'exporting' || undefined}
      onKeyDown={shortcut}
    >
      <div className="sd-image-editor__toolbar">
        <div className="sd-image-editor__tools" role="group" aria-label={t('group-history')}>
          {tool('undo', <GlyphUndo2 />, !canUndo, () => session.undo())}
          {tool('redo', <GlyphRedo2 />, !canRedo, () => session.redo())}
          {tool('reset', <GlyphListRestart />, !isInteractive || !isDirty, () => session.reset())}
        </div>
        <div className="sd-image-editor__tools" role="group" aria-label={t('group-transform')}>
          {(
            [
              ['rotate-left', <GlyphRotateCcwSquare key="icon" />, 'rotate-ccw'],
              ['rotate-right', <GlyphRotateCwSquare key="icon" />, 'rotate-cw'],
              ['flip-horizontal', <GlyphFlipHorizontal2 key="icon" />, 'flip-horizontal'],
              ['flip-vertical', <GlyphFlipVertical2 key="icon" />, 'flip-vertical'],
            ] as const
          ).map(([name, icon, operation]) =>
            tool(name, icon, !isInteractive, () => session.operate(operation)),
          )}
        </div>
        <div
          className="sd-image-editor__tools sd-image-editor__tools--zoom"
          role="group"
          aria-label={t('group-zoom')}
        >
          {tool('zoom-out', <GlyphZoomOut />, !isInteractive || view.zoom <= MIN_ZOOM + 1e-6, () =>
            session.zoom('out'),
          )}
          <span className="sd-image-editor__zoom" data-autoid={auto('zoom-value')}>
            {isShown ? Math.round((viewport?.scale ?? 1) * 100) + '%' : '–'}
          </span>
          {tool('zoom-in', <GlyphZoomIn />, !isInteractive || view.zoom >= maxZoom - 1e-6, () =>
            session.zoom('in'),
          )}
          {tool('fit', <GlyphMaximize />, !isInteractive || isFit, () => session.fitToView())}
        </div>
      </div>

      {/* Without a picture nothing inside takes the focus, and the keys could not scroll a narrow editor. */}
      <div className="sd-image-editor__body" tabIndex={isCompact && !isShown ? 0 : undefined}>
        <div
          ref={stage}
          className="sd-image-editor__stage"
          role="group"
          aria-label={t('stage')}
          aria-describedby={id + 'hint'}
          data-autoid={auto('stage')}
          onPointerDown={(event) => session.drag(event.nativeEvent, 'pan')}
        >
          {isShown && viewport && bounds && (
            <div
              className="sd-image-editor__checker"
              aria-hidden="true"
              style={place(sdImageEditorImageToStage(viewport, { x: 0, y: 0, ...bounds }))}
            />
          )}
          {/* It is always there, so the image is drawn as soon as it was read. */}
          <canvas
            ref={canvas}
            className="sd-image-editor__preview"
            aria-hidden="true"
            hidden={!isShown}
            style={{ ...state.preview, transform: transformOf(state, facts) }}
            data-autoid={auto('preview')}
          />
          {isShown && viewport && edits && (
            <div
              ref={cropArea}
              className="sd-image-editor__crop"
              tabIndex={0}
              role="group"
              aria-roledescription={t('crop-role')}
              aria-label={t('crop-area', { ...edits.crop })}
              aria-describedby={id + 'hint'}
              data-autoid={auto('crop')}
              style={place(sdImageEditorImageToStage(viewport, edits.crop))}
              onPointerDown={(event) => dragCrop(event)}
              onKeyDown={moveCrop}
            >
              <span className="sd-image-editor__thirds" aria-hidden="true" />
              {HANDLES.map((handle) => (
                <span
                  key={handle}
                  className="sd-image-editor__handle"
                  aria-hidden="true"
                  data-handle={handle}
                  data-autoid={auto('handle-' + handle)}
                  onPointerDown={(event) => dragCrop(event, handle)}
                />
              ))}
            </div>
          )}
          {status === 'empty' && (
            <div className="sd-image-editor__state">
              <GlyphImage />
              <div className="sd-image-editor__state-title">{t('empty')}</div>
              <div>{t('empty-hint')}</div>
            </div>
          )}
          {status === 'loading' && (
            <div className="sd-image-editor__state" role="status">
              <span className="sd-image-editor__spinner" aria-hidden="true" />
              <div className="sd-image-editor__state-title">{t('loading')}</div>
            </div>
          )}
          {status === 'error' && (
            <div className="sd-image-editor__state" role="alert" data-error="" data-autoid={auto('error')}>
              <GlyphImageOff />
              <div className="sd-image-editor__state-title">{t('load-error')}</div>
              <div>{error?.message}</div>
            </div>
          )}
          {status === 'exporting' && (
            <div className="sd-image-editor__busy" aria-hidden="true">
              <span className="sd-image-editor__spinner" />
            </div>
          )}
          <div className="sd-image-editor__hidden" id={id + 'hint'}>
            {t('keyboard-hint')}
          </div>
          <div className="sd-image-editor__hidden" role="status" data-autoid={auto('status')}>
            {status === 'exporting' && t('exporting')}
          </div>
        </div>

        <div className="sd-image-editor__panel" role="group" aria-label={t('panel')} inert={!isShown}>
          <Section level={headingLevel} icon={<GlyphCrop />} title={t('crop')}>
            {!option?.lockAspectRatio && (
              <div className="sd-image-editor__chips" role="group" aria-label={t('ratio')}>
                {(option?.aspectRatios?.length ? option.aspectRatios : RATIOS).map((ratio, index) => {
                  const value = positive(ratio.value) ?? null;
                  return (
                    <button
                      key={index}
                      type="button"
                      className="sd-image-editor__chip"
                      aria-pressed={isSame(edits?.aspectRatio ?? null, value)}
                      disabled={!isInteractive}
                      data-autoid={auto(`ratio-${index}-${value ?? 'free'}`)}
                      onClick={() => session.setRatio(value)}
                    >
                      {ratio.label || (value ? sdImageEditorRatioLabel(value) : t('ratio-free'))}
                    </button>
                  );
                })}
              </div>
            )}
            {edits && (
              <>
                <KeepRatio
                  ratio={edits.aspectRatio}
                  isFixed={!!option?.lockAspectRatio}
                  disabled={!isInteractive}
                  auto={auto}
                  t={t}
                  onChange={(keep) => session.keepRatio(keep)}
                />
                <div className="sd-image-editor__fields">
                  {(
                    [
                      ['x', 'X'],
                      ['y', 'Y'],
                      ['width', t('width')],
                      ['height', t('height')],
                    ] as const
                  ).map(([field, label]) => (
                    <PixelField
                      key={field}
                      label={label}
                      value={edits.crop[field]}
                      disabled={!isInteractive}
                      autoId={auto('crop-' + field)}
                      onCommit={(value) => session.setCrop(field, value)}
                    />
                  ))}
                </div>
              </>
            )}
          </Section>
          <Section level={headingLevel} icon={<GlyphScaling />} title={t('resize')}>
            {edits && output && (
              <>
                <div className="sd-image-editor__fields">
                  {(['width', 'height'] as const).map((side) => (
                    <PixelField
                      key={side}
                      label={t(side)}
                      value={output[side]}
                      disabled={!isInteractive}
                      autoId={auto('output-' + side)}
                      onCommit={(value) => session.setSize({ side, value })}
                    />
                  ))}
                </div>
                <div className="sd-image-editor__hint">
                  {t('resize-max', { ...sdImageEditorClampResize(ANY_SIZE, edits.crop, rules).size })}
                </div>
                {edits.resize && (
                  <button
                    type="button"
                    className="sd-image-editor__link"
                    disabled={!isInteractive}
                    data-autoid={auto('resize-reset')}
                    onClick={() => session.setSize(null)}
                  >
                    {t('resize-follow-crop')}
                  </button>
                )}
                {state.reducedTo && (
                  <div className="sd-image-editor__notice" role="status">
                    {t('resize-limited', { ...state.reducedTo })}
                  </div>
                )}
                {output.limited && (
                  <div className="sd-image-editor__notice" data-autoid={auto('limited')}>
                    {t('output-limited')}
                  </div>
                )}
              </>
            )}
          </Section>
          <Section level={headingLevel} icon={<GlyphSlidersHorizontal />} title={t('output')}>
            <OutputFields session={session} state={state} option={option} auto={auto} t={t} />
            {isShown && error && (
              <div
                className="sd-image-editor__notice"
                role="alert"
                data-error=""
                data-autoid={auto('export-error')}
              >
                {error.message}
              </div>
            )}
            <dl className="sd-image-editor__facts">
              <Fact label={t('meta-source')} autoId={auto('meta-source')}>
                {loaded &&
                  `${sizeText(loaded.info)} · ${FORMAT_LABELS[loaded.info.mimeType]} · ${sdImageEditorFormatBytes(loaded.info.size, locale)}`}
              </Fact>
              <Fact label={t('meta-output')} autoId={auto('meta-output')}>
                {output && `${sizeText(output)} · ${FORMAT_LABELS[state.format]}`}
              </Fact>
              <Fact label={t('meta-size')} autoId={auto('meta-size')}>
                {isShown && bytesText(state, key, locale, t)}
              </Fact>
            </dl>
          </Section>
        </div>
      </div>
    </div>
  );
}
const ANY_SIZE: SdImageEditorSize = { width: 1e9, height: 1e9 };
const sizeText = ({ width, height }: SdImageEditorSize) => `${width} × ${height} px`;

type Translate = (name: string, params?: Record<string, string | number>) => string;
type AutoId = (name: string) => string | undefined;

function bytesText({ measured }: ImageEditorState, key: string | null, locale: string, t: Translate) {
  const size = measured && measured.key === key ? measured.size : 'pending';
  if (typeof size === 'number') return sdImageEditorFormatBytes(size, locale);
  return t({ pending: 'size-pending', skipped: 'size-on-apply', failed: 'size-unavailable' }[size]);
}

interface SectionProps {
  level: number;
  icon: ReactNode;
  title: string;
  children: ReactNode;
}
const Section = ({ level, icon, title, children }: SectionProps) => (
  <div className="sd-image-editor__section">
    <div className="sd-image-editor__heading" role="heading" aria-level={level}>
      {icon}
      {title}
    </div>
    {children}
  </div>
);

const Fact = ({ label, autoId, children }: { label: string; autoId?: string; children: ReactNode }) => (
  <div className="sd-image-editor__fact">
    <dt>{label}</dt>
    <dd data-autoid={autoId}>{children || '–'}</dd>
  </div>
);

interface PixelFieldProps {
  label: string;
  value: number;
  disabled: boolean;
  autoId?: string;
  onCommit: (value: number) => void;
}
/** Takes effect with Enter or after leaving it. An empty field shows the old number again. */
function PixelField({ value, autoId, onCommit, ...props }: PixelFieldProps) {
  const [typed, setTyped] = useState<{ readonly value: number | null } | null>(null);
  function commit() {
    setTyped(null);
    if (typed && typed.value !== null) onCommit(typed.value);
  }
  return (
    <div data-autoid={autoId}>
      <SdInputNumber
        {...props}
        size="sm"
        type="positive"
        precision={0}
        hideInlineError
        model={typed ? typed.value : value}
        onModelChange={(value) => setTyped({ value })}
        onSdBlur={commit}
        onKeyupEnter={commit}
      />
    </div>
  );
}

interface KeepRatioProps {
  ratio: number | null;
  /** By the application. */
  isFixed: boolean;
  disabled: boolean;
  auto: AutoId;
  t: Translate;
  onChange: (keep: boolean) => void;
}
function KeepRatio({ ratio, isFixed, disabled, auto, t, onChange }: KeepRatioProps) {
  const isKept = ratio !== null;
  return (
    <div className="sd-image-editor__row">
      <span className="sd-image-editor__label">
        {t('keep-ratio')}
        {isFixed && (
          <SdTooltip content={t('keep-ratio-fixed')}>
            <button
              type="button"
              className="sd-image-editor__info"
              aria-label={t('keep-ratio-fixed')}
              data-autoid={auto('ratio-fixed-info')}
            >
              <GlyphInfo />
            </button>
          </SdTooltip>
        )}
        {isKept && (
          <span className="sd-image-editor__value" data-autoid={auto('ratio-value')}>
            {sdImageEditorRatioLabel(ratio)}
          </span>
        )}
      </span>
      <SdTooltip content={t('keep-ratio')}>
        <button
          type="button"
          className="sd-image-editor__lock"
          aria-pressed={isKept}
          aria-label={t('keep-ratio')}
          disabled={disabled || isFixed}
          data-autoid={auto('keep-ratio')}
          onClick={() => onChange(!isKept)}
        >
          {isKept ? <GlyphLock /> : <GlyphLockOpen />}
        </button>
      </SdTooltip>
    </div>
  );
}

interface OutputFieldsProps {
  session: ImageEditorSession;
  state: ImageEditorState;
  option: SdImageEditorOption | null | undefined;
  auto: AutoId;
  t: Translate;
}
/** Format, quality and the color under a transparent image. */
function OutputFields({ session, state, option, auto, t }: OutputFieldsProps) {
  const { format, quality, background, encodable, loaded } = state;
  const { isInteractive, isLossy } = describe(state, option);
  const id = useId();
  const formats = formatsOf(option);
  const canWrite = (name: (typeof formats)[number]) => !encodable || encodable.has(name);
  const percent = Math.round(quality * 100);
  const hex = useMemo(
    () => (typeof document === 'undefined' ? null : sdImageEditorColorToHex(document, background)),
    [background],
  );
  return (
    <>
      {formats.length > 1 && (
        <div data-autoid={auto('format')}>
          <SdSelect
            size="sm"
            hideInlineError
            clearable={false}
            label={t('format')}
            valueField="format"
            displayField="label"
            disabledField="disabled"
            items={formats.map((name) => {
              const label = FORMAT_LABELS[name];
              const disabled = !canWrite(name);
              return {
                ...{ format: name, disabled },
                label: disabled ? t('format-unsupported-option', { format: label }) : label,
              };
            })}
            model={format}
            disabled={!isInteractive}
            onModelChange={(value) => {
              const format = formats.find((name) => name === value);
              if (format) session.setOutput({ format });
            }}
          />
        </div>
      )}
      {!canWrite(format) && (
        <div className="sd-image-editor__notice" role="alert" data-error="">
          {t('error.format-unsupported', { format: FORMAT_LABELS[format] })}
        </div>
      )}
      {isLossy && (
        <div className="sd-image-editor__slider">
          <label className="sd-image-editor__label" htmlFor={id + 'quality'}>
            {t('quality')} <span className="sd-image-editor__value">{percent + '%'}</span>
          </label>
          <input
            id={id + 'quality'}
            type="range"
            min={1}
            max={100}
            value={percent}
            disabled={!isInteractive}
            data-autoid={auto('quality')}
            onChange={(event) => session.setOutput({ quality: Number(event.target.value) / 100 })}
          />
        </div>
      )}
      {format === 'image/jpeg' && loaded?.info.hasAlpha && (
        <>
          <div className="sd-image-editor__row">
            <label className="sd-image-editor__label" htmlFor={id + 'color'}>
              {t('background')}
            </label>
            <input
              id={id + 'color'}
              type="color"
              value={hex ?? '#ffffff'}
              disabled={!isInteractive}
              data-autoid={auto('background')}
              onChange={(event) => session.setOutput({ background: event.target.value })}
            />
          </div>
          <div className="sd-image-editor__hint">{t('background-hint')}</div>
        </>
      )}
    </>
  );
}
