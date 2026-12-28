import '@testing-library/jest-dom/vitest';
import { createRef } from 'react';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { SdStep, SdStepper, type SdStepperProps, type SdStepperRef } from '../index.js';

const current = () => screen.getByRole('tab', { selected: true });

function Wizard({ invalid = false, ...props }: SdStepperProps & { invalid?: boolean }) {
  return (
    <SdStepper aria-label="Order" {...props}>
      <SdStep label="Customer" stepControl={{ invalid }}>
        <input aria-label="Name" />
      </SdStep>
      <SdStep label="Gift" optional>
        Gift body
      </SdStep>
      <SdStep label="Confirm" editable={false}>
        Confirm body
      </SdStep>
      <SdStep label="Done">Done body</SdStep>
    </SdStepper>
  );
}

it('marks the finished steps of a vertical stepper for its line', () => {
  const { container } = render(<Wizard orientation="vertical" selectedIndex={2} />);
  expect(
    [...container.querySelectorAll<HTMLElement>('.sd-stepper__item')].map((item) => item.dataset.done),
  ).toEqual(['true', 'true', 'false', 'false']);
});

it('blocks a linear stepper until earlier steps are complete or optional', async () => {
  const user = userEvent.setup();
  const ref = createRef<SdStepperRef>();
  const change = vi.fn();
  const { rerender } = render(<Wizard ref={ref} linear invalid onSelectedIndexChange={change} />);
  act(() => ref.current?.next());
  act(() => ref.current?.goTo(2));
  await user.click(screen.getByRole('tab', { name: /Confirm/ }));
  expect(change).not.toHaveBeenCalled();
  rerender(<Wizard ref={ref} linear onSelectedIndexChange={change} />);
  await user.click(screen.getByRole('tab', { name: /Done/ }));
  // Confirm was never visited and is not optional.
  expect(change).not.toHaveBeenCalled();
  await user.click(screen.getByRole('tab', { name: /Confirm/ }));
  expect(change.mock.calls).toEqual([[2]]);
  expect(screen.getByRole('tab', { name: /Customer/ })).toHaveAttribute('data-state', 'completed');
  act(() => ref.current?.next());
  expect(current()).toHaveTextContent('Done');
  // Confirm cannot be edited again.
  act(() => ref.current?.previous());
  expect(current()).toHaveTextContent('Done');
  act(() => ref.current?.goTo(2));
  expect(current()).toHaveTextContent('Done');
  act(() => ref.current?.goTo(-3));
  expect(current()).toHaveTextContent('Customer');
});

it('keeps drafts of visited steps and forgets visits on reset', async () => {
  const user = userEvent.setup();
  const ref = createRef<SdStepperRef>();
  const select = vi.fn();
  render(<Wizard ref={ref} onSelectionChange={select} />);
  await user.type(screen.getByRole('textbox'), 'An');
  expect(screen.queryByText('Gift body')).toBeNull();
  act(() => ref.current?.next());
  expect(select).toHaveBeenCalledWith({ selectedIndex: 1, previouslySelectedIndex: 0 });
  expect(screen.getByRole('tabpanel')).toHaveTextContent('Gift body');
  expect(screen.getByLabelText('Name')).not.toBeVisible();
  act(() => ref.current?.previous());
  expect(screen.getByRole('textbox')).toHaveValue('An');
  act(() => ref.current?.reset());
  expect(ref.current?.selectedIndex).toBe(0);
  expect(screen.queryByText('Gift body')).toBeNull();
  for (const tab of screen.getAllByRole('tab')) expect(tab).not.toHaveAttribute('data-state', 'completed');
});

it('moves focus with the arrow keys and follows the open step', async () => {
  const user = userEvent.setup();
  render(<Wizard />);
  await user.tab();
  expect(current()).toHaveFocus();
  await user.keyboard('{ArrowRight}');
  const gift = screen.getByRole('tab', { name: /Gift/ });
  expect(gift).toHaveFocus();
  expect(gift).toHaveTextContent('Không bắt buộc');
  expect(current()).toHaveTextContent('Customer');
  await user.keyboard(' ');
  expect(current()).toBe(gift);
  await user.keyboard('{End}');
  expect(screen.getByRole('tab', { name: /Done/ })).toHaveFocus();
});

it('shows the error and the custom icon of a step', () => {
  render(
    <SdStepper orientation="vertical" aria-label="Order" color="info">
      <SdStep label="Customer" state="error" errorMessage="Phone is missing">
        Body
      </SdStep>
      <SdStep label="Pay" icon={<i data-testid="pay" />}>
        Later
      </SdStep>
    </SdStepper>,
  );
  expect(screen.getByRole('group', { name: 'Order' })).toBeVisible();
  const customer = screen.getByRole('button', { name: /Customer/ });
  expect(customer).toHaveTextContent('Phone is missing');
  expect(customer).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getByRole('region', { name: /Customer/ })).toHaveTextContent('Body');
  expect(screen.getByTestId('pay')).toBeInTheDocument();
});

it('mounts every body with eager', () => {
  render(
    <SdStepper eager>
      <SdStep label="One">
        <input aria-label="First" />
      </SdStep>
      <SdStep label="Two">
        <input aria-label="Second" />
      </SdStep>
    </SdStepper>,
  );
  expect(screen.getByLabelText('First')).toBeVisible();
  expect(screen.getByLabelText('Second')).not.toBeVisible();
  for (const step of screen.getAllByRole('tab')) expect(step).toHaveAttribute('aria-controls');
});
