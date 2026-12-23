import '@testing-library/jest-dom/vitest';
import { useState, type ReactNode } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { SdCard } from '../../../../components/card/index.js';
import { SdTable, type SdTableOption } from '../../../../components/table/index.js';
import { SdCoreProvider } from '../../../../core/index.js';
import { SdServicesProvider } from '../../../../services/index.js';
import { SdPageList, SdPageListMain, useSdPageList, type SdPageListProps } from '../../index.js';

interface Row {
  id: number;
}
const option: SdTableOption<Row> = {
  type: 'local',
  items: () => [{ id: 1 }, { id: 2 }],
  columns: [{ field: 'id', type: 'number', title: 'Id' }],
};
const app = (children: ReactNode) => (
  <SdCoreProvider configuration={{ language: 'en' }}>
    <SdServicesProvider>{children}</SdServicesProvider>
  </SdCoreProvider>
);
const tables = (container: HTMLElement) =>
  [...container.querySelectorAll('.sd-table')].map((table) => table.hasAttribute('data-fill'));

/** A window lower than 720px, or a phone. */
function media(matches: (query: string) => boolean) {
  const listeners = new Map<(event: { matches: boolean }) => void, string>();
  let current = matches;
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() {
      return current(query);
    },
    media: query,
    addEventListener: (_: string, listener: () => void) => listeners.set(listener, query),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
    addListener() {},
    removeListener() {},
  }));
  return (next: (query: string) => boolean) => {
    current = next;
    for (const [listener, query] of [...listeners]) listener({ matches: next(query) });
  };
}

it('gives the height to the last table in the content and leaves the others alone', async () => {
  function List({ second }: { second: boolean }) {
    return (
      <SdPageList title="Orders">
        <SdTable option={option} />
        <p>Between</p>
        {second && <SdTable option={option} />}
      </SdPageList>
    );
  }
  const { container, rerender } = render(app(<List second={false} />));
  await waitFor(() => expect(tables(container)).toEqual([true]));
  rerender(app(<List second />));
  await waitFor(() => expect(tables(container)).toEqual([false, true]));
  rerender(app(<List second={false} />));
  await waitFor(() => expect(tables(container)).toEqual([true]));
  const table = container.querySelector<HTMLElement>('.sd-table')!;
  // The header and five rows. jsdom gives everything a height of zero.
  expect(table.style.getPropertyValue('--sd-table-fill-rows')).toBe('195px');
});

it('finds a table inside the marked part, also when it comes later', async () => {
  function List({ ready }: { ready: boolean }) {
    return (
      <SdPageList title="Orders">
        <SdPageListMain className="own">{ready && <SdTable option={option} />}</SdPageListMain>
        <SdTable option={option} />
      </SdPageList>
    );
  }
  const { container, rerender } = render(app(<List ready={false} />));
  await waitFor(() => expect(tables(container)).toEqual([false]));
  rerender(app(<List ready />));
  await waitFor(() => expect(tables(container)).toEqual([true, false]));
  expect(container.querySelector('.own')).toHaveAttribute('data-page-list-main');
});

it('does not fill with cards, and a table outside a list never does', async () => {
  const set = media((query) => query.includes('max-width'));
  const mobile: SdTableOption<Row> = {
    ...option,
    mobile: { template: { data: ({ id }) => ({ title: { text: String(id) } }) } },
  };
  const { container } = render(
    app(
      <>
        <SdPageList>
          <SdTable option={mobile} />
        </SdPageList>
        <SdTable option={option} />
      </>,
    ),
  );
  await waitFor(() => expect(container.querySelector('.sd-table')).toHaveAttribute('data-cards', 'true'));
  expect(tables(container)).toEqual([false, false]);
  act(() => set(() => false));
  await waitFor(() => expect(tables(container)).toEqual([true, false]));
});

function Probe() {
  const list = useSdPageList();
  return <output>{list && `${list.compact} ${list.childActive} ${list.detail}`}</output>;
}
it('tells its content about a low window, and cards take their small size', () => {
  const set = media((query) => query.includes('max-height'));
  const view = (props: SdPageListProps) =>
    app(
      <SdPageList {...props}>
        <Probe />
        <SdCard>Orders</SdCard>
      </SdPageList>,
    );
  const { container, rerender } = render(view({}));
  const state = () => screen.getByText(/^(true|false) /).textContent;
  const size = () => container.querySelector('.sd-card')!.getAttribute('data-size');
  expect(state()).toBe('true false page');
  expect(size()).toBe('sm');
  rerender(view({ autoCompact: false, detail: 'drawer' }));
  expect(state()).toBe('false false drawer');
  expect(size()).not.toBe('sm');
  rerender(view({ child: <p>Order 1</p> }));
  expect(state()).toBe('true true page');
  act(() => set(() => false));
  expect(state()).toBe('false true page');
});

function Orders({ detail }: { detail?: SdPageListProps['detail'] }) {
  const [open, setOpen] = useState(0);
  return (
    <SdPageList
      title="Orders"
      detail={detail}
      child={
        open > 0 && (
          <div>
            <button onClick={() => setOpen(open + 1)}>{'next of ' + open}</button>
            <button onClick={() => setOpen(0)}>back</button>
          </div>
        )
      }
    >
      <div data-testid="scroller">
        <input aria-label="Search" />
        <button onClick={() => setOpen(1)}>open</button>
      </div>
    </SdPageList>
  );
}

it('hides the list behind a page and brings it back as it was', () => {
  const { container } = render(app(<Orders />));
  const list = container.querySelector<HTMLElement>('.sd-page-list__list')!;
  const scroller = screen.getByTestId('scroller');
  fireEvent.change(screen.getByLabelText('Search'), { target: { value: 'An' } });
  scroller.scrollTop = 120;
  scroller.scrollLeft = 30;
  screen.getByText('open').focus();
  fireEvent.click(screen.getByText('open'));
  expect(list).not.toBeVisible();
  // A browser forgets the position of a hidden element.
  scroller.scrollTop = 0;
  scroller.scrollLeft = 0;
  screen.getByText('next of 1').focus();
  fireEvent.click(screen.getByText('next of 1'));
  expect(list).not.toBeVisible();
  fireEvent.click(screen.getByText('back'));
  expect(list).toBeVisible();
  expect([scroller.scrollTop, scroller.scrollLeft]).toEqual([120, 30]);
  expect(screen.getByLabelText('Search')).toHaveValue('An');
  expect(screen.getByText('open')).toHaveFocus();
});

it('keeps the list on the screen behind a drawer, and draws no child for "none"', () => {
  const { container, rerender } = render(app(<Orders detail="drawer" />));
  const list = () => container.querySelector<HTMLElement>('.sd-page-list__list')!;
  screen.getByText('open').focus();
  fireEvent.click(screen.getByText('open'));
  expect(list()).toBeVisible();
  screen.getByText('back').focus();
  fireEvent.click(screen.getByText('back'));
  expect(screen.getByText('open')).toHaveFocus();
  rerender(app(<Orders detail="none" />));
  fireEvent.click(screen.getByText('open'));
  expect(screen.queryByText('back')).toBeNull();
  expect(list()).toBeVisible();
});

it('starts with the page of a record when the address names one', () => {
  const { container } = render(
    app(
      <SdPageList title="Orders" child={<p>Order 7</p>}>
        List
      </SdPageList>,
    ),
  );
  expect(container.querySelector('.sd-page-list__list')).not.toBeVisible();
  expect(screen.getByText('Order 7')).toBeVisible();
});
