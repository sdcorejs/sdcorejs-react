import type { SdScanFeedback } from './scan-input.model.js';

/** Optional device feedback must never invalidate a scan. */
export function signal(feedback: SdScanFeedback | undefined, accepted: boolean) {
  if (feedback?.vibrate) {
    try {
      navigator.vibrate?.(accepted ? 40 : [60, 40, 60]);
    } catch {
      /* Some embedded browsers block vibration. */
    }
  }
  if (!feedback?.sound || typeof AudioContext === 'undefined') return;
  let audio: AudioContext | undefined;
  try {
    audio = new AudioContext();
    const context = audio;
    const tone = context.createOscillator();
    const gain = context.createGain();
    gain.gain.value = 0.04;
    tone.frequency.value = accepted ? 880 : 220;
    tone.connect(gain);
    gain.connect(context.destination);
    tone.onended = () => {
      void context.close().catch(() => undefined);
    };
    if (context.state === 'suspended') {
      void context.close().catch(() => undefined);
      return;
    }
    tone.start();
    tone.stop(context.currentTime + 0.09);
  } catch {
    void audio?.close().catch(() => undefined);
  }
}
