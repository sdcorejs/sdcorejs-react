import '@testing-library/jest-dom/vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { it, expect, vi } from 'vitest';
import { SdCard, SdCardGroup, type SdCardContent } from '../index.js';
import { SdCoreProvider, SdNavigationProvider } from '../../../core/index.js';
import { SdIconProvider } from '../../../modules/icon/index.js';
import { Rocket } from 'lucide-react';
it('opens a link with the router of the application, and leaves a href to the browser', () => {
  const navigate = vi.fn();
  const click = vi.fn((event: MouseEvent) => event.preventDefault());
  const content: SdCardContent = { layout: 'entity', data: { title: 'Order' } };
  render(
    <SdNavigationProvider url="/" onNavigate={navigate} createHref={(url) => '/app' + url}>
      <SdCard behavior="link" link={['/orders', 5]} queryParams={{ tab: 'a' }} content={content} />
      <SdCard behavior="link" link="/kept" content={content} onClick={click} />
      <SdCard behavior="link" href="/file" content={content} />
    </SdNavigationProvider>,
  );
  const [order, kept, file] = screen.getAllByRole('link');
  expect(order).toHaveAttribute('href', '/app/orders/5?tab=a');
  expect(fireEvent.click(order!)).toBe(false);
  expect(navigate.mock.calls).toEqual([['/orders/5?tab=a', {}]]);
  // A click for a new tab, and one that the owner has handled.
  document.addEventListener('click', (event) => event.preventDefault(), { once: true });
  fireEvent.click(order!, { ctrlKey: true });
  fireEvent.click(kept!);
  expect(file).toHaveAttribute('href', '/file');
  document.addEventListener('click', (event) => event.preventDefault(), { once: true });
  fireEvent.click(file!);
  expect(navigate).toHaveBeenCalledTimes(1);
  expect(click).toHaveBeenCalledTimes(1);
});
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
it('says how a number changed, that it is missing, and that it is loading', () => {
  const card = (props: object) => (
    <SdCoreProvider configuration={{ language: 'en' }}>
      <SdCard
        content={{ layout: 'stat', data: { label: 'Total', value: 5, delta: { value: 13 } } }}
        {...props}
      />
    </SdCoreProvider>
  );
  const { container, rerender } = render(card({}));
  const delta = container.querySelector('.sd-card__delta')!;
  expect(delta).toHaveTextContent(/^13$/);
  expect(delta.querySelector('.sd-glyph--arrow-up')).toHaveAttribute('aria-hidden', 'true');
  rerender(card({ error: true }));
  expect(container).toHaveTextContent("Total — Couldn't loadRetry");
  rerender(card({ loading: true }));
  expect(screen.getByRole('group', { name: 'Total, Loading' })).toBeVisible();
  expect(screen.queryByRole('heading')).toBeNull();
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
      onRetry={retry}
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

it('finds icons as every other component does, with the names of the application', () => {
  const { container } = render(
    <SdIconProvider configuration={{ lucideIcons: { rocket: Rocket } }}>
      <SdCard content={{ layout: 'shortcut', data: { label: 'Trucks', icon: 'local_shipping' } }} />
      <SdCard content={{ layout: 'option', data: { title: 'Release', icon: 'rocket' } }} />
    </SdIconProvider>,
  );
  expect(container.querySelector('.sd-glyph--truck')).not.toBeNull();
  expect(container.querySelector('.sd-glyph--rocket')).not.toBeNull();
  expect(container.querySelector('.sd-glyph--layout-grid')).toBeNull();
});
