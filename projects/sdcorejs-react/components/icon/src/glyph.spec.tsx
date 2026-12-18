import '@testing-library/jest-dom/vitest';
import { render } from '@testing-library/react';
import { expect, it } from 'vitest';
import { glyph } from './glyph.js';

const icon = (...args: Parameters<typeof glyph>) =>
  render(<>{glyph(...args)}</>).container.querySelector('.anticon');

it.each([
  ['close', 'close'],
  ['chevron_right', 'right'],
  ['chevron-right', 'right'],
  ['trash-2', 'delete'],
  ['no-such-icon', 'question'],
])('shows %s as %s', (name, label) => {
  expect(icon(name)).toHaveAttribute('aria-label', label);
});

it('keeps nodes and Material fonts, and renders nothing for an empty value', () => {
  expect(render(<>{glyph(<b>!</b>)}</>).container).toHaveTextContent('!');
  const { container } = render(<>{glyph('home', 'material-icons-outlined' as never)}</>);
  expect(container.querySelector('.material-icons-outlined')).toHaveTextContent('home');
  for (const empty of [null, undefined, '', false]) expect(glyph(empty)).toBeNull();
});
