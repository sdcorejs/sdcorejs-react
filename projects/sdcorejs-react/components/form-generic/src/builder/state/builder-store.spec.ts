import { expect, it, vi } from 'vitest';
import type { SdFormGenericSchema } from '../../models/form-generic-schema.model.js';
import { sdValidateSchema } from '../../models/form-generic-schema.js';
import { documentFromSchema, documentToSchema } from './builder-document.js';
import { SD_FORM_BUILDER_PALETTE } from './builder-palette.js';
import { FormBuilderStore } from './builder-store.js';

type Json = Record<string, unknown>;
const text = (id: string, extra: Json = {}): Json => ({
  id,
  key: id,
  type: 'textfield',
  label: id.toUpperCase(),
  ...extra,
});
const visibleWhen = (field: string) => ({ rules: { visible: { field, operator: 'NOT_NULL' } } });

function open(pages: Json[], rest: Json = {}) {
  const store = new FormBuilderStore((key) => key);
  store.load(documentFromSchema({ pages, ...rest } as unknown as SdFormGenericSchema));
  const changes = vi.fn();
  store.onChange((doc) => changes(documentToSchema(doc)));
  const element = (id: string) =>
    store
      .schema()
      .pages.flatMap((page) => page.elements)
      .find((item) => item.id === id) as unknown as Json;
  return { store, changes, element, pages: () => store.pages.map(({ id }) => id) };
}

it('opens another page without a change of the schema or the history', () => {
  const { store, changes, pages } = open([
    { id: 'p1', elements: [text('a')] },
    { id: 'p2', elements: [text('b')] },
  ]);
  store.select('a');
  store.inspectPage('p2');
  expect(store.activePage.id).toBe('p2');
  expect(store.state).toMatchObject({ selectedId: null, pageInspected: true });
  expect(pages()).toEqual(['p1', 'p2']);
  expect(changes).not.toHaveBeenCalled();
  expect(store.canUndo).toBe(false);
  store.selectPage('p1');
  expect(store.state.selectedId).toBe('a');
});

it('adds a page, opens its settings, and takes it back', () => {
  const { store, pages } = open([{ id: 'p1', elements: [] }]);
  expect(store.singlePageHidesPages).toBe(false);
  store.addPage();
  expect(pages()).toHaveLength(2);
  expect(store.activePage.id).toBe(pages()[1]);
  expect(store.state.pageInspected).toBe(true);
  // Nothing shows the new page until the form has a navigation. The builder tells, and leaves the schema alone.
  expect(store.navigation).toBeUndefined();
  expect(store.singlePageHidesPages).toBe(true);
  store.setNavigation('tabs');
  expect(store.singlePageHidesPages).toBe(false);
  store.undo();
  store.undo();
  expect(pages()).toEqual(['p1']);
});

it('copies a page with keys of its own, and keeps references to other pages', () => {
  const { store } = open(
    [
      {
        id: 'p',
        label: 'P',
        elements: [
          text('a', { consumerData: { kept: true } }),
          text('b', {
            rules: {
              visible: { field: 'a', operator: 'NOT_NULL' },
              hidden: { field: 'outside', operator: 'EQUAL', data: true },
            },
          }),
        ],
      },
      { id: 'other', elements: [{ ...text('outside'), type: 'checkbox' }] },
    ],
    { navigation: { type: 'tabs' }, vendor: { kept: true } },
  );
  const copy = store.duplicatePage();
  expect(store.pages.map(({ id }) => id)).toEqual(['p', copy, 'other']);
  expect(store.activePage.id).toBe(copy);
  const [a, b] = store.pages[1]!.elements as unknown as [Json, Json];
  expect(a).toMatchObject({ label: 'A', consumerData: { kept: true } });
  expect(a['id']).not.toBe('a');
  expect(a['key']).not.toBe('a');
  expect(b['rules']).toEqual({
    visible: { field: a['key'], operator: 'NOT_NULL' },
    hidden: { field: 'outside', operator: 'EQUAL', data: true },
  });
  expect(store.schema()).toMatchObject({ vendor: { kept: true } });
  expect(sdValidateSchema(store.schema())).toEqual([]);
});

it('does not copy what it does not know', () => {
  const { store, changes } = open([
    {
      id: 'p',
      elements: [
        { id: 'new', key: 'rating', type: 'rating' },
        { id: 'g', type: 'group', elements: [{ id: 'inner', key: 'stars', type: 'rating' }] },
      ],
    },
  ]);
  expect(store.canDuplicatePage).toBe(false);
  expect(store.duplicatePage()).toBeNull();
  expect(store.duplicate('new')).toBeNull();
  expect(store.duplicate('g')).toBeNull();
  expect(changes).not.toHaveBeenCalled();
});

it('keeps the last page, and opens the neighbour of a page that goes', () => {
  const { store, pages } = open([
    { id: 'p1', elements: [text('a')] },
    { id: 'p2', elements: [text('b', visibleWhen('a'))] },
  ]);
  expect(store.pageDependentsOf('p1')).toHaveLength(1);
  expect(store.pageDependentsOf('p2')).toEqual([]);
  expect(store.removePage('p1')).toBe(true);
  expect(store.activePage.id).toBe('p2');
  // The condition stays as it was. Whoever owns the form decides what it means now.
  expect(store.pages[0]!.elements[0]).toMatchObject(visibleWhen('a'));
  expect(store.removePage('p2')).toBe(false);
  expect(pages()).toEqual(['p2']);
  store.undo();
  expect(pages()).toEqual(['p1', 'p2']);
});

it('renames a key on every page and keeps the open page and the selection', () => {
  const { store, element, pages } = open(
    [
      { id: 'p1', elements: [text('a', visibleWhen('b'))] },
      { id: 'p2', extension: { kept: true }, elements: [text('b')] },
    ],
    { navigation: { type: 'tabs' } },
  );
  store.selectPage('p2');
  store.select('b');
  expect(store.renameKey('b', 'renamed')).toBe(1);
  expect(element('a')).toMatchObject(visibleWhen('renamed'));
  expect(store.activePage.id).toBe('p2');
  expect(store.state.selectedId).toBe('b');
  store.undo();
  expect(element('b')['key']).toBe('b');
  expect(store.activePage.id).toBe('p2');
  expect(store.state.selectedId).toBe('b');
  store.redo();
  expect(store.movePage('p2', -1)).toBe(true);
  expect(store.movePage('p2', -1)).toBe(false);
  expect(pages()).toEqual(['p2', 'p1']);
  expect(store.pages[0]).toMatchObject({ extension: { kept: true } });
});

it('refuses a key that another page uses, and changes that change nothing', () => {
  const { store, changes } = open(
    [
      { id: 'p1', elements: [text('a')] },
      { id: 'p2', elements: [text('b', { key: 'taken' })] },
    ],
    { variables: [{ key: 'v', label: 'V' }] },
  );
  expect(store.renameKey('a', 'taken')).toBe(-1);
  expect(store.renameKey('a', 'a')).toBe(0);
  expect(store.applyTemplate('a', (item) => item, 'taken')).toBe(false);
  expect(store.setVariables([{ key: 'v', label: 'V' }])).toBe(false);
  expect(store.setValidations([])).toBe(false);
  expect(store.setPageMetadata({ label: undefined })).toBe(false);
  expect(store.setNavigation('single')).toBe(false);
  expect(store.setLinear(true)).toBe(false);
  expect(changes).not.toHaveBeenCalled();
  expect(store.canUndo).toBe(false);
});

it('keeps the settings of a page and of the navigation as steps of their own', () => {
  const { store } = open([
    { id: 'p1', elements: [] },
    { id: 'p2', elements: [] },
  ]);
  const rule = { field: 'flag', operator: 'EQUAL', data: true } as const;
  store.selectPage('p2');
  store.setPageMetadata({ label: 'N' }, 'label');
  store.setPageMetadata({ label: 'Name' }, 'label');
  store.setPageRule('visible', rule);
  store.setNavigation('steps');
  store.setLinear(true);
  expect(store.navigation).toEqual({ type: 'steps', linear: true });
  expect(store.pages[1]).toEqual({ id: 'p2', label: 'Name', rules: { visible: rule }, elements: [] });
  store.undo();
  expect(store.navigation).toEqual({ type: 'steps' });
  store.undo();
  store.undo();
  expect(store.pages[1]).toEqual({ id: 'p2', label: 'Name', elements: [] });
  store.undo();
  expect(store.pages[1]).toEqual({ id: 'p2', elements: [] });
  expect(store.canUndo).toBe(false);
  store.setPageRule('visible', rule);
  store.setPageRule('visible', undefined);
  expect(store.pages[1]).toEqual({ id: 'p2', elements: [] });
});

it('hands the focus to the neighbour of what was removed, and selects its group', async () => {
  const group = { id: 'g', type: 'group', label: 'G', elements: [text('a'), text('b')] };
  const { store } = open([{ id: 'p', elements: [group, text('c')] }]);
  store.select('a');
  store.set({ panel: 'right' });
  store.remove('a');
  expect(store.state).toMatchObject({ selectedId: 'g', panel: null, reveal: { id: 'b', focus: true } });
  store.remove('b');
  expect(store.state.reveal).toEqual({ id: 'g', focus: true });
  store.select('c');
  store.remove('c');
  expect(store.state).toMatchObject({ selectedId: null, reveal: { id: 'g' } });
  store.remove('g');
  expect(store.state.reveal).toEqual({ id: null, focus: true });
  expect(store.remove('gone')).toBe(false);
  await Promise.resolve();
  expect(store.state.announcement).toBe('core.component.form-builder.announce.removed');
});

it('adds next to the selection and unfolds the group that takes it', () => {
  const { store, element } = open([
    { id: 'p', elements: [{ id: 'g', type: 'group', label: 'G', elements: [] }, text('c')] },
  ]);
  const entry = SD_FORM_BUILDER_PALETTE.find(({ id }) => id === 'email')!;
  store.toggleCollapsed('g');
  store.select('g');
  const id = store.addFromPalette(entry);
  expect((element('g')['elements'] as Json[]).map((item) => item['id'])).toEqual([id]);
  expect(store.state.selectedId).toBe(id);
  expect(store.state.collapsed.has('g')).toBe(false);
  store.select(null);
  const last = store.addFromPalette(entry);
  expect(store.doc.elements.map((item) => item.id)).toEqual(['g', 'c', last]);
});

it('only goes back in the design', () => {
  const { store, element } = open([{ id: 'p', elements: [text('a')] }]);
  store.update('a', (item) => ({ ...item, label: 'New' }) as typeof item);
  store.setMode('preview');
  expect(store.canUndo).toBe(false);
  expect(store.undo()).toBe(false);
  store.setMode('design');
  expect(store.undo()).toBe(true);
  expect(element('a')['label']).toBe('A');
});

it('starts again with another form', () => {
  const { store, changes } = open([{ id: 'p', elements: [text('a')] }]);
  store.toggleCollapsed('g');
  store.select('a');
  store.remove('a');
  expect(changes).toHaveBeenCalledOnce();
  store.load(documentFromSchema({ pages: [{ id: 'q', elements: [] }] }));
  expect(store.state).toMatchObject({ selectedId: null, collapsed: new Set() });
  expect(store.canUndo).toBe(false);
  expect(changes).toHaveBeenCalledOnce();
});
