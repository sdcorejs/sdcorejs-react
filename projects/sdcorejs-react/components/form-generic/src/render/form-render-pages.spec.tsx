import { useState } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { SdCoreProvider } from '../../../../core/index.js';
import { SdInput } from '../../../../forms/input/index.js';
import { useSdForm } from '../../../../forms/models/index.js';
import type { SdFormGenericNavigation, SdFormGenericSchema } from '../models/form-generic-schema.model.js';
import { SdFormRender } from './form-render.component.js';
import { button, field, required, show, text, type Json } from './form-render.harness.js';

const page = (id: string, elements: Json[] = [text(id)], extra: Json = {}): Json => ({
  id,
  label: 'Page ' + id,
  elements,
  ...extra,
});
const paged = (navigation: SdFormGenericNavigation | undefined, pages: Json[], extra: Json = {}) =>
  ({ navigation, pages, ...extra }) as unknown as SdFormGenericSchema;
const linear: SdFormGenericNavigation = { type: 'steps', linear: true };
const equal = (name: string, data: unknown) => ({ field: name, operator: 'EQUAL', data });
const when = (key: string, data: unknown) => ({ rules: { visible: equal(key, data) } });
const tip = 'Fix the fields marked with an error before continuing.';
const shown = () => screen.getByText(/^Step \d of \d$/).textContent;
/** A phone field checks its text a moment later. */
const slow = (key: string) => text(key, { subtype: 'phone', ...required });

it('shows only the first page without navigation', () => {
  const view = show(paged(undefined, [page('a'), page('b')]));
  expect(view.ids()).toEqual(['f-a']);
  expect(view.pages).toEqual(['a']);
  expect(screen.queryByRole('tab')).toBeNull();
});

it.each(['tabs', 'steps'] as const)(
  'keeps the fields of all pages in the form, one page on show (%s)',
  async (type) => {
    const view = show(
      paged({ type }, [
        page('a', undefined, { description: 'First\npart' }),
        page('b', undefined, { icon: 'home' }),
        page('c', []),
      ]),
      { value: { b: 'kept' } },
    );
    expect(view.form.form.value).toEqual({ a: undefined, b: 'kept' });
    expect(field('A')).toBeVisible();
    expect(field('B')).not.toBeVisible();
    expect(screen.getByText(/First\s+part/)).toBeVisible();
    await view.run(() => view.form.requestPage('b'));
    expect(view.form.activePageId).toBe('b');
    expect(view.page).toBe('b');
    expect(field('B')).toBeVisible();
    expect(field('A')).not.toBeVisible();
    await view.run(() => view.form.requestPage('nowhere'));
    expect(view.page).toBe('b');
  },
);

it('opens a tab by a click, also with errors on the page before it', () => {
  const view = show(paged({ type: 'tabs' }, [page('a', [text('a', required)]), page('b')]));
  expect(screen.getByRole('tablist', { name: 'Form pages' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('tab', { name: /Page b/ }));
  expect(view.pages).toEqual(['a', 'b']);
  expect(view.control('a')?.touched).toBe(false);
});

it('names a page without a label by its place among all pages', () => {
  show(paged({ type: 'tabs' }, [page('a', undefined, when('x', 1)), page('b', undefined, { label: '' })]));
  expect(screen.getByRole('tab', { name: 'Page 2' })).toBeInTheDocument();
});

it('opens the page that the owner asks for, and the first one for an unknown id', async () => {
  const view = show(paged({ type: 'tabs' }, [page('a'), page('b'), page('c')]), { activePageId: 'b' });
  expect(view.form.activePageId).toBe('b');
  expect(view.pages).toEqual([]);
  await view.set({ activePageId: 'c' });
  expect(view.form.activePageId).toBe('c');
  await view.set({ activePageId: 'gone' });
  expect(view.form.activePageId).toBe('a');
  expect(view.page).toBe('a');
});

it('keeps its own page when the owner gives none', async () => {
  const view = show(
    paged({ type: 'tabs' }, [page('a'), page('b')]),
    { activePageId: undefined },
    { stubborn: true },
  );
  await view.run(() => view.form.requestPage('b'));
  expect(view.form.activePageId).toBe('b');
  expect(view.pages).toEqual(['a', 'b']);
});

it('moves to the next page, or else the one before, when the open page goes away', async () => {
  const pages = [page('a'), page('b', undefined, when('b', true)), page('c', undefined, when('c', true))];
  const view = show(paged({ type: 'tabs' }, pages), { value: { b: true, c: true }, activePageId: 'b' });
  await view.set({ value: { c: true } });
  expect(view.page).toBe('c');
  await view.set({ value: {} });
  expect(view.page).toBe('a');
  await view.set({ schema: paged({ type: 'tabs' }, [page('x', undefined, when('b', true))]) });
  expect(view.page).toBeNull();
  expect(view.ids()).toEqual([]);
  await view.set({ value: { b: true } });
  expect(view.page).toBe('x');
});

it('goes back and forward with the bar of the steps', async () => {
  const view = show(paged({ type: 'steps' }, [page('a'), page('b')]));
  expect(shown()).toBe('Step 1 of 2');
  expect(button('Previous')).toBeDisabled();
  fireEvent.click(button('Next'));
  await waitFor(() => expect(shown()).toBe('Step 2 of 2'));
  expect(button('Next')).toBeDisabled();
  await view.run(() => view.form.previous());
  expect(shown()).toBe('Step 1 of 2');
});

it('stops a linear step at an invalid field, on the page with that field', async () => {
  const view = show(
    paged(linear, [page('a', [text('a', required)]), page('b', [text('b', required)]), page('c')]),
  );
  await view.run(() => view.form.requestPage('c'));
  expect(view.page).toBe('a');
  expect(field(/^A/)).toHaveFocus();
  expect(field(/^A/)).toBeInvalid();
  // Later pages are not touched, the one before the target is.
  expect(view.control('b')?.touched).toBe(true);
  expect(view.control('c')?.touched).toBe(false);
  expect(screen.getByText(tip)).toBeVisible();
  await view.set({ value: { a: '1' } });
  expect(screen.queryByText(tip)).toBeNull();
  await view.run(() => view.form.requestPage('c'));
  expect(view.page).toBe('b');
  await view.set({ value: { a: '1', b: '2' } });
  await view.run(() => view.form.requestPage('c'));
  expect(view.page).toBe('c');
  // Backward needs no check.
  await view.set({ value: { b: '2' } });
  await view.run(() => view.form.requestPage('a'));
  expect(view.page).toBe('a');
});

it('marks a step as done by its own fields, not by the whole form', async () => {
  const view = show(paged({ type: 'steps' }, [page('a'), page('b', [text('b', required)]), page('c')]));
  const done = () =>
    [...view.container.querySelectorAll('.sd-step')].map(
      (step) => step.getAttribute('data-state') === 'completed',
    );
  expect(done()).toEqual([false, false, false]);
  await view.run(() => view.form.next());
  expect(done()).toEqual([true, false, false]);
  await view.run(() => view.form.next());
  expect(done()).toEqual([true, false, false]);
});

it('keeps the owner on the old page until a pending check has passed', async () => {
  const view = show(paged(linear, [page('a', [slow('a')]), page('b')]), { value: { a: '0912345678' } });
  const move = view.form.requestPage('b');
  await view.run(() => undefined);
  const again = view.form.requestPage('b');
  await view.run(() => Promise.all([move, again]));
  expect(view.page).toBe('b');
  expect(view.form.navigationPending).toBe(false);
});

it('drops a pending move when the value, the page or the form changes', async () => {
  let answer!: (message: string) => void;
  const check = () => new Promise<string>((resolve) => (answer = resolve));
  let set!: (value: Json) => void;
  let go!: (page: string) => void;
  const pages: (string | null)[] = [];
  const schema = paged(linear, [page('a'), page('b')]);
  function Owner() {
    const form = useSdForm();
    const [value, setValue] = useState<Json>({ a: '1' });
    set = setValue;
    return (
      <>
        <SdFormRender
          ref={(ref) => {
            if (ref) go = (id) => void ref.requestPage(id);
          }}
          schema={schema}
          form={form}
          value={value}
          onValueChange={setValue}
          onActivePageIdChange={(id) => pages.push(id)}
        />
        {/* A field beside the form with the same name does not hold up its steps. */}
        <SdInput form={form} name="other" label="Other" model="x" validator={check} />
      </>
    );
  }
  render(
    <SdCoreProvider configuration={{ language: 'en' }}>
      <Owner />
    </SdCoreProvider>,
  );
  await act(async () => go('b'));
  expect(pages).toEqual(['a', 'b']);
  await act(async () => go('a'));
  await act(async () => set({ a: '2' }));
  await act(async () => answer(''));
  expect(pages).toEqual(['a', 'b', 'a']);
});

it('shows the first page with an error after a check of the whole form', async () => {
  const view = show(paged({ type: 'tabs' }, [page('a'), page('b', [text('b', required)]), page('c')]), {
    activePageId: 'c',
  });
  expect((await view.run(() => view.form.submit())).valid).toBe(false);
  expect(view.page).toBe('b');
  expect(field(/^B/)).toHaveFocus();
  expect(view.actions).toEqual([]);
});

it('does not pull the user back when they open another page during a check', async () => {
  let finish!: (message: string | null) => void;
  const validate = vi.fn(() => new Promise<string | null>((resolve) => (finish = resolve)));
  const view = show(
    paged({ type: 'tabs' }, [page('a', [text('a', required)]), page('b'), page('c')], {
      validations: [{ type: 'function', validator: 'slow', alert: 'error' }],
    }),
    { activePageId: 'b' },
    { config: { validators: [{ id: 'slow', label: 'Slow', validate }] } },
  );
  const check = view.form.validate();
  await waitFor(() => expect(validate).toHaveBeenCalled());
  await view.run(() => view.form.requestPage('c'));
  await view.run(() => finish(null));
  expect((await check).valid).toBe(false);
  expect(view.page).toBe('c');
});

it('counts the fields of a page that the last change brought in', async () => {
  const view = show(paged({ type: 'tabs' }, [page('a'), page('b', [text('b', required)], when('a', 'x'))]));
  const result = await view.run(() => {
    fireEvent.change(field('A'), { target: { value: 'x' } });
    return view.form.validate();
  });
  expect(result.valid).toBe(false);
  expect(view.page).toBe('b');
});

it('lets the owner open a later step once the steps before it are valid', async () => {
  const schema = paged(linear, [page('a', [text('a', required)]), page('b'), page('c')]);
  const view = show(schema, { value: { a: 'x' } });
  await view.set({ activePageId: 'c' });
  await waitFor(() => expect(view.form.activePageId).toBe('c'));
  expect(view.pages).toEqual(['a']);
  await view.set({ activePageId: 'a', value: {} });
  await view.set({ activePageId: 'b' });
  await waitFor(() => expect(view.pages).toEqual(['a', 'a']));
  expect(view.form.activePageId).toBe('a');
});
