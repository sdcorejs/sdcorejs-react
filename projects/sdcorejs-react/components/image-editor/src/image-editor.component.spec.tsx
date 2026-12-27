import { act, createEvent, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import { SdImageEditor, type SdImageEditorProps } from '../index.js';
import type { SdImageEditorRef, SdImageEditorState } from './image-editor.model.js';
import { fakeImages, gifOf, jpegOf, pngOf, webpOf } from './image-editor.testing.js';

/** Fits the image of 400 × 200 with one pixel of the screen for each of its own. */
const STAGE = 448;

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(STAGE);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(STAGE);
});
afterEach(() => vi.unstubAllGlobals());

const page = (props: SdImageEditorProps) => (
  <SdCoreProvider configuration={{ language: 'en' }}>
    <SdImageEditor {...props} option={{ autoId: 'x', ...props.option }} />
  </SdCoreProvider>
);
const photo = (shape = {}) => new File([pngOf({ width: 400, height: 200, ...shape })], 'photo.png');

/** Shows the editor and waits until the image can be edited. */
async function open(props: SdImageEditorProps = {}) {
  const ref = createRef<SdImageEditorRef>();
  const states: SdImageEditorState[] = [];
  const all: SdImageEditorProps = {
    ...{ source: photo(), ref, onStateChange: (state) => void states.push(state) },
    ...props,
  };
  const view = render(page(all));
  if (all.source) await waitFor(() => expect(['ready', 'error']).toContain(ref.current!.state.status));
  return {
    ...{ ref, states, unmount: view.unmount },
    editor: ref,
    update: (next: SdImageEditorProps) => view.rerender(page({ ...all, ...next })),
    crop: () => Object.values(ref.current!.state.edits!.crop),
  };
}
const auto = (name: string) =>
  document.querySelector<HTMLElement>(`[data-autoid="components-image-editor-x-${name}"]`)!;
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const area = () => screen.getByRole('group', { name: /^Crop \d/ });
const field = (section: string, name: string) => {
  const heading = screen.getByRole('heading', { name: section });
  return within(heading.parentElement!).getByRole('textbox', { name });
};
function type(input: HTMLElement, value: string, key = 'Enter') {
  fireEvent.focus(input);
  fireEvent.change(input, { target: { value } });
  if (key) fireEvent.keyDown(input, { key });
  if (key) fireEvent.keyUp(input, { key });
}
/** Presses, moves and lets go, in pixels of the screen. */
function drag(
  element: HTMLElement,
  x: number,
  y: number,
  last: 'pointerUp' | 'pointerCancel' | null = 'pointerUp',
) {
  const at = (clientX: number, clientY: number) => ({ pointerId: 1, clientX, clientY });
  fireEvent.pointerDown(element, { ...at(100, 100), button: 0 });
  fireEvent.pointerMove(window, at(100 + x / 2, 100 + y / 2));
  fireEvent.pointerMove(window, at(100 + x, 100 + y));
  if (last) fireEvent[last](window, at(100 + x, 100 + y));
}

describe('opening an image', () => {
  it('waits for one', async () => {
    fakeImages();
    const { ref, states } = await open({ source: null });
    expect(screen.getByText('Choose an image to start editing.')).toBeVisible();
    expect(button('Rotate left 90°')).toBeDisabled();
    expect(ref.current!.state).toMatchObject({ status: 'empty', edits: null, dirty: false });
    expect(states).toHaveLength(1);
    await expect(ref.current!.getResult()).rejects.toMatchObject({
      ...{ name: 'SdImageEditorError', code: 'not-ready', stage: 'export' },
      message: 'No image is ready to export.',
    });
  });

  it('shows all of it', async () => {
    const { drawings } = fakeImages();
    const { states, crop } = await open();
    expect(states.map(({ status }) => status)).toEqual(['loading', 'ready']);
    expect(states.at(-1)!.sourceInfo).toEqual({
      ...{ mimeType: 'image/png', width: 400, height: 200, size: 45, hasAlpha: false, exifOrientation: 1 },
    });
    expect(crop()).toEqual([0, 0, 400, 200]);
    expect(area()).toHaveAccessibleName('Crop 400 × 200 px at 0, 0');
    expect(area()).toHaveStyle({ left: '24px', top: '124px', width: '400px', height: '200px' });
    expect(auto('preview').style.transform).toBe('matrix(1, 0, 0, 1, 24, 124)');
    expect(drawings).toHaveLength(1);
    expect(auto('zoom-value')).toHaveTextContent('100%');
    expect(auto('meta-source')).toHaveTextContent('400 × 200 px · PNG · 45 B');
  });

  it('says why it can not', async () => {
    fakeImages();
    const onFailed = vi.fn();
    const { ref, update } = await open({ source: gifOf(), onFailed });
    const message = 'Only JPEG, PNG and WebP images can be edited.';
    expect(within(screen.getByRole('alert')).getByText(message)).toBeVisible();
    expect(onFailed).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ code: 'unsupported-format', stage: 'load', message, cause: 'image/gif' }),
    );
    expect(ref.current!.state).toMatchObject({ status: 'error', sourceInfo: null });
    update({ source: photo() });
    await waitFor(() => expect(ref.current!.state.status).toBe('ready'));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('writes the limits in the message', async () => {
    fakeImages();
    const { update } = await open({ option: { limits: { maxSourcePixels: 50_000 } } });
    expect(screen.getByText('The image is 400 × 200 px; the maximum is 0.1 megapixels.')).toBeVisible();
    update({ source: photo(), option: { limits: { maxSourceSize: 20 } } });
    expect(await screen.findByText('The image is 45 B; the maximum is 20 B.')).toBeVisible();
  });

  it('takes another one, and forgets a slower one before it', async () => {
    const { read, closed } = fakeImages();
    let finish: (image: { width: number; height: number; close: typeof closed }) => void;
    read.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
    const ref = createRef<SdImageEditorRef>();
    const { rerender, unmount } = render(page({ ref, source: photo({ width: 10 }) }));
    await waitFor(() => expect(read).toHaveBeenCalledOnce());
    rerender(page({ ref, source: photo() }));
    await waitFor(() => expect(ref.current!.state.status).toBe('ready'));
    await act(async () => finish({ width: 10, height: 200, close: closed }));
    expect(closed).toHaveBeenCalledOnce();
    expect(ref.current!.state.sourceInfo!.width).toBe(400);
    unmount();
    expect(closed).toHaveBeenCalledTimes(2);
  });
});

describe('the crop area', () => {
  it('is moved and stretched with a pointer, one step for each time', async () => {
    fakeImages();
    const { ref, crop } = await open();
    drag(auto('handle-se'), -100, -50);
    expect(crop()).toEqual([0, 0, 300, 150]);
    drag(area(), 30, 500);
    expect(crop()).toEqual([30, 50, 300, 150]);
    expect(area()).toHaveFocus();
    act(() => ref.current!.undo());
    expect(crop()).toEqual([0, 0, 300, 150]);
    act(() => ref.current!.undo());
    expect(ref.current!.state).toMatchObject({ dirty: false, canUndo: false, canRedo: true });
  });

  it('keeps its place when the drag is given up', async () => {
    fakeImages();
    const { ref, crop } = await open();
    drag(auto('handle-se'), -100, -50, null);
    expect(crop()).toEqual([0, 0, 300, 150]);
    fireEvent.keyDown(area(), { key: 'Escape' });
    expect(crop()).toEqual([0, 0, 400, 200]);
    drag(auto('handle-w'), 100, 0, 'pointerCancel');
    expect(crop()).toEqual([0, 0, 400, 200]);
    expect(ref.current!.state.canUndo).toBe(false);
  });

  it('is moved with the arrow keys, and quick presses are one step', async () => {
    fakeImages();
    const now = vi.spyOn(Date, 'now').mockReturnValue(10_000);
    const { ref, crop } = await open();
    const press = (key: string, more = {}) => fireEvent.keyDown(area(), { key, ...more });
    press('ArrowLeft', { ctrlKey: true, shiftKey: true });
    press('ArrowUp', { ctrlKey: true });
    expect(crop()).toEqual([0, 0, 390, 199]);
    press('ArrowRight', { shiftKey: true });
    press('ArrowDown');
    expect(crop()).toEqual([10, 1, 390, 199]);
    now.mockReturnValue(20_000);
    press('ArrowLeft');
    expect(crop()).toEqual([9, 1, 390, 199]);
    const steps = [];
    while (ref.current!.state.canUndo) {
      act(() => ref.current!.undo());
      steps.push(crop());
    }
    expect(steps).toEqual([
      [10, 1, 390, 199],
      [0, 0, 390, 199],
      [0, 0, 400, 200],
    ]);
  });

  it('has a shape', async () => {
    fakeImages();
    const { ref, crop } = await open();
    expect(button('Free')).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(button('1:1'));
    expect(crop()).toEqual([100, 0, 200, 200]);
    expect(button('Keep aspect ratio')).toHaveAttribute('aria-pressed', 'true');
    drag(auto('handle-e'), -50, 0);
    expect(crop()[2]).toBe(crop()[3]);
    fireEvent.click(button('Keep aspect ratio'));
    expect(ref.current!.state.edits!.aspectRatio).toBeNull();
    expect(auto('ratio-value')).toBeNull();
  });

  it('has the shape of the application', async () => {
    fakeImages();
    const { crop } = await open({ option: { aspectRatio: 16 / 9, lockAspectRatio: true } });
    expect(crop()).toEqual([22, 0, 356, 200]);
    expect(screen.queryByRole('group', { name: 'Aspect ratio' })).toBeNull();
    expect(button('Keep aspect ratio')).toBeDisabled();
    expect(auto('ratio-value')).toHaveTextContent('16:9');
  });

  it('takes numbers', async () => {
    fakeImages();
    const { ref, crop } = await open();
    type(field('Crop', 'Width'), '100');
    expect(crop()).toEqual([0, 0, 100, 200]);
    type(field('Crop', 'X'), '900');
    expect(crop()).toEqual([300, 0, 100, 200]);
    type(field('Crop', 'Y'), '', '');
    fireEvent.blur(field('Crop', 'Y'));
    expect(field('Crop', 'Y')).toHaveValue('0');
    fireEvent.click(button('1:1'));
    type(field('Crop', 'Height'), '50');
    expect(crop().slice(2)).toEqual([50, 50]);
    expect(ref.current!.state.canUndo).toBe(true);
  });
});

describe('turning and undoing', () => {
  it('turns and flips', async () => {
    fakeImages();
    const { ref, crop } = await open();
    fireEvent.click(button('Rotate right 90°'));
    expect(ref.current!.state.edits).toMatchObject({ flip: false, rotate: 90 });
    expect(crop()).toEqual([0, 0, 200, 400]);
    act(() => ref.current!.rotate('left'));
    act(() => ref.current!.flip('vertical'));
    expect(ref.current!.state.edits).toMatchObject({ flip: true, rotate: 180 });
    fireEvent.click(button('Reset'));
    expect(ref.current!.state).toMatchObject({ dirty: false, canUndo: true });
    fireEvent.click(button('Undo (Ctrl+Z)'));
    expect(ref.current!.state.edits).toMatchObject({ flip: true, rotate: 180 });
  });

  it('has shortcuts outside of the fields', async () => {
    fakeImages();
    const { ref } = await open();
    act(() => ref.current!.rotate('right'));
    const isTaken = (element: HTMLElement, init: KeyboardEventInit) => {
      const event = createEvent.keyDown(element, init);
      fireEvent(element, event);
      return event.defaultPrevented;
    };
    const { state } = ref.current!;
    expect(isTaken(field('Crop', 'X'), { key: 'z', ctrlKey: true })).toBe(false);
    expect(ref.current!.state.edits).toBe(state.edits);
    expect(isTaken(area(), { key: 'z', ctrlKey: true })).toBe(true);
    expect(ref.current!.state.dirty).toBe(false);
    expect(isTaken(area(), { key: 'Z', ctrlKey: true, shiftKey: true })).toBe(true);
    expect(ref.current!.state.dirty).toBe(true);
    isTaken(area(), { key: 'z', metaKey: true });
    isTaken(area(), { key: 'y', metaKey: true });
    expect(ref.current!.state.dirty).toBe(true);
    expect(isTaken(area(), { key: 's', ctrlKey: true })).toBe(false);
  });

  it('keeps so many steps', async () => {
    fakeImages();
    const { ref } = await open({ option: { historyLimit: 2 } });
    for (let turn = 0; turn < 3; turn++) act(() => ref.current!.rotate('right'));
    for (let turn = 0; turn < 3; turn++) act(() => ref.current!.undo());
    expect(ref.current!.state.edits!.rotate).toBe(90);
  });
});

describe('the view', () => {
  const zoom = () => auto('zoom-value').textContent;

  it('gets closer and further away without an edit', async () => {
    fakeImages();
    const { ref } = await open();
    expect(button('Fit to view')).toBeDisabled();
    fireEvent.click(button('Zoom in'));
    expect(zoom()).toBe('125%');
    expect(area()).toHaveStyle({ width: '500px' });
    fireEvent.keyDown(area(), { key: '-' });
    fireEvent.keyDown(area(), { key: '-' });
    expect(zoom()).toBe('80%');
    fireEvent.keyDown(area(), { key: '0' });
    expect(zoom()).toBe('100%');
    for (let press = 0; press < 20; press++) fireEvent.keyDown(area(), { key: '+' });
    expect(zoom()).toBe('800%');
    expect(button('Zoom in')).toBeDisabled();
    expect(ref.current!.state.dirty).toBe(false);
  });

  it('follows the wheel with Ctrl only', async () => {
    fakeImages();
    await open();
    expect(fireEvent.wheel(auto('stage'), { deltaY: -100 })).toBe(true);
    expect(zoom()).toBe('100%');
    expect(fireEvent.wheel(auto('stage'), { deltaY: -100, ctrlKey: true, clientX: 24, clientY: 224 })).toBe(
      false,
    );
    expect(zoom()).toBe('122%');
    // The point under the pointer stays: here the left edge of the image.
    expect(area()).toHaveStyle({ left: '24px' });
  });

  it('is moved beside the crop area', async () => {
    fakeImages();
    const { ref } = await open();
    drag(auto('stage'), 40, 30);
    expect(area()).toHaveStyle({ left: '64px', top: '154px' });
    drag(auto('stage'), 40, 30, 'pointerCancel');
    expect(area()).toHaveStyle({ left: '64px', top: '154px' });
    fireEvent.click(button('Fit to view'));
    expect(area()).toHaveStyle({ left: '24px', top: '124px' });
    expect(ref.current!.state.canUndo).toBe(false);
  });
});

describe('the size of the result', () => {
  it('follows the crop area until it is typed', async () => {
    fakeImages();
    const { ref } = await open();
    const size = () => ['Width', 'Height'].map((name) => (field('Resize', name) as HTMLInputElement).value);
    drag(auto('handle-e'), -100, 0);
    expect(size()).toEqual(['300', '200']);
    type(field('Resize', 'Height'), '100');
    expect(size()).toEqual(['150', '100']);
    type(field('Resize', 'Width'), '9000');
    expect(size()).toEqual(['300', '200']);
    expect(screen.getByText('Reduced to 300 × 200 px to stay within the allowed size.')).toBeVisible();
    fireEvent.click(button('Use the crop size'));
    expect(ref.current!.state.edits!.resize).toBeNull();
    expect(screen.queryByText(/^Reduced to/)).toBeNull();
  });

  it('has the limits of the application', async () => {
    fakeImages();
    const { ref } = await open({ option: { limits: { maxOutputSide: 100 } } });
    expect(auto('limited')).toBeVisible();
    await expect(ref.current!.getResult()).resolves.toMatchObject({
      width: 100,
      height: 50,
      sizeLimited: true,
    });
  });
});

describe('the result', () => {
  it('is a file for a file, and a blob for a blob', async () => {
    fakeImages();
    const { ref, update } = await open();
    act(() => ref.current!.rotate('right'));
    const result = await ref.current!.getResult();
    expect(result).toMatchObject({
      ...{ fileName: 'photo.png', mimeType: 'image/png', width: 200, height: 400, quality: null },
      ...{ sizeLimited: false, edits: { rotate: 90 } },
    });
    expect(result.blob).toBe(result.file);
    expect(result.size).toBe(result.blob.size);
    expect((await ref.current!.getFile('new name.gif')).name).toBe('new name.png');
    update({ source: pngOf() });
    await waitFor(() => expect(ref.current!.state.sourceInfo!.width).toBe(40));
    expect(await ref.current!.getResult()).toMatchObject({ file: null, fileName: 'image.png' });
    expect((await ref.current!.getFile()).name).toBe('image.png');
    expect(await ref.current!.getBlob()).toBeInstanceOf(Blob);
  });

  it('is what the application asks for', async () => {
    const { encoded } = fakeImages();
    const output = {
      format: 'image/webp',
      quality: 0.5,
      width: 100,
      fileName: 'banner',
      resultType: 'blob',
    } as const;
    const { ref } = await open({ option: { output } });
    expect(await ref.current!.getResult()).toMatchObject({
      ...{
        file: null,
        fileName: 'banner.webp',
        mimeType: 'image/webp',
        width: 100,
        height: 50,
        quality: 0.5,
      },
    });
    expect(encoded).toEqual([{ type: 'image/webp', quality: 0.5 }]);
  });

  it('is written once for all who wait, and the panel is busy meanwhile', async () => {
    const { encoded } = fakeImages();
    const { ref, states } = await open();
    let results: Promise<unknown>[] = [];
    act(() => void (results = [ref.current!.getResult(), ref.current!.getResult()]));
    expect(ref.current!.state.status).toBe('exporting');
    expect(button('Rotate left 90°')).toBeDisabled();
    expect(auto('status')).toHaveTextContent('Creating the image…');
    const [first, second] = await act(() => Promise.all(results));
    expect(first).toBe(second);
    expect(encoded).toHaveLength(1);
    expect(states.slice(-2).map(({ status }) => status)).toEqual(['exporting', 'ready']);
    await ref.current!.getResult();
    expect(encoded).toHaveLength(1);
  });

  it('is not that of an image that was replaced', async () => {
    fakeImages();
    const { ref, update } = await open();
    const result = ref.current!.getResult().catch((error: unknown) => error);
    update({ source: photo({ width: 100 }) });
    expect(await result).toMatchObject({ code: 'not-ready', stage: 'export' });
    await waitFor(() => expect(ref.current!.state).toMatchObject({ status: 'ready', error: null }));
  });

  it('can fail, and the editor goes on', async () => {
    fakeImages();
    const { ref } = await open();
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((done) => done(null));
    const error = await act(() => ref.current!.getResult().catch((error: unknown) => error));
    expect(error).toMatchObject({ code: 'encode-failed', stage: 'export' });
    expect(auto('export-error')).toHaveTextContent('The image could not be created.');
    expect(ref.current!.state).toMatchObject({ status: 'ready', error: { code: 'encode-failed' } });
    fireEvent.click(button('Rotate left 90°'));
    expect(auto('export-error')).toBeNull();
  });
});

describe('the format of the result', () => {
  const choose = async (name: string) => {
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Format' }));
    fireEvent.click(await screen.findByRole('option', { name }));
  };

  it('starts with the one of the image', async () => {
    fakeImages();
    const { ref, update } = await open({ source: jpegOf() });
    expect((await ref.current!.getResult()).mimeType).toBe('image/jpeg');
    update({ source: webpOf() });
    await waitFor(() => expect(ref.current!.state.sourceInfo!.mimeType).toBe('image/webp'));
    expect((await ref.current!.getResult()).mimeType).toBe('image/webp');
  });

  it('has a quality when it loses something', async () => {
    fakeImages();
    const { ref } = await open();
    expect(screen.queryByRole('slider')).toBeNull();
    await choose('JPEG');
    fireEvent.change(screen.getByRole('slider', { name: /^Quality/ }), { target: { value: '40' } });
    expect(screen.getByText('40%')).toBeVisible();
    expect(await ref.current!.getResult()).toMatchObject({ mimeType: 'image/jpeg', quality: 0.4 });
  });

  it('asks for a color when JPEG fills the empty places', async () => {
    const { drawings } = fakeImages({ isTransparent: true });
    const { ref } = await open({ source: photo({ hasAlpha: true }) });
    expect(ref.current!.state.sourceInfo!.hasAlpha).toBe(true);
    expect(screen.queryByLabelText('Background')).toBeNull();
    await choose('JPEG');
    fireEvent.change(screen.getByLabelText('Background'), { target: { value: '#ff0000' } });
    await ref.current!.getResult();
    expect(drawings.at(-1)!.fills).toEqual(['white', '#ff0000']);
  });

  it('is one that the browser can write', async () => {
    fakeImages({ writes: ['image/png'] });
    const { ref } = await open({ option: { output: { format: 'image/webp', formats: ['image/webp'] } } });
    // Another test has asked this page already, so only the result can tell.
    await expect(ref.current!.getResult()).rejects.toMatchObject({
      ...{
        code: 'format-unsupported',
        message: 'This browser cannot create WebP images. Choose another format.',
      },
    });
  });
});

describe('the size in bytes', () => {
  it('is known a moment after the last edit, and the result uses the same bytes', async () => {
    const { encoded } = fakeImages();
    const { ref } = await open();
    expect(auto('meta-size')).toHaveTextContent('Calculating…');
    await waitFor(() => expect(auto('meta-size')).toHaveTextContent('45 B'), { timeout: 2000 });
    expect(encoded).toHaveLength(1);
    await ref.current!.getResult();
    expect(encoded).toHaveLength(1);
  });

  it('is not looked for when the image is very large', async () => {
    const { encoded } = fakeImages();
    const limits = { maxSourcePixels: 1e9, maxOutputPixels: 1e9 };
    await open({ source: photo({ width: 6000, height: 5000 }), option: { limits } });
    expect(auto('meta-size')).toHaveTextContent('Measured on export');
    expect(encoded).toHaveLength(0);
  });
});
