import '@testing-library/jest-dom/vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { SdAnchor, SdAnchorItem, type SdAnchorProps } from '../index.js';

type Seen = (entries: { target: Element; isIntersecting: boolean }[]) => void;
let seen: Seen;
const observed = new Set<Element>();
const scrollTo = vi.fn();
beforeEach(() => {
  observed.clear();
  scrollTo.mockClear();
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: Seen) {
        seen = callback;
      }
      observe = (element: Element) => void observed.add(element);
      disconnect = () => observed.clear();
    },
  );
  Element.prototype.scrollTo = scrollTo as never;
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  window.history.replaceState(null, '', '/');
});

function Extra() {
  return (
    <SdAnchorItem title="Contact" itemKey="contact" icon="call">
      Contact body
    </SdAnchorItem>
  );
}
const view = (props: SdAnchorProps = {}, extra = true) => (
  <SdAnchor aria-label="Contents" autoId="profile" {...props}>
    <p>Intro</p>
    <SdAnchorItem title="General" itemKey="general">
      General body
    </SdAnchorItem>
    {extra && <Extra />}
    <SdAnchorItem title="Notes">Notes body</SdAnchorItem>
  </SdAnchor>
);
const links = () => screen.getAllByRole('button').map((link) => link.textContent);
const current = () => document.querySelector('[aria-current]')?.textContent;
const section = (name: string) => screen.getByRole('region', { name });

it('lists the sections in page order, also when one comes later', () => {
  const { rerender } = render(view({}, false));
  expect(screen.getByRole('navigation', { name: 'Contents' })).toBeVisible();
  expect(links()).toEqual(['General', 'Notes']);
  rerender(view());
  expect(links()).toEqual(['General', 'Contact', 'Notes']);
  expect(current()).toBe('General');
  expect(screen.getByRole('button', { name: 'Contact' })).toHaveAttribute(
    'data-autoid',
    'components-anchor-profile-contact',
  );
  expect(screen.getByText('Intro')).toBeVisible();
});

it('follows the first visible section, except during a jump', async () => {
  const user = userEvent.setup();
  render(view());
  act(() => seen([{ target: section('Notes'), isIntersecting: true }]));
  expect(current()).toBe('Notes');
  act(() => seen([{ target: section('Contact'), isIntersecting: true }]));
  expect(current()).toBe('Contact');
  await user.click(screen.getByRole('button', { name: 'Notes' }));
  expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
  act(() => seen([{ target: section('General'), isIntersecting: true }]));
  expect(current()).toBe('Notes');
  act(() => void document.querySelector('.sd-anchor')?.dispatchEvent(new Event('scrollend')));
  act(() => seen([]));
  expect(current()).toBe('General');
});

it('ends a jump in a browser without scrollend', async () => {
  const user = userEvent.setup();
  render(view());
  await user.click(screen.getByRole('button', { name: 'Notes' }));
  const scroller = document.querySelector('.sd-anchor')!;
  // The scroll goes on for longer than the time that ends it.
  for (let step = 0; step < 4; step++) {
    await act(() => new Promise((resolve) => setTimeout(resolve, 80)));
    fireEvent.scroll(scroller);
    act(() => seen([{ target: section('General'), isIntersecting: true }]));
    expect(current()).toBe('Notes');
  }
  await act(() => new Promise((resolve) => setTimeout(resolve, 260)));
  act(() => seen([]));
  expect(current()).toBe('General');
});

it('hides the list on request or on a phone', () => {
  const { rerender } = render(view({ hideNav: true }));
  expect(screen.queryByRole('navigation')).toBeNull();
  expect(observed.size).toBe(0);
  vi.stubGlobal('matchMedia', (media: string) => ({
    matches: media.includes('max-width'),
    addEventListener() {},
    removeEventListener() {},
  }));
  rerender(view());
  expect(screen.queryByRole('navigation')).toBeNull();
  rerender(view({ hideNavOnMobile: false }));
  expect(screen.getByRole('navigation')).toBeVisible();
});

it('opens the section of a link and writes the settled one', () => {
  vi.useFakeTimers();
  window.history.replaceState(null, '', '/?anchor-profile=contact');
  render(view({ syncQueryParams: true }));
  expect(current()).toBe('Contact');
  expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'instant' });
  act(() => void vi.advanceTimersByTime(250));
  act(() => seen([{ target: section('Notes'), isIntersecting: true }]));
  expect(window.location.search).toBe('?anchor-profile=contact');
  act(() => void vi.advanceTimersByTime(300));
  expect(window.location.search).toBe('?anchor-profile=2');
  act(() => seen([{ target: section('General'), isIntersecting: true }]));
  act(() => void vi.advanceTimersByTime(300));
  expect(window.location.search).toBe('');
});
