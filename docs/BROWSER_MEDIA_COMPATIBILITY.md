# Browser media capability report — Sprint 1

## Status

**Implementation:** A browser-only diagnostic page is available at
`/media-capabilities`. It selects a local video through
`<input type="file" accept="video/*">`, creates an object URL, and inspects
`HTMLMediaElement.captureStream()` output. It does not upload the selected file
or publish tracks to LiveKit.

**Compatibility evidence:** Not yet collected on a physical Android Chrome
device, desktop Chrome, or iOS Safari. A built page or an API-presence result is
not device compatibility evidence. The browser host flow is implemented, but
do not claim support for a target or production readiness until its result row
is completed with actual track/frame/audio observations.

## What the diagnostic checks

- Whether the video element exposes `captureStream()` or
  `mozCaptureStream()`.
- Whether a locally selected MP4 loads and decodes in that browser.
- Captured video/audio track presence, readiness, and reported settings.
- Decoded frame progression using `requestVideoFrameCallback()` or, where
  available, `getVideoPlaybackQuality()`.
- Captured audio RMS activity using a read-only Web Audio analyser connected
  to the captured audio track. The analyser is not connected to an audio output
  and is not an alternate movie-audio publishing path.
- Whether pause stops decoded-frame progression, resume advances frames, and
  seek changes media time while captured tracks remain live.
- Whether explicit stop ends captured tracks. Leaving the page also stops
  tracks and closes the analyser context; the object URL is revoked when the
  file is replaced or the page is left.

An audio track can be present while its current movie segment is silent. Test a
known audible section and record both track presence and non-zero activity.
Likewise, captured frames and audio activity do not establish that LiveKit
publishes or a guest receives them.

## Target environment results

| Environment                        | File/codec | Capture API | Video track/readiness/settings | Decoded frame progression | Audio track/activity | Pause/resume/seek | Track cleanup | Status                                                     |
| ---------------------------------- | ---------- | ----------- | ------------------------------ | ------------------------- | -------------------- | ----------------- | ------------- | ---------------------------------------------------------- |
| Android Chrome, normal mobile mode | Not tested | Not tested  | Not tested                     | Not tested                | Not tested           | Not tested        | Not tested    | **BLOCKED — physical device test required**                |
| Desktop Chrome                     | Not tested | Not tested  | Not tested                     | Not tested                | Not tested           | Not tested        | Not tested    | **BLOCKED — real local MP4/browser run required**          |
| iOS Safari                         | Not tested | Not tested  | Not tested                     | Not tested                | Not tested           | Not tested        | Not tested    | **Separate compatibility investigation; no support claim** |

For each run, record the browser version, OS/device, file container and video/
audio codecs, video dimensions, track settings/readiness, frame counter before
and after playback, measured RMS during an audible section, each playback check,
and ended track state after stop. Do not include the movie itself or any
credentials in the report.

## Web Audio fallback investigation

The page uses Web Audio only to observe activity on the audio track already
returned by media-element capture. It deliberately does not route movie audio
through `AudioContext.destination` or create a substitute publishing stream.
That path is not yet verified across target browsers; if direct capture does
not expose an audio track or activity on a target, investigate and test the
fallback on-device before implementing it.

## Compatibility limitations and gate

- `captureStream()` being defined is only an API capability check, not a
  successful media-capture result.
- Codec support depends on the selected file and browser decoder. A load/decode
  failure is reported; test a known MP4 with audible audio and moving video.
- Browser autoplay policy, backgrounding, screen lock, power saving, and
  mobile OS suspension can interrupt playback/capture. Keep the probe visible
  and unlocked during the initial tests; no uninterrupted background-hosting
  promise is made.
- The diagnostic does not test LiveKit, a remote guest, cross-network delivery,
  camera/microphone permissions, or WebSocket playback synchronization.
- No Android Chrome, desktop Chrome, or iOS Safari physical-device result is
  available as of this report. Remote guest video/audio receipt is also
  unverified. These remain blockers to claiming end-to-end browser hosting
  compatibility, not blockers to implementing the host flow.
