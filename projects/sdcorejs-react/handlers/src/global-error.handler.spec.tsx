import { render } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { SdCoreProvider } from '../../core/index.js';
import { SdGlobalErrorHandler, useSdGlobalErrorHandler } from '../index.js';

const log = vi.fn();
const confirm = vi.fn();
beforeEach(() => {
  log.mockReset();
  confirm.mockReset();
  vi.spyOn(console, 'error').mockImplementation(log);
  vi.stubGlobal('confirm', confirm);
  return () => void vi.unstubAllGlobals();
});

it('writes an ordinary error to the console', () => {
  const error = new Error('Không lưu được');
  for (const item of [error, 'text', null, undefined, 42, {}]) new SdGlobalErrorHandler().handleError(item);
  expect(log).toHaveBeenCalledTimes(6);
  expect(log).toHaveBeenCalledWith('Application error:', error);
  expect(confirm).not.toHaveBeenCalled();
});

it.each([
  new Error('Loading chunk 7 failed.'),
  new TypeError('Importing a module script failed.'),
  'Failed to fetch dynamically imported module: /a.js',
  { rejection: { message: 'error loading dynamically imported module' } },
  { rejection: 'missing source map' },
])('asks to reload for %s', (error) => {
  confirm.mockReturnValue(false);
  new SdGlobalErrorHandler().handleError(error);
  expect(confirm).toHaveBeenCalledExactlyOnceWith(expect.stringMatching(/^HỆ THỐNG CÓ BẢN CẬP NHẬT MỚI\n\n/));
  expect(log).not.toHaveBeenCalled();
});

it('reloads once after the user agrees', () => {
  const reload = vi.fn();
  confirm.mockReturnValue(true);
  // The location of jsdom is read-only.
  vi.stubGlobal('window', { confirm, location: { reload } });
  const handler = new SdGlobalErrorHandler();
  handler.handleError(new Error('Loading chunk 7 failed.'));
  handler.handleError(new Error('Loading chunk 8 failed.'));
  expect(confirm).toHaveBeenCalledOnce();
  expect(reload).toHaveBeenCalledOnce();
});

it('handles uncaught errors of the page in the current language until it leaves', () => {
  const App = () => {
    useSdGlobalErrorHandler();
    return null;
  };
  const { unmount } = render(
    <SdCoreProvider configuration={{ language: 'en' }}>
      <App />
    </SdCoreProvider>,
  );
  const send = (error: unknown) => window.dispatchEvent(new ErrorEvent('error', { error, cancelable: true }));
  const reject = (reason: unknown) =>
    window.dispatchEvent(Object.assign(new Event('unhandledrejection', { cancelable: true }), { reason }));
  const error = new Error('Broken');
  // False: the browser does not write the error a second time.
  expect(send(error)).toBe(false);
  expect(reject(error)).toBe(false);
  expect(log.mock.calls).toEqual([
    ['Application error:', error],
    ['Application error:', error],
  ]);
  expect(send(null)).toBe(true);
  reject(new TypeError('Failed to fetch dynamically imported module: /a.js'));
  expect(confirm).toHaveBeenCalledWith(expect.stringContaining('A NEW SYSTEM UPDATE IS AVAILABLE'));
  unmount();
  const late = new Event('unhandledrejection', { cancelable: true });
  expect(window.dispatchEvent(Object.assign(late, { reason: null }))).toBe(true);
});

it('does nothing without a window', () => {
  vi.stubGlobal('window', undefined);
  const handler = new SdGlobalErrorHandler();
  handler.listen()();
  handler.handleError(new Error('Loading chunk 7 failed.'));
  expect(confirm).not.toHaveBeenCalled();
});
