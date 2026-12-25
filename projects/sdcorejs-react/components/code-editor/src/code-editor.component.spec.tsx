import { useState } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, expect, it, vi } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import { SdCodeEditor, type SdCodeEditorProps } from '../index.js';
import { highlight, loadPrism } from './highlighter.js';

const wrap = (props: SdCodeEditorProps) => (
  <SdCoreProvider configuration={{ language: 'en' }}>
    <SdCodeEditor {...props} />
  </SdCoreProvider>
);
// The first load in this file happens here, on a page with its own Prism.
const page = globalThis as { Prism?: unknown };
const own = { mine: true };
beforeAll(async () => {
  page.Prism = own;
  document.body.insertAdjacentHTML('beforeend', '<code id="other" class="language-css">a{}</code>');
  await loadPrism();
});
const input = () => screen.getByRole<HTMLTextAreaElement>('textbox');
const type = (value: string) => fireEvent.change(input(), { target: { value } });

it('shows text as it is and formats a value as JSON', () => {
  const view = render(wrap({ model: 'let a = 1', language: 'typescript' }));
  expect(input()).toHaveValue('let a = 1');
  expect(input()).toHaveAccessibleName('TYPESCRIPT');
  view.rerender(wrap({ model: { a: [1] }, language: 'json' }));
  expect(input()).toHaveValue('{\n  "a": [\n    1\n  ]\n}');
  view.rerender(wrap({ model: 42, language: 'css' }));
  expect(input()).toHaveValue('42');
  view.rerender(wrap({ model: undefined, language: 'css' }));
  expect(input()).toHaveValue('');
  const round: { self?: unknown } = {};
  round.self = round;
  view.rerender(wrap({ model: round, language: 'json' }));
  expect(input()).toHaveValue('// Cannot show this value: it refers to itself');
});

it('gives the parsed value of JSON and the text while it is not valid', () => {
  const change = vi.fn();
  function Owner() {
    const [model, setModel] = useState<unknown>({ a: 1 });
    return wrap({
      model,
      language: 'json',
      onModelChange: (next) => {
        change(next);
        setModel(next);
      },
    });
  }
  render(<Owner />);
  type('{ "a":2 }');
  expect(change).toHaveBeenLastCalledWith({ a: 2 });
  // The value comes back from the owner. The text stays as it was typed.
  expect(input()).toHaveValue('{ "a":2 }');
  type('{ "a":');
  expect(change).toHaveBeenLastCalledWith('{ "a":');
  expect(input()).toHaveValue('{ "a":');
});

it('takes a new value from the owner after an edit', () => {
  const view = render(wrap({ model: 'one' }));
  type('two');
  expect(input()).toHaveValue('two');
  view.rerender(wrap({ model: 'three' }));
  expect(input()).toHaveValue('three');
});

it('shows code to read in an area that can be scrolled with the keyboard', () => {
  render(wrap({ model: 'body {}', language: 'css', viewed: true, maxHeight: '80px', ariaLabel: 'Theme' }));
  expect(screen.queryByRole('textbox')).toBeNull();
  const area = screen.getByRole('group', { name: 'Theme' });
  expect(area).toHaveAttribute('tabindex', '0');
  expect(area).toHaveStyle({ maxHeight: '80px' });
  expect(area).toHaveTextContent('body {}');
  expect(screen.getByText('read only')).toBeVisible();
});

it('copies the code and says so for two seconds', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  try {
    render(wrap({ model: { a: 1 }, language: 'json', autoId: 'x' }));
    const write = vi.fn(() => Promise.resolve());
    vi.stubGlobal(
      'navigator',
      Object.create(navigator, { clipboard: { value: { writeText: write } } }) as Navigator,
    );
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Copy code' })));
    expect(write).toHaveBeenCalledWith('{\n  "a": 1\n}');
    expect(screen.getByRole('button', { name: 'Copied!' })).toBeVisible();
    act(() => vi.advanceTimersByTime(2000));
    expect(screen.getByRole('button', { name: 'Copy code' })).toBeVisible();
  } finally {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  }
});

it('colors the code without touching the rest of the page', async () => {
  const user = userEvent.setup();
  render(wrap({ model: 'const a = "<b>"' }));
  expect(await screen.findByText('const')).toHaveClass('token', 'keyword');
  expect(screen.getByText('"<b>"')).toHaveClass('token', 'string');
  expect(page.Prism).toBe(own);
  expect(document.querySelector('#other')).toHaveTextContent('a{}');
  expect(document.querySelector('#other .token')).toBeNull();
  await user.type(input(), ' // x');
  expect(screen.getByText('// x')).toHaveClass('comment');
});

it('knows all its languages', async () => {
  const prism = await loadPrism();
  const kinds = (code: string, language: string) =>
    JSON.stringify(highlight(prism, code, language)).match(/token [a-z- ]+/g);
  expect(kinds('<a href="x">', 'html')).toContain('token attr-name');
  expect(kinds('{"a": true}', 'json')).toEqual(
    expect.arrayContaining(['token property', 'token boolean', 'token punctuation']),
  );
  expect(kinds('$a: 1px;', 'scss')).toContain('token variable');
  expect(kinds('a { color: red }', 'css')).toContain('token selector');
  expect(kinds('type A = string', 'typescript')).toContain('token keyword');
  expect(highlight(undefined, 'a', 'css')).toEqual([{ content: 'a' }]);
});

it('tells a field owner what was typed, and a screen reader what is wrong', () => {
  const typed = vi.fn();
  const change = vi.fn();
  render(
    <>
      {wrap({
        model: { a: 1 },
        language: 'json',
        onTextChange: typed,
        onModelChange: change,
        describedBy: 'why',
        invalid: true,
        required: true,
      })}
      <span id="why">Not JSON</span>
    </>,
  );
  expect(input()).toBeInvalid();
  expect(input()).toBeRequired();
  expect(input()).toHaveAccessibleDescription('Not JSON');
  type('{"a":');
  expect(typed.mock.calls).toEqual([['{"a":']]);
  expect(change.mock.calls).toEqual([['{"a":']]);
});
