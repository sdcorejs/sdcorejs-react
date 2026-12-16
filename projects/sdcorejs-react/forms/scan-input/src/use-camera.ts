import {
  createContext,
  useContext,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { sdBarcodeDetectorScanDecoder } from './scan-input.decoder.js';
import {
  SD_SCAN_FORMATS,
  type SdScanDecoder,
  type SdScanDetection,
  type SdScanFormat,
} from './scan-input.model.js';
import type { SdScanInputProps } from './scan-input.types.js';

/** Provide a shared decoder to descendant scan fields. Null disables the native fallback. */
export const SdScanDecoderContext = createContext<SdScanDecoder | null | undefined>(undefined);

type CameraProps = Pick<
  SdScanInputProps,
  'camera' | 'formats' | 'decoder' | 'cameraContinuous' | 'onSdScanError'
> & {
  enabled: boolean;
  send: (code: string, format: SdScanFormat) => void;
};
interface Session {
  stream?: MediaStream;
  timer?: ReturnType<typeof setTimeout>;
  last?: string;
}
function stopTracks(stream?: MediaStream) {
  for (const track of stream?.getTracks() ?? []) track.stop();
}
function mediaDevices() {
  return typeof navigator === 'undefined' ? undefined : navigator.mediaDevices;
}
// Checking the decoder never requests media. Probe errors indicate missing support.
async function supports(decoder: SdScanDecoder, formats: readonly SdScanFormat[]) {
  try {
    return await decoder.isSupported(formats);
  } catch {
    return false;
  }
}
export function useCamera(props: CameraProps) {
  const { camera = 'auto', enabled } = props;
  const inherited = useContext(SdScanDecoderContext);
  const override = props.decoder === undefined ? inherited : props.decoder;
  const latest = useRef(props);
  useLayoutEffect(() => {
    latest.current = props;
  });
  const decoder = useMemo(
    () =>
      override !== undefined
        ? override
        : typeof document === 'undefined'
          ? null
          : sdBarcodeDetectorScanDecoder(document),
    [override],
  );
  const key = props.formats?.length ? props.formats.join(',') : SD_SCAN_FORMATS.join(',');
  const formats = useMemo(() => key.split(',') as SdScanFormat[], [key]);
  const [supported, available] = useState<boolean>();
  const [failed, warn] = useState(false);
  const [manual, setManual] = useState(false);
  const [visible, show] = useState(false);
  const [devices, list] = useState<MediaDeviceInfo[]>([]);
  const session = useRef<Session | null>(null);
  const video = useRef<HTMLVideoElement | null>(null);
  const attach = useCallback((node: HTMLVideoElement | null) => {
    video.current = node;
    if (node) node.srcObject = session.current?.stream ?? null;
  }, []);
  function stop() {
    const current = session.current;
    session.current = null;
    if (current?.timer !== undefined) clearTimeout(current.timer);
    stopTracks(current?.stream);
    if (video.current) video.current.srcObject = null;
  }
  const source = useMemo(() => ({ decoder, camera, formats }), [decoder, camera, formats]);
  const [previous, remember] = useState(source);
  if (previous !== source) {
    remember(source);
    setManual(false);
    warn(false);
    available(undefined);
    show(false);
    list([]);
  } else if (!enabled && visible) show(false);
  useLayoutEffect(() => stop, [source, enabled]);
  useEffect(() => {
    let alive = true;
    async function check() {
      const ready =
        camera !== 'off' && decoder && mediaDevices()?.getUserMedia
          ? await supports(decoder, formats)
          : false;
      // An explicit open may have finished a more recent check in the meantime.
      if (alive) available((known) => known ?? ready);
    }
    void check();
    return () => {
      alive = false;
    };
  }, [decoder, camera, formats]);
  function close() {
    stop();
    show(false);
  }
  function fail(error?: unknown) {
    const denied =
      error != null &&
      typeof error === 'object' &&
      'name' in error &&
      ['NotAllowedError', 'PermissionDeniedError', 'SecurityError'].includes(String(error.name));
    close();
    if (!denied) available(false);
    warn(true);
    latest.current.onSdScanError?.({
      code: null,
      reason: denied ? 'camera-denied' : 'unsupported',
      ...(error === undefined ? {} : { error }),
    });
  }
  function schedule(current: Session) {
    if (session.current !== current) return;
    current.timer = setTimeout(async () => {
      if (session.current !== current || !decoder) return;
      const node = video.current;
      if (!node) {
        schedule(current);
        return;
      }
      let found: readonly SdScanDetection[] = [];
      try {
        found = await decoder.detect(node, formats);
      } catch {
        /* A frame can be unavailable while video starts. */
      }
      if (session.current !== current) return;
      const hit = found.find((v) => v.rawValue.trim() && formats.includes(v.format));
      if (!hit) current.last = undefined;
      else if (hit.rawValue !== current.last) {
        current.last = hit.rawValue;
        latest.current.send(hit.rawValue, hit.format);
        if (!latest.current.cameraContinuous) {
          close();
          return;
        }
      }
      schedule(current);
    }, 150);
  }
  async function start(deviceId?: string) {
    if (!enabled || (!deviceId && session.current)) return;
    const media = mediaDevices();
    if (camera === 'off' || !decoder || !media?.getUserMedia) return fail();
    stop();
    const current: Session = {};
    session.current = current;
    const usable = await supports(decoder, formats);
    if (session.current !== current) return;
    if (!usable) return fail();
    available(true);
    show(true);
    try {
      const stream = await media.getUserMedia({
        video: deviceId ? { deviceId: { exact: deviceId } } : { facingMode: 'environment' },
      });
      if (session.current !== current) {
        stopTracks(stream);
        return;
      }
      current.stream = stream;
      if (video.current) video.current.srcObject = stream;
      warn(false);
      if (media.enumerateDevices) {
        void media
          .enumerateDevices()
          .then((all) => {
            if (session.current === current)
              list(all.filter((entry) => entry.kind === 'videoinput' && entry.deviceId));
          })
          .catch(() => {
            /* Camera selection is optional. */
          });
      }
      schedule(current);
    } catch (error) {
      if (session.current === current) fail(error);
    }
  }
  function switchCamera() {
    if (devices.length < 2) return;
    const id = session.current?.stream?.getVideoTracks()[0]?.getSettings?.().deviceId;
    const index = devices.findIndex((item) => item.deviceId === id);
    const next = devices[(index + 1) % devices.length];
    if (next) void start(next.deviceId);
  }
  return {
    visible,
    attach,
    close,
    open: () => start(),
    switchCamera,
    canSwitch: devices.length > 1,
    warning: failed || (camera === 'only' && supported === false),
    button: camera !== 'off' && supported === true,
    only: camera === 'only' && supported === true && !failed && !manual,
    manual: () => {
      setManual(true);
      close();
    },
    failed,
  };
}
