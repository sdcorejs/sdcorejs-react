import { describe, it, expect, afterEach } from 'vitest';
import { SdLoadingService } from './index.js';

const all: SdLoadingService[] = [];
function loading() {
  const service = new SdLoadingService();
  all.push(service);
  return service;
}
afterEach(() => {
  for (const service of all.splice(0)) service.destroy();
  for (const node of document.querySelectorAll('.loading-target')) node.remove();
});
describe('SdLoadingService', () => {
  it('shares ownership across services, repairs overlays and restores previous aria-busy', () => {
    const first = loading(),
      second = loading();
    const host = document.createElement('div');
    host.className = 'loading-target';
    host.setAttribute('aria-busy', 'false');
    document.body.append(host);
    const a = first.start('.loading-target');
    const overlay = host.querySelector('[data-sd-loading-overlay]')!;
    expect(overlay.getAttribute('role')).toBe('status');
    overlay.remove();
    const b = second.start('.loading-target');
    expect(first.isLoading('.loading-target')).toBe(host);
    expect(host.querySelectorAll('[data-sd-loading-overlay]')).toHaveLength(1);
    a.close();
    a.close();
    first.destroy();
    expect(b.closed).toBe(false);
    expect(host.getAttribute('aria-busy')).toBe('true');
    second.destroy();
    expect(b.closed).toBe(true);
    expect(host.getAttribute('aria-busy')).toBe('false');
    expect(host.contains(overlay)).toBe(false);
    expect(document.querySelector('[data-sd-loading-styles]')).toBeNull();
  });

  it('closes the oldest matching start even if its host was detached', () => {
    const service = loading();
    const host = document.createElement('section');
    host.className = 'loading-target';
    document.body.append(host);
    const a = service.start('.loading-target');
    const b = service.start('.loading-target');
    host.remove();
    service.stop('.loading-target');
    expect(a.closed).toBe(true);
    expect(b.closed).toBe(false);
    b.close();
    expect(host.children).toHaveLength(0);
    expect(service.isLoading('.loading-target')).toBeNull();
  });

  it('closes after sync and async failures and keeps the original result', async () => {
    const service = loading();
    const failure = new Error('failure');
    await expect(
      service.run(() => {
        expect(service.isLoading()).toBe(document.body);
        throw failure;
      }),
    ).rejects.toBe(failure);
    await expect(service.run(Promise.reject(failure))).rejects.toBe(failure);
    await expect(service.run(() => 42)).resolves.toBe(42);
    expect(service.isLoading()).toBe(false);
    expect(document.body.hasAttribute('aria-busy')).toBe(false);
  });

  it('returns closed handles and runs tasks without browser access', async () => {
    const service = new SdLoadingService(null);
    expect(service.isLoading()).toBeNull();
    expect(service.start().closed).toBe(true);
    await expect(service.run(() => 10)).resolves.toBe(10);
    service.destroy();
  });
});
