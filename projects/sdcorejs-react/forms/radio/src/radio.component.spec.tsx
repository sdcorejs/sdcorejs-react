import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi } from 'vitest';
import { act, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SdCoreProvider } from '../../../core/index.js';
import { useSdForm } from '../../models/index.js';
import { createRef, useState } from 'react';
import { SdRadio, type SdRadioRef, type SdRadioValue } from '../index.js';

const items = [
  { id: 0, text: 'Zero' },
  { id: false, text: 'Off' },
  { id: 1, text: 'One' },
  { id: '1', text: 'String one' },
] as const;
const props = { items, valueField: 'id', displayField: 'text' };

describe('SdRadio', () => {
  it('keeps exact keys when editing but finds the first string match for selection payloads', async () => {
    const user = userEvent.setup();
    const events: unknown[] = [];
    function Field() {
      const [value, setValue] = useState<SdRadioValue>(0);
      return (
        <SdRadio
          {...props}
          label={<strong>Count</strong>}
          model={value}
          suffix={<em>Hint</em>}
          onModelChange={(v) => {
            events.push(['model', v]);
            setValue(v);
          }}
          onSdChange={(v) => events.push(['sd', v])}
          onSdSelection={(event) => events.push(event)}
        />
      );
    }
    render(<Field />);
    expect(screen.getByRole('radiogroup', { name: 'Count' })).toHaveAttribute('data-empty', 'false');
    expect(screen.getByText('Hint')).toBeInTheDocument();
    await user.tab();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('radio', { name: 'Off' })).toBeChecked();
    await user.click(screen.getByRole('radio', { name: 'String one' }));
    expect(screen.getByRole('radio', { name: 'String one' })).toBeChecked();
    expect(events).toEqual([
      ['model', false],
      ['sd', false],
      { value: false, item: items[1] },
      ['model', '1'],
      ['sd', '1'],
      { value: '1', item: items[2] },
    ]);
  });

  it('links required before inline error, silently revalidates and releases registration', () => {
    const { result } = renderHook(() => useSdForm());
    const form = result.current;
    const change = vi.fn();
    const ref = createRef<SdRadioRef<(typeof items)[number]>>();
    const field = (model: SdRadioValue) => (
      <SdCoreProvider configuration={{ language: 'en' }}>
        <SdRadio
          {...props}
          model={model}
          ref={ref}
          form={form}
          name="choice"
          placeholder="Choose"
          autoId="choice"
          display="column"
          required
          inlineError="Rejected"
          onSdChange={change}
        />
      </SdCoreProvider>
    );
    const { rerender, unmount } = render(field(null));
    const group = screen.getByRole('radiogroup', { name: 'Choose' });
    expect(group).toHaveAttribute('data-autoid', 'forms-radio-choice');
    expect(group).toHaveAttribute('aria-invalid', 'false');
    act(() => form.markAllAsTouched());
    expect(group).toHaveAccessibleDescription('Please enter information');
    rerender(field(0));
    expect(group).toHaveAccessibleDescription('Rejected');
    act(() => ref.current?.reValidate());
    expect(change).not.toHaveBeenCalled();
    act(() => form.reset());
    expect(screen.queryByRole('alert')).toBeNull();
    unmount();
    expect(form.get('choice')).toBeUndefined();
  });

  it('renders string-matched static links and safely falls back for unknown values and unsupported links', () => {
    const { rerender } = render(
      <SdRadio {...props} model="1" viewed="inline" disabled hyperlink="https://example.com/path" />,
    );
    expect(screen.getByRole('link', { name: 'One' })).toHaveAttribute('rel', 'noopener noreferrer');
    rerender(<SdRadio {...props} viewed model={99} placeholder="Missing" hyperlink="javascript:void(0)" />);
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.getByText('Missing')).toBeInTheDocument();
    rerender(<SdRadio {...props} items={null} disabled />);
    expect(screen.queryAllByRole('radio')).toHaveLength(0);
  });
});
