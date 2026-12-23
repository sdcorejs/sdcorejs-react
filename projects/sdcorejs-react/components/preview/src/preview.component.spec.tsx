import '@testing-library/jest-dom/vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import { SdUtilities } from '../../../utilities/extensions/index.js';
import { SdPreviewImage, SdPreviewVideo } from '../index.js';
import type { SdPreviewImageProps, SdPreviewImageRef, SdPreviewVideoProps } from '../index.js';

const photo = (name: string, type = 'image/png') => new File(['x'.repeat(2048)], name, { type });
const items = [
  '/files/a.png?v=1',
  photo('b.png'),
  { url: '/files/c.png', name: 'Dock', caption: 'North dock' },
];
let made = 0;
const revoke = vi.fn();
let download: MockInstance;
beforeEach(() => {
  revoke.mockClear();
  download = vi.spyOn(SdUtilities, 'download').mockImplementation(() => {});
  vi.spyOn(SdUtilities, 'downloadBlob').mockImplementation(() => {});
  // jsdom knows no pointer that is down.
  Element.prototype.setPointerCapture = vi.fn();
  made = 0;
  vi.stubGlobal(
    'URL',
    Object.assign(URL, { createObjectURL: () => 'blob:test/' + ++made, revokeObjectURL: revoke }),
  );
  HTMLMediaElement.prototype.load = vi.fn();
});
afterEach(() => vi.unstubAllGlobals());

describe('SdPreviewImage', () => {
  const view = (props: SdPreviewImageProps) => (
    <SdCoreProvider configuration={{ language: 'en' }}>
      <SdPreviewImage items={items} {...props} />
    </SdCoreProvider>
  );
  const viewer = () => screen.getByRole('region');
  const picture = () => document.querySelector<HTMLImageElement>('.sd-preview-image__picture')!;
  const key = (name: string, more = {}) => fireEvent.keyDown(viewer(), { key: name, ...more });

  it('shows one image after the other, and starts again at the end', async () => {
    const user = userEvent.setup();
    const onActiveIndexChange = vi.fn();
    render(view({ onActiveIndexChange }));
    expect(picture()).toHaveAttribute('src', '/files/a.png?v=1');
    expect(screen.getByText('Loading image...')).toBeVisible();
    fireEvent.load(picture());
    expect(screen.queryByText('Loading image...')).toBeNull();
    expect(screen.getByText('a.png')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Next image' }));
    expect(screen.getByText('2.0 KB')).toBeVisible();
    expect(picture().src).toMatch(/^blob:/);
    key('ArrowRight');
    expect(screen.getByText('North dock')).toBeVisible();
    expect(screen.getByText('3 / 3')).toBeVisible();
    key('ArrowRight');
    expect(screen.getByText('1 / 3')).toBeVisible();
    await user.click(screen.getByRole('button', { name: '3. Dock' }));
    expect(screen.getByRole('button', { name: '3. Dock' })).toHaveAttribute('aria-current', 'true');
    expect(onActiveIndexChange.mock.calls.flat()).toEqual([1, 2, 0, 2]);
  });

  it('keeps its place for the same images in a new list, and starts again for others', () => {
    const { rerender, unmount } = render(view({ startIndex: 1 }));
    key('ArrowRight');
    rerender(view({ startIndex: 1, items: [...items] }));
    expect(screen.getByText('3 / 3')).toBeVisible();
    rerender(view({ startIndex: 9, items: items.slice(0, 2) }));
    expect(screen.getByText('2 / 2')).toBeVisible();
    unmount();
    expect(revoke.mock.calls.length).toBe(made);
  });

  it('stops at the ends without a loop', () => {
    render(view({ loop: false }));
    expect(screen.getByRole('button', { name: 'Previous image' })).toBeDisabled();
    key('ArrowLeft');
    expect(screen.getByText('1 / 3')).toBeVisible();
  });

  it('zooms, turns and goes back to the whole image', async () => {
    const user = userEvent.setup();
    render(view({}));
    const transform = () => picture().style.transform;
    await user.click(screen.getByRole('button', { name: 'Zoom in' }));
    expect(screen.getByText('110%')).toBeVisible();
    key('-');
    key('r');
    key('R', { shiftKey: true });
    key('r');
    expect(transform()).toContain('scale(1) rotate(90deg)');
    const stage = document.querySelector<HTMLElement>('.sd-preview-image__stage')!;
    // The page does not scroll while the wheel zooms.
    expect(fireEvent.wheel(stage, { deltaY: -100 })).toBe(false);
    expect(screen.getByText('110%')).toBeVisible();
    await user.dblClick(stage);
    expect(transform()).toMatch(/^translate\(0px.*\) scale\(1\) rotate\(0deg\)$/);
    for (let step = 0; step < 50; step++) key('+');
    expect(screen.getByText('400%')).toBeVisible();
    // The keys of the browser stay with the browser.
    expect(key('r', { ctrlKey: true })).toBe(true);
    expect(transform()).toContain('rotate(0deg)');
  });

  it('moves a large image and swipes a whole one', () => {
    render(view({}));
    const stage = document.querySelector<HTMLElement>('.sd-preview-image__stage')!;
    const pointer = (type: 'Down' | 'Move' | 'Up', x: number, y = 0, pointerId = 1) =>
      fireEvent[`pointer${type}`](stage, { pointerId, button: 0, clientX: x, clientY: y });
    pointer('Down', 200);
    pointer('Move', 120);
    pointer('Up', 120);
    expect(screen.getByText('2 / 3')).toBeVisible();
    // Two fingers that part.
    pointer('Down', 100);
    pointer('Down', 200, 0, 2);
    pointer('Move', 300, 0, 2);
    pointer('Up', 300, 0, 2);
    pointer('Up', 100);
    expect(screen.getByText('200%')).toBeVisible();
    expect(screen.getByText('2 / 3')).toBeVisible();
    pointer('Down', 0);
    pointer('Move', 30, 20);
    pointer('Up', 30, 20);
    expect(picture().style.transform).toContain('translate(30px, 20px)');
  });

  it('tells about a broken image and loads it again', async () => {
    const user = userEvent.setup();
    const onImageError = vi.fn();
    render(view({ onImageError }));
    const broken = picture();
    fireEvent.error(broken);
    expect(onImageError).toHaveBeenCalledExactlyOnceWith({ index: 0, reason: 'render-failed' });
    expect(screen.getByText('Failed to load image')).toBeVisible();
    // The other images stay in reach.
    expect(screen.getByRole('button', { name: 'Next image' })).toBeEnabled();
    key('d');
    expect(download).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(picture()).not.toBe(broken);
    expect(picture()).toHaveAttribute('src', '/files/a.png?v=1');
  });

  it('saves only from safe addresses', () => {
    const onDownload = vi.fn();
    const script = 'javascript' + ':alert(1)';
    const { rerender } = render(view({ onDownload, items: [script] }));
    key('d');
    expect(download).not.toHaveBeenCalled();
    rerender(view({ onDownload }));
    key('d');
    expect(download).toHaveBeenCalledWith('/files/a.png?v=1', 'a.png');
    expect(onDownload).toHaveBeenCalledWith({ index: 0, item: expect.objectContaining({ name: 'a.png' }) });
    rerender(view({ onDownload, downloadable: false }));
    key('d');
    expect(onDownload).toHaveBeenCalledOnce();
  });

  it('has a quiet form, dots and a text for an empty list', () => {
    const { rerender } = render(view({ thumbnailPosition: 'dots', showToolbar: false }));
    expect(screen.queryByRole('toolbar')).toBeNull();
    expect(document.querySelectorAll('.sd-preview-image__dot')).toHaveLength(3);
    rerender(view({ items: [new File([''], 'a.pdf', { type: 'application/pdf' })], title: 'Photos' }));
    expect(viewer()).toHaveAccessibleName('Photos');
    expect(screen.getByRole('status')).toHaveTextContent('No image information');
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('works through its ref and takes the focus only when asked', async () => {
    const ref = { current: null as SdPreviewImageRef | null };
    const { rerender } = render(view({ ref }));
    expect(document.body).toHaveFocus();
    act(() => ref.current!.goTo(2));
    act(() => ref.current!.rotate('left'));
    act(() => ref.current!.zoomIn());
    expect(picture().style.transform).toContain('scale(1.1) rotate(-90deg)');
    act(() => ref.current!.fitToScreen());
    act(() => ref.current!.updateCurrentImage(1));
    expect(screen.getByText('1 / 3')).toBeVisible();
    rerender(<div />);
    render(view({ autoFocus: true }));
    await waitFor(() => expect(viewer()).toHaveFocus());
  });

  it('uses the whole screen', () => {
    const request = vi.fn(async function (this: Element) {
      Object.defineProperty(document, 'fullscreenElement', { value: this, configurable: true });
      document.dispatchEvent(new Event('fullscreenchange'));
    });
    Object.defineProperty(document, 'fullscreenEnabled', { value: true, configurable: true });
    HTMLElement.prototype.requestFullscreen = request;
    render(view({}));
    act(() => screen.getByRole('button', { name: 'Fullscreen' }).click());
    expect(viewer()).toHaveAttribute('data-fullscreen');
    Reflect.deleteProperty(document, 'fullscreenElement');
    Reflect.deleteProperty(document, 'fullscreenEnabled');
  });
});

describe('SdPreviewVideo', () => {
  const view = (props: SdPreviewVideoProps) => (
    <SdCoreProvider configuration={{ language: 'en' }}>
      <SdPreviewVideo {...props} />
    </SdCoreProvider>
  );
  const root = () => document.querySelector<HTMLElement>('.sd-preview-video')!;
  const video = () => document.querySelector('video')!;

  it('plays an address or a file and gives the file back', () => {
    const { rerender, unmount } = render(view({}));
    expect(root()).toHaveAttribute('data-status', 'empty');
    expect(video()).toBeNull();
    rerender(view({ source: ' /tour.mp4 ', poster: '/tour.jpg', fileName: 'Tour' }));
    expect(video()).toHaveAttribute('src', '/tour.mp4');
    expect(video()).toHaveAttribute('poster', '/tour.jpg');
    expect(video()).toHaveAccessibleName('Tour');
    expect(video().autoplay).toBe(false);
    fireEvent.loadedData(video());
    expect(root()).toHaveAttribute('data-status', 'ready');
    rerender(view({ source: new File(['x'], 'new.mp4', { type: 'video/mp4' }) }));
    expect(root()).toHaveAttribute('data-status', 'loading');
    expect(video().src).toMatch(/^blob:/);
    unmount();
    expect(revoke).toHaveBeenCalledOnce();
  });

  it('says why a video does not play and tries again', async () => {
    const user = userEvent.setup();
    const onLoadError = vi.fn();
    render(view({ source: '/tour.mkv', onLoadError }));
    Object.defineProperty(video(), 'error', { value: { code: 4 }, configurable: true });
    fireEvent.error(video());
    expect(screen.getByRole('alert')).toHaveTextContent('cannot play this video format');
    expect(onLoadError).toHaveBeenCalledWith({ code: 4 });
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(HTMLMediaElement.prototype.load).toHaveBeenCalledOnce();
    expect(root()).toHaveAttribute('data-status', 'loading');
  });

  it('leaves out unsafe addresses', () => {
    const onLoadError = vi.fn();
    render(view({ source: 'data:text/html,x', poster: 'data:text/html,x', onLoadError }));
    expect(video()).toBeNull();
    expect(screen.getByRole('alert')).toBeVisible();
    expect(screen.queryByRole('button')).toBeNull();
    expect(onLoadError).toHaveBeenCalledExactlyOnceWith(null);
  });

  it('saves the video', async () => {
    const user = userEvent.setup();
    const onDownload = vi.fn();
    const { rerender } = render(view({ source: '/tour.mp4', onDownload }));
    await user.click(screen.getByRole('button', { name: 'Download' }));
    expect(download).toHaveBeenCalledWith('/tour.mp4', 'video');
    expect(onDownload).toHaveBeenCalledWith({ fileName: 'video' });
    rerender(view({ source: '/tour.mp4', downloadable: false }));
    expect(screen.queryByRole('button', { name: 'Download' })).toBeNull();
  });
});
