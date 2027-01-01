import '@testing-library/jest-dom/vitest';
import { createRef } from 'react';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { SdSection, SdSectionItem, type SdSectionRef } from '../index.js';

it('names the region and renders every slot', () => {
  render(
    <SdSection
      title="Shipping"
      subTitle="Where to send it"
      icon="home"
      iconShape="circle"
      headerRight={<button>Edit</button>}
      footerLeft="Saved"
      footerRight={<button>Next</button>}
    >
      <SdSectionItem label="City">Hà Nội</SdSectionItem>
      <SdSectionItem label="Fee" labelWidth="auto" itemLeft={<b>Delivery fee</b>}>
        Free
      </SdSectionItem>
    </SdSection>,
  );
  const region = screen.getByRole('region', { name: 'Shipping' });
  expect(region).toHaveAttribute('data-appearance', 'elevated');
  for (const text of ['Where to send it', 'Saved', 'Hà Nội', 'Delivery fee', 'Free'])
    expect(region).toHaveTextContent(text);
  expect(region).not.toHaveTextContent('Feed');
  expect(document.querySelector('.sd-section__icon')).toHaveAttribute('data-shape', 'circle');
  expect(screen.getByText('City')).toHaveStyle({ width: '150px' });
  expect(screen.queryByRole('button', { name: /Thu gọn/ })).toBeNull();
});

it('gives its title a place in the outline of the page', () => {
  const { rerender } = render(<SdSection title="Shipping" />);
  const level = () => screen.queryByRole('heading', { name: 'Shipping' })?.getAttribute('aria-level');
  expect(level()).toBe('2');
  rerender(<SdSection title="Shipping" headingLevel={4} />);
  expect(level()).toBe('4');
  rerender(<SdSection title="Shipping" headingLevel="none" />);
  expect(level()).toBeUndefined();
  expect(screen.getByRole('region', { name: 'Shipping' })).toHaveTextContent('Shipping');
  rerender(<SdSection title="Shipping" hideHeader />);
  expect(screen.queryByRole('heading')).toBeNull();
  rerender(<SdSection icon="home" />);
  expect(screen.queryByRole('heading')).toBeNull();
});

it('folds from the header and its button, not from commands inside the header', async () => {
  const user = userEvent.setup();
  const change = vi.fn();
  const edit = vi.fn();
  render(
    <SdSection
      title="Shipping"
      collapsible
      onCollapsedChange={change}
      headerRight={<button onClick={edit}>Edit</button>}
    >
      <input aria-label="City" />
    </SdSection>,
  );
  await user.click(screen.getByRole('button', { name: 'Edit' }));
  expect(edit).toHaveBeenCalledTimes(1);
  expect(change).not.toHaveBeenCalled();
  const toggle = screen.getByRole('button', { name: 'Thu gọn Shipping' });
  expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await user.click(toggle);
  expect(change.mock.calls).toEqual([[true]]);
  expect(screen.queryByRole('textbox')).toBeNull();
  expect(screen.getByRole('button', { name: 'Mở rộng Shipping' })).toHaveAttribute('aria-expanded', 'false');
  await user.click(screen.getByText('Shipping'));
  expect(change.mock.calls).toEqual([[true], [false]]);
  expect(screen.getByRole('textbox')).toBeVisible();
});

it('leaves a controlled state to the owner', async () => {
  const ref = createRef<SdSectionRef>();
  const change = vi.fn();
  render(
    <SdSection ref={ref} title="Shipping" collapsible collapsed onCollapsedChange={change}>
      Body
    </SdSection>,
  );
  act(() => ref.current?.toggleCollapse());
  expect(change).toHaveBeenCalledWith(false);
  expect(screen.queryByText('Body')).toBeNull();
});

it('keeps the body reachable without a header', () => {
  render(
    <SdSection title="Shipping" hideHeader collapsed>
      Body
    </SdSection>,
  );
  expect(screen.getByRole('region', { name: 'Shipping' })).toHaveTextContent('Body');
});

it('keeps a folded body and its draft with preserveContent', async () => {
  const user = userEvent.setup();
  render(
    <SdSection title="Shipping" collapsible preserveContent>
      <input aria-label="Street" />
    </SdSection>,
  );
  await user.type(screen.getByLabelText('Street'), 'Main');
  const toggle = screen.getByRole('button');
  await user.click(toggle);
  expect(screen.getByLabelText('Street')).not.toBeVisible();
  expect(document.getElementById(toggle.getAttribute('aria-controls')!)).toContainElement(
    screen.getByLabelText('Street'),
  );
  await user.click(toggle);
  expect(screen.getByLabelText('Street')).toHaveValue('Main');
});
