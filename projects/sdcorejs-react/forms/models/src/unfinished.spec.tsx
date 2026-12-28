import '@testing-library/jest-dom/vitest';
import { useState } from 'react';
import { act, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useSdForm, useSdFormControl, type SdForm } from '../index.js';
import {
  SdDate,
  SdDatetime,
  SdDateRange,
  SdInput,
  SdInputColor,
  SdTime,
  SdTimeRange,
  type SdInputProps,
  type SdTimeRangeModelValue,
} from '../../index.js';

const both = { from: null, to: null };
/** A field with an empty value, the box to write in and text that is no value yet. */
const fields = {
  SdDate: { draw: (form: SdForm) => <SdDate form={form} model={null} label="A" />, box: 'A', text: '12/' },
  SdDatetime: {
    draw: (form: SdForm) => <SdDatetime form={form} model={null} label="A" />,
    box: 'A',
    text: '12/05/2026 1',
  },
  SdDateRange: {
    draw: (form: SdForm) => <SdDateRange form={form} model={both} label="A" />,
    box: 'A: Từ',
    text: '12/',
  },
  SdTime: { draw: (form: SdForm) => <SdTime form={form} model={null} label="A" />, box: 'A', text: '99' },
  SdTimeRange: {
    draw: (form: SdForm) => <SdTimeRange form={form} model={both} label="A" />,
    box: 'A: Từ',
    text: '99',
  },
};

describe('text that is no value yet', () => {
  it.each(Object.entries(fields))('%s drops it when the form is reset', (_, { draw, box, text }) => {
    const form = renderHook(() => useSdForm()).result.current;
    render(draw(form));
    const input = screen.getByRole('textbox', { name: box });
    act(() => input.focus());
    fireEvent.change(input, { target: { value: text } });
    expect(input).toHaveValue(text);
    act(() => input.blur());
    expect(form.invalid).toBe(true);
    expect(screen.getByRole('alert')).toBeInTheDocument();
    act(() => form.reset());
    expect(input).toHaveValue('');
    expect(form.invalid).toBe(false);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it.each(Object.entries(fields))('%s says so only after the field', (_, { draw, box, text }) => {
    const form = renderHook(() => useSdForm()).result.current;
    render(draw(form));
    const input = screen.getByRole('textbox', { name: box });
    act(() => input.focus());
    fireEvent.change(input, { target: { value: text } });
    expect(screen.queryByRole('alert')).toBeNull();
    expect(input).not.toHaveAttribute('aria-invalid', 'true');
    act(() => input.blur());
    expect(form.invalid).toBe(true);
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(input).toHaveAttribute('aria-invalid', 'true');
  });

  it.each(Object.entries(fields))('%s says so after Enter', (_, { draw, box, text }) => {
    const form = renderHook(() => useSdForm()).result.current;
    render(draw(form));
    const input = screen.getByRole('textbox', { name: box });
    act(() => input.focus());
    fireEvent.change(input, { target: { value: text } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(input).toHaveFocus();
  });

  it('shows it when the form is submitted from the field', () => {
    const form = renderHook(() => useSdForm()).result.current;
    render(<SdTime form={form} model={null} label="A" />);
    fireEvent.change(screen.getByRole('textbox', { name: 'A' }), { target: { value: '0' } });
    act(() => form.markAllAsTouched());
    expect(screen.getByRole('alert')).toHaveTextContent('HH:mm');
  });

  it('waits for the other end of a time range', () => {
    function Shift() {
      const [model, set] = useState<SdTimeRangeModelValue>(both);
      return <SdTimeRange model={model} onModelChange={set} label="Ca" />;
    }
    render(<Shift />);
    const group = within(screen.getByRole('group', { name: 'Ca' }));
    const [from, to] = group.getAllByRole('textbox');
    act(() => from!.focus());
    fireEvent.change(from!, { target: { value: '08:00' } });
    act(() => to!.focus());
    expect(screen.queryByRole('alert')).toBeNull();
    act(() => to!.blur());
    // The reader of the form cannot turn on an option of the component.
    expect(screen.getByRole('alert')).toHaveTextContent('Vui lòng nhập đủ giờ bắt đầu và giờ kết thúc');
    fireEvent.change(to!, { target: { value: '17:00' } });
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it.each([
    ['a minimum length', <Text key="1" minlength={5} />, 'a', 'abcde'],
    ['a color', <Text key="2" color />, '#a', '#aabbcc'],
  ])('a text field with %s waits as well', (_, element, first, whole) => {
    render(element);
    const input = screen.getByRole('textbox', { name: 'A' });
    act(() => input.focus());
    fireEvent.change(input, { target: { value: first } });
    expect(screen.queryByRole('alert')).toBeNull();
    act(() => input.blur());
    expect(screen.getByRole('alert')).toBeInTheDocument();
    fireEvent.change(input, { target: { value: first + 'b' } });
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.keyUp(input, { key: 'Enter' });
    expect(screen.getByRole('alert')).toBeInTheDocument();
    fireEvent.change(input, { target: { value: whole } });
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('a text field says at once that a text is too long', () => {
    render(<Text maxlength={2} />);
    fireEvent.change(screen.getByRole('textbox', { name: 'A' }), { target: { value: 'abc' } });
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it('does not hold back a message of the application', async () => {
    const { result } = renderHook(() =>
      useSdFormControl<string>({ model: 'An', inlineError: 'Taken', unfinished: true }),
    );
    act(() => result.current.markAsDirty());
    expect(result.current.visibleErrorMessage).toBe('Taken');
    const validator = () => 'Taken';
    const custom = renderHook(() =>
      useSdFormControl<string>({ model: 'An', validator, unfinished: true }),
    ).result;
    act(() => custom.current.markAsDirty());
    await waitFor(() => expect(custom.current.visibleErrorMessage).toBe('Taken'));
  });

  it('says at once that a mask refused a character', () => {
    render(<Text mask="VN_PHONE" />);
    const input = screen.getByRole('textbox', { name: 'A' });
    fireEvent.change(input, { target: { value: '0901' } });
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.change(input, { target: { value: '0901x' } });
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it('belongs to the control: writing hides it, and marking as touched shows it', () => {
    const onReset = vi.fn();
    const { result } = renderHook(() =>
      useSdFormControl<string>({ model: null, validationError: 'No time', unfinished: true, onReset }),
    );
    act(() => result.current.markAsDirty());
    expect(result.current).toMatchObject({ invalid: true, errorMessage: 'No time' });
    expect(result.current.visibleErrorMessage).toBeUndefined();
    act(() => result.current.markAsTouched());
    expect(result.current.visibleErrorMessage).toBe('No time');
    act(() => result.current.markAsDirty());
    expect(result.current.visibleErrorMessage).toBeUndefined();
    act(() => result.current.reset());
    expect(onReset).toHaveBeenCalledOnce();
  });
});

function Text({
  color,
  ...props
}: { color?: boolean } & Pick<SdInputProps, 'minlength' | 'maxlength' | 'mask'>) {
  const [model, set] = useState<string | null>(null);
  const shared = { label: 'A', model, onModelChange: set };
  return color ? <SdInputColor {...shared} /> : <SdInput {...props} {...shared} />;
}
