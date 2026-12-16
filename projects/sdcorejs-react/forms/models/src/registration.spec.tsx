import { StrictMode, useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { SdCheckbox, SdInput, SdRadio, SdSwitch, useSdForm, type SdRadioValue } from '../../index.js';

it('submits a single consistent registry and resets touch and controlled values under StrictMode', async () => {
  const submit = vi.fn(),
    event = vi.fn();
  function Account() {
    const form = useSdForm();
    const [name, rename] = useState<string | null>(null);
    const [receive, toggle] = useState(false);
    const [channel, choose] = useState<SdRadioValue>(0);
    return (
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          form.markAllAsTouched();
          if (form.valid) submit(form.value);
        }}
      >
        <SdInput form={form} name="name" label="Name" model={name} onModelChange={rename} required />
        <SdCheckbox
          form={form}
          name="receive"
          label="Subscribe"
          model={receive}
          onModelChange={(v) => {
            event(v);
            toggle(Boolean(v));
          }}
        />
        <SdRadio
          form={form}
          name="channel"
          label="Channel"
          disabled={!receive}
          items={[
            { id: 0, text: 'Mail' },
            { id: 1, text: 'SMS' },
          ]}
          valueField="id"
          displayField="text"
          model={channel}
          onModelChange={choose}
        />
        <SdSwitch form={form} name="active" label="Active" model={false} />
        <button>Submit</button>
        <button
          type="button"
          onClick={() => {
            rename(null);
            toggle(false);
            choose(0);
            form.reset();
          }}
        >
          Reset
        </button>
      </form>
    );
  }
  const user = userEvent.setup();
  render(
    <StrictMode>
      <Account />
    </StrictMode>,
  );
  const send = screen.getByRole('button', { name: 'Submit' });
  await user.click(send);
  expect(submit).not.toHaveBeenCalled();
  expect(screen.getByRole('alert')).toBeVisible();
  await user.type(screen.getByRole('textbox'), 'Kim');
  await user.click(send);
  expect(submit).toHaveBeenLastCalledWith({ name: 'Kim', receive: false, active: false });
  await user.click(screen.getByRole('checkbox'));
  await user.click(send);
  expect(event).toHaveBeenCalledExactlyOnceWith(true);
  expect(submit).toHaveBeenLastCalledWith({ name: 'Kim', receive: true, channel: 0, active: false });
  await user.click(screen.getByRole('radio', { name: 'SMS' }));
  await user.click(send);
  expect(submit).toHaveBeenLastCalledWith({ name: 'Kim', receive: true, channel: 1, active: false });
  await user.click(screen.getByRole('button', { name: 'Reset' }));
  expect(screen.getByRole('textbox')).toHaveValue('');
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.getByRole('checkbox')).not.toBeChecked();
});

it('inherits the form appearance unless the field overrides it and keeps top labels independent', () => {
  function Demo({ fill, override }: { fill: boolean; override?: 'fill' | 'outline' }) {
    const form = useSdForm({ appearance: fill ? 'fill' : undefined });
    return (
      <SdInput
        label="Street"
        name="street"
        form={form}
        appearance={override}
        labelPlacement={override ? 'top' : undefined}
        helperText="House and street"
        model=""
      />
    );
  }
  const view = render(<Demo fill />);
  const field = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Street' });
  const variant = () => field().closest('.sd-input__control');
  expect(variant()?.classList.contains('ant-input-filled')).toBe(true);
  expect(field().placeholder).toBe('Street');
  view.rerender(<Demo fill override="outline" />);
  expect(variant()?.classList.contains('ant-input-outlined')).toBe(true);
  expect(field().placeholder).toBe('');
  expect(field().labels?.[0]?.htmlFor).toBe(field().id);
  expect(field().getAttribute('aria-describedby')).toBe(screen.getByText('House and street').id);
  view.rerender(<Demo fill={false} override="fill" />);
  expect(variant()?.classList.contains('ant-input-filled')).toBe(true);
  view.rerender(<Demo fill={false} />);
  expect(variant()?.classList.contains('ant-input-outlined')).toBe(true);
});
