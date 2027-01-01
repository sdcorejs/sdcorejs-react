import type {} from '@testing-library/jest-dom/vitest';
import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SdInputNumber, type SdInputNumberProps } from '../index.js';

const box = () => screen.getByRole<HTMLInputElement>('textbox');
function setup(props: SdInputNumberProps) {
  const send = vi.fn<(value: number | null) => void>();
  function Editor() {
    const [model, write] = useState(props.model);
    return (
      <SdInputNumber
        label="Weight"
        {...props}
        model={model}
        onModelChange={(value) => {
          write(value);
          send(value);
        }}
      />
    );
  }
  render(<Editor />);
  return { user: userEvent.setup(), value: () => send.mock.lastCall?.[0], send };
}

describe.each(['1.234.567,89', '1,234,567.89'] as const)('typing in %s', (format) => {
  const decimal = format === '1.234.567,89' ? ',' : '.';
  const thousand = decimal === ',' ? '.' : ',';
  /** A number as this format shows it, from its text in code. */
  const shown = (text: string) => text.replace(/[.,]/g, (char) => (char === '.' ? decimal : thousand));

  it.each([
    ['49.5', 49.5, '49.5'],
    ['49,5', 49.5, '49.5'],
    ['-49.5', -49.5, '-49.5'],
    ['-49,5', -49.5, '-49.5'],
    ['.5', 0.5, '0.5'],
    [',5', 0.5, '0.5'],
    ['-.5', -0.5, '-0.5'],
    ['0.125', 0.125, '0.125'],
    ['0,125', 0.125, '0.125'],
    ['1234.5', 1234.5, '1,234.5'],
    ['1234,5', 1234.5, '1,234.5'],
    ['1.234,5', 1234.5, '1,234.5'],
    ['1,234.5', 1234.5, '1,234.5'],
    // Four digits after a separator are no group of thousands, so they are decimals, cut as with paste.
    ['3.1415', 3.141, '3.141'],
    ['3,1415', 3.141, '3.141'],
    ['1.234.567', 1234567, '1,234,567'],
    ['1,234,567', 1234567, '1,234,567'],
    ['12345678', 12345678, '12,345,678'],
  ])('reads %s as %d', async (text, number, display) => {
    const { user, value } = setup({ format });
    await user.click(box());
    await user.keyboard(text);
    expect(value()).toBe(number);
    expect(box()).toHaveValue(shown(display));
  });

  it('reads a separator before three digits as this format does, like paste', async () => {
    const { user, value } = setup({ format });
    await user.click(box());
    await user.keyboard(`1${thousand}234`);
    expect(value()).toBe(1234);
    await user.clear(box());
    await user.keyboard(`1${decimal}234`);
    expect(value()).toBe(1.234);
    expect(box()).toHaveValue(`1${decimal}234`);
  });

  it.each(['.', ','])('takes the decimal key of the numeric keypad (%s) as the decimal separator', (key) => {
    const { value } = setup({ format, model: 12 });
    expect(fireEvent.keyDown(box(), { key, code: 'NumpadDecimal' })).toBe(key === decimal);
    if (key !== decimal) {
      expect(box()).toHaveValue('12' + decimal);
      // A second one has no place.
      expect(fireEvent.keyDown(box(), { key, code: 'NumpadDecimal' })).toBe(false);
      expect(box()).toHaveValue('12' + decimal);
    }
    expect(value()).toBeUndefined();
  });

  it('puts a separator between two digits and keeps the caret behind it', async () => {
    const { user, value } = setup({ format });
    await user.click(box());
    await user.keyboard('495');
    box().setSelectionRange(2, 2);
    await user.keyboard(thousand);
    expect(value()).toBe(49.5);
    expect(box()).toHaveValue(`49${decimal}5`);
    expect(box().selectionStart).toBe(3);
  });

  it('starts over after a correction: what the field shows is what counts', async () => {
    const { user, value } = setup({ format });
    await user.click(box());
    await user.keyboard(`1${thousand}23`);
    expect(box()).toHaveValue(`1${decimal}23`);
    await user.keyboard('{Backspace}45');
    expect(value()).toBe(1.245);
  });

  it('starts over after the field lost the focus', async () => {
    const { user, value } = setup({ format });
    await user.click(box());
    await user.keyboard(`1${thousand}23`);
    await user.tab();
    await user.click(box());
    await user.keyboard('4');
    expect(value()).toBe(1.234);
  });

  it('replaces the selected text, also with the same digit', async () => {
    const { user, value } = setup({ format });
    await user.click(box());
    await user.keyboard('5');
    box().setSelectionRange(0, 1);
    await user.keyboard('55');
    expect(value()).toBe(55);
  });

  it('reads a separator that comes without a key, as Android keyboards send it', () => {
    const { value } = setup({ format, model: 49 });
    fireEvent.change(box(), { target: { value: '49' + thousand } });
    fireEvent.change(box(), { target: { value: box().value + '5' } });
    expect(value()).toBe(49.5);
    expect(box()).toHaveValue(`49${decimal}5`);
  });

  it('shows 0 when everything before the decimals is deleted', () => {
    const { value } = setup({ format, model: 7.25 });
    fireEvent.change(box(), { target: { value: decimal + '25' } });
    expect(value()).toBe(0.25);
    expect(box()).toHaveValue(`0${decimal}25`);
  });

  it('does not let a separator cut digits that are on screen', async () => {
    const { user, value } = setup({ format, model: 123456 });
    await user.click(box());
    box().setSelectionRange(1, 1);
    await user.keyboard(thousand);
    expect(value()).toBeUndefined();
    expect(box()).toHaveValue(`123${thousand}456`);
  });

  it('changes nothing in a read-only field', () => {
    const { value } = setup({ format, model: 495, readonly: true });
    fireEvent.keyDown(box(), { key: ',', code: 'NumpadDecimal' });
    fireEvent.keyDown(box(), { key: '.', code: 'NumpadDecimal' });
    expect(value()).toBeUndefined();
    expect(box()).toHaveValue('495');
  });

  it.each([
    ['49.5', 49],
    ['49,5', 49],
    [`1${thousand}234`, 1234],
    [`1${decimal}234`, 1],
    ['1.234.567', 1234567],
  ])('drops the decimals of %s with precision 0, like paste', async (text, number) => {
    const { user, value } = setup({ format, precision: 0 });
    await user.click(box());
    await user.keyboard(text);
    expect(value()).toBe(number);
  });

  it.each(['0.125', '0,125'])('pastes %s as 0.125: no group of thousands starts with 0', async (text) => {
    const { user, value } = setup({ format });
    await user.click(box());
    await user.paste(text);
    expect(value()).toBe(0.125);
    expect(box()).toHaveValue(`0${decimal}125`);
  });
});

it('keeps a decimal separator that an input method writes alone', () => {
  const { value } = setup({ format: '1.234.567,89', model: 12 });
  fireEvent.compositionStart(box());
  fireEvent.change(box(), { target: { value: '12.' } });
  fireEvent.compositionEnd(box(), { data: '.' });
  expect(box()).toHaveValue('12,');
  fireEvent.change(box(), { target: { value: '12,5' } });
  expect(value()).toBe(12.5);
});
