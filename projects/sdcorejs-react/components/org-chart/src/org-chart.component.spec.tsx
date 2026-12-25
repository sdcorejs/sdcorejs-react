import '@testing-library/jest-dom/vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import { SdOrgChart, type SdOrgChartItem, type SdOrgChartProps } from '../index.js';

const team = (): SdOrgChartItem[] => [
  {
    id: 'ceo',
    image: '/amy.png',
    title: 'Amy',
    description: 'Director',
    color: '#dfe6ff',
    children: [
      { id: 'sales/north', title: 'Sales', children: [{ id: 1, title: 'Shop 1' }] },
      { id: 'it', title: 'IT', expanded: false, children: [{ id: 2, title: 'Help desk' }] },
      { id: 'hr', title: 'HR', children: [] },
    ],
  },
];
const show = (props: SdOrgChartProps = {}) => {
  const chart = (next: SdOrgChartProps) => (
    <SdCoreProvider configuration={{ language: 'en' }}>
      <SdOrgChart items={team()} {...next} />
    </SdCoreProvider>
  );
  const view = render(chart(props));
  return { ...view, update: (next: SdOrgChartProps) => view.rerender(chart(next)) };
};
const byId = (id: string) =>
  document.querySelector<HTMLElement>(`[data-autoid="components-org-chart-${id}"]`);
const toggle = (name: string) => screen.getByRole('button', { name });

describe('SdOrgChart', () => {
  it('draws nested lists of cards with picture, title, description and color', () => {
    show();
    const root = screen.getAllByRole('listitem')[0]!;
    expect(within(root).getByText('Director')).toBeVisible();
    // The branch that starts closed is not there.
    expect(within(root).getAllByRole('listitem').length).toBe(4);
    const card = root.querySelector<HTMLElement>('[data-node-id=ceo]')!;
    expect(card).toHaveAttribute('data-size', 'full');
    expect(card.style.getPropertyValue('--sd-org-chart-color')).toBe('#dfe6ff');
    // The picture says nothing that the title does not say.
    expect(card.querySelector('img')).toHaveAttribute('alt', '');
    expect(root.querySelector('[data-node-id=hr]')).toHaveAttribute('data-size', 'compact');
    expect(root.querySelector('[data-node-id="1"]')).toHaveAttribute('data-depth', '2');
  });

  it('opens and closes a branch with the button of its card', () => {
    const onToggle = vi.fn();
    show({ onToggle });
    expect(toggle('Collapse Amy')).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(toggle('Expand IT'));
    expect(screen.getByText('Help desk')).toBeVisible();
    expect(onToggle).toHaveBeenLastCalledWith({
      item: expect.objectContaining({ id: 'it' }),
      expanded: true,
    });
    fireEvent.click(toggle('Collapse Amy'));
    expect(screen.queryByText('Sales')).toBeNull();
    expect(onToggle).toHaveBeenLastCalledWith({
      item: expect.objectContaining({ id: 'ceo' }),
      expanded: false,
    });
    fireEvent.click(toggle('Expand Amy'));
    // What was opened below is still open.
    expect(screen.getByText('Help desk')).toBeVisible();
    expect(screen.queryByRole('button', { name: /HR/ })).toBeNull();
  });

  it('keeps the choice of the user when the data comes again', () => {
    const view = show();
    fireEvent.click(toggle('Collapse Sales'));
    view.update({ items: team() });
    expect(screen.queryByText('Shop 1')).toBeNull();
    expect(toggle('Expand Sales')).toBeVisible();
  });

  it('shows everything and no buttons without collapsible', () => {
    const view = show({ collapsible: false });
    expect(screen.getByText('Help desk')).toBeVisible();
    expect(screen.queryByRole('button')).toBeNull();
    view.update({ option: { items: team(), collapsible: false }, collapsible: true });
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('gives every part an id for tests, with only safe characters', () => {
    const view = show({ autoId: 'team' });
    expect(byId('team')).toBeVisible();
    for (const part of ['node', 'image', 'title', 'description', 'toggle'])
      expect(byId(`team-${part}-ceo`), part).toBeInTheDocument();
    expect(byId('team-toggle-sales-north')).toHaveAccessibleName('Collapse Sales');
    view.update({ option: { autoId: 'other', items: team() }, autoId: 'team' });
    expect(byId('other-node-ceo')).toBeInTheDocument();
    view.update({});
    expect(document.querySelector('.sd-org-chart [data-autoid]')).toBeNull();
  });

  it('lets the application draw the cards', () => {
    const itemTemplate = vi.fn<NonNullable<SdOrgChartProps['itemTemplate']>>(
      ({ item, depth, parent, isLeaf, expanded, toggle: change }) => (
        <button type="button" onClick={change}>
          {[item.title, depth, parent?.title ?? '-', isLeaf ? 'leaf' : expanded ? 'open' : 'closed'].join(
            ' ',
          )}
        </button>
      ),
    );
    show({ itemTemplate });
    expect(screen.getByRole('button', { name: 'Amy 0 - open' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Shop 1 2 Sales leaf' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'IT 1 Amy closed' }));
    expect(screen.getByRole('button', { name: 'IT 1 Amy open' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'HR 1 Amy leaf' }));
    expect(screen.getByRole('button', { name: 'HR 1 Amy leaf' })).toBeVisible();
  });

  it('tells two branches with one id apart', () => {
    const items: SdOrgChartItem[] = [
      { id: 'a', title: 'A', children: [{ id: 'x', title: 'X of A' }] },
      { id: 'b', title: 'B', children: [{ id: 'x', title: 'X of B' }] },
    ];
    show({
      items,
      itemTemplate: ({ item, parent }) => <span>{`${item.title} in ${parent?.title ?? '-'}`}</span>,
    });
    expect(screen.getByText('X of A in A')).toBeVisible();
    expect(screen.getByText('X of B in B')).toBeVisible();
  });

  it('is an empty list without items, and takes a name', () => {
    show({ items: [], ariaLabel: 'Our teams' });
    expect(screen.getByRole('group', { name: 'Our teams' })).toBeInTheDocument();
    expect(screen.queryByRole('listitem')).toBeNull();
  });

  it('can be reached with the keyboard while it scrolls, and holds the pressed button in its place', () => {
    const watched: (() => void)[] = [];
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(call: () => void) {
          watched.push(call);
        }
        observe() {}
        disconnect() {}
      },
    );
    const wide = vi.spyOn(Element.prototype, 'scrollWidth', 'get').mockReturnValue(900);
    const narrow = vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(300);
    show({ autoId: 'team' });
    const area = byId('team')!;
    // The middle of the chart is where its top is.
    expect(area.scrollLeft).toBe(300);
    act(() => watched.forEach((call) => call()));
    const button = toggle('Collapse Amy');
    vi.spyOn(button, 'getBoundingClientRect')
      .mockReturnValueOnce({ left: 150 } as DOMRect)
      .mockReturnValue({ left: 90 } as DOMRect);
    fireEvent.click(button);
    expect(area.scrollLeft).toBe(240);
    expect(area).toHaveAttribute('tabindex', '0');
    wide.mockRestore();
    narrow.mockRestore();
    vi.unstubAllGlobals();
  });
});
