import type {} from '@testing-library/jest-dom/vitest';
import { createRef } from 'react';
import { act, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { SdRadio, type SdRadioRef } from '../index.js';
import { useSdForm } from '../../models/index.js';

const items = [
  { key: 0, title: 'Mail' },
  { key: false, title: 'Off' },
  { key: 'x', title: 'Chat' },
] as const;
const fields = {
  items,
  valueField: 'key',
  displayField: 'title',
  name: 'method',
  autoId: 'choice',
  label: 'Notifications',
};
const group = () => screen.getByRole('radiogroup');

it.each([
  [true, true],
  [false, false],
  ['', true],
  ['true', true],
  ['false', false],
  [null, false],
  [undefined, false],
] as const)('coerces %s for registration, the DOM and inline editing', (flag, enabled) => {
  const form = renderHook(() => useSdForm()).result.current;
  const ref = createRef<SdRadioRef<(typeof items)[number]>>();
  const props = { ...fields, ref, form };
  const view = render(<SdRadio {...props} required={flag} model={null} />);
  expect(group()).toHaveAttribute('aria-required', String(enabled));
  expect(group()).toHaveAttribute('data-required', String(enabled));
  expect(form.invalid).toBe(enabled);
  view.rerender(<SdRadio {...props} disabled={flag} model={false} required="" />);
  expect(group()).toHaveAttribute('data-disabled', String(enabled));
  expect(group()).toHaveAttribute('data-empty', 'false');
  expect(form.value).toEqual(enabled ? {} : { method: false });
  expect(form.valid).toBe(true);
  expect(ref.current?.formControl).toMatchObject({ disabled: enabled, required: true });
  view.rerender(<SdRadio {...props} disabled={flag} viewed="inline" model={0} />);
  expect(ref.current?.isViewed).toBe(enabled);
  expect(screen.queryByRole('radiogroup') === null).toBe(enabled);
  expect(screen.getByText('Mail')).toBeVisible();
});

it('links stable group, label, error and automation IDs while prioritizing required', () => {
  const ref = createRef<SdRadioRef<(typeof items)[number]>>();
  const props = { ...fields, ref, required: true, inlineError: 'Rejected' };
  const view = render(<SdRadio {...props} />);
  const id = group().id;
  expect(ref.current).toMatchObject({
    id,
    autoId: 'forms-radio-choice',
    labelId: id + '-label',
    errorId: id + '-error',
    isViewed: false,
    visibleError: undefined,
  });
  expect(group()).toHaveAttribute('aria-labelledby', id + '-label');
  expect(group()).toHaveAttribute('aria-invalid', 'false');
  act(() => ref.current?.formControl.markAsDirty());
  expect(group()).toHaveAttribute('aria-invalid', 'true');
  expect(group()).not.toHaveAttribute('aria-describedby');
  act(() => ref.current?.formControl.markAsTouched());
  expect(ref.current?.visibleError).toBe('required');
  expect(group()).toHaveAttribute('aria-describedby', id + '-error');
  expect(screen.getByRole('alert').id).toBe(id + '-error');
  view.rerender(<SdRadio {...props} model={0} autoId="" label={null} placeholder="Pick" />);
  expect(group()).toHaveAccessibleName('Pick');
  expect(group()).not.toHaveAttribute('data-autoid');
  expect(group()).toHaveAccessibleDescription('Rejected');
  expect(ref.current).toMatchObject({ id, autoId: undefined, visibleError: 'inlineError' });
  view.rerender(<SdRadio {...props} model={false} disabled />);
  expect(group()).not.toHaveAttribute('aria-describedby');
  expect(screen.queryByRole('alert')).toBeNull();
  expect(ref.current?.visibleError).toBeUndefined();
});

it('does not touch the group on arrow navigation or emit changes for replacement data', async () => {
  const user = userEvent.setup();
  const form = renderHook(() => useSdForm()).result.current;
  const change = vi.fn(),
    select = vi.fn();
  const props = { ...fields, form, onSdChange: change, onSdSelection: select };
  const view = render(
    <>
      <SdRadio {...props} model={0} />
      <button>Next</button>
    </>,
  );
  await user.tab();
  await user.keyboard('{ArrowRight}');
  expect(change).toHaveBeenCalledExactlyOnceWith(false);
  expect(select).toHaveBeenCalledExactlyOnceWith({ value: false, item: items[1] });
  expect(form.get('method')).toMatchObject({ dirty: true, touched: false });
  await user.tab();
  expect(form.get('method')?.touched).toBe(true);
  view.rerender(<SdRadio {...props} model={false} items={[{ key: false, title: 'Updated' }]} viewed />);
  expect(screen.getByText('Updated')).toBeVisible();
  expect(form.value).toEqual({ method: false });
  expect(change).toHaveBeenCalledOnce();
  expect(select).toHaveBeenCalledOnce();
});

it('updates the cached label as soon as the parent commits the next choice with the same item array', () => {
  const ref = createRef<SdRadioRef<(typeof items)[number]>>();
  const change = vi.fn();
  const props = { ...fields, ref, onSdChange: change };
  const view = render(<SdRadio {...props} model={0} />);
  expect(ref.current?.viewedText).toBe('Mail');
  view.rerender(<SdRadio {...props} model={false} />);
  expect(ref.current?.viewedText).toBe('Off');
  expect(group()).toHaveAttribute('data-value', 'false');
  view.rerender(<SdRadio {...props} model={false} viewed="inline" disabled="" />);
  expect(screen.getByText('Off')).toBeVisible();
  expect(ref.current?.normalizedItems).toBe(items);
  expect(change).not.toHaveBeenCalled();
});
