import type {} from '@testing-library/jest-dom/vitest';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SdAutocomplete } from '../../autocomplete/index.js';
import { SdSegmented } from '../../segmented/index.js';
import { SdSelect } from '../../select/index.js';
import { SdSwitch } from '../../switch/index.js';
import { SdTextarea } from '../../textarea/index.js';
import { SdTime } from '../../time/index.js';
import { SdTimeRange } from '../../time-range/index.js';
import { SdTreeSelect } from '../../tree-select/index.js';

const choices = [{ value: 'a', label: 'First' }];
const nodes = [{ id: 'a', label: 'First', data: 'a' }];
const item = (autoId: string) => document.querySelector<HTMLElement>(`[data-autoid="${autoId}"]`);

// Angular applies booleanAttribute to these inputs, so migrated markup can pass '' or 'false'.
describe('field attribute contract', () => {
  it.each([
    ['segmented', (flag: '' | 'false') => <SdSegmented autoId="x" items={choices} disabled={flag} />],
    ['switch', (flag: '' | 'false') => <SdSwitch autoId="x" label="L" disabled={flag} />],
    ['textarea', (flag: '' | 'false') => <SdTextarea autoId="x" label="L" disabled={flag} />],
    ['time', (flag: '' | 'false') => <SdTime autoId="x" label="L" disabled={flag} />],
    ['select', (flag: '' | 'false') => <SdSelect autoId="x" label="L" items={['a']} disabled={flag} />],
    [
      'autocomplete',
      (flag: '' | 'false') => <SdAutocomplete autoId="x" label="L" items={['a']} disabled={flag} />,
    ],
    ['tree-select', (flag: '' | 'false') => <SdTreeSelect autoId="x" items={nodes} disabled={flag} />],
  ])('reads a bare or false disabled attribute on %s', (name, view) => {
    const { rerender } = render(view(''));
    const target = () => item(`forms-${name}-x`)!;
    const control = () => target().querySelector('button,input') ?? target();
    expect(control()).toBeDisabled();
    rerender(view('false'));
    expect(control()).toBeEnabled();
  });

  it('publishes time state for automation without marking an untouched field as failed', () => {
    render(<SdTime autoId="start" label="Start" required="" />);
    const input = item('forms-time-start')!;
    expect(input).toHaveAttribute('data-required', 'true');
    expect(input).toHaveAttribute('data-invalid', 'false');
    expect(input.getAttribute('data-error-message')).toBeTruthy();
    expect(input).toHaveAttribute('aria-invalid', 'false');
    expect(input).toHaveAttribute('inputmode', 'numeric');
    expect(screen.queryByRole('alert')).toBeNull();
    act(() => input.focus());
    act(() => input.blur());
    expect(input).toHaveAttribute('data-invalid', 'true');
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it('names the range group and both endpoints with the range prefix', () => {
    render(
      <SdTimeRange autoId="shift" label="Shift" model={{ from: '08:00', to: null }} clearable="false" />,
    );
    const group = item('forms-time-range-shift')!;
    expect(group).toHaveAttribute('data-value', '{"from":"08:00","to":null}');
    expect(group).toHaveAttribute('data-empty', 'false');
    expect(item('forms-time-range-shift-from')).toHaveValue('08:00');
    expect(item('forms-time-range-shift-to')).toHaveValue('');
    expect(within(group as HTMLElement).queryByRole('button', { name: 'Xóa giờ' })).toBeNull();
  });

  it('renders custom static content for a time and a range', () => {
    const view = vi.fn((_value: unknown, text: string) => <strong>{text}</strong>);
    const caption = (label?: string) => <em>{label}</em>;
    render(
      <>
        <SdTime viewed label="Start" model="8:05" hyperlink="/day" renderLabel={caption} renderView={view} />
        <SdTimeRange viewed label="Shift" model={{ from: '08:00', to: '9:30' }} renderView={view} />
        <SdTimeRange viewed label="Open" model={null} />
      </>,
    );
    expect(screen.getByText('Start').tagName).toBe('EM');
    expect(screen.getByText('08:05').tagName).toBe('STRONG');
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.getByText('08:00 → 09:30').tagName).toBe('STRONG');
    expect(view).toHaveBeenCalledWith('8:05', '08:05');
    expect(screen.getByRole('group', { name: 'Open' })).toHaveTextContent('--');
  });

  it('replaces the label of a selection and names its select-all row', async () => {
    const user = userEvent.setup();
    const renderLabel = (label?: string) => <em>{label} !</em>;
    render(
      <>
        <SdSelect
          autoId="unit"
          label="Unit"
          items={['a', 'b']}
          multiple=""
          showSelectAll=""
          renderLabel={renderLabel}
        />
        <SdAutocomplete viewed label="Owner" items={['a']} model="a" renderLabel={renderLabel} />
      </>,
    );
    expect(screen.getByText('Owner !').tagName).toBe('EM');
    await user.click(screen.getByRole('combobox', { name: 'Unit !' }));
    expect(item('forms-select-unit-select-all')).toBeInTheDocument();
  });

  it('keeps the tree selection automation ids of the source control', async () => {
    const user = userEvent.setup();
    render(<SdTreeSelect autoId="unit" items={nodes} model="a" />);
    expect(item('forms-tree-select-unit-clear')).toBeInTheDocument();
    await user.click(item('forms-tree-select-unit')!);
    for (const id of [
      'forms-tree-select-unit-panel',
      'forms-input-unit-search',
      'components-button-unit-cancel',
      'components-button-unit-apply',
    ])
      expect(item(id), id).toBeInTheDocument();
  });
});
