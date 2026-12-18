import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { SdView } from '../index.js';

it.each([
  ['Hà Nội', 'Hà Nội'],
  [0, '0'],
  [false, 'false'],
  [null, '--'],
  ['', '--'],
  [NaN, '--'],
  [[], '--'],
  [['A', null, 'B'], 'A, --, B'],
])('shows %j as %s', (display, text) => {
  render(<SdView label="City" display={display} />);
  expect(screen.getByText('City')).toBeVisible();
  expect(screen.getByText(text)).toHaveClass('sd-view__value');
});

it('links safe addresses only', () => {
  const { rerender } = render(<SdView display="Open" hyperlink="https://example.com/a" />);
  expect(screen.getByRole('link', { name: 'Open' })).toHaveAttribute('href', 'https://example.com/a');
  rerender(<SdView display="Open" hyperlink="javascript:alert(1)" />);
  expect(screen.queryByRole('link')).toBeNull();
  expect(screen.getByText('Open')).toBeVisible();
});

it('passes the whole selection to custom content', () => {
  render(
    <SdView
      display="An"
      value={1}
      selectedItems={[{ name: 'An' }, { name: 'Bình' }]}
      renderLabel={() => <b>Owner</b>}
      renderValue={({ value, display, selectedItem, selectedItems }) => (
        <i>{[value, display, selectedItem?.name, selectedItems?.length].join('|')}</i>
      )}
    />,
  );
  expect(screen.getByText('Owner')).toBeVisible();
  expect(screen.getByText('1|An|An|2')).toBeVisible();
  expect(document.querySelector('.sd-view__value')).toBeNull();
});
