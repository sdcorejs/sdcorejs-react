import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { SdCheckbox } from '../../checkbox/index.js';
import { SdRadio } from '../../radio/index.js';
import { SdSwitch } from '../../switch/index.js';

const items = [
  { id: 1, text: 'One' },
  { id: 2, text: 'Two' },
];
const fields = {
  radio: ['Two', <SdRadio key="r" required items={items} valueField="id" displayField="text" />],
  checkbox: ['Agree', <SdCheckbox key="c" inlineError="Required" label="Agree" />],
  switch: ['Active', <SdSwitch key="s" required model={null} label="Active" />],
} as const;

// An error that appears between press and release moves the label away from the pointer.
it.each(Object.entries(fields))(
  '%s shows no error while its own label is pressed',
  async (_, [text, field]) => {
    const user = userEvent.setup();
    render(
      <>
        {field}
        <button>Next</button>
      </>,
    );
    await user.tab();
    const focused = document.activeElement;
    await user.pointer({ keys: '[MouseLeft>]', target: screen.getByText(text) });
    expect(focused).toHaveFocus();
    expect(screen.queryByRole('alert')).toBeNull();
    await user.pointer({ keys: '[/MouseLeft]' });
    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByRole('alert')).toBeVisible();
  },
);
