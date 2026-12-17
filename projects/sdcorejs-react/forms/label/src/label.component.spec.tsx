import type {} from '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import { SdLabel } from '../index.js';
import { SdInput } from '../../input/index.js';
import { SdTextarea } from '../../textarea/index.js';
import { SdInputNumber } from '../../input-number/index.js';
import { SdSelect } from '../../select/index.js';

describe('SdLabel', () => {
  it.each([undefined, null, ''])('suppresses all content without label text (%s)', (label) => {
    const { container } = render(<SdLabel label={label} description="Note" helperText="Help" required />);
    expect(container).toBeEmptyDOMElement();
  });
  it.each([true, '', false, null, undefined] as const)(
    'coerces required and preserves the standalone mark for %s',
    (required) => {
      const { container } = render(
        <SdLabel label="Name" description="Full name" required={required} for="" labelId="" />,
      );
      expect(container.querySelector('label,[id]')).toBeNull();
      expect(screen.getByText('Full name')).toBeVisible();
      expect(screen.queryByRole('button')).toBeNull();
      expect(screen.queryByText('*') !== null).toBe(required === '' || !!required);
    },
  );
  it('focuses the target via native markup with the mark excluded from its name', async () => {
    const user = userEvent.setup();
    render(
      <>
        <SdLabel label="Email" labelId="email-label" for="email" required />
        <input id="email" required />
      </>,
    );
    const input = screen.getByRole('textbox', { name: 'Email' });
    const star = screen.getByText('*');
    expect(star).toHaveAttribute('aria-hidden', 'true');
    expect(star.closest('label')).toHaveAttribute('id', 'email-label');
    await user.click(star);
    expect(input).toHaveFocus();
  });
  it('supports a non-native target and preserves a plain text description', () => {
    render(
      <>
        <SdLabel label="City" labelId="city" required description="<b>Place</b>" />
        <button type="button" aria-labelledby="city" />
      </>,
    );
    expect(screen.getByRole('button', { name: 'City' })).toBeVisible();
    expect(screen.getByText('*').parentElement).toHaveAttribute('id', 'city');
    expect(screen.getByText('<b>Place</b>')).toBeVisible();
  });
  it('names the keyboard help button in the provider language', async () => {
    const user = userEvent.setup();
    render(
      <SdCoreProvider configuration={{ language: 'en' }}>
        <SdLabel label="Contact" helperText="Business email" />
      </SdCoreProvider>,
    );
    await user.tab();
    expect(screen.getByRole('button', { name: 'Information · Contact' })).toHaveFocus();
    const help = await screen.findByRole('tooltip');
    expect(help).toHaveTextContent('Business email');
    // The help stays in the region of its field, outside boxes that could clip it.
    const label = screen.getByRole('button').closest('.sd-label');
    expect(label).not.toContainElement(help);
    expect(label?.closest('.sd-core')).toContainElement(help);
  });
  it.each([undefined, 'top', 'float'] as const)(
    'keeps one separate label per control for placement %s',
    async (labelPlacement) => {
      const user = userEvent.setup();
      const props = { required: true, labelPlacement, floatLabel: 'always', helperText: 'Help' } as const;
      const { container } = render(
        <>
          <SdInput {...props} label="Name" />
          <SdTextarea {...props} label="Note" />
          <SdInputNumber {...props} label="Price" />
          <SdSelect
            {...props}
            label="City"
            items={[{ id: 1, name: 'Huế' }]}
            valueField="id"
            displayField="name"
          />
        </>,
      );
      expect(container.querySelectorAll('.sd-label--field label')).toHaveLength(4);
      expect(container.querySelector('[data-floating],[data-raised]')).toBeNull();
      for (const label of ['Name', 'Note', 'Price', 'City']) {
        const input = screen.getByRole(label === 'City' ? 'combobox' : 'textbox', { name: label });
        expect(input).toHaveAccessibleDescription('Help');
        expect(input).not.toHaveAttribute('placeholder', label);
        await user.click(screen.getByText(label));
        expect(input).toHaveFocus();
      }
      expect(screen.getByRole('combobox')).toHaveAttribute('aria-labelledby');
    },
  );
});
