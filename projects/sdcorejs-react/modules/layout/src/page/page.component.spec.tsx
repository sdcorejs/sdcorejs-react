import '@testing-library/jest-dom/vitest';
import { useState, type ReactNode } from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { SdSection } from '../../../../components/section/index.js';
import { SdCoreProvider, SdNavigationProvider } from '../../../../core/index.js';
import { SdServicesProvider } from '../../../../services/index.js';
import { useSdUnsavedChanges } from '../../../../services/unsaved-changes/index.js';
import { SdPage, SdPageDetail, SdPageForm, useSdPageFormLeave } from '../../index.js';

const app = (children: ReactNode) => (
  <SdCoreProvider configuration={{ language: 'en' }}>{children}</SdCoreProvider>
);
const frame = (container: HTMLElement) => container.querySelector<HTMLElement>('.sd-page')!;
const area = (container: HTMLElement) => container.querySelector<HTMLElement>('.sd-page__area')!;

beforeEach(() => window.history.replaceState({ router: 1 }, '', '/products/12?tab=a'));
afterEach(() => {
  vi.useRealTimers();
  window.history.replaceState(null, '', '/');
});

it('shows the title, the actions and the content, and nothing for a slot that is empty', () => {
  const { container } = render(
    app(
      <SdPage title="Products" description="Everything we sell" headerRight={<button>Create</button>}>
        <p>Content</p>
      </SdPage>,
    ),
  );
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Products');
  expect(screen.getByText('Everything we sell')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Create' })).toBeInTheDocument();
  expect(area(container)).toContainElement(screen.getByText('Content'));
  expect(frame(container)).toHaveAttribute('data-width', 'full');
  for (const part of ['back', 'subheader', 'aside', 'toc', 'footer'])
    expect(container.querySelector('.sd-page__' + part)).toBeNull();
});

it('has a default width for each kind of page', () => {
  const { container, rerender } = render(app(<SdPageDetail />));
  expect(frame(container)).toHaveAttribute('data-width', 'wide');
  rerender(app(<SdPageForm />));
  expect(frame(container)).toHaveAttribute('data-width', 'medium');
  rerender(app(<SdPageForm width="narrow" />));
  expect(frame(container)).toHaveAttribute('data-width', 'narrow');
  rerender(app(<SdPageForm width={null} asidePosition="start" />));
  expect(frame(container)).toHaveAttribute('data-width', 'medium');
  expect(frame(container)).toHaveAttribute('data-aside', 'start');
});

it('goes back with the router, and with the browser when there is none', () => {
  const go = vi.fn();
  const page = <SdPage title="Order" backLink="/orders?page=2" />;
  const { rerender } = render(app(page));
  const link = () => screen.getByRole('link', { name: 'Back' });
  expect(link()).toHaveAttribute('href', '/orders?page=2');
  rerender(
    app(
      <SdNavigationProvider url="/orders/12" onNavigate={go}>
        {page}
      </SdNavigationProvider>,
    ),
  );
  fireEvent.click(link(), { ctrlKey: true });
  expect(go).not.toHaveBeenCalled();
  fireEvent.click(link());
  expect(go.mock.calls).toEqual([['/orders?page=2', {}]]);
});

it('shows badges with a title and warns about more than two or two of the same type', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const { container, rerender } = render(
    app(
      <SdPage
        title="Order"
        badges={[
          { title: 'Waiting', color: 'warning' },
          { type: 'pair', label: 'Lines', title: 0 },
          { type: 'tag', title: '' },
        ]}
      />,
    ),
  );
  expect(container.querySelectorAll('.sd-badge')).toHaveLength(2);
  expect(warn).toHaveBeenCalledTimes(1);
  rerender(app(<SdPage badges={[{ title: 'A' }, { title: 'B', type: 'round' }]} />));
  expect(warn).toHaveBeenCalledTimes(2);
  expect(warn.mock.lastCall![0]).toContain('round, round');
  rerender(app(<SdPage badges={[{ title: 'A' }, { title: 'B', type: 'tag' }]} />));
  expect(warn).toHaveBeenCalledTimes(2);
});

it('lets headerLeft replace the title and says that the back link does nothing then', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const { rerender } = render(app(<SdPage title="Order" backLink="/orders" headerLeft={<b>Own</b>} />));
  expect(screen.queryByRole('heading')).toBeNull();
  expect(screen.queryByRole('link')).toBeNull();
  expect(screen.getByText('Own')).toBeInTheDocument();
  expect(warn).toHaveBeenCalledTimes(1);
  rerender(
    app(<SdPage noHeader title="Order" backLink="/orders" headerLeft={<b>Own</b>} subheader="Tabs" />),
  );
  expect(screen.queryByText('Own')).toBeNull();
  expect(screen.queryByText('Tabs')).toBeNull();
  expect(warn).toHaveBeenCalledTimes(1);
});

it('names the footer and leaves it out while both sides are empty', () => {
  const { rerender } = render(app(<SdPage footerLeft={false} footerRight={null} />));
  expect(screen.queryByRole('group')).toBeNull();
  rerender(app(<SdPage footerRight={<button>Next</button>} />));
  const footer = screen.getByRole('group', { name: 'Page actions' });
  expect(within(footer).getByRole('button', { name: 'Next' })).toBeInTheDocument();
});

const places = new Map<string, number>();
/** jsdom has no layout: put each section at a height of its own in a scroll area of 200px. */
function layOut(container: HTMLElement, tops: Record<string, number>, height = 1000) {
  const box = area(container);
  Object.defineProperties(box, {
    clientHeight: { configurable: true, value: 200 },
    scrollHeight: { configurable: true, value: height },
  });
  box.scrollTo = ((options: ScrollToOptions) => {
    box.scrollTop = Math.min(options.top ?? 0, height - 200);
    fireEvent.scroll(box);
  }) as typeof box.scrollTo;
  places.clear();
  for (const [name, top] of Object.entries(tops)) places.set(name, top);
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const top = this === box ? 0 : (places.get(this.id) ?? 0) - box.scrollTop;
    return { top, bottom: top + (this === box ? 200 : 100), height: 100, left: 0, width: 100 } as DOMRect;
  });
  return box;
}
const entries = () =>
  within(screen.getByRole('navigation', { name: 'Contents' }))
    .getAllByRole('button')
    .map((item) => item.textContent + (item.getAttribute('aria-current') ? '*' : ''));

function Price() {
  return (
    <SdSection title="Price" id="price">
      <SdSection title="Inside">Nested</SdSection>
    </SdSection>
  );
}
function Form({ stock = true, name = 'General' }: { stock?: boolean; name?: string }) {
  return (
    <SdPageForm title="Product" toc>
      <SdSection title={name} id="general" />
      <SdSection>Without a title</SdSection>
      {stock && <SdSection title="Stock" id="stock" />}
      <Price />
    </SdPageForm>
  );
}

it('lists the outermost sections with a title in the order of the page', () => {
  const { rerender } = render(app(<Form stock={false} />));
  expect(entries()).toEqual(['General', 'Price*']);
  rerender(app(<Form />));
  expect(entries().map((name) => name.replace('*', ''))).toEqual(['General', 'Stock', 'Price']);
  rerender(app(<Form name="Basics" />));
  expect(entries()[0]).toBe('Basics');
  rerender(app(<SdPageForm title="Product" toc />));
  expect(screen.queryByRole('navigation')).toBeNull();
});

it('marks the section at the top while the reader scrolls, and the last one at the end', () => {
  const { container } = render(app(<Form />));
  const box = layOut(container, { general: 0, stock: 300, price: 700 });
  const scroll = (top: number) => {
    box.scrollTop = top;
    fireEvent.scroll(box);
  };
  scroll(0);
  expect(entries()).toEqual(['General*', 'Stock', 'Price']);
  scroll(291);
  expect(entries()).toEqual(['General*', 'Stock', 'Price']);
  scroll(292);
  expect(entries()).toEqual(['General', 'Stock*', 'Price']);
  scroll(800);
  expect(entries()).toEqual(['General', 'Stock', 'Price*']);
});

it('marks the first section of a page that needs no scrolling', () => {
  const { container } = render(app(<Form />));
  const box = layOut(container, { general: 20, stock: 60, price: 100 }, 200);
  fireEvent.scroll(box);
  expect(entries()).toEqual(['General*', 'Stock', 'Price']);
});

it('scrolls to a chosen section, keeps it marked, and writes it in the address', () => {
  vi.useFakeTimers();
  const { container } = render(app(<Form />));
  const box = layOut(container, { general: 0, stock: 300, price: 900 });
  const length = window.history.length;
  fireEvent.click(screen.getByRole('button', { name: 'Stock' }));
  expect(box.scrollTop).toBe(300);
  expect(entries()[1]).toBe('Stock*');
  expect(window.location.href).toContain('/products/12?tab=a#stock');
  expect(window.history.state).toEqual({ router: 1 });
  expect(window.history.length).toBe(length);
  // The last section cannot reach the top. It stays marked while it is in view.
  fireEvent.click(screen.getByRole('button', { name: 'Price' }));
  expect(box.scrollTop).toBe(800);
  act(() => vi.advanceTimersByTime(150));
  expect(entries()[2]).toBe('Price*');
  // The reader went somewhere else.
  fireEvent.click(screen.getByRole('button', { name: 'Stock' }));
  box.scrollTop = 0;
  act(() => vi.advanceTimersByTime(150));
  expect(entries()[0]).toBe('General*');
});

it('opens at the section of the address and stays there until the reader scrolls', () => {
  window.history.replaceState(null, '', '/products/12#stock');
  const scrollTo = vi.fn();
  const own = Element.prototype.scrollTo;
  Element.prototype.scrollTo = scrollTo;
  try {
    const { container, rerender } = render(app(<Form stock={false} />));
    expect(scrollTo).not.toHaveBeenCalled();
    rerender(app(<Form />));
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 0, behavior: 'instant' });
    const box = area(container);
    expect(box).toHaveAttribute('data-linked');
    box.scrollTop = 40;
    fireEvent.scroll(box);
    expect(box).not.toHaveAttribute('data-linked');
    scrollTo.mockClear();
    rerender(app(<Form name="Basics" />));
    expect(scrollTo).not.toHaveBeenCalled();
  } finally {
    Element.prototype.scrollTo = own;
  }
});

it('keeps the route of a router that uses the fragment', () => {
  window.history.replaceState(null, '', '/#/products/12?tab=a');
  const { container } = render(app(<Form />));
  layOut(container, { general: 0, stock: 300, price: 700 });
  fireEvent.click(screen.getByRole('button', { name: 'Stock' }));
  expect(window.location.hash).toBe('#/products/12?tab=a#stock');
  fireEvent.click(screen.getByRole('button', { name: 'Price' }));
  expect(window.location.hash).toBe('#/products/12?tab=a#price');
});

function LeaveButton({ save }: { save?: () => boolean }) {
  const [dirty, setDirty] = useState(true);
  const leave = useSdPageFormLeave();
  const [answer, setAnswer] = useState('');
  useSdUnsavedChanges({ id: 'form', isDirty: dirty, save, discard: () => setDirty(false) });
  return (
    <>
      <button onClick={() => void leave().then((value) => setAnswer(String(value)))}>leave</button>
      <output>{answer}</output>
    </>
  );
}
it('asks with the words of the page before a form is left', async () => {
  render(
    app(
      <SdServicesProvider>
        <LeaveButton />
      </SdServicesProvider>,
    ),
  );
  fireEvent.click(screen.getByText('leave'));
  const question = await screen.findByRole('dialog', { name: 'Leave this page without saving?' });
  expect(question).toHaveTextContent('Unsaved changes will be lost.');
  fireEvent.click(within(question).getByRole('button', { name: 'Stay' }));
  await waitFor(() => expect(document.querySelector('output')).toHaveTextContent('false'));
  fireEvent.click(screen.getByText('leave'));
  fireEvent.click(await screen.findByRole('button', { name: 'Leave' }));
  await waitFor(() => expect(document.querySelector('output')).toHaveTextContent('true'));
});

it('offers to save when every change can be saved, and does not call the other answer "leave"', async () => {
  const save = vi.fn(() => true);
  render(
    app(
      <SdServicesProvider>
        <LeaveButton save={save} />
      </SdServicesProvider>,
    ),
  );
  fireEvent.click(screen.getByText('leave'));
  const question = await screen.findByRole('dialog', { name: 'Leave this page without saving?' });
  const names = within(question)
    .getAllByRole('button')
    .map((button) => button.textContent)
    .filter(Boolean);
  expect(names).toEqual(['Stay', 'Discard changes', 'Save and leave']);
  fireEvent.click(within(question).getByRole('button', { name: 'Save and leave' }));
  await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
});
