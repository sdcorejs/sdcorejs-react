import type {} from '@testing-library/jest-dom/vitest';
import { createRef } from 'react';
import { ConfigProvider } from 'antd';
import { act, render, screen, fireEvent, waitFor } from '@testing-library/react';
import { it, expect, vi, afterEach } from 'vitest';
import {
  SdScanInput,
  SdScanDecoderContext,
  sdBarcodeDetectorScanDecoder,
  SD_SCAN_FORMATS,
  type SdScanDecoder,
  type SdScanInputRef,
  type SdScanDetection,
} from '../index.js';

const descriptor = Object.getOwnPropertyDescriptor(navigator, 'mediaDevices');
afterEach(() => {
  if (descriptor) Object.defineProperty(navigator, 'mediaDevices', descriptor);
  else Reflect.deleteProperty(navigator, 'mediaDevices');
});
function hardware(getUserMedia: () => Promise<MediaStream>) {
  const enumerateDevices = async () =>
    ['first', 'second'].map((deviceId) => ({ kind: 'videoinput', deviceId }));
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: { getUserMedia, enumerateDevices },
  });
}
function stream(deviceId = 'first') {
  const stop = vi.fn();
  const track = { stop, getSettings: () => ({ deviceId }) };
  const media = { getTracks: () => [track], getVideoTracks: () => [track] } as unknown as MediaStream;
  return { stop, media };
}
function decoder(detect: SdScanDecoder['detect'] = async () => []): SdScanDecoder {
  return { isSupported: async () => true, detect };
}
function pendingSupport() {
  let reply!: (supported: boolean) => void;
  const promise = new Promise<boolean>((resolve) => {
    reply = resolve;
  });
  return { promise, reply };
}
const hit: SdScanDetection = { rawValue: ' LOT-7 ', format: 'qr_code' };
const camera = () => screen.findByRole('button', { name: 'Quét bằng camera' });

it('resolves only supported formats, filters detections and reuses native instances', async () => {
  const created = vi.fn();
  const support = vi.fn(async () => ['qr_code']);
  class FakeDetector {
    static getSupportedFormats = support;
    constructor(options: unknown) {
      created(options);
    }
    async detect() {
      return [hit, { rawValue: 'B', format: 'code_39' }, { rawValue: 8, format: 'qr_code' }];
    }
  }
  const doc = { defaultView: { BarcodeDetector: FakeDetector } } as unknown as Document;
  const native = sdBarcodeDetectorScanDecoder(doc);
  const video = document.createElement('video');
  expect(await native.isSupported(['aztec'])).toBe(false);
  expect(await native.isSupported(SD_SCAN_FORMATS)).toBe(true);
  expect(await native.detect(video, ['qr_code'])).toEqual([hit]);
  expect(await native.detect(video, SD_SCAN_FORMATS)).toEqual([hit]);
  expect(created).toHaveBeenCalledExactlyOnceWith({ formats: ['qr_code'] });
  expect(support).toHaveBeenCalledOnce();
  const unavailable = sdBarcodeDetectorScanDecoder({ defaultView: null } as Document);
  expect(await unavailable.isSupported(SD_SCAN_FORMATS)).toBe(false);
  expect(await unavailable.detect(video, SD_SCAN_FORMATS)).toEqual([]);
});
it('never requests permission on mount, falls back to manual entry with a null provider and reports unsupported on request', async () => {
  const request = vi.fn(async () => stream().media);
  hardware(request);
  const ref = createRef<SdScanInputRef>();
  const fail = vi.fn();
  render(
    <SdScanDecoderContext value={null}>
      <SdScanInput ref={ref} camera="only" onSdScanError={fail} />
    </SdScanDecoderContext>,
  );
  expect(await screen.findByText(/Chưa có quyền/)).toBeVisible();
  expect(screen.getByRole('textbox')).toBeEnabled();
  await act(async () => ref.current?.openCamera());
  expect(request).not.toHaveBeenCalled();
  expect(fail).toHaveBeenCalledExactlyOnceWith({ code: null, reason: 'unsupported' });
});
it('emits one trimmed camera code with its format and stops all tracks on success', async () => {
  const first = stream();
  const request = vi.fn(async () => first.media);
  hardware(request);
  const scan = vi.fn();
  const detect = vi.fn(async () => [hit]);
  const { unmount } = render(
    <ConfigProvider theme={{ token: { motion: false } }}>
      <SdScanDecoderContext value={decoder(detect)}>
        <SdScanInput formats={['qr_code']} onSdScan={scan} />
      </SdScanDecoderContext>
    </ConfigProvider>,
  );
  const trigger = await camera();
  expect(request).not.toHaveBeenCalled();
  fireEvent.click(trigger);
  await waitFor(() => expect(scan).toHaveBeenCalledOnce());
  expect(request).toHaveBeenCalledExactlyOnceWith({ video: { facingMode: 'environment' } });
  expect(scan.mock.calls[0]?.[0]).toMatchObject({
    code: 'LOT-7',
    source: 'camera',
    format: 'qr_code',
    result: { status: 'accepted' },
  });
  expect(detect).toHaveBeenCalledWith(expect.any(HTMLVideoElement), ['qr_code']);
  await waitFor(() => expect(screen.getByRole('textbox')).toHaveFocus());
  unmount();
  expect(first.stop).toHaveBeenCalledOnce();
});
it('stops a stream that resolves after unmount and ignores its answer', async () => {
  const first = stream();
  let finish!: (v: MediaStream) => void;
  const request = vi.fn(
    () =>
      new Promise<MediaStream>((resolve) => {
        finish = resolve;
      }),
  );
  hardware(request);
  const detect = vi.fn(async () => [hit]);
  const { unmount } = render(<SdScanInput decoder={decoder(detect)} />);
  fireEvent.click(await camera());
  await waitFor(() => expect(request).toHaveBeenCalledOnce());
  unmount();
  await act(async () => {
    finish(first.media);
  });
  expect(first.stop).toHaveBeenCalledOnce();
  expect(detect).not.toHaveBeenCalled();
});
it('handles a permission refusal without substituting a scan event', async () => {
  const denied = new DOMException('No', 'NotAllowedError');
  hardware(async () => {
    throw denied;
  });
  const fail = vi.fn(),
    scan = vi.fn();
  render(<SdScanInput camera="only" decoder={decoder()} onSdScanError={fail} onSdScan={scan} />);
  fireEvent.click(await camera());
  expect(await screen.findByText(/Chưa có quyền/)).toBeVisible();
  expect(fail).toHaveBeenCalledExactlyOnceWith({ code: null, reason: 'camera-denied', error: denied });
  expect(scan).not.toHaveBeenCalled();
  expect(screen.getByRole('textbox')).toHaveFocus();
});
it('switches devices, discards a pending frame and releases the new stream on manual entry', async () => {
  const first = stream(),
    second = stream('second');
  const request = vi.fn().mockResolvedValueOnce(first.media).mockResolvedValueOnce(second.media);
  hardware(request);
  const send = vi.fn();
  let finish!: (v: SdScanDetection[]) => void;
  const detect = vi.fn(
    () =>
      new Promise<SdScanDetection[]>((resolve) => {
        finish = resolve;
      }),
  );
  render(
    <ConfigProvider theme={{ token: { motion: false } }}>
      <SdScanInput camera="only" decoder={decoder(detect)} onSdScan={send} />
    </ConfigProvider>,
  );
  fireEvent.click(await camera());
  await waitFor(() => expect(detect).toHaveBeenCalledOnce());
  fireEvent.click(await screen.findByRole('button', { name: 'Đổi camera' }));
  await waitFor(() => expect(request).toHaveBeenCalledTimes(2));
  expect(request).toHaveBeenLastCalledWith({ video: { deviceId: { exact: 'second' } } });
  expect(first.stop).toHaveBeenCalledOnce();
  await act(async () => {
    finish([hit]);
  });
  expect(send).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Nhập tay' }));
  await waitFor(() => expect(screen.getByRole('textbox')).toHaveFocus());
  expect(second.stop).toHaveBeenCalledOnce();
});
it('reads a continuous code once until the frame clears and stops when disabled', async () => {
  const first = stream();
  hardware(async () => first.media);
  const send = vi.fn();
  const detect = vi
    .fn()
    .mockResolvedValueOnce([hit])
    .mockResolvedValueOnce([hit])
    .mockResolvedValueOnce([])
    .mockResolvedValue([hit]);
  const props = { decoder: decoder(detect), onSdScan: send, cameraContinuous: true };
  const { rerender } = render(<SdScanInput {...props} />);
  fireEvent.click(await camera());
  await waitFor(() => expect(send).toHaveBeenCalledTimes(2), { timeout: 3000 });
  expect(send.mock.calls[1]?.[0]?.result.status).toBe('duplicate');
  rerender(<SdScanInput {...props} disabled />);
  expect(first.stop).toHaveBeenCalledOnce();
});

it('treats a failed capability check as unsupported even if the decoder throws a permission-shaped error', async () => {
  const request = vi.fn(async () => stream().media);
  hardware(request);
  const report = vi.fn();
  const support = vi
    .fn<SdScanDecoder['isSupported']>()
    .mockResolvedValueOnce(true)
    .mockRejectedValue(new DOMException('Probe', 'NotAllowedError'));
  render(<SdScanInput decoder={{ ...decoder(), isSupported: support }} onSdScanError={report} />);
  fireEvent.click(await camera());
  await waitFor(() => expect(report).toHaveBeenCalledExactlyOnceWith({ code: null, reason: 'unsupported' }));
  expect(request).not.toHaveBeenCalled();
  expect(screen.queryByRole('button', { name: 'Quét bằng camera' })).toBeNull();
  expect(screen.getByRole('textbox')).toHaveFocus();
});

it('cancels overlapping starts before permission and restores focus even before the dialog opens', async () => {
  const request = vi.fn(async () => stream().media);
  hardware(request);
  const ref = createRef<SdScanInputRef>();
  const report = vi.fn();
  const { promise, reply } = pendingSupport();
  const support = vi.fn<SdScanDecoder['isSupported']>().mockResolvedValueOnce(true).mockReturnValue(promise);
  render(<SdScanInput ref={ref} decoder={{ ...decoder(), isSupported: support }} onSdScanError={report} />);
  const trigger = await camera();
  trigger.focus();
  fireEvent.click(trigger);
  fireEvent.click(trigger);
  expect(support).toHaveBeenCalledTimes(2);
  await act(async () => {
    ref.current?.closeCamera();
    reply(true);
  });
  expect(request).not.toHaveBeenCalled();
  expect(report).not.toHaveBeenCalled();
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.getByRole('textbox')).toHaveFocus();
});

it('ignores the original background capability answer after a newer camera open failed', async () => {
  const request = vi.fn(async () => stream().media);
  hardware(request);
  const { promise, reply } = pendingSupport();
  const support = vi.fn<SdScanDecoder['isSupported']>().mockReturnValueOnce(promise).mockResolvedValue(false);
  const ref = createRef<SdScanInputRef>();
  const report = vi.fn();
  render(
    <SdScanInput
      ref={ref}
      camera="only"
      decoder={{ ...decoder(), isSupported: support }}
      onSdScanError={report}
    />,
  );
  await act(async () => ref.current?.openCamera());
  await act(async () => {
    reply(true);
  });
  expect(report).toHaveBeenCalledExactlyOnceWith({ code: null, reason: 'unsupported' });
  expect(screen.queryByRole('button', { name: 'Quét bằng camera' })).toBeNull();
  expect(screen.getByRole('textbox')).toHaveFocus();
  expect(request).not.toHaveBeenCalled();
});

it('does not start a device after disabling or replacing an in-flight decoder', async () => {
  const request = vi.fn(async () => stream().media);
  hardware(request);
  const report = vi.fn();
  const first = pendingSupport();
  const second = pendingSupport();
  const probe = vi
    .fn<SdScanDecoder['isSupported']>()
    .mockResolvedValueOnce(true)
    .mockReturnValueOnce(first.promise)
    .mockReturnValueOnce(second.promise);
  const props = { decoder: { ...decoder(), isSupported: probe }, onSdScanError: report };
  const { rerender } = render(<SdScanInput {...props} />);
  fireEvent.click(await camera());
  rerender(<SdScanInput {...props} disabled />);
  await act(async () => {
    first.reply(true);
  });
  rerender(<SdScanInput {...props} />);
  fireEvent.click(await camera());
  expect(probe).toHaveBeenCalledTimes(3);
  rerender(<SdScanInput {...props} decoder={null} />);
  await act(async () => {
    second.reply(false);
  });
  expect(request).not.toHaveBeenCalled();
  expect(report).not.toHaveBeenCalled();
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('stops an active camera on Escape and returns focus to the camera-only trigger', async () => {
  const first = stream();
  hardware(async () => first.media);
  const report = vi.fn();
  render(
    <ConfigProvider theme={{ token: { motion: false } }}>
      <SdScanInput camera="only" decoder={decoder()} onSdScanError={report} />
    </ConfigProvider>,
  );
  const trigger = await camera();
  trigger.focus();
  fireEvent.click(trigger);
  const dialog = await screen.findByRole('dialog');
  await screen.findByRole('button', { name: 'Nhập tay' });
  fireEvent.keyDown(dialog, { key: 'Escape', code: 'Escape', keyCode: 27 });
  await waitFor(() => expect(first.stop).toHaveBeenCalledOnce());
  await waitFor(() => expect(trigger).toHaveFocus());
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(report).not.toHaveBeenCalled();
});
