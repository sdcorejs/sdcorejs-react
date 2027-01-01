import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { button, field, pause, required, schemaOf, show, text, type Json } from './form-render.harness.js';

const action = (id: string, extra: Json = {}): Json => ({
  id,
  type: 'button',
  label: id,
  action: 'submit',
  ...extra,
});
const half = { layout: { span: { desktop: 6 } } };
const equal = (name: string, data: unknown) => ({ field: name, operator: 'EQUAL', data });
const deepFreeze = <T,>(value: T): T => {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
};
const type = (name: string, value: string) => {
  fireEvent.change(field(name), { target: { value } });
  fireEvent.blur(field(name));
};

it('places fields in rows by their span and by the layout level', async () => {
  const view = show(schemaOf([text('a', half), text('b', half), text('c', { layout: { newRow: true } })]));
  expect(view.rows()).toEqual([['f-a', 'f-b'], ['f-c']]);
  const input = field('A');
  await view.set({ breakpoint: 'mobile' });
  expect(view.form.level).toBe('mobile');
  expect(view.rows()).toEqual([['f-a'], ['f-b'], ['f-c']]);
  // The same element: focus and typed text stay when a field moves to another row.
  expect(field('A')).toBe(input);
  await view.set({ breakpoint: null, keys: ['a', 'c'] });
  expect(view.rows()).toEqual([['f-a'], ['f-c']]);
});

it('measures its own width and takes the breakpoints of the configuration', async () => {
  let width = 0;
  const seen = new Set<() => void>();
  vi.stubGlobal(
    'ResizeObserver',
    class {
      #run: () => void;
      constructor(run: (entries: unknown[]) => void) {
        this.#run = () => run([{ contentRect: { width } }]);
      }
      observe(element: Element) {
        if (element.classList.contains('sd-form-render')) seen.add(this.#run);
      }
      unobserve() {}
      disconnect() {
        seen.delete(this.#run);
      }
    },
  );
  try {
    const view = show(
      schemaOf([text('a', half), text('b', half)]),
      {},
      { config: { breakpoints: { tablet: 700 } } },
    );
    const resize = (next: number) =>
      view.run(() => {
        width = next;
        seen.forEach((run) => run());
      });
    await resize(650);
    expect(view.form.level).toBe('mobile');
    await resize(0);
    expect(view.form.level).toBe('mobile');
    await resize(750);
    expect(view.form.level).toBe('tablet');
    await resize(1100);
    expect(view.form.level).toBe('desktop');
  } finally {
    vi.unstubAllGlobals();
  }
});

it('shows, requires and disables a field by its conditions', async () => {
  const view = show(
    schemaOf([
      text('agree', { type: 'checkbox' }),
      text('email', {
        rules: {
          visible: equal('agree', true),
          required: equal('contact', 'email'),
          disabled: equal('locked', true),
        },
      }),
    ]),
    { value: { agree: false }, variables: { locked: true } },
  );
  expect(view.ids()).toEqual(['f-agree']);
  await view.set({ value: { agree: true, contact: 'email' } });
  expect(field(/EMAIL/)).toBeDisabled();
  await view.set({ variables: { locked: false } });
  expect(field(/EMAIL/)).toBeEnabled();
  expect(view.control('email')?.required).toBe(true);
  await view.set({ value: { agree: true, contact: 'phone' } });
  expect(view.control('email')?.required).toBe(false);
  await view.set({ value: { agree: false, contact: 'email' } });
  expect(view.control('email')).toBeUndefined();
  expect((await view.run(() => view.form.validate())).valid).toBe(true);
});

it('gives a new object for each change and changes nothing of the owner', async () => {
  const value = deepFreeze({ note: 'hello' });
  const schema = deepFreeze(schemaOf([text('name', { defaultValue: 'Guest' }), text('note')]));
  const view = show(schema, { value, variables: deepFreeze({ tenant: 't' }) });
  expect(view.values).toEqual([{ note: 'hello', name: 'Guest' }]);
  expect(field('NAME')).toHaveValue('Guest');
  type('NOTE', 'changed');
  expect(view.value).toEqual({ note: 'changed', name: 'Guest' });
  expect(value).toEqual({ note: 'hello' });
  expect(new Set(view.values).size).toBe(view.values.length);
});

it('keeps its own value when the owner gives none', () => {
  const view = show(schemaOf([text('name', { defaultValue: 'Guest' })]), { value: undefined });
  expect(field('NAME')).toHaveValue('Guest');
  type('NAME', 'Lan');
  expect(field('NAME')).toHaveValue('Lan');
  expect(view.values.at(-1)).toEqual({ name: 'Lan' });
});

it('goes back to the value of an owner that does not take the change, without a loop', () => {
  const view = show(
    schemaOf([text('agree', { type: 'checkbox' }), text('name', { defaultValue: 'Guest' })]),
    { value: { agree: false } },
    { stubborn: true },
  );
  expect(view.values).toEqual([{ agree: false, name: 'Guest' }]);
  fireEvent.click(screen.getByRole('checkbox'));
  expect(view.values).toHaveLength(2);
  expect(screen.getByRole('checkbox')).not.toBeChecked();
  fireEvent.click(screen.getByRole('checkbox'));
  expect(view.values.at(-1)).toEqual({ agree: true, name: 'Guest' });
});

it('takes no defaults in view mode and does not loop on NaN', async () => {
  const schema = schemaOf([text('amount', { type: 'number' }), text('name', { defaultValue: 'Guest' })]);
  const view = show(schema, { value: { amount: NaN }, viewed: true });
  expect(view.values).toEqual([]);
  await view.set({ viewed: false });
  expect(view.values).toEqual([{ amount: NaN, name: 'Guest' }]);
});

it('leaves out what it does not know and says so once', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const view = show(
    schemaOf([
      text('constructor'),
      text('name', { validation: { pattern: { value: '[A-Z' } } }),
      { id: 's-new', type: 'slider' },
      { id: 's-empty', type: 'heading', text: '  ' },
      { id: 'b-nameless', type: 'button', label: 'Go', action: 'custom' },
      action('b-fake', { action: 'custom', name: 'submit' }),
      { id: 's-level', type: 'heading', text: 'Level 9', level: 9 },
      { id: 's-link', type: 'link', text: 'Click', href: 'javascript:alert(1)' },
      { id: 's-image', type: 'image', src: 'data:text/html,<b>x</b>', alt: 'X' },
      { id: 's-unset', type: 'link', text: 'No link yet', href: '' },
    ]),
    { value: { name: 'abc' } },
  );
  expect(view.ids()).toEqual(['f-name', 's-level', 's-link', 's-image', 's-unset']);
  expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent('Level 9');
  expect(screen.queryByRole('link')).toBeNull();
  expect(screen.queryByRole('img')).toBeNull();
  expect(screen.getByText('Click')).toBeVisible();
  expect(warn).toHaveBeenCalledTimes(8);
  await view.set({ value: { name: 'b' } });
  expect(warn).toHaveBeenCalledTimes(8);
  expect((await view.run(() => view.form.validate())).valid).toBe(true);
});

it('shows static elements as text only, on the page and in a group', () => {
  const view = show(
    schemaOf([
      { id: 's-title', type: 'heading', text: 'File <b>one</b>', level: 2 },
      { id: 's-quote', type: 'quote', text: 'Said', cite: 'Lan' },
      {
        id: 's-image',
        type: 'image',
        src: 'https://example.com/a.png',
        alt: 'Map',
        caption: 'Here',
        width: 90,
      },
      { id: 's-link', type: 'link', text: 'Rules', href: 'https://example.com/r', newTab: true },
      { id: 's-line', type: 'divider' },
      {
        id: 'g',
        type: 'group',
        label: 'Address',
        elements: [
          text('street'),
          { id: 's-note', type: 'notice', text: 'Check', color: 'warning' },
          action('Send'),
        ],
      },
    ]),
  );
  // The title of a group is a heading too.
  expect(screen.getAllByRole('heading', { level: 2 }).map((node) => node.textContent)).toEqual([
    'File <b>one</b>',
    'Address',
  ]);
  expect(screen.getByRole('blockquote')).toHaveTextContent('SaidLan');
  expect(screen.getByRole('img', { name: 'Map' })).toHaveStyle({ width: '90px' });
  expect(screen.getByText('Here')).toBeVisible();
  const link = screen.getByRole('link', { name: 'Rules' });
  expect(link).toHaveAttribute('target', '_blank');
  expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  expect(screen.getByRole('separator')).toBeInTheDocument();
  const group = within(screen.getByRole('region', { name: 'Address' }));
  expect(group.getByLabelText('STREET')).toBeVisible();
  expect(group.getByText('Check')).toBeVisible();
  expect(group.getByRole('button', { name: 'Send' })).toBeEnabled();
  expect(view.form.form.value).toEqual({ street: undefined });
});

it('hides buttons in view mode except those that ask to stay, and everything but fields with keys', async () => {
  const view = show(
    schemaOf([
      text('name'),
      { id: 's-title', type: 'heading', text: 'T' },
      action('Send'),
      action('Print', { action: 'custom', name: 'print', showWhenViewed: true, disabled: true }),
    ]),
    { viewed: true },
  );
  expect(view.ids()).toEqual(['f-name', 's-title', 'Print']);
  expect(button('Print')).toBeDisabled();
  await view.set({ keys: ['name'] });
  expect(view.ids()).toEqual(['f-name']);
});

it('shows and hides static elements and disables buttons by their conditions', async () => {
  const view = show(
    schemaOf([
      { id: 's-a', type: 'paragraph', text: 'Premium', rules: { visible: equal('plan', 'premium') } },
      { id: 's-b', type: 'paragraph', text: 'Basic', rules: { hidden: equal('plan', 'premium') } },
      action('Send', { rules: { disabled: equal('locked', true) } }),
    ]),
    { value: { plan: 'basic' }, variables: { locked: true } },
  );
  expect(view.ids()).toEqual(['s-b', 'Send']);
  expect(button('Send')).toBeDisabled();
  await view.set({ value: { plan: 'premium' }, variables: { locked: false } });
  expect(view.ids()).toEqual(['s-a', 'Send']);
  expect(button('Send')).toBeEnabled();
});

it('keeps a folded group in the form and unfolds it for an error', async () => {
  const view = show(
    schemaOf([
      { id: 'g', type: 'group', label: 'More', collapsible: true, elements: [text('name', required)] },
    ]),
  );
  fireEvent.click(button('Collapse More'));
  expect(field(/NAME/)).not.toBeVisible();
  expect((await view.run(() => view.form.validate())).valid).toBe(false);
  expect(field(/NAME/)).toBeVisible();
  expect(field(/NAME/)).toHaveFocus();
});

it('submits a valid form once, and shows the errors of an invalid one', async () => {
  const view = show(schemaOf([text('name', required), action('Send')]));
  fireEvent.click(button('Send'));
  await waitFor(() => expect(field(/NAME/)).toHaveFocus());
  expect(view.control('name')?.touched).toBe(true);
  expect(field(/NAME/)).toBeInvalid();
  expect(view.actions).toEqual([]);
  await view.set({ value: { name: 'Lan' } });
  await pause();
  fireEvent.click(button('Send'));
  await waitFor(() =>
    expect(view.actions).toEqual([
      { action: 'submit', buttonId: 'Send', value: { name: 'Lan' }, messages: { error: [], warning: [] } },
    ]),
  );
});

it('runs one checked action at a time', async () => {
  let finish!: (message: string | null) => void;
  const validate = vi.fn(() => new Promise<string | null>((resolve) => (finish = resolve)));
  const view = show(
    schemaOf(
      [
        text('name'),
        action('Send'),
        action('Draft', { action: 'custom', name: 'draft' }),
        action('Reset', { action: 'reset' }),
      ],
      { validations: [{ type: 'function', validator: 'slow', alert: 'error' }] },
    ),
    { value: { name: 'Lan' } },
    { config: { validators: [{ id: 'slow', label: 'Slow', validate }] } },
  );
  fireEvent.click(button('Send'));
  fireEvent.click(button('Draft'));
  fireEvent.click(button('Reset'));
  const first = view.form.submit();
  expect(view.form.submit()).toBe(first);
  await waitFor(() => expect(validate).toHaveBeenCalledTimes(1));
  expect(view.actions).toEqual([]);
  type('NAME', 'Mai');
  await view.run(() => finish(null));
  await first;
  // The action has the value that was there when it started.
  expect(view.actions.map(({ action, buttonId, value }) => [action, buttonId, value])).toEqual([
    ['submit', 'Send', { name: 'Lan' }],
  ]);
});

it('reports a custom action at once, or after the checks when it asks for them', async () => {
  const view = show(
    schemaOf([
      text('name', required),
      action('Draft', { action: 'custom', name: 'draft' }),
      action('Review', { action: 'custom', name: 'review', validate: true }),
    ]),
    { value: { other: 1 } },
  );
  fireEvent.click(button('Draft'));
  expect(view.actions).toEqual([{ action: 'draft', buttonId: 'Draft', value: { other: 1 }, messages: null }]);
  expect(view.control('name')?.touched).toBe(false);
  fireEvent.click(button('Review'));
  await waitFor(() => expect(view.control('name')?.touched).toBe(true));
  expect(view.actions).toHaveLength(1);
});

it('resets to the value that the owner gave last', async () => {
  const loaded = deepFreeze({ name: 'Lan' });
  const view = show(
    schemaOf([text('name'), text('city', { defaultValue: 'HCM' }), action('Reset', { action: 'reset' })]),
    {
      value: loaded,
    },
  );
  expect(view.value).toEqual({ name: 'Lan', city: 'HCM' });
  type('NAME', 'Mai');
  type('CITY', 'HN');
  // A copy of what the form reported is not a new record.
  await view.set({ value: { ...view.value } });
  fireEvent.click(button('Reset'));
  expect(view.value).toEqual({ name: 'Lan', city: 'HCM' });
  expect(view.control('name')?.touched).toBe(false);
  expect(view.control('name')?.dirty).toBe(false);
  expect(view.actions).toEqual([
    { action: 'reset', buttonId: 'Reset', value: { name: 'Lan', city: 'HCM' }, messages: null },
  ]);
  await view.set({ value: { name: 'Hoa' } });
  type('NAME', 'Edited');
  await view.run(() => view.form.reset());
  expect(view.value).toEqual({ name: 'Hoa', city: 'HCM' });
  expect(view.actions.at(-1)?.buttonId).toBeNull();
});

it('clears text that never became a value on reset', async () => {
  const user = userEvent.setup();
  const view = show(schemaOf([text('day', { type: 'datetime' })]));
  await user.type(field('DAY'), '99/99');
  await user.tab();
  expect(field('DAY').value).toContain('99/99');
  expect(view.form.form.valid).toBe(false);
  await view.run(() => view.form.reset());
  expect(field('DAY')).toHaveValue('');
  expect(view.form.form.valid).toBe(true);
});

it('gives errors and warnings of the whole form, and shows the errors after a submit', async () => {
  const validate = vi.fn(async () => 'Code is taken');
  const scroll = vi.fn();
  Element.prototype.scrollIntoView = scroll;
  const view = show(
    schemaOf([text('age', { type: 'number' }), text('code')], {
      validations: [
        {
          type: 'filter',
          filter: { field: 'age', operator: 'LESS_THAN', data: 18 },
          message: 'Too young',
          alert: 'error',
        },
        {
          type: 'filter',
          filter: { field: 'code', operator: 'NULL' },
          message: 'Better with a code',
          alert: 'warning',
        },
        { type: 'function', validator: 'unique', alert: 'error' },
        { type: 'function', validator: 'gone', alert: 'warning' },
      ],
    }),
    { value: { age: 10 } },
    { config: { validators: [{ id: 'unique', label: 'Unique', validate }] } },
  );
  const result = await view.run(() => view.form.validate());
  expect(result).toEqual({
    valid: false,
    messages: {
      error: ['Too young', 'Code is taken', 'Validator "gone" is not registered.'],
      warning: ['Better with a code'],
    },
  });
  expect(validate).toHaveBeenCalledWith({ age: 10 });
  expect(screen.queryByRole('alert')).toBeEmptyDOMElement();
  expect(await view.run(() => view.form.submit())).toEqual({ ...result, value: { age: 10 } });
  const block = view.container.querySelector('.sd-form-render__errors');
  expect(block).toHaveTextContent('Too young Code is taken');
  expect(scroll).toHaveBeenCalledWith({ block: 'nearest' });
  await view.run(() => view.form.reset());
  expect(view.container.querySelector('.sd-form-render__errors')).toBeNull();
});

it('does not check a field that only shows its value', async () => {
  const quiet = { viewed: true, validation: { required: true, minLength: 3 } };
  const view = show(
    schemaOf([
      text('code', quiet),
      text('amount', { ...quiet, type: 'number' }),
      text('note', { ...quiet, type: 'textarea' }),
    ]),
  );
  expect((await view.run(() => view.form.validate())).valid).toBe(true);
});
