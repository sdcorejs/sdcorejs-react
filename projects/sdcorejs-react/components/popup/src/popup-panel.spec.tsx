import '@testing-library/jest-dom/vitest';
import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { PopupPanel } from './popup-panel.js';

function Example({ close }: { close: (returnFocus?: boolean) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div>
        <button className="anchor" onClick={() => setOpen(true)}>
          Open
        </button>
        {open && (
          <PopupPanel
            id="panel"
            className="example"
            label="Options"
            anchor=".anchor"
            close={(returnFocus) => {
              close(returnFocus);
              setOpen(false);
            }}
          >
            <button>First</button>
            <button disabled>Locked</button>
            <input aria-label="Name" />
            <button tabIndex={-1}>Skipped</button>
          </PopupPanel>
        )}
      </div>
      <button>Outside</button>
    </>
  );
}
it('focuses its first field, keeps Tab inside and tells Escape from an outside click', async () => {
  const user = userEvent.setup();
  const close = vi.fn();
  render(<Example close={close} />);
  await user.click(screen.getByText('Open'));
  expect(screen.getByRole('dialog', { name: 'Options' })).toHaveClass('sd-popup', 'example');
  expect(screen.getByLabelText('Name')).toHaveFocus();
  await user.tab();
  expect(screen.getByText('First')).toHaveFocus();
  await user.tab({ shift: true });
  expect(screen.getByLabelText('Name')).toHaveFocus();
  await user.keyboard('{Escape}');
  expect(close).toHaveBeenLastCalledWith(true);
  expect(screen.queryByRole('dialog')).toBeNull();
  await user.click(screen.getByText('Open'));
  // The anchor belongs to the field, so it decides for itself what a click does.
  await user.click(screen.getByText('Open'));
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  await user.click(screen.getByText('Outside'));
  expect(close).toHaveBeenLastCalledWith(undefined);
  expect(screen.queryByRole('dialog')).toBeNull();
});
