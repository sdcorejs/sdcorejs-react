// Cases adapted from SDCoreJS Angular v19 at f10b97102 (services/notify: position), MIT.
import { act, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { SdServicesProvider, useSdServices, type SdServicesConfiguration } from '../index.js';
import type { SdNotifyService } from './index.js';

const resize = (width: number) =>
  act(() => {
    vi.stubGlobal('innerWidth', width);
    window.dispatchEvent(new Event('resize'));
  });
afterEach(() => {
  vi.unstubAllGlobals();
});
function show(notify?: SdServicesConfiguration['notify'], inner?: SdServicesConfiguration['notify']) {
  let service!: SdNotifyService;
  function Capture() {
    service = useSdServices().notify;
    return null;
  }
  const capture = <Capture />;
  render(
    <SdServicesProvider configuration={{ notify }}>
      {inner ? <SdServicesProvider configuration={{ notify: inner }}>{capture}</SdServicesProvider> : capture}
    </SdServicesProvider>,
  );
  act(() => service.success('Saved'));
  const hosts = document.querySelectorAll<HTMLElement>('.sd-notify');
  expect(hosts).toHaveLength(1);
  const host = hosts[0]!;
  return () => [
    host.dataset.position,
    host.style.getPropertyValue('--sd-notify-offset-block'),
    host.style.getPropertyValue('--sd-notify-offset-inline'),
  ];
}

it('stays in the top right corner without a configuration', () => {
  expect(show()()).toEqual(['top-right', '', '']);
});

it('takes a position and offsets, also a zero without a unit', () => {
  expect(show({ position: 'bottom-center', offset: { block: '72px', inline: ' 0 ' } })()).toEqual([
    'bottom-center',
    '72px',
    '0px',
  ]);
});

it('has a place of its own on a phone, with the common values for what it leaves out', () => {
  resize(1280);
  const place = show({
    offset: { block: '120px', inline: '32px' },
    mobile: { position: 'bottom-right', offset: { block: '4px' } },
  });
  expect(place()).toEqual(['top-right', '120px', '32px']);
  resize(390);
  expect(place()).toEqual(['bottom-right', '4px', '32px']);
  resize(1280);
  expect(place()).toEqual(['top-right', '120px', '32px']);
});

it('keeps the place of the outer provider', () => {
  expect(show({ position: 'top-left' }, { position: 'bottom-left' })()[0]).toBe('top-left');
});
