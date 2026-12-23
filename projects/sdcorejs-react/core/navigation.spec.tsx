import '@testing-library/jest-dom/vitest';
import { useState } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { SdHref } from '../directives/index.js';
import { linkKind } from '../directives/src/href.js';
import { SdNavigationProvider } from './index.js';
import { useQueryParamState } from './query-param.js';

function Counter({ name }: { name: string }) {
  const [count, setCount] = useState(0);
  useQueryParamState({
    name,
    value: count ? String(count) : null,
    apply(value) {
      const next = Number(value);
      if (Number.isInteger(next)) setCount(next);
    },
  });
  return (
    <button type="button" onClick={() => setCount(count + 1)}>
      {name + ' ' + count}
    </button>
  );
}
afterEach(() => window.history.replaceState(null, '', '/'));

it('uses the browser history without a provider and keeps the state of the entry', () => {
  window.history.replaceState({ router: 1 }, '', '/list?a=2&other=x#top');
  const replace = vi.spyOn(window.history, 'replaceState');
  render(<Counter name="a" />);
  fireEvent.click(screen.getByText('a 2'));
  expect(window.location.href).toContain('/list?a=3&other=x#top');
  expect(replace.mock.calls.map(([, , url]) => url)).toEqual(['/list?a=3&other=x#top']);
  expect(window.history.state).toEqual({ router: 1 });
  act(() => {
    window.history.replaceState(null, '', '/list?a=7');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  expect(screen.getByText('a 7')).toBeInTheDocument();
});

it('reads and writes the query string of the router, and leaves the browser alone', () => {
  const replace = vi.fn();
  function App() {
    const [search, setSearch] = useState('?a=2&other=x');
    return (
      <SdNavigationProvider
        search={search}
        onReplace={(next) => {
          replace(next);
          setSearch(next);
        }}
      >
        <Counter name="a" />
        <Counter name="b" />
        <button type="button" onClick={() => setSearch('?b=5')}>
          navigate
        </button>
        <output>{search}</output>
      </SdNavigationProvider>
    );
  }
  render(<App />);
  fireEvent.click(screen.getByText('a 2'));
  fireEvent.click(screen.getByText('b 0'));
  expect(replace.mock.calls).toEqual([['?a=3&other=x'], ['?a=3&other=x&b=1']]);
  expect(window.location.search).toBe('');
  // The router changes the address: a parameter that is there is applied, one that went away is written back.
  fireEvent.click(screen.getByText('navigate'));
  expect(screen.getByText('b 5')).toBeInTheDocument();
  expect(screen.getByText('a 3')).toBeInTheDocument();
  expect(new URLSearchParams(screen.getByRole('status').textContent!).get('a')).toBe('3');
});

it('does not take a late answer of the router for a change of its own', () => {
  const asked: string[] = [];
  const view = (search: string) => (
    <SdNavigationProvider search={search} onReplace={(next) => asked.push(next)}>
      <Counter name="a" />
    </SdNavigationProvider>
  );
  const { rerender } = render(view(''));
  fireEvent.click(screen.getByText('a 0'));
  fireEvent.click(screen.getByText('a 1'));
  expect(asked).toEqual(['?a=1', '?a=2']);
  rerender(view('?a=1'));
  expect(screen.getByText('a 2')).toBeInTheDocument();
  rerender(view('?a=2'));
  expect(screen.getByText('a 2')).toBeInTheDocument();
  expect(asked).toHaveLength(2);
});

it('replaces a value that cannot be read with the current state', () => {
  window.history.replaceState(null, '', '/?a=nope');
  render(<Counter name="a" />);
  expect(window.location.search).toBe('');
});

it('replaces the query with the router when it knows only the address', () => {
  const navigate = vi.fn();
  function App() {
    const [url, setUrl] = useState('/list?a=2#top');
    return (
      <SdNavigationProvider
        url={url}
        onNavigate={(next, options) => {
          navigate(next, options);
          setUrl(next);
        }}
      >
        <Counter name="a" />
        <SdHref url="/other?b=1">other</SdHref>
      </SdNavigationProvider>
    );
  }
  render(<App />);
  fireEvent.click(screen.getByText('a 2'));
  expect(navigate).toHaveBeenLastCalledWith('/list?a=3#top', { replace: true });
  fireEvent.click(screen.getByText('other'));
  expect(navigate).toHaveBeenNthCalledWith(2, '/other?b=1', {});
  // The new address has no such parameter, so it is written back for the component that is still there.
  expect(navigate).toHaveBeenNthCalledWith(3, '/other?b=1&a=3', { replace: true });
  expect(navigate).toHaveBeenCalledTimes(3);
});

it('shows the address below a base path and navigates without it', () => {
  const go = vi.fn();
  render(
    <SdNavigationProvider url="/orders" onNavigate={go} createHref={(url) => '/shop' + url}>
      <SdHref url="/orders/42?tab=a#top">Order</SdHref>
      <SdHref url="https://example.com/a">Site</SdHref>
      <SdHref url="mailto:an@example.com">Mail</SdHref>
    </SdNavigationProvider>,
  );
  const link = screen.getByRole('link', { name: 'Order' });
  expect(link).toHaveAttribute('href', '/shop/orders/42?tab=a#top');
  expect(screen.getByRole('link', { name: 'Site' })).toHaveAttribute('href', 'https://example.com/a');
  expect(screen.getByRole('link', { name: 'Mail' })).toHaveAttribute('href', 'mailto:an@example.com');
  fireEvent.click(link);
  expect(go.mock.calls.map(([url]) => url)).toEqual(['/orders/42?tab=a#top']);
});

it.each([
  ['/orders', 'internal'],
  ['?tab=a', 'internal'],
  ['#top', 'internal'],
  ['https://example.com', 'external'],
  ['//example.com/a', 'site'],
  ['/\\example.com', 'site'],
  ['tel:0901', 'contact'],
  ['javascript:alert(1)', undefined],
  ['data:text/html,x', undefined],
  ['https://shop.example.com@evil.example', undefined],
  ['', undefined],
])('knows where %s leads', (address, kind) => expect(linkKind(address)).toBe(kind));

it('keeps the router of an outer provider when only the query is given', () => {
  const navigate = vi.fn();
  render(
    <SdNavigationProvider url="/list" onNavigate={navigate}>
      <SdNavigationProvider search="?a=4" onReplace={() => {}}>
        <Counter name="a" />
        <SdHref url="/other">other</SdHref>
      </SdNavigationProvider>
    </SdNavigationProvider>,
  );
  expect(screen.getByText('a 4')).toBeInTheDocument();
  fireEvent.click(screen.getByText('other'));
  expect(navigate).toHaveBeenCalledTimes(1);
});
