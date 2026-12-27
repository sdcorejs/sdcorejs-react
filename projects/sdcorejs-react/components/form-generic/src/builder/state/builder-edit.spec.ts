import { expect, it } from 'vitest';
import type { SdFormGenericSchema } from '../../models/form-generic-schema.model.js';
import { documentFromSchema } from './builder-document.js';
import { itemEditor } from './builder-edit.js';
import { FormBuilderStore } from './builder-store.js';

type Json = Record<string, unknown>;
function edit(item: Json, others: Json[] = []) {
  const store = new FormBuilderStore((key) => key);
  const element = { id: 'x', ...item };
  store.load(
    documentFromSchema({
      pages: [{ id: 'p', elements: [element, ...others] }],
    } as unknown as SdFormGenericSchema),
  );
  return {
    ...itemEditor(store, 'x'),
    store,
    now: () => store.doc.elements[0] as unknown as Json,
  };
}

it('leaves nothing empty behind', () => {
  const { set, setValidation, setFlag, setRule, now } = edit({ type: 'textfield', key: 'a', label: 'A' });
  set('placeholder', 'Name');
  setValidation('required', true);
  setFlag('disabled', true);
  setRule('visible', { field: 'b', operator: 'NOT_NULL' });
  expect(now()).toEqual({
    id: 'x',
    type: 'textfield',
    key: 'a',
    label: 'A',
    placeholder: 'Name',
    disabled: true,
    validation: { required: true },
    rules: { visible: { field: 'b', operator: 'NOT_NULL' } },
  });
  set('placeholder', '');
  setValidation('required', null);
  setFlag('disabled', false);
  setRule('visible', { operator: 'AND', data: [] });
  expect(now()).toEqual({ id: 'x', type: 'textfield', key: 'a', label: 'A' });
});

it('makes one step to undo of what is typed into one property', () => {
  const { setValidation, setText, store, now } = edit({ type: 'number', key: 'a', validation: { min: 0 } });
  for (const min of [1, 10, 100]) setValidation('min', min, true);
  setText('label', 'A');
  setText('label', 'Ab');
  expect(now()).toMatchObject({ label: 'Ab', validation: { min: 100 } });
  store.undo();
  expect(now()).toEqual({ id: 'x', type: 'number', key: 'a', validation: { min: 100 } });
  store.undo();
  expect(now()['validation']).toEqual({ min: 0 });
  expect(store.canUndo).toBe(false);
});

it('keeps an empty label', () => {
  const { setText, now } = edit({ type: 'textfield', key: 'a', label: 'A' });
  setText('label', null);
  expect(now()['label']).toBe('');
});

it('drops an expression with neither pattern nor message', () => {
  const { setPattern, now } = edit({ type: 'textfield', key: 'a' });
  setPattern('message', 'Capitals');
  expect(now()['validation']).toEqual({ pattern: { value: '', message: 'Capitals' } });
  setPattern('value', '[A-Z]+');
  setPattern('message', '');
  expect(now()['validation']).toEqual({ pattern: { value: '[A-Z]+' } });
  setPattern('value', '');
  expect(now()).not.toHaveProperty('validation');
});

it('gives up what a new kind does not show', () => {
  const text = edit({
    type: 'textfield',
    key: 'a',
    subtype: 'phone',
    defaultValue: '090',
    validation: { phoneCountry: 'VN', pattern: { value: '0.*' } },
  });
  text.setTextSubtype('password');
  expect(text.now()).toEqual({ id: 'x', type: 'textfield', key: 'a', subtype: 'password' });

  const number = edit({ type: 'number', key: 'a', precision: 1 });
  number.setNumberSubtype('currency');
  expect(number.now()).toMatchObject({ subtype: 'currency', currency: 'VND', precision: 1 });
  number.setNumberSubtype('integer');
  expect(number.now()).toEqual({ id: 'x', type: 'number', key: 'a', subtype: 'integer' });
  number.setNumberSubtype('number');
  expect(number.now()).toEqual({ id: 'x', type: 'number', key: 'a' });
});

it('keeps the default value in the shape of the list, and drops it with the list', () => {
  const items = [{ value: 'x', label: 'X' }];
  const { setMultiple, setCatalog, setCatalogPart, now } = edit({
    type: 'select',
    key: 'a',
    options: { source: 'static', items },
    defaultValue: 'x',
  });
  setMultiple(true);
  expect(now()).toMatchObject({ multiple: true, defaultValue: ['x'] });
  setMultiple(false);
  expect(now()['defaultValue']).toBe('x');
  expect(now()).not.toHaveProperty('multiple');
  setCatalog('cities');
  expect(now()['options']).toEqual({ source: 'catalog', catalog: 'cities' });
  expect(now()).not.toHaveProperty('defaultValue');
  setCatalogPart('fill', [{ field: 'zip', from: 'zip' }]);
  setCatalogPart('params', []);
  expect(now()['options']).toEqual({
    source: 'catalog',
    catalog: 'cities',
    fill: [{ field: 'zip', from: 'zip' }],
  });
  setCatalogPart('fill', []);
  expect(now()['options']).toEqual({ source: 'catalog', catalog: 'cities' });
  setCatalog(null);
  expect(now()['options']).toEqual({ source: 'static', items: [] });
});

it('names a custom button, and only that', () => {
  const { setAction, setText, now } = edit(
    { type: 'button', label: 'Go', action: 'submit', validate: true },
    [{ id: 'other', type: 'button', label: 'Other', action: 'custom', name: 'action' }],
  );
  setAction('custom');
  const { name } = now();
  expect(name).toBeTruthy();
  expect(name).not.toBe('action');
  setText('name', 'submit');
  setAction('custom');
  // `submit` belongs to the form.
  expect(now()['name']).not.toBe('submit');
  setAction('reset');
  expect(now()).toEqual({ id: 'x', type: 'button', label: 'Go', action: 'reset' });
});

it('reads a list of extensions, and swaps content for a definition', () => {
  const upload = edit({ type: 'upload', key: 'a' });
  upload.setExtensions('png, , jpg ,');
  expect(upload.now()['extensions']).toEqual(['png', 'jpg']);
  upload.setExtensions(' , ');
  expect(upload.now()).not.toHaveProperty('extensions');

  const html = edit({ type: 'html', content: 'Hello' });
  html.setDefinition('terms');
  html.setHtmlVariable('name', 'Lan');
  expect(html.now()).toEqual({ id: 'x', type: 'html', definition: 'terms', variables: { name: 'Lan' } });
  html.setDefinition(null);
  expect(html.now()).toEqual({ id: 'x', type: 'html', content: '' });
});
