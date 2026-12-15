import '@testing-library/jest-dom/vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { it, expect, vi } from 'vitest';
import { SdCard, SdCardGroup, type SdCardContent } from '../index.js';
import { SdCoreProvider } from '../../../core/index.js';
it('changes a group before the throttled click and wraps past disabled radios', () => {
  const log: string[] = [];
  const change = vi.fn();
  render(
    <SdCardGroup<string>
      onModelChange={(v) => log.push('model ' + v)}
      onSdChange={(v) => {
        log.push('change ' + v);
        change(v);
      }}
    >
      {['A', 'B', 'C'].map((title) => (
        <SdCard
          key={title}
          value={title}
          disabled={title === 'B'}
          onClick={() => log.push('click')}
          content={{ layout: 'option', data: { title } }}
        />
      ))}
    </SdCardGroup>,
  );
  const a = screen.getByRole('radio', { name: 'A' }),
    c = screen.getByRole('radio', { name: 'C' });
  expect(screen.getByRole('radiogroup')).toBeVisible();
  expect(a.tabIndex).toBe(0);
  fireEvent.click(a);
  fireEvent.click(a);
  expect(log).toEqual(['model A', 'change A', 'click']);
  fireEvent.keyDown(a, { key: 'ArrowRight' });
  expect(c).toHaveFocus();
  expect(c).toBeChecked();
  fireEvent.keyDown(c, { key: 'ArrowRight' });
  expect(a).toHaveFocus();
  expect(change).toHaveBeenLastCalledWith('A');
});
it('removes every comparator-equivalent selection without mutating a controlled model', () => {
  const model = [{ id: 1 }, { id: 1 }, { id: 2 }];
  const change = vi.fn();
  render(
    <SdCardGroup<{ id: number }>
      multiple
      model={model}
      compareWith={(a, b) => a.id === b.id}
      onModelChange={change}
    >
      <SdCard value={{ id: 1 }}>One</SdCard>
    </SdCardGroup>,
  );
  const button = screen.getByRole('button');
  fireEvent.keyDown(button, { key: ' ' });
  expect(change).toHaveBeenCalledWith([{ id: 2 }]);
  expect(model).toHaveLength(3);
  expect(button).toHaveAttribute('aria-pressed', 'true');
});
it('suppresses zero links and uses the full localized stat value in names', () => {
  const view = (value: number) => (
    <SdCoreProvider configuration={{ language: 'en' }}>
      <SdCard
        behavior="link"
        link={['/items', 5]}
        queryParams={{ q: 'all' }}
        content={{ layout: 'stat', data: { label: 'Total', value, format: 'compact' } }}
      />
    </SdCoreProvider>
  );
  const { rerender } = render(view(0));
  expect(screen.queryByRole('link')).toBeNull();
  rerender(view(123456));
  expect(screen.getByRole('link', { name: 'Total, 123,456' })).toHaveAttribute('href', '/items/5?q=all');
  expect(screen.getByText('123K')).toBeVisible();
});
it('separates file actions and retry from card activation', () => {
  const retry = vi.fn(),
    click = vi.fn();
  const content: SdCardContent = { layout: 'file', data: { name: 'notes.pdf', size: 2048 } };
  const view = (error = false) => (
    <SdCard
      content={content}
      error={error}
      behavior="link"
      href="/notes"
      onClick={click}
      onSdRetry={retry}
      actions={<button>More</button>}
    />
  );
  const { rerender } = render(view());
  expect(screen.getByRole('link')).toHaveTextContent('PDF · 2 KB');
  fireEvent.click(screen.getByText('More'));
  rerender(view(true));
  expect(screen.queryByRole('link')).toBeNull();
  fireEvent.click(screen.getAllByRole('button')[0]!);
  expect(retry).toHaveBeenCalledOnce();
  expect(click).not.toHaveBeenCalled();
});
