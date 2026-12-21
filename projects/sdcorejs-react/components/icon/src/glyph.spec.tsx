import '@testing-library/jest-dom/vitest';
import { render } from '@testing-library/react';
import { expect, it } from 'vitest';
import { glyph } from './glyph.js';

const icon = (...args: Parameters<typeof glyph>) =>
  render(<>{glyph(...args)}</>).container.querySelector('.sd-glyph');

it.each([
  ['close', 'x'],
  ['chevron_right', 'chevron-right'],
  ['chevron-right', 'chevron-right'],
  ['delete', 'trash-2'],
  ['trash-2', 'trash-2'],
  ['filter_alt', 'list-filter'],
  ['home', 'house'],
  ['no-such-icon', 'unknown'],
])('shows %s as the Lucide icon %s', (name, lucide) => {
  const element = icon(name);
  expect(element).toHaveClass('anticon', 'sd-glyph--' + lucide);
  expect(element).toHaveAttribute('aria-hidden', 'true');
  expect(element?.querySelector('svg.lucide')).toHaveAttribute('width', '1em');
});

it('keeps nodes and Material fonts, and renders nothing for an empty value', () => {
  expect(render(<>{glyph(<b>!</b>)}</>).container).toHaveTextContent('!');
  const { container } = render(<>{glyph('home', 'material-icons-outlined' as never)}</>);
  expect(container.querySelector('.material-icons-outlined')).toHaveTextContent('home');
  expect(container.querySelector('svg')).toBeNull();
  for (const empty of [null, undefined, '', false]) expect(glyph(empty)).toBeNull();
});
