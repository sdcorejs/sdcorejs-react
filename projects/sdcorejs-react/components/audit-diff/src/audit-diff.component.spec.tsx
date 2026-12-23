import '@testing-library/jest-dom/vitest';
import { render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import { SdAuditDiff, type SdAuditDiffProps } from '../index.js';

const options = { fields: [{ path: 'status', enumMap: { draft: 'Draft', active: 'Active' }, order: 1 }] };
const show = (props: SdAuditDiffProps) => (
  <SdCoreProvider configuration={{ language: 'en' }}>
    <SdAuditDiff {...props} />
  </SdCoreProvider>
);
const change = {
  before: { name: 'Ada', status: 'draft' },
  after: { name: 'Grace', status: 'active' },
  options,
};

it('shows a table with a header for each row', () => {
  render(show(change));
  expect(screen.getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual([
    'Field',
    'Before',
    'After',
  ]);
  const row = screen.getByRole('row', { name: /status/i });
  expect(within(row).getByRole('rowheader')).toHaveTextContent('Changed');
  expect(
    within(row)
      .getAllByRole('cell')
      .map((cell) => cell.textContent),
  ).toEqual(['Draft', 'Active']);
  // The place that scrolls has a name and a stop for the keyboard.
  expect(screen.getByRole('group', { name: 'Audit changes' })).toHaveAttribute('tabindex', '0');
});

it('names both sides of each value in the list', () => {
  const { container } = render(show({ ...change, mode: 'detail-list', ariaLabel: 'Order 12' }));
  expect(screen.queryByRole('table')).toBeNull();
  expect(container.querySelector('dl')).toHaveAttribute('aria-label', 'Order 12');
  const [first] = container.querySelectorAll('[data-audit-row]');
  expect(first!.querySelector('[data-audit-before]')).toHaveTextContent('BeforeDraft');
  expect(first!.querySelector('[data-audit-after]')).toHaveTextContent('AfterActive');
});

it('says that nothing changed, and follows new values', () => {
  const { rerender, container } = render(show({ ...change, after: change.before }));
  expect(screen.getByRole('status')).toHaveTextContent('No changes');
  rerender(show({ before: { count: 1 }, after: { count: 2, extra: true } }));
  expect(container.querySelectorAll('[data-audit-row]')).toHaveLength(2);
});

it('tells a missing value from null, no value and text', () => {
  const circular: Record<string, unknown> = { size: 1n };
  circular['self'] = circular;
  render(
    show({
      before: { a: null, b: undefined, c: false, d: new Date(0), e: [circular] },
      after: { a: 'null', b: 'x', c: true, d: new Date(NaN), e: [], f: 1 },
    }),
  );
  const texts = (name: RegExp) =>
    within(screen.getByRole('row', { name }))
      .getAllByRole('cell')
      .map((cell) => cell.textContent);
  expect(texts(/^a /i)).toEqual(['Null', 'null']);
  expect(texts(/^b /i)[0]).toBe('Undefined');
  expect(texts(/^c /i)).toEqual(['No', 'Yes']);
  expect(texts(/^d /i)).toEqual(['1970-01-01T00:00:00.000Z', 'Invalid Date']);
  expect(texts(/^e /i)).toEqual(['[{"size":"1","self":"[Circular]"}]', '[]']);
  expect(texts(/^f /i)).toEqual(['Not set', '1']);
});

it('draws values with a template and keeps secrets out of it', () => {
  const { container } = render(
    show({
      before: { password: 'old-secret', token: 'old-token' },
      after: { password: 'new-secret', token: 'new-token' },
      options: {
        redactedValue: '[redacted]',
        fields: [
          { path: 'password', hidden: true },
          { path: 'token', redacted: true },
        ],
      },
      renderValue: ({ value, row, side }) => (
        <mark>
          {side} {row.path}={String(value)}
        </mark>
      ),
    }),
  );
  expect([...container.querySelectorAll('mark')].map((mark) => mark.textContent)).toEqual([
    'before token=[redacted]',
    'after token=[redacted]',
  ]);
  expect(container).not.toHaveTextContent(/secret|old-token|new-token/);
});

it('names a single value in the language of the application', () => {
  render(show({ before: 1, after: 2 }));
  expect(screen.getByRole('rowheader')).toHaveTextContent('Value');
});
