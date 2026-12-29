// Adapted from SDCoreJS Angular v19 at 085d4788d (components/editor-engine/src/toolbar/editor-toolbar.component), MIT.
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { useSdI18n } from '../../../../core/index.js';
import { SdTooltip } from '../../../../directives/index.js';
import { SdInput, type SdInputRef } from '../../../../forms/input/index.js';
import type { I18nKey } from '../../../../i18n/index.js';
import { ActionPanel, SdButtonItem, SdButtonItemDivider } from '../../../button/src/button-actions.js';
import { SdButton } from '../../../button/index.js';
import {
  GlyphBaseline,
  GlyphBold,
  GlyphChevronDown,
  GlyphCode,
  GlyphEllipsis,
  GlyphImage,
  GlyphItalic,
  GlyphLink,
  GlyphList,
  GlyphListOrdered,
  GlyphRedo2,
  GlyphStrikethrough,
  GlyphSubscript,
  GlyphSuperscript,
  GlyphTable,
  GlyphTextAlignCenter,
  GlyphTextAlignEnd,
  GlyphTextAlignJustify,
  GlyphTextAlignStart,
  GlyphUnderline,
  GlyphUndo2,
} from '../../../icon/src/lucide.js';
import type { SdEditorEngine } from '../engine/editor-engine.js';
import {
  ALIGNMENTS,
  EditorCommands,
  HEADINGS,
  IMAGE_ALIGNMENTS,
  IMAGE_WIDTHS,
  LISTS,
  MARKS,
  MORE_MARKS,
  SIZES,
  TABLE_ACTIONS,
  type Action,
  type StyleKind,
  type Toggle,
} from './editor-commands.js';

export interface EditorToolbarProps {
  engine: SdEditorEngine;
  /** `compact` has the marks, lists and links. The rest stays in the last menu. */
  variant: 'full' | 'compact';
  /** Another one when the document was replaced or may not be edited any more. It closes an open form. */
  source: number;
  uploadEnabled: boolean;
  onRequestFiles: () => void;
}

const ICONS = {
  bold: <GlyphBold />,
  italic: <GlyphItalic />,
  underline: <GlyphUnderline />,
  strike: <GlyphStrikethrough />,
  code: <GlyphCode />,
  subscript: <GlyphSubscript />,
  superscript: <GlyphSuperscript />,
  bullet: <GlyphList />,
  ordered: <GlyphListOrdered />,
  left: <GlyphTextAlignStart />,
  center: <GlyphTextAlignCenter />,
  right: <GlyphTextAlignEnd />,
  justify: <GlyphTextAlignJustify />,
};
const isShown = (element: HTMLElement) => element.checkVisibility?.() ?? true;
const controlsOf = (toolbar: HTMLElement) =>
  [...toolbar.querySelectorAll<HTMLButtonElement>('button[data-editor-control]:not(:disabled)')].filter(
    isShown,
  );

interface ToolbarFocus {
  /** The one control that Tab stops at. */
  current: string;
  onPress: () => void;
  onFocus: (id: string) => void;
}
const ToolbarFocus = createContext<ToolbarFocus | null>(null);

interface ToolProps {
  id: string;
  label: string;
  /** Of the selected text. It follows the label in the name and the tooltip. */
  value?: string | null;
  icon?: ReactNode;
  /** Shown in place of an icon. */
  text?: string;
  pressed?: boolean | 'mixed';
  disabled: boolean;
  onPress?: () => void;
  /** Opens as a menu. */
  children?: ReactNode;
}
function Tool({ id, label, value, icon, text, pressed, disabled, onPress, children }: ToolProps) {
  const focus = use(ToolbarFocus)!;
  const name = useId();
  const owner = useRef<HTMLSpanElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [wasOpened, setOpened] = useState(false);
  const isOpen = wasOpened && !disabled;
  const dismiss = useCallback((restore = false) => {
    setOpened(false);
    if (restore) button.current?.focus();
  }, []);
  const caption = value ? `${label}: ${value}` : label;
  const menu = children && {
    'aria-haspopup': 'menu' as const,
    'aria-expanded': isOpen,
    'aria-controls': isOpen ? name + 'menu' : undefined,
  };
  return (
    <span ref={owner} className="sd-editor-toolbar__tool">
      <SdTooltip content={isOpen ? null : caption}>
        <button
          ref={button}
          type="button"
          id={name}
          className="sd-editor-toolbar__button"
          data-editor-control={id}
          tabIndex={focus.current === id ? 0 : -1}
          disabled={disabled}
          aria-label={caption}
          aria-pressed={pressed}
          {...menu}
          onPointerDown={focus.onPress}
          onFocus={() => focus.onFocus(id)}
          onClick={() => {
            if (!children) onPress?.();
            else if (isOpen) dismiss(true);
            else setOpened(true);
          }}
          onKeyDown={(event) => {
            if (!children || isOpen || event.key !== 'ArrowDown') return;
            event.preventDefault();
            setOpened(true);
          }}
        >
          {icon}
          {text && <span className="sd-editor-toolbar__text">{text}</span>}
          {children && <GlyphChevronDown className="sd-editor-toolbar__arrow" />}
        </button>
      </SdTooltip>
      {isOpen && (
        <ActionPanel
          id={name + 'menu'}
          labelledBy={name}
          owner={owner}
          panel={panel}
          initialFocus="first"
          dismiss={dismiss}
          cancelClose={nothing}
          scheduleClose={nothing}
          retain={nothing}
        >
          {children}
        </ActionPanel>
      )}
    </span>
  );
}
const nothing = () => undefined;

interface StyleForm {
  kind: StyleKind;
  text: string;
  error?: 'invalid-link' | 'invalid-style';
  /** The control that opened it. */
  opener: string;
  source: number;
}

/** Tab stops once at the toolbar, and the arrow keys go through it. */
export function EditorToolbar({
  engine,
  variant,
  source,
  uploadEnabled,
  onRequestFiles,
}: EditorToolbarProps) {
  const { t: translate } = useSdI18n();
  const t = (name: string, params?: Record<string, string | number>) =>
    translate(('core.component.editor.toolbar.' + name) as I18nKey, params);
  const commands = useMemo(() => new EditorCommands(engine), [engine]);
  const { available } = commands;

  const root = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState('bold');
  const [form, setForm] = useState<StyleForm | null>(null);
  if (form && (form.source !== source || !engine.editor.isEditable)) setForm(null);
  useEffect(() => commands.follow(() => setForm(null)), [commands]);
  useEffect(() => commands.forget(), [commands, source]);

  // The control with the tab stop can disappear, because the toolbar gets narrower or the command is of no use.
  useLayoutEffect(() => {
    const element = root.current!;
    const settle = () => {
      const controls = controlsOf(element);
      if (controls.length && !controls.some((control) => control.dataset.editorControl === current))
        setCurrent(controls[0]!.dataset.editorControl!);
    };
    settle();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(settle);
    observer.observe(element);
    return () => observer.disconnect();
  });
  const focus: ToolbarFocus = {
    current,
    onPress: () => {
      if (!form) commands.keep();
    },
    onFocus: (id) => {
      setCurrent(id);
      if (!form) commands.keep();
    },
  };
  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    if (event.defaultPrevented || event.nativeEvent.isComposing) return;
    const controls = controlsOf(event.currentTarget);
    const index = controls.indexOf(event.target as HTMLButtonElement);
    if (index === -1) return;
    const { length } = controls;
    const next = {
      ArrowLeft: (index + length - 1) % length,
      ArrowRight: (index + 1) % length,
      Home: 0,
      End: length - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    controls[next]!.focus();
  }

  const input = useRef<SdInputRef>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const control = (id: string) =>
    root.current?.querySelector<HTMLButtonElement>(`button[data-editor-control="${id}"]:not(:disabled)`);
  function openForm(kind: StyleKind, opener: string) {
    if (!commands.canStyle(kind)) return;
    if (!form) commands.keep();
    setForm({ kind, text: commands.styleValue(kind), opener, source });
  }
  function apply() {
    if (!form || !commands.available) return;
    const error = commands.setStyle(form.kind, form.text);
    if (!error) return setForm(null);
    setForm({ ...form, error });
    input.current?.formControl.markAsTouched();
  }
  function cancel() {
    commands.forget();
    setForm(null);
    const opener = form && control(form.opener);
    (opener && isShown(opener) ? opener : control('more'))?.focus();
  }
  const isOpen = !!form;
  const opener = form?.opener;
  useLayoutEffect(() => {
    if (isOpen) dialog.current?.querySelector('input')?.focus();
  }, [isOpen]);
  useLayoutEffect(() => {
    const panel = dialog.current;
    const bar = panel?.parentElement;
    const button =
      opener && root.current?.querySelector<HTMLElement>(`button[data-editor-control="${opener}"]`);
    if (!panel || !bar || !button) return;
    const move = () => {
      const { left, right, width } = button.getBoundingClientRect();
      // The bar hides the tool when it gets narrow. The panel keeps its place then.
      if (!width) return;
      const frame = bar.getBoundingClientRect();
      const start = getComputedStyle(bar).direction === 'rtl' ? frame.right - right : left - frame.left;
      panel.style.setProperty('--sd-editor-form-start', Math.round(start) + 'px');
    };
    move();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(move);
    observer?.observe(bar);
    return () => observer?.disconnect();
  }, [opener]);
  useEffect(() => {
    if (!opener) return;
    const leave = ({ target }: Event) => {
      if (!(target instanceof Node) || dialog.current?.contains(target)) return;
      if (root.current?.querySelector(`button[data-editor-control="${opener}"]`)?.contains(target)) return;
      commands.forget();
      setForm(null);
    };
    document.addEventListener('pointerdown', leave, true);
    return () => document.removeEventListener('pointerdown', leave, true);
  }, [commands, opener]);

  const toggle = (id: Toggle) => (
    <Tool
      key={id}
      id={id}
      label={t(id)}
      icon={ICONS[id]}
      pressed={commands.isActive(id)}
      disabled={!commands.can(id)}
      onPress={() => commands.run(id)}
    />
  );
  const item = (action: Action, label: string, icon?: ReactNode) => (
    <SdButtonItem
      key={action}
      prefixIcon={icon}
      disabled={!commands.can(action)}
      onClick={() => commands.run(action)}
    >
      {label}
    </SdButtonItem>
  );
  const styles = () => [
    item('paragraph', t('paragraph')),
    ...HEADINGS.map((level) => item(`heading-${level}`, t('heading-level', { level }))),
  ];
  const sizes = (label: (size: number) => string) =>
    SIZES.map((size) => (
      <SdButtonItem
        key={'size-' + size}
        disabled={!commands.canSize(size)}
        onClick={() => commands.setSize(size)}
      >
        {label(size)}
      </SdButtonItem>
    ));
  const alignments = () => ALIGNMENTS.map((name) => item(name, t(name), ICONS[name]));
  const tableActions = () => TABLE_ACTIONS.map((name) => item(name, t(name)));
  const styleItem = (kind: StyleKind) => (
    <SdButtonItem disabled={!commands.canStyle(kind)} onClick={() => openForm(kind, 'more')}>
      {t(kind)}
    </SdButtonItem>
  );
  const chooseFiles = () => {
    if (commands.prepareFiles()) onRequestFiles();
  };
  const valueOf = (style: 'fontSize' | 'fontFamily' | 'color') => commands.textStyle(style) ?? t('mixed');
  const isFull = variant === 'full';
  const size = valueOf('fontSize');

  return (
    <div className="sd-editor-toolbar">
      <ToolbarFocus value={focus}>
        <div
          ref={root}
          className="sd-editor-toolbar__tools"
          role="toolbar"
          aria-label={t('tools')}
          onKeyDown={navigate}
        >
          <div className="sd-editor-toolbar__group">{MARKS.map(toggle)}</div>
          {isFull && (
            <div className="sd-editor-toolbar__group sd-editor-toolbar__group--wide">
              <Tool id="heading" label={t('heading')} text={t('heading')} disabled={!available}>
                {styles()}
              </Tool>
              <Tool
                id="font"
                label={t('font')}
                text={t('font')}
                value={valueOf('fontFamily')}
                disabled={!commands.canStyle('font')}
                onPress={() => openForm('font', 'font')}
              />
              <Tool
                id="size"
                label={t('size')}
                text={size || t('size')}
                value={size}
                disabled={!commands.canSize(14)}
              >
                {sizes((size) => size + 'px')}
              </Tool>
              <Tool
                id="color"
                label={t('color')}
                icon={<GlyphBaseline />}
                value={valueOf('color')}
                disabled={!commands.canStyle('color')}
                onPress={() => openForm('color', 'color')}
              />
              <Tool
                id="alignment"
                label={t('alignment')}
                icon={ICONS[commands.alignment]}
                disabled={!available}
              >
                {alignments()}
              </Tool>
            </div>
          )}
          <div className="sd-editor-toolbar__group sd-editor-toolbar__group--wide">{LISTS.map(toggle)}</div>
          <div className="sd-editor-toolbar__group">
            <Tool
              id="link"
              label={t('link')}
              icon={<GlyphLink />}
              disabled={!commands.canStyle('link')}
              onPress={() => openForm('link', 'link')}
            />
            {isFull && (
              <span className="sd-editor-toolbar__wide">
                <Tool id="table" label={t('table')} icon={<GlyphTable />} disabled={!available}>
                  {tableActions()}
                </Tool>
                {uploadEnabled && (
                  <Tool
                    id="image"
                    label={t('image')}
                    icon={<GlyphImage />}
                    disabled={!available}
                    onPress={chooseFiles}
                  />
                )}
              </span>
            )}
            <Tool id="more" label={t('more')} icon={<GlyphEllipsis />} disabled={!available}>
              {item('undo', t('undo'), <GlyphUndo2 />)}
              {item('redo', t('redo'), <GlyphRedo2 />)}
              <SdButtonItemDivider />
              {MORE_MARKS.map((name) => item(name, t(name), ICONS[name]))}
              <SdButtonItemDivider />
              {LISTS.map((name) => item(name, t(name), ICONS[name]))}
              {styles()}
              <SdButtonItemDivider />
              {styleItem('color')}
              {styleItem('font')}
              {sizes((size) => `${t('size')} ${size}px`)}
              {alignments()}
              <SdButtonItemDivider />
              {tableActions()}
              {commands.hasImage && (
                <>
                  <SdButtonItemDivider title={t('image-size')} />
                  {IMAGE_WIDTHS.map((width) => (
                    <SdButtonItem key={width} onClick={() => commands.resizeImage(width)}>
                      {width}
                    </SdButtonItem>
                  ))}
                  <SdButtonItem onClick={() => commands.resizeImage(null)}>
                    {t('image-original')}
                  </SdButtonItem>
                  {IMAGE_ALIGNMENTS.map((name) => (
                    <SdButtonItem key={name} onClick={() => commands.alignImage(name)}>
                      {t('image-' + name)}
                    </SdButtonItem>
                  ))}
                </>
              )}
              {uploadEnabled && (
                <SdButtonItem prefixIcon={<GlyphImage />} onClick={chooseFiles}>
                  {t('image')}
                </SdButtonItem>
              )}
            </Tool>
          </div>
        </div>
      </ToolbarFocus>
      {form && (
        <div
          ref={dialog}
          className="sd-editor-toolbar__form"
          role="dialog"
          aria-label={t(form.kind)}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return;
            const isEnter = event.key === 'Enter' && event.target instanceof HTMLInputElement;
            if (!isEnter && event.key !== 'Escape') return;
            event.preventDefault();
            event.stopPropagation();
            if (isEnter) apply();
            else cancel();
          }}
        >
          <SdInput
            ref={input}
            label={t(form.kind === 'link' ? 'link-address' : form.kind)}
            model={form.text}
            inlineError={form.error && t(form.error)}
            onModelChange={(text) => setForm({ ...form, text: text ?? '', error: undefined })}
          />
          <div className="sd-editor-toolbar__actions">
            <SdButton type="text" title={translate('core.common.cancel')} onClick={cancel} />
            <SdButton type="fill" color="primary" title={t('apply')} disabled={!available} onClick={apply} />
          </div>
        </div>
      )}
    </div>
  );
}
