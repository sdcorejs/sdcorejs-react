// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/components/form-builder/form-builder), MIT.
import {
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type Ref,
} from 'react';
import { createPortal } from 'react-dom';
import { themeStyle } from '../../../../assets/theme.js';
import { useSdCore } from '../../../../core/index.js';
import { SdSegmentedComponent } from '../../../../forms/segmented/index.js';
import { useSdConfirm } from '../../../../services/confirm/index.js';
import { useSdNotify } from '../../../../services/notify/index.js';
import { SdButton, SdButtonItem, SdButtonItemDivider } from '../../../button/index.js';
import { SdCodeEditor } from '../../../code-editor/index.js';
import { glyph } from '../../../icon/src/glyph.js';
import {
  GlyphBraces,
  GlyphEllipsisVertical,
  GlyphKeyboard,
  GlyphListChecks,
  GlyphLock,
  GlyphRedo2,
  GlyphUndo2,
} from '../../../icon/src/lucide.js';
import type { SdFormGenericSchema } from '../models/form-generic-schema.model.js';
import { Canvas } from './canvas.js';
import { ShortcutsDialog, ValidationsDialog, VariablesDialog } from './form-dialogs.js';
import { Help } from './help.js';
import { Inspector } from './inspector.js';
import { Pages } from './pages.js';
import { Palette, type PaletteRef } from './palette.js';
import { Preview } from './preview.js';
import { BuilderContext, useBuilder, useBuilderText, useBuilderValue } from './state/builder-context.js';
import {
  documentFromSchema,
  documentToSchema,
  isGroup,
  sameDocumentContent,
} from './state/builder-document.js';
import { BuilderDrag } from './state/builder-drag.js';
import { pageLabel } from './state/builder-pages.js';
import { itemLabel } from './state/builder-palette.js';
import { FormBuilderStore, type BuilderMode, type BuilderViewport } from './state/builder-store.js';

export interface SdFormBuilderRef {
  /** A copy of the schema as it is now. */
  getSchema(): SdFormGenericSchema;
}
export interface SdFormBuilderProps {
  /** Methods and state for code that is not in the render, such as an event handler. */
  ref?: Ref<SdFormBuilderRef>;
  /**
   * The form to edit. Another object with other content is another form: the history and the selection start again. The
   * object of the last `onSchemaChange`, or one with the same content, changes nothing. The builder never changes it.
   */
  schema?: SdFormGenericSchema | null;
  /** After every change by the user, also undo and redo. Each time a copy of its own. */
  onSchemaChange?: (schema: SdFormGenericSchema) => void;
}

/** Below this width the lists lie over the canvas. */
const COMPACT_WIDTH = 900;
/** Below this width the modes are icons. */
const NARROW_WIDTH = 720;
/** How long a removed element can come back with the button of the message. */
const UNDO_TIME = 5000;

const MODES: readonly (readonly [BuilderMode, string])[] = [
  ['design', 'design_services'],
  ['preview', 'visibility'],
  ['schema', 'data_object'],
];
const VIEWPORTS: readonly (readonly [BuilderViewport, string])[] = [
  ['desktop', 'desktop_windows'],
  ['tablet', 'tablet_mac'],
  ['mobile', 'smartphone'],
];
type Side = 'left' | 'right';
type FormDialog = 'variables' | 'validations' | 'shortcuts';

/** Where the browser itself undoes what was typed. */
const isTyping = (target: Element) =>
  !!target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])');

/** Removes an element or the open page. Asks first when that takes more with it, or breaks a reference. */
function useRemoval(store: FormBuilderStore) {
  const { t, tx } = useBuilderText();
  const confirm = useSdConfirm();
  const notify = useSdNotify();
  /** Takes the message with the button "Undo" away. */
  const release = useRef<() => void>(undefined);
  useEffect(() => () => release.current?.(), []);

  const ask = useCallback(
    (message: string) =>
      confirm
        .confirm(message, {
          title: tx('confirm.delete-title'),
          yesTitle: tx('delete'),
          noTitle: tx('cancel'),
          yesButtonColor: 'error',
        })
        .then(
          () => true,
          () => false,
        ),
    [confirm, tx],
  );
  /** The button undoes this removal and nothing else, so the message goes with the next change. */
  const offerUndo = useCallback(
    (id: string, label: string) => {
      release.current?.();
      const { doc } = store;
      const close = notify.show('success', tx('announce.removed', { label }), {
        duration: UNDO_TIME,
        actionLabel: tx('undo'),
        onAction: () => {
          if (store.doc !== doc || !store.undo()) return;
          store.select(id);
          store.requestFocus(id);
        },
      });
      const stop = store.subscribe(() => {
        if (store.doc !== doc) end();
      });
      const timer = setTimeout(end, UNDO_TIME + 1000);
      function end() {
        stop();
        clearTimeout(timer);
        close();
        release.current = undefined;
      }
      release.current = end;
    },
    [store, notify, tx],
  );
  const remove = useCallback(
    async (id: string) => {
      const item = store.index().get(id)?.item;
      if (!item) return;
      const label = itemLabel(item, t);
      const children = isGroup(item) ? (item.elements?.length ?? 0) : 0;
      const count = children || store.dependentsOf(id).length;
      if (count) {
        const name = children ? 'confirm.delete-group' : 'confirm.delete-referenced';
        if (!(await ask(tx(name, { label, count })))) return;
      }
      if (store.remove(id)) offerUndo(id, label);
    },
    [store, t, tx, ask, offerUndo],
  );
  const removePage = useCallback(async () => {
    const { doc, pages, activePage: page } = store;
    if (pages.length <= 1) return;
    const count = store.pageDependentsOf(page.id).length;
    if (doc.elements.length || count) {
      const label = pageLabel(page, pages, t);
      if (!(await ask(tx('page.delete-confirm', { label, count })))) return;
      // The question takes time, and it was about this page as it was then.
      if (store.activePage.id !== page.id || !sameDocumentContent(doc, store.doc)) return;
    }
    store.removePage(page.id);
  }, [store, t, tx, ask]);
  return { remove, removePage };
}

/** The card at the pointer during a drag. Outside of the builder, whose own size decides its layout, it can lie anywhere. */
function Ghost() {
  const { drag } = useBuilder();
  const {
    theme,
    i18n: { locale },
  } = useSdCore();
  const label = useBuilderValue((s) => s.state.drag?.label);
  const icon = useBuilderValue((s) => s.state.drag?.icon);
  if (label === undefined) return null;
  return createPortal(
    <div
      ref={(element) => drag.setGhost(element)}
      className="sd-core sd-form-builder__ghost"
      lang={locale}
      style={themeStyle(theme)}
      data-sd-theme={theme.mode}
      aria-hidden="true"
    >
      {!!icon && glyph(icon)}
      <span>{label}</span>
    </div>,
    document.body,
  );
}

/** Opens a list that lies over a narrow canvas. */
function PanelToggle({
  side,
  panel,
  onToggle,
}: {
  side: Side;
  /** The id of the list. */
  panel: string;
  onToggle: (side: Side) => void;
}) {
  const { tx } = useBuilderText();
  const open = useBuilderValue((s) => s.state.panel === side);
  const text = tx(side === 'left' ? 'tab.components' : 'attribute');
  return (
    <button
      type="button"
      className="sd-form-builder__panel-toggle"
      aria-expanded={open}
      aria-controls={panel}
      aria-label={text}
      title={text}
      onClick={() => onToggle(side)}
    >
      {glyph(side === 'left' ? 'widgets' : 'tune')}
    </button>
  );
}

function Toolbar({
  narrow,
  panels,
  onMode,
  onToggle,
}: {
  narrow: boolean;
  /** The ids of the lists, while they lie over the canvas. */
  panels: Record<Side, string> | undefined;
  onMode: (mode: BuilderMode) => void;
  onToggle: (side: Side) => void;
}) {
  const { store, openVariables, openValidations, openShortcuts } = useBuilder();
  const { tx } = useBuilderText();
  const mode = useBuilderValue((s) => s.state.mode);
  const viewport = useBuilderValue((s) => s.state.viewport);
  const canUndo = useBuilderValue((s) => s.canUndo);
  const canRedo = useBuilderValue((s) => s.canRedo);
  const variables = useBuilderValue((s) => s.doc.variables.length);
  const validations = useBuilderValue((s) => s.doc.validations.length);
  const design = mode === 'design';
  const toggle = (side: Side) =>
    panels && design ? <PanelToggle side={side} panel={panels[side]} onToggle={onToggle} /> : null;
  return (
    <div className="sd-form-builder__toolbar" role="toolbar" aria-label={tx('toolbar')}>
      {toggle('left')}
      <SdSegmentedComponent<BuilderMode>
        size="sm"
        ariaLabel={tx('mode')}
        items={MODES.map(([value, prefixIcon]) => ({
          value,
          prefixIcon,
          label: tx(`mode.${value}`),
          iconOnly: narrow,
        }))}
        model={mode}
        onSdChange={(next) => {
          if (typeof next === 'string') onMode(next);
        }}
      />
      {mode !== 'schema' && (
        <SdSegmentedComponent<BuilderViewport>
          size="sm"
          ariaLabel={tx('viewport')}
          items={VIEWPORTS.map(([value, prefixIcon]) => ({
            value,
            prefixIcon,
            label: tx(`viewport.${value}`),
            iconOnly: true,
          }))}
          model={viewport}
          onSdChange={(next) => {
            if (typeof next === 'string') store.set({ viewport: next });
          }}
        />
      )}
      <span className="sd-form-builder__toolbar-end">
        <SdButton
          type="text"
          size="sm"
          prefixIcon={<GlyphUndo2 />}
          tooltip={tx(design ? 'undo-hint' : 'design-only')}
          disabled={!design || !canUndo}
          onClick={() => store.undo()}
        />
        <SdButton
          type="text"
          size="sm"
          prefixIcon={<GlyphRedo2 />}
          tooltip={tx(design ? 'redo-hint' : 'design-only')}
          disabled={!design || !canRedo}
          onClick={() => store.redo()}
        />
        <SdButton
          type="text"
          size="sm"
          prefixIcon={<GlyphEllipsisVertical />}
          tooltip={tx(design ? 'tools' : 'design-only')}
          disabled={!design}
        >
          <SdButtonItem prefixIcon={<GlyphBraces />} onClick={openVariables}>
            {tx('tools.variables', { count: variables })}
          </SdButtonItem>
          <SdButtonItem prefixIcon={<GlyphListChecks />} onClick={openValidations}>
            {tx('tools.validations', { count: validations })}
          </SdButtonItem>
          <SdButtonItemDivider />
          <SdButtonItem prefixIcon={<GlyphKeyboard />} onClick={openShortcuts}>
            {tx('shortcuts')}
          </SdButtonItem>
        </SdButton>
        {toggle('right')}
      </span>
    </div>
  );
}

/** The schema as text. Editing happens in the design only. */
function SchemaText() {
  const { tx } = useBuilderText();
  const schema = useBuilderValue((s) => s.schema());
  return (
    <div className="sd-form-builder__schema">
      <Help icon={<GlyphLock />}>{tx('schema.readonly')}</Help>
      <SdCodeEditor
        language="json"
        viewed
        maxHeight="none"
        ariaLabel={tx('mode.schema')}
        model={JSON.stringify(schema, null, 2)}
      />
    </div>
  );
}

function Announcement() {
  const text = useBuilderValue((s) => s.state.announcement);
  return (
    <div className="sd-form-builder__sr" aria-live="polite" aria-atomic="true">
      {text}
    </div>
  );
}

/**
 * Builds the schema of a form: a list of components, the canvas, and the settings of what is selected. It fills its parent,
 * so give that a height, or set `--sd-form-builder-height`.
 */
export function SdFormBuilder({ ref, schema, onSchemaChange }: SdFormBuilderProps) {
  const { t } = useBuilderText();
  const [store] = useState(() => {
    const created = new FormBuilderStore(t);
    created.load(documentFromSchema(schema ?? undefined));
    return created;
  });
  const [drag] = useState(() => new BuilderDrag(store));
  const { remove, removePage } = useRemoval(store);
  const [dialog, setDialog] = useState<FormDialog>();
  const context = useMemo(
    () => ({
      store,
      drag,
      remove: (id: string) => void remove(id),
      openVariables: () => setDialog('variables'),
      openValidations: () => setDialog('validations'),
      openShortcuts: () => setDialog('shortcuts'),
    }),
    [store, drag, remove],
  );
  return (
    <BuilderContext value={context}>
      <Builder
        ref={ref}
        schema={schema}
        onSchemaChange={onSchemaChange}
        onRemovePage={() => void removePage()}
      />
      <Ghost />
      {dialog === 'variables' && <VariablesDialog onClosed={() => setDialog(undefined)} />}
      {dialog === 'validations' && <ValidationsDialog onClosed={() => setDialog(undefined)} />}
      {dialog === 'shortcuts' && <ShortcutsDialog onClosed={() => setDialog(undefined)} />}
    </BuilderContext>
  );
}

function Builder({
  ref,
  schema,
  onSchemaChange,
  onRemovePage,
}: SdFormBuilderProps & { onRemovePage: () => void }) {
  const { store, drag } = useBuilder();
  const { t, tx } = useBuilderText();
  const mode = useBuilderValue((s) => s.state.mode);
  const compact = useBuilderValue((s) => s.state.compact);
  const panel = useBuilderValue((s) => s.state.panel);
  const [narrow, setNarrow] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  const palette = useRef<PaletteRef>(null);
  const id = useId();
  const panels = { left: id + 'left', right: id + 'right' };
  const design = mode === 'design';

  useLayoutEffect(() => store.setTranslate(t), [store, t]);
  useImperativeHandle(ref, () => ({ getSchema: () => documentToSchema(store.doc) }), [store]);
  useEffect(() => () => drag.cancel(), [drag]);

  /** What the owner got last. When it comes back as `schema` there is nothing to do. */
  const sent = useRef<SdFormGenericSchema>(undefined);
  const send = useRef(onSchemaChange);
  useLayoutEffect(() => {
    send.current = onSchemaChange;
  });
  useEffect(
    () =>
      store.onChange((doc) => {
        const copy = documentToSchema(doc);
        sent.current = copy;
        send.current?.(copy);
      }),
    [store],
  );
  useLayoutEffect(() => {
    if (schema && schema === sent.current) return;
    const doc = documentFromSchema(schema ?? undefined);
    if (sameDocumentContent(doc, store.doc)) return;
    // Now the last copy is another form as well, so the owner can go back to it.
    sent.current = undefined;
    drag.cancel();
    store.load(doc);
  }, [schema, store, drag]);

  useEffect(() => {
    const box = host.current;
    if (!box || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      const width = box.clientWidth;
      if (!width) return;
      const next = width < COMPACT_WIDTH;
      if (next !== store.state.compact) store.set({ compact: next, panel: null });
      setNarrow(width < NARROW_WIDTH);
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, [store]);

  /** The list that was opened and gets the focus. */
  const entered = useRef<Side>(undefined);
  function toggle(side: Side) {
    const open = store.state.panel !== side;
    if (open) entered.current = side;
    store.set({ panel: open ? side : null });
  }
  useEffect(() => {
    if (!panel || entered.current !== panel) return;
    entered.current = undefined;
    // The search is the start of the components only. The structure keeps its tab.
    if (panel === 'left' && store.state.leftTab === 'components') return palette.current?.focusSearch();
    const box = host.current?.querySelector(`[data-side="${panel}"]`);
    const target =
      box?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]') ??
      box?.querySelector<HTMLElement>(':is(button, input, textarea):not(:disabled)');
    target?.focus({ preventScroll: true });
  }, [panel, store]);

  function onKeyDown(event: KeyboardEvent) {
    const target = event.target as Element;
    // A menu or a dialog of the builder lies elsewhere in the page, and its keys come here too.
    if (!host.current?.contains(target) || !design || drag.active) return;
    if (event.key === 'Escape' && compact && panel) {
      // An open popup closes first. Its field has the focus.
      const toggle = host.current.querySelector<HTMLElement>(`[aria-controls="${panels[panel]}"]`);
      const popup = target.closest('[aria-expanded="true"]');
      if (event.defaultPrevented || (popup && popup !== toggle)) return;
      event.preventDefault();
      store.set({ panel: null });
      toggle?.focus();
      return;
    }
    if (!(event.ctrlKey || event.metaKey) || event.altKey || isTyping(target)) return;
    const key = event.key.toLowerCase();
    if (key === 'z' && !event.shiftKey) store.undo();
    else if (key === 'z' || key === 'y') store.redo();
    else return;
    event.preventDefault();
  }
  const list = (side: Side) => (
    <div
      id={panels[side]}
      className="sd-form-builder__side"
      data-side={side}
      data-open={panel === side || undefined}
      role="region"
      aria-label={tx(side === 'left' ? 'left-panel' : 'attribute')}
    >
      {side === 'left' ? <Palette ref={palette} /> : <Inspector />}
    </div>
  );

  return (
    <div ref={host} className="sd-form-builder" data-compact={compact || undefined} onKeyDown={onKeyDown}>
      <Toolbar
        narrow={narrow}
        panels={compact ? panels : undefined}
        onMode={(next) => {
          drag.cancel();
          store.setMode(next);
        }}
        onToggle={toggle}
      />
      <div className="sd-form-builder__main" data-mode={mode}>
        {design && list('left')}
        <div className="sd-form-builder__center">
          {mode === 'preview' ? (
            <Preview />
          ) : mode === 'schema' ? (
            <SchemaText />
          ) : (
            <>
              <Pages onRemove={onRemovePage} />
              <div className="sd-form-builder__design">
                <Canvas
                  onAdd={() => {
                    if (compact) store.set({ panel: 'left' });
                    palette.current?.focusSearch();
                  }}
                />
              </div>
            </>
          )}
        </div>
        {design && list('right')}
        {design && compact && panel && (
          <div className="sd-form-builder__scrim" onClick={() => store.set({ panel: null })} />
        )}
      </div>
      <Announcement />
    </div>
  );
}
