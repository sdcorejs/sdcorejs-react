import { act, render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { SdServicesProvider } from '../provider.js';
import {
  SD_VIEWPORT_DEFAULT_BREAKPOINTS,
  SdViewportService,
  sdNormalizeViewportBreakpoints,
  useSdViewport,
} from './index.js';

function screenOf(innerWidth: number) {
  const listeners = new Set<() => void>();
  return {
    innerWidth,
    innerHeight: 700,
    listeners,
    addEventListener: (_: 'resize', listener: () => void) => void listeners.add(listener),
    removeEventListener: (_: 'resize', listener: () => void) => void listeners.delete(listener),
    resize(width: number) {
      this.innerWidth = width;
      for (const listener of listeners) listener();
    },
  };
}

it.each([
  [767, 'mobile'],
  [768, 'tablet'],
  [1023, 'tablet'],
  [1024, 'desktop'],
])('reads %i pixels as %s', (width, breakpoint) => {
  const { value } = new SdViewportService({ viewport: screenOf(width) });
  expect(value).toMatchObject({ width, height: 700, currentBreakpoint: breakpoint });
  expect([value.isMobile, value.isTablet, value.isDesktop].filter(Boolean)).toHaveLength(1);
});

it('uses custom breakpoints and rejects an invalid order', () => {
  const service = new SdViewportService({
    viewport: screenOf(700),
    breakpoints: { mobile: 0, tablet: 600.8, desktop: 900 },
  });
  expect(service.breakpoints).toEqual({ mobile: 0, tablet: 600, desktop: 900 });
  expect(service.value.isTablet).toBe(true);
  for (const value of [
    { mobile: 0, tablet: 900, desktop: 600 },
    { mobile: -1, tablet: 600, desktop: 900 },
    { mobile: 0, tablet: NaN, desktop: 900 },
  ])
    expect(sdNormalizeViewportBreakpoints(value)).toBe(SD_VIEWPORT_DEFAULT_BREAKPOINTS);
});

it('listens only while something is subscribed', () => {
  const viewport = screenOf(1200);
  const service = new SdViewportService({ viewport });
  expect(viewport.listeners.size).toBe(0);
  const listener = vi.fn();
  const stop = service.subscribe(listener);
  expect(listener).toHaveBeenCalledWith(service.value);
  viewport.resize(1200);
  expect(listener).toHaveBeenCalledTimes(1);
  viewport.resize(500);
  expect(listener).toHaveBeenLastCalledWith(expect.objectContaining({ isMobile: true }));
  stop();
  expect(viewport.listeners.size).toBe(0);
  service.subscribe(listener);
  service.destroy();
  expect(viewport.listeners.size).toBe(0);
  expect(service.closed).toBe(true);
});

it('reports a desktop without a window', () => {
  expect(new SdViewportService({}, null).value).toMatchObject({
    isDesktop: true,
    width: Number.MAX_SAFE_INTEGER,
  });
});

it('renders again when the breakpoint changes', () => {
  const viewport = screenOf(1200);
  const configuration = { viewport: { viewport } };
  const Layout = () => <p>{useSdViewport().currentBreakpoint}</p>;
  const view = (
    <SdServicesProvider configuration={configuration}>
      <Layout />
    </SdServicesProvider>
  );
  viewport.innerWidth = 500;
  expect(renderToString(view)).toContain('desktop');
  render(view);
  expect(screen.getByText('mobile')).toBeVisible();
  act(() => viewport.resize(800));
  expect(screen.getByText('tablet')).toBeVisible();
});
