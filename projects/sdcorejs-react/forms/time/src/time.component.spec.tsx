import type {} from '@testing-library/jest-dom/vitest';
import { createRef, useState } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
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
