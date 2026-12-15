import type {} from '@testing-library/jest-dom/vitest';
import { createRef, useState } from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import { SdTextarea, type SdTextareaRef } from '../index.js';

describe('SdTextarea', () => {
  it('keeps input beyond the counter limit, then trims once on blur', () => {
    const events: string[] = [];
    const ref = createRef<SdTextareaRef>();
    function Example() {
      const [text, setText] = useState('');
      return (
        <SdTextarea
          ref={ref}
          label="Notes"
          model={text}
          maxlength="3"
          onModelChange={(value) => {
            setText(value);
            events.push(value);
          }}
          onSdChange={(value) => events.push('sd ' + value)}
        />
      );
    }
    render(<Example />);
    const editor = screen.getByRole('textbox', { name: 'Notes' });
    expect(editor).toHaveAttribute('rows', '5');
    fireEvent.change(editor, { target: { value: ' a\nb ' } });
    expect(ref.current?.getCurrentLength()).toBe(5);
    expect(ref.current?.isMaxlengthExceeded()).toBe(true);
    fireEvent.blur(editor);
    expect(events).toEqual([' a\nb ', 'sd  a\nb ', 'a\nb', 'sd a\nb']);
    expect(ref.current?.formControl.dirty).toBe(true);
    expect(ref.current?.formControl.touched).toBe(true);
    act(() => ref.current?.formControl.reset());
    expect(ref.current?.formControl.dirty).toBe(false);
    expect(editor).toHaveValue('a\nb');
  });
  it('swaps hint and localized error on touch and parent updates without a change event', () => {
    const change = vi.fn();
    const field = (model: string) => (
      <SdCoreProvider configuration={{ language: 'en' }}>
        <SdTextarea
          label="Code"
          helperText="Two letters"
          minlength={2}
          pattern="[A-Z]+"
          model={model}
          onModelChange={change}
        />
      </SdCoreProvider>
    );
    const view = render(field('A'));
    const editor = screen.getByLabelText('Code');
    expect(editor).toHaveAccessibleDescription('Two letters');
    fireEvent.blur(editor);
    expect(editor).toHaveAccessibleDescription('Minimum length: 2');
    view.rerender(field('22'));
    expect(editor).toHaveAccessibleDescription('Invalid format');
    view.rerender(field('OK'));
    expect(editor).toHaveAccessibleDescription('Two letters');
    expect(change).not.toHaveBeenCalled();
  });
  it('renders disabled inline content as text', () => {
    render(<SdTextarea disabled viewed="inline" model="Summary" />);
    expect(screen.getByText('Summary')).toBeVisible();
    expect(screen.queryByRole('textbox')).toBeNull();
  });
});
