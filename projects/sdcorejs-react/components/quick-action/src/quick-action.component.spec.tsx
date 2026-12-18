import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { SdQuickAction } from '../index.js';

it('stays mounted but out of reach until it opens', () => {
  const view = (opened: boolean) => (
    <SdQuickAction
      opened={opened}
      contained
      aria-label="Selection"
      message="3 selected"
      action={<button>Delete</button>}
    />
  );
  const { rerender } = render(view(false));
  const bar = screen.getByRole('group', { name: 'Selection', hidden: true });
  expect(bar).toHaveAttribute('inert');
  rerender(view(true));
  expect(bar).not.toHaveAttribute('inert');
  expect(bar).toHaveAttribute('data-contained', 'true');
  expect(screen.getByRole('status')).toHaveTextContent('3 selected');
  expect(screen.getByRole('button', { name: 'Delete' })).toBeVisible();
});
