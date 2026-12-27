// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/components/form-builder/state/builder-store), MIT.
import type { Filter } from '@sdcorejs/utils/models';
import { sdStableStringify } from '../../models/form-generic-schema.js';
import type {
  SdFormGenericNavigation,
  SdFormGenericPage,
  SdFormGenericSchema,
  SdFormGenericValidation,
  SdFormGenericVariable,
  SdFormGenericVisibilityRules,
} from '../../models/form-generic-schema.model.js';
import {
  sdFindKeyReferences,
  sdRenameKey,
  type SdFormGenericKeyReference,
} from '../../rules/form-generic-references.js';
import {
  applyVariables,
  clonePage,
  duplicateItem,
  groupsOf,
  insertionIntentFor,
  insertItem,
  moveBy,
  moveToContainer,
  removeItem,
  setNewRow,
  setSpan,
  ungroup,
  type VariableEdit,
} from './builder-commands.js';
import {
  canDuplicate,
  childrenOf,
  collectKeys,
  createId,
  documentFromSchema,
  documentToSchema,
  EMPTY_BUILDER_DOCUMENT,
  indexDocument,
  isField,
  isGroup,
  replaceItem,
  sameDocumentContent,
  type BuilderDocument,
  type BuilderItem,
  type ContainerId,
  type ItemLocation,
} from './builder-document.js';
import { BuilderHistory } from './builder-history.js';
import {
  buildRows,
  planDrop,
  type DragSubject,
  type DropIntent,
  type DropResult,
  type LayoutMode,
  type LayoutRow,
  type SpanOverride,
} from './builder-layout.js';
import { itemLabel, type PaletteItem, type PaletteTranslate } from './builder-palette.js';

export type BuilderMode = 'design' | 'preview' | 'schema';
export type BuilderViewport = LayoutMode;
export type InspectorTab = 'general' | 'data' | 'rules' | 'layout';
export type LeftTab = 'components' | 'structure';

/** A drag in progress. Not part of the schema or of the history. */
export interface BuilderDragState {
  readonly subject: DragSubject;
  readonly label: string;
  readonly icon: string;
  /** Where it would go, as checked by `planDrop`. Null: a drop here changes nothing. */
  readonly intent: DropIntent | null;
  readonly hint?: 'row-full' | 'nested-group' | 'outside';
}

/** Asks the canvas to move the focus or to scroll. Each request is a new object. */
export interface BuilderReveal {
  /** Null for the canvas itself. */
  readonly id: string | null;
  readonly focus: boolean;
}

/** What the builder shows. Only `doc` is part of the form. */
export interface BuilderState {
  readonly doc: BuilderDocument;
  readonly selectedId: string | null;
  /** With nothing selected, shows the settings of the page in place of those of the form. */
  readonly pageInspected: boolean;
  readonly mode: BuilderMode;
  readonly viewport: BuilderViewport;
  readonly leftTab: LeftTab;
  readonly inspectorTab: InspectorTab;
  /** Groups that are folded on the canvas. */
  readonly collapsed: ReadonlySet<string>;
  readonly drag: BuilderDragState | null;
  readonly resize: SpanOverride | null;
  /** Read out by a screen reader. */
  readonly announcement: string;
  readonly reveal: BuilderReveal | null;
  /** The builder is narrow: the panels lie over the canvas. */
  readonly compact: boolean;
  /** The panel that lies over the canvas. */
  readonly panel: 'left' | 'right' | null;
}

export interface CommitOptions {
  /** Joins changes that follow each other, such as typing a label, into one undo step. */
  readonly coalesceKey?: string;
  readonly announce?: string;
}

/** Keeps the last result as long as all it depends on stays the same. */
function derived<R>(inputs: () => readonly unknown[], compute: () => R): () => R {
  let last: readonly unknown[] | undefined;
  let result: R;
  return () => {
    const next = inputs();
    if (!last || next.some((input, i) => !Object.is(input, last![i]))) {
      last = next;
      result = compute();
    }
    return result;
  };
}

const NO_ROWS: readonly LayoutRow[] = [];

/**
 * The state of one builder. `doc` is the only source of the schema and every change of it goes through `commit`, as one
 * undo step. The rest is what the builder shows.
 */
export class FormBuilderStore {
  #state: BuilderState = {
    doc: EMPTY_BUILDER_DOCUMENT,
    selectedId: null,
    pageInspected: false,
    mode: 'design',
    viewport: 'desktop',
    leftTab: 'components',
    inspectorTab: 'general',
    collapsed: new Set(),
    drag: null,
    resize: null,
    announcement: '',
    reveal: null,
    compact: false,
    panel: null,
  };
  #translate: PaletteTranslate;
  readonly #history = new BuilderHistory();
  readonly #listeners = new Set<() => void>();
  readonly #changes = new Set<(doc: BuilderDocument) => void>();
  readonly #pageSelections = new Map<string, string | null>();

  constructor(translate: PaletteTranslate) {
    this.#translate = translate;
  }

  // Reading

  get state(): BuilderState {
    return this.#state;
  }
  get doc(): BuilderDocument {
    return this.#state.doc;
  }
  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };
  /** Hears of every change of the schema by the user, not of a schema that was loaded. */
  onChange(listener: (doc: BuilderDocument) => void): () => void {
    this.#changes.add(listener);
    return () => this.#changes.delete(listener);
  }

  readonly t: PaletteTranslate = (key, params) => this.#translate(key, params);
  setTranslate(translate: PaletteTranslate): void {
    if (this.#translate === translate) return;
    this.#translate = translate;
    this.set({});
  }

  readonly schema = derived(
    () => [this.doc],
    () => documentToSchema(this.doc),
  );
  readonly index = derived(
    () => [this.doc],
    () => indexDocument(this.doc),
  );
  readonly groups = derived(
    () => [this.doc],
    () => groupsOf(this.doc),
  );
  readonly allElements = derived(
    () => [this.doc],
    () => this.schema().pages.flatMap((page) => page.elements),
  );
  get pages(): readonly SdFormGenericPage[] {
    return this.schema().pages;
  }
  get activePage(): BuilderDocument['base']['page'] {
    return this.doc.base.page;
  }
  get navigation(): SdFormGenericNavigation | undefined {
    return this.doc.base.rest['navigation'] as SdFormGenericNavigation | undefined;
  }
  /** Without navigation a form shows its first page only. The builder warns and does not change the schema. */
  get singlePageHidesPages(): boolean {
    return !this.navigation && this.pages.length > 1;
  }
  get canDuplicatePage(): boolean {
    return this.doc.elements.every(canDuplicate);
  }
  get selected(): ItemLocation | null {
    const { selectedId } = this.#state;
    return selectedId ? (this.index().get(selectedId) ?? null) : null;
  }
  get canUndo(): boolean {
    return this.#state.mode === 'design' && this.#history.canUndo;
  }
  get canRedo(): boolean {
    return this.#state.mode === 'design' && this.#history.canRedo;
  }

  readonly #rows = derived(
    () => [this.doc, this.#state.viewport, this.#state.resize],
    () => {
      const { viewport, resize } = this.#state;
      const rows = new Map<ContainerId, readonly LayoutRow[]>([
        [null, buildRows(this.doc.elements, viewport, resize)],
      ]);
      for (const group of this.groups())
        rows.set(group.id, buildRows(group.elements ?? [], viewport, resize));
      return rows;
    },
  );
  /**
   * The rows of a container on the device that is shown, with the width of a drag on a handle. A group inside a group
   * is not a container: always the same empty list, because a new one would start another render each time.
   */
  readonly rowsOf = (parentId: ContainerId): readonly LayoutRow[] => this.#rows().get(parentId) ?? NO_ROWS;

  // The state of the editor

  set(part: Partial<BuilderState>): void {
    this.#state = { ...this.#state, ...part };
    for (const listener of [...this.#listeners]) listener();
  }

  announce(message: string): void {
    // Empty first, so that the same sentence twice is read twice.
    this.set({ announcement: '' });
    queueMicrotask(() => this.set({ announcement: message }));
  }

  /** Lets the canvas focus an element, or itself for null, after the next render. A panel over the canvas closes. */
  requestFocus(id: string | null): void {
    this.set({ reveal: { id, focus: true }, panel: null });
  }

  select(id: string | null): void {
    if (this.#state.selectedId !== id) this.#history.seal();
    this.set({ selectedId: id, pageInspected: false });
  }

  /** Shows the settings of a page, the open one or another one, which opens first. */
  inspectPage(id?: string): void {
    if (id) this.selectPage(id);
    this.select(null);
    this.set({ pageInspected: true });
  }

  /** Opens a page. That changes neither the schema nor the history, and each page keeps its selection. */
  selectPage(id: string): void {
    if (this.activePage.id === id || !this.pages.some((page) => page.id === id)) return;
    this.#pageSelections.set(this.activePage.id, this.#state.selectedId);
    this.#history.seal();
    this.#show(documentFromSchema(this.schema(), id), {
      selectedId: this.#pageSelections.get(id) ?? null,
      drag: null,
      resize: null,
    });
  }

  setMode(mode: BuilderMode): void {
    this.#history.seal();
    this.set({ mode, drag: null, resize: null, panel: null });
  }

  toggleCollapsed(groupId: string, collapsed = !this.#state.collapsed.has(groupId)): void {
    const next = new Set(this.#state.collapsed);
    if (collapsed) next.add(groupId);
    else next.delete(groupId);
    this.set({ collapsed: next });
  }

  /** Unfolds the group of an element. */
  revealItem(id: string): void {
    const parent = this.index().get(id)?.parentId;
    if (parent && this.#state.collapsed.has(parent)) this.toggleCollapsed(parent, false);
  }

  // The document and its history

  /** Shows another form. That is not a change by the user: the history starts again. */
  load(doc: BuilderDocument): void {
    this.#history.clear();
    this.#pageSelections.clear();
    this.set({ doc, selectedId: null, pageInspected: false, drag: null, resize: null, collapsed: new Set() });
  }

  /** Takes a change by the user, as one undo step or as part of the last one with the same `coalesceKey`. */
  commit(next: BuilderDocument, { coalesceKey, announce }: CommitOptions = {}): boolean {
    if (next === this.doc) return false;
    this.#history.record(this.doc, { coalesceKey });
    this.#show(next);
    if (announce) this.announce(announce);
    this.#changed();
    return true;
  }

  undo(): boolean {
    return this.#travel('undo');
  }
  redo(): boolean {
    return this.#travel('redo');
  }
  #travel(way: 'undo' | 'redo'): boolean {
    if (this.#state.mode !== 'design') return false;
    const doc = this.#history[way](this.doc);
    if (!doc) return false;
    // The page that is open stays open.
    this.#show(documentFromSchema(documentToSchema(doc), this.activePage.id));
    this.announce(this.t('core.component.form-builder.announce.' + way));
    this.#changed();
    return true;
  }

  /** The next change is a step of its own, for example after a field lost the focus. */
  sealHistory(): void {
    this.#history.seal();
  }

  #show(doc: BuilderDocument, part: Partial<BuilderState> = {}): void {
    const selectedId = part.selectedId === undefined ? this.#state.selectedId : part.selectedId;
    this.set({
      ...part,
      doc,
      selectedId: selectedId && indexDocument(doc).has(selectedId) ? selectedId : null,
    });
  }
  #changed(): void {
    for (const listener of [...this.#changes]) listener(this.doc);
  }
  /** Commits a change of a copy of the whole schema. */
  #commitSchema(schema: SdFormGenericSchema, activeId = this.activePage.id): boolean {
    return this.commit(documentFromSchema(schema, activeId));
  }

  // Pages

  addPage(): void {
    const schema = documentToSchema(this.doc);
    const page: SdFormGenericPage = { id: createId(), elements: [] };
    schema.pages.push(page);
    this.#commitSchema(schema);
    this.inspectPage(page.id);
  }

  duplicatePage(): string | null {
    const schema = documentToSchema(this.doc);
    const index = schema.pages.findIndex((page) => page.id === this.activePage.id);
    const copy = clonePage(this.doc, schema.pages[index]!);
    if (!copy) return null;
    schema.pages.splice(index + 1, 0, copy);
    this.#commitSchema(schema);
    this.inspectPage(copy.id);
    return copy.id;
  }

  removePage(id: string): boolean {
    const schema = documentToSchema(this.doc);
    const index = schema.pages.findIndex((page) => page.id === id);
    const neighbour = schema.pages[index + 1] ?? schema.pages[index - 1];
    if (index < 0 || !neighbour) return false;
    schema.pages.splice(index, 1);
    return this.#commitSchema(schema, this.activePage.id === id ? neighbour.id : this.activePage.id);
  }

  movePage(id: string, delta: -1 | 1): boolean {
    const schema = documentToSchema(this.doc);
    const index = schema.pages.findIndex((page) => page.id === id);
    const page = schema.pages[index];
    const other = schema.pages[index + delta];
    if (!page || !other) return false;
    schema.pages[index] = other;
    schema.pages[index + delta] = page;
    return this.#commitSchema(schema);
  }

  setPageMetadata(
    patch: Partial<Pick<SdFormGenericPage, 'label' | 'description' | 'icon' | 'rules'>>,
    coalesceKey?: string,
  ): boolean {
    const { base } = this.doc;
    return this.#commitBase({ ...base, page: { ...base.page, ...patch } }, coalesceKey);
  }

  setPageRule(key: keyof SdFormGenericVisibilityRules, filter: Filter | undefined): boolean {
    const rules = { ...this.activePage.rules };
    if (filter) rules[key] = filter;
    else delete rules[key];
    return this.setPageMetadata({ rules: Object.keys(rules).length ? rules : undefined });
  }

  setNavigation(mode: 'single' | 'tabs' | 'steps'): boolean {
    const { base } = this.doc;
    const rest = { ...base.rest };
    if (mode === 'single') delete rest['navigation'];
    else rest['navigation'] = this.navigation?.type === mode ? this.navigation : { type: mode };
    return this.#commitBase({ ...base, rest });
  }

  setLinear(linear: boolean): boolean {
    const { navigation } = this;
    if (navigation?.type !== 'steps' || !!navigation.linear === linear) return false;
    const { base } = this.doc;
    return this.#commitBase({ ...base, rest: { ...base.rest, navigation: { ...navigation, linear } } });
  }

  #commitBase(base: BuilderDocument['base'], coalesceKey?: string): boolean {
    const next = { ...this.doc, base };
    return sameDocumentContent(this.doc, next) ? false : this.commit(next, { coalesceKey });
  }

  /** The references to fields of a page from elsewhere. */
  pageDependentsOf(id: string): SdFormGenericKeyReference[] {
    const page = this.pages.find((candidate) => candidate.id === id);
    if (!page) return [];
    return this.#referencesTo(
      page.elements.flatMap((item) => (isGroup(item) ? [item, ...(item.elements ?? [])] : [item])),
      [id],
    );
  }

  // Elements

  /** Adds an entry of the palette next to the selection, by the same rules as a drop. */
  addFromPalette(entry: PaletteItem): string | null {
    const { selectedId, viewport } = this.#state;
    const item = this.createFromPalette(entry);
    const result = insertItem(
      this.doc,
      item,
      insertionIntentFor(this.doc, selectedId, item, viewport),
      viewport,
    );
    if (!result.ok) return null;
    this.commit(result.plan.doc, {
      announce: this.t('core.component.form-builder.announce.added', { label: this.t(entry.labelKey) }),
    });
    this.select(result.plan.itemId);
    this.revealItem(result.plan.itemId);
    return result.plan.itemId;
  }

  /** A new element of an entry. It is not in the document yet. */
  createFromPalette(entry: PaletteItem): BuilderItem {
    return entry.create({ takenKeys: collectKeys(this.doc), t: this.t });
  }

  /** Drops where the indicator is. The plan is made again from the document as it is now. */
  drop(intent: DropIntent, subject: DragSubject, label?: string): DropResult {
    const result = planDrop(this.doc, intent, subject, this.#state.viewport);
    if (result.ok && result.plan.changed) {
      const announce = 'core.component.form-builder.announce.' + (subject.kind === 'new' ? 'added' : 'moved');
      this.commit(result.plan.doc, { announce: label ? this.t(announce, { label }) : undefined });
      this.select(result.plan.itemId);
    }
    return result;
  }

  remove(id: string): boolean {
    const location = this.index().get(id);
    if (!location) return false;
    const wasSelected = this.#state.selectedId === id;
    const siblings = childrenOf(this.doc, location.parentId);
    const neighbour = siblings[location.index + 1] ?? siblings[location.index - 1];
    const changed = this.commit(removeItem(this.doc, id), {
      announce: this.t('core.component.form-builder.announce.removed', {
        label: this.labelOf(location.item),
      }),
    });
    if (!changed) return false;
    if (wasSelected) this.select(location.parentId);
    // The focused card is gone. Its neighbour takes the focus, so that Ctrl+Z still reaches the builder.
    this.requestFocus(neighbour?.id ?? location.parentId);
    return true;
  }

  duplicate(id: string): string | null {
    const item = this.index().get(id)?.item;
    if (!item || !canDuplicate(item)) return null;
    const result = duplicateItem(this.doc, id, this.#state.viewport);
    if (!result.ok) return null;
    this.commit(result.plan.doc, {
      announce: this.t('core.component.form-builder.announce.duplicated', { label: this.labelOf(item) }),
    });
    this.select(result.plan.itemId);
    return result.plan.itemId;
  }

  moveBy(id: string, delta: -1 | 1): boolean {
    return this.commit(moveBy(this.doc, id, delta));
  }

  moveTo(id: string, parentId: ContainerId): boolean {
    const item = this.index().get(id)?.item;
    const result = moveToContainer(this.doc, id, parentId, this.#state.viewport);
    if (!item || !result.ok || !result.plan.changed) return false;
    this.commit(result.plan.doc, {
      announce: this.t('core.component.form-builder.announce.moved', { label: this.labelOf(item) }),
    });
    if (parentId) this.revealItem(id);
    return true;
  }

  ungroup(groupId: string): boolean {
    const group = this.index().get(groupId)?.item;
    const first = group && isGroup(group) ? group.elements?.[0] : undefined;
    const changed = this.commit(ungroup(this.doc, groupId));
    if (changed) this.requestFocus(first?.id ?? null);
    return changed;
  }

  setNewRow(id: string, newRow: boolean): boolean {
    return this.commit(setNewRow(this.doc, id, newRow));
  }

  /** The span on one device, the one on show by default. Null takes it from the device above. */
  setSpan(id: string, span: number | null, mode: LayoutMode = this.#state.viewport): boolean {
    return this.commit(setSpan(this.doc, id, span, mode));
  }

  /** Changes one element. `updater` returns a new object with the same id. */
  update(id: string, updater: (item: BuilderItem) => BuilderItem, coalesceKey?: string): boolean {
    return this.commit(replaceItem(this.doc, id, updater), { coalesceKey });
  }

  /** Gives a field another key, also in the references to it. Returns how many those were, or -1 for a key in use. */
  renameKey(id: string, nextKey: string): number {
    const item = this.index().get(id)?.item;
    const key = item && isField(item) ? item.key : undefined;
    if (!key || key === nextKey) return 0;
    const schema = this.schema();
    let renamed: SdFormGenericSchema;
    try {
      renamed = sdRenameKey(schema, key, nextKey);
    } catch {
      return -1;
    }
    const updated = sdFindKeyReferences(schema, key).filter(({ kind }) => kind === 'structured').length;
    this.#commitSchema(renamed);
    return updated;
  }

  /** Takes over a template of the application, with its key when given, as one undo step. False for a key in use. */
  applyTemplate(id: string, updater: (item: BuilderItem) => BuilderItem, nextKey: string | null): boolean {
    let next = replaceItem(this.doc, id, updater);
    const item = indexDocument(next).get(id)?.item;
    const key = item && isField(item) ? item.key : undefined;
    if (nextKey && key && key !== nextKey) {
      try {
        next = documentFromSchema(sdRenameKey(documentToSchema(next), key, nextKey), this.activePage.id);
      } catch {
        return false;
      }
    }
    return this.commit(next);
  }

  // Variables and checks of the whole form

  /** Takes over the dialog for variables. A new key changes the references to it too. */
  saveVariables(edits: readonly VariableEdit[]): boolean {
    const next = documentFromSchema(documentToSchema(applyVariables(this.doc, edits)), this.activePage.id);
    return sameDocumentContent(next, this.doc) ? false : this.commit(next);
  }

  setVariables(variables: SdFormGenericVariable[]): boolean {
    if (sdStableStringify(variables) === sdStableStringify(this.doc.variables)) return false;
    return this.commit({ ...this.doc, variables });
  }

  setValidations(validations: SdFormGenericValidation[]): boolean {
    if (sdStableStringify(validations) === sdStableStringify(this.doc.validations)) return false;
    return this.commit({ ...this.doc, validations });
  }

  // Questions

  /** The references to a field, or to the fields of a group, from elsewhere. */
  dependentsOf(id: string): SdFormGenericKeyReference[] {
    const item = this.index().get(id)?.item;
    if (!item) return [];
    return this.#referencesTo(isGroup(item) ? [item, ...(item.elements ?? [])] : [item]);
  }
  #referencesTo(items: readonly BuilderItem[], also: readonly string[] = []): SdFormGenericKeyReference[] {
    const own = new Set([...also, ...items.map((item) => item.id)]);
    return items.flatMap((item) =>
      isField(item) && item.key
        ? sdFindKeyReferences(this.schema(), item.key).filter(({ elementId }) => !own.has(elementId ?? ''))
        : [],
    );
  }

  labelOf(item: BuilderItem): string {
    return itemLabel(item, this.t);
  }

  parentOf(id: string): ContainerId | undefined {
    return this.index().get(id)?.parentId;
  }
  childrenOf(parentId: ContainerId): readonly BuilderItem[] {
    return childrenOf(this.doc, parentId);
  }
}
