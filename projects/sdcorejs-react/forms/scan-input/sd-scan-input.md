# SdScanInput

Use this field to accept codes at a receiving desk. Try the [showcase](../../../../showcase/src/editors.tsx) at `/#scan-input` with 0008, 0008 again and X-0009. The example runs locally with camera access disabled.

```tsx
import { useState } from 'react';
import { SdScanInput, type SdScanValidator } from '@sdcorejs/react/forms/scan-input';

const check: SdScanValidator = async code =>
  code.startsWith('X-')
    ? { status: 'rejected', message: 'Parcel outside this delivery' }
    : { status: 'accepted' };

export function Receiving() {
  const [parcel, change] = useState<string | null>(null);
  return <SdScanInput label="Parcel" name="parcel" model={parcel}
    onModelChange={change} validate={check} historySize={10}
    camera="off" undoable />;
}
```

## Receiving a code

The controlled model holds the last accepted string. The text box buffers keystrokes and empties on send. Leading zeros and letter case survive. The native field requests no automatic capitalization, spelling correction or completion from the keyboard. Enter trims and submits. A keyboard scanner types a burst with gaps shorter than wedgeInterval, which defaults to 30 ms. Tab submits only a fast burst with an immediate Tab terminator. Shift+Tab and ordinary Tab retain normal navigation. Paste, deletion and composition count as typing. Escape clears a pending draft.

Pass `form`, `name` and `required` for registration. The field validates its accepted value. Use the separate `validate(code, context)` callback to check a proposed scan. The context contains source, count, an AbortSignal and an optional camera format. A pending check completes after disabling the field. Waiting codes are discarded on disable. Unmount aborts the current signal and suppresses late results.

| Option | Effect |
| --- | --- |
| duplicate | The default warn mode validates a repeat and converts a successful result into a duplicate. Block skips the validator for repeats. Allow delegates to the application for every code. |
| duplicateWindow | Counts each code over the previous 10,000 ms by default, including the oldest boundary. Counts are captured when the scan enters the queue. |
| queueSize | Five scans may wait for the active check by default. Processing follows arrival order. A queue-full error reports a refused scan and removes it from duplicate counting. |
| historySize and undoable | History stays in component memory. Zero hides it and 50 is the maximum. The small size hides history and the mode toggle. Undo removes the last eligible row and its duplicate record. The model remains unchanged. Handle onSdUndo to reverse application effects. |
| keepFocus and virtualKeyboard | Bind keepFocus with onKeepFocusChange or leave the mode toggle uncontrolled. Automatic refocus only happens if focus falls to the document body outside a dialog. The pin button inside the field toggles the same mode. Set virtualKeyboard to false for devices with a hardware scanner. |
| feedback | Sound and vibration are opt-in. Browser policy and hardware availability determine whether they play. |

When an accepted code changes the field, callbacks run in the order onModelChange, onSdChange, onSdScan. Repeated accepted codes still produce a scan event. Rejection and blocked duplicates also send onSdScanError. A full queue or failed validator produces an error and a history entry without a fabricated scan event. The ref provides formControl, focus, clear, openCamera, closeCamera and reValidate. Clear keeps session history. Remount the field to begin a new session.

## Camera

The default adapter probes BarcodeDetector support and requests media only on an explicit open. Use a secure origin. Auto mode hides the camera button without support. Camera-only mode allows manual fallback when unavailable. Set `formats` to narrow detection. A `decoder` prop takes precedence over the nearest `SdScanDecoderContext`. Pass null to disable the decoder.

```tsx
import { SdScanDecoderContext, SdScanInput } from '@sdcorejs/react/forms/scan-input';

export function KeyboardStation() {
  return <SdScanDecoderContext value={null}>
    <SdScanInput label="Package code" />
  </SdScanDecoderContext>;
}
```

The built-in adapter decodes locally. No decoding engine ships in the library. The field samples frames serially. In continuous mode a stationary code triggers once until it leaves the frame. Closing, switching devices, disabling or unmounting invalidates outstanding work and stops acquired media tracks, including late streams. The application owns any network access inside a custom decoder or validator.

## Camera and keyboard checks

The [v19 component](https://github.com/sdcorejs/sdcorejs-angular/blob/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/forms/scan-input/src/scan-input.component.ts) and its template define the access order and focus targets. The scan module is unchanged from the detector reference below.

| Interaction | Expected result |
| --- | --- |
| Mount or change decoder | Probe for support without opening a stream. A late background result cannot supersede an explicit request. |
| Open twice before the dialog appears | Only one attempt can request video. A failed decoder check reports `unsupported` with a null code. A permission refusal from the device reports `camera-denied` with the original error. |
| Call `closeCamera()` while checking support | Cancel the pending attempt, return focus and ignore late results. A later stream is stopped. |
| Press Escape inside the dialog | Stop the tracks and return focus to the field or the camera-only button. |
| Tab after ordinary text | Keep the draft and move the indicator to the mode button. Space toggles keep-focus mode and returns to the editor on activation. |

Check [keyboard and theme behavior](../../../../e2e/scan-input.spec.ts) on desktop and phone. The raw text input keeps native scanner timing. Ant Design renders the actions. The button focus outline uses the shared focus color for contrast in both themes. The accepted value, live announcements and history are independent of the active action.

## Reference and limits

Reviewed [Angular v19 scan-input](https://github.com/sdcorejs/sdcorejs-angular/tree/81176b46ae4ce4642163adc8b62b9a67483c4be8/versions/v19/projects/sdcorejs-angular/forms/scan-input) including its documented pipeline, models, wedge, decoder, camera, template and tests. The [reference comparison](../../../../scripts/parity/compare-scan.mjs) checks 15 public type declarations, all 13 formats and 102 synthetic native detector scenarios. See the [component tests](src/scan-input.component.spec.tsx) and [camera tests](src/scan-input.camera.spec.tsx).

React uses context for the Angular decoder token, a static label, a responsive dialog, persistent live regions and visible text and icons for feedback. The Ant dialog and text feedback follow the [React presentation conventions](../../../../docs/conventions/react-controls.md). Browser tests cover typed input on Chromium. Camera lifecycle tests use simulated devices. Native decoding, sound, vibration and real scanner timing still require device testing.
