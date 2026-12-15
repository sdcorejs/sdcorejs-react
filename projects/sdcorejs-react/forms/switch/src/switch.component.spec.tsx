import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi } from 'vitest';
import { act, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SdCoreProvider } from '../../../core/index.js';
import { useSdForm } from '../../models/index.js';
import { createRef, useState } from 'react';
import { SdSwitch, type SdSwitchRef } from '../index.js';

describe('SdSwitch', () => {
  it('distinguishes omitted, false and missing models and keeps hidden errors invalid', () => {
    const { result } = renderHook(() => useSdForm());
    const form = result.current;
    const ref = createRef<SdSwitchRef>();
    const change = vi.fn();
    const props = { form, name: 'alerts', ref, label: 'Alerts', required: true, onSdChange: change };
    const { rerender, unmount } = render(<SdSwitch {...props} />);
    expect(form.value).toEqual({ alerts: false });
    expect(form.valid).toBe(true);
    rerender(<SdSwitch {...props} model={undefined} />);
    expect(form.invalid).toBe(true);
    expect(screen.queryByRole('alert')).toBeNull();
    act(() => form.markAllAsTouched());
    expect(screen.getByRole('switch')).toHaveAccessibleDescription(screen.getByRole('alert').textContent);
    rerender(<SdSwitch {...props} model={null} hideInlineError />);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(ref.current?.visibleErrorMessage).toBeUndefined();
    expect(ref.current?.errorMessage).toBeTruthy();
    expect(form.invalid).toBe(true);
    rerender(<SdSwitch {...props} model={false} size="lg" color={null} />);
    expect(form.valid).toBe(true);
    expect(change).not.toHaveBeenCalled();
    unmount();
    expect(form.get('alerts')).toBeUndefined();
  });

  it('emits once per label or keyboard toggle and submits the actual boolean', async () => {
    const user = userEvent.setup();
    const log: unknown[] = [];
    function Field() {
      const [value, setValue] = useState<boolean | null | undefined>(false);
      return (
        <SdSwitch
          label="Updates"
          model={value}
          autoId="updates"
          size="sm"
          viewed="inline"
          onModelChange={(next) => {
            log.push(['model', next]);
            setValue(next);
          }}
          onSdChange={(next) => log.push(['sd', next])}
        />
      );
    }
    render(<Field />);
    const control = screen.getByRole('switch', { name: 'Updates' });
    await user.tab();
    await user.keyboard(' ');
    expect(control).toBeChecked();
    expect(control).toHaveAttribute('data-value', 'true');
    await user.click(screen.getByText('Updates'));
    expect(log).toEqual([
      ['model', true],
      ['sd', true],
      ['model', false],
      ['sd', false],
    ]);
  });

  it('keeps disabled inline switches static and localized', () => {
    render(
      <SdCoreProvider configuration={{ language: 'en' }}>
        <SdSwitch viewed="inline" disabled model />
        <SdSwitch viewed model={false} />
        <SdSwitch disabled label="Blocked" />
      </SdCoreProvider>,
    );
    expect(screen.getByRole('switch')).toBeDisabled();
    expect(screen.getByText('On')).toBeInTheDocument();
    expect(screen.getByText('Off')).toBeInTheDocument();
  });
});
