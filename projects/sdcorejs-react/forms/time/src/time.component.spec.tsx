import type {} from '@testing-library/jest-dom/vitest';
import { createRef, useState } from 'react';
import { act, createEvent, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import { SdTime, type SdTimeModelValue, type SdTimeRef } from '../index.js';

describe('SdTime', () => {
  it('retains a bad draft and publishes only complete normalized changes in order', () => {
    const events: string[] = [];
    const ref = createRef<SdTimeRef>();
    function Example() {
      const [value, update] = useState<SdTimeModelValue>(null);
      return (
        <SdTime
          ref={ref}
          label="Hour"
          model={value}
          clearable
          min="08:02"
          step="15"
          onModelChange={(v) => {
            events.push('model ' + v);
            update(v);
          }}
          onSdChange={(v) => events.push('change ' + v)}
        />
      );
    }
    render(<Example />);
    const box = screen.getByRole('textbox', { name: 'Hour' });
    fireEvent.change(box, { target: { value: '8:0' } });
    expect(box).toHaveValue('8:0');
    expect(ref.current?.formControl.invalid).toBe(true);
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.blur(box);
    expect(screen.getByRole('alert')).toHaveTextContent('HH:mm');
    expect(events).toEqual([]);
    fireEvent.change(box, { target: { value: '8:02' } });
    expect(box).toHaveValue('08:02');
    expect(ref.current?.formControl.invalid).toBe(false);
    fireEvent.keyDown(box, { key: 'ArrowDown' });
    fireEvent.keyDown(box, { key: 'ArrowUp' });
    expect(box).toHaveValue('08:17');
    fireEvent.click(screen.getByRole('button', { name: 'Xóa giờ' }));
    expect(box).toHaveValue('');
    expect(box).toHaveFocus();
    expect(events).toEqual([
      'model 08:02',
      'change 08:02',
      'model 08:17',
      'change 08:17',
      'model null',
      'change null',
    ]);
  });
  it('completes digits typed without a colon', () => {
    const [change, blur] = [vi.fn(), vi.fn()];
    function Example() {
      const [value, update] = useState<string | null | undefined>(null);
      const receive = (next: string | null | undefined) => {
        change(next);
        update(next);
      };
      return <SdTime label="Hour" model={value} onModelChange={receive} onSdBlur={blur} />;
    }
    render(<Example />);
    const box = screen.getByRole('textbox');
    const type = (value: string, init: InputEventInit = { inputType: 'insertText' }) => {
      const event = createEvent.input(box, { target: { value } });
      for (const [key, detail] of Object.entries(init)) Object.defineProperty(event, key, { value: detail });
      fireEvent(box, event);
    };
    type('930');
    expect(box).toHaveValue('930');
    type('0905');
    expect(box).toHaveValue('09:05');
    // Without this, Backspace could never remove the colon.
    type('0905', { inputType: 'deleteContentBackward' });
    expect(box).toHaveValue('0905');
    type('0906', { inputType: 'insertCompositionText', isComposing: true });
    expect(box).toHaveValue('0906');
    type('930');
    fireEvent.keyDown(box, { key: 'Enter', keyCode: 229 });
    expect(box).toHaveValue('930');
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(box).toHaveValue('09:30');
    type('7');
    fireEvent.blur(box);
    expect(box).toHaveValue('07:00');
    expect(blur).toHaveBeenLastCalledWith('07:00');
    type('99');
    fireEvent.blur(box);
    expect(box).toHaveValue('99');
    expect(change.mock.calls).toEqual([['09:05'], ['09:30'], ['07:00']]);
  });
  it('handles constraint failures and replaces a stale draft on external changes', () => {
    const send = vi.fn();
    const props = { onModelChange: send, step: 15, required: true };
    const { rerender } = render(<SdTime {...props} model="08:01" />);
    const box = screen.getByRole('textbox');
    fireEvent.blur(box);
    expect(screen.getByRole('alert')).toHaveTextContent('15');
    fireEvent.change(box, { target: { value: 'abc' } });
    rerender(<SdTime {...props} model="11:00" />);
    expect(box).toHaveValue('11:00');
    rerender(<SdTime {...props} model="08:01" />);
    expect(box).toHaveValue('08:01');
    rerender(<SdTime {...props} model={null} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Vui lòng nhập giờ');
    expect(send).not.toHaveBeenCalled();
  });
  it('blocks mutations in readonly and static modes and rejects an unsafe link', () => {
    const ref = createRef<SdTimeRef>();
    const send = vi.fn();
    const props = { ref, onModelChange: send, model: '08:00' };
    const { rerender } = render(<SdTime {...props} readonly />);
    const box = screen.getByRole('textbox');
    fireEvent.keyDown(box, { key: 'ArrowUp' });
    act(() => {
      ref.current?.clear();
      ref.current?.open();
    });
    expect(screen.queryByRole('dialog')).toBeNull();
    rerender(<SdTime {...props} viewed hyperlink="javascript:0" />);
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.getByText('08:00')).toBeVisible();
    expect(send).not.toHaveBeenCalled();
  });
});
describe('time panel', () => {
  function setup() {
    const user = userEvent.setup();
    const send = vi.fn();
    function Example() {
      const [value, update] = useState<SdTimeModelValue>('08:30');
      return (
        <SdTime
          label="Start"
          model={value}
          min="08:15"
          max="10:30"
          step="15"
          onModelChange={(next) => {
            update(next);
            send(next);
          }}
        />
      );
    }
    render(
      <SdCoreProvider configuration={{ language: 'en' }}>
        <Example />
      </SdCoreProvider>,
    );
    const box = screen.getByRole('textbox', { name: 'Start' });
    const open = () => fireEvent.keyDown(box, { key: 'ArrowDown', altKey: true });
    const options = (index: number) =>
      within(screen.getAllByRole('listbox')[index]!)
        .getAllByRole('option')
        .map((option) => option.textContent);
    return { user, send, box, open, options };
  }
  it('lists only allowed times and applies a clicked minute once', async () => {
    const { user, send, box, open, options } = setup();
    open();
    expect(options(0)).toEqual(['08', '09', '10']);
    expect(options(1)).toEqual(['15', '30', '45']);
    await user.click(screen.getByRole('option', { name: '10' }));
    expect(options(1)).toEqual(['00', '15', '30']);
    expect(send).not.toHaveBeenCalled();
    await user.click(screen.getByRole('option', { name: '15' }));
    expect(send).toHaveBeenCalledExactlyOnceWith('10:15');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(box).toHaveFocus();
  });
  it('moves with the arrow keys, cancels on Escape and confirms on Enter', async () => {
    const { user, send, box, open } = setup();
    open();
    await user.keyboard('{ArrowDown}{Escape}');
    expect(send).not.toHaveBeenCalled();
    expect(box).toHaveValue('08:30');
    expect(box).toHaveFocus();
    open();
    expect(screen.getAllByRole('listbox')[0]).toHaveFocus();
    await user.keyboard('{ArrowDown}{ArrowRight}{End}{Enter}');
    expect(send).toHaveBeenCalledExactlyOnceWith('09:45');
  });
});
