# Media architecture — Sprint 2

## Planes and trust boundaries

- FastAPI remains the authority for room membership, participant grants, and
  versioned playback commands. The existing Redis-backed room API and
  authenticated WebSocket are reused.
- LiveKit carries WebRTC audio/video tracks. The application WebSocket carries
  only playback/control events; it never transports media bytes.
- The Windows Electron renderer and website both use the shared
  `@stream-kwik/media` adapter over LiveKit JS SDK v2.26.3.
- The backend issues short-lived, room-scoped tokens. Camera and microphone
  sources are permission-scoped; the `unknown` source used by the named movie
  tracks is granted only when the server-side `movieShare` permission is true.
- Participants may only enable their camera/microphone from an explicit
  control. Connecting to LiveKit does not request device access.

## Track mapping

| Published track        | LiveKit source | Publication name           | Authorization |
| ---------------------- | -------------- | -------------------------- | ------------- |
| Host movie video       | `unknown`      | `movie-video`              | `movieShare`  |
| Host movie audio       | `unknown`      | `movie-audio`              | `movieShare`  |
| Participant camera     | `camera`       | SDK camera publication     | `camera`      |
| Participant microphone | `microphone`   | SDK microphone publication | `microphone`  |

The Electron host opens the chosen local file in an HTML video element and uses
Chromium `HTMLMediaElement.captureStream()` to obtain both tracks. It publishes
the video and audio tracks separately and rolls the video track back if audio
publication fails. A missing audio track or unsupported capture API is a
visible error; a silent movie stream is not reported as successfully shared.
The host-specific `streamkwik://app/media/<opaque-id>` protocol streams the
selected file from its existing drive with byte-range support. The renderer is
never given the local filesystem path.

## Playback synchronization

The host video element remains the playback source. Authorized play, pause,
seek, and rate changes are sent through the existing authenticated WebSocket as
`playback.update`. FastAPI checks per-participant grants, persists the next
playback version in Redis, and broadcasts `playback.updated`. Both clients
ignore stale versions; on reconnect they recover from the room snapshot.
Remote viewers receive the host's continuous LiveKit tracks and do not seek a
local copy of the movie.

## Connection and resource lifecycle

The shared client reports `connected` only after `Room.connect()` resolves,
tracks successful publications only after the SDK publication event, listens
for subscribe/unsubscribe and reconnect events, and detaches listeners/tracks
when leaving. On movie track end it unpublishes both movie tracks. Electron
releases capture tracks and the selected-file reference on replacement, leave,
and window close.

The guest distinguishes LiveKit track subscription from browser video
decoding. The movie player reports a decoded frame only after the browser
signals a presented video frame (or `loadeddata` where frame callbacks are not
available), and surfaces media-element decode/playback failures and failed
LiveKit subscriptions. Audio track subscription is reported separately from
successful audible playback; actual sound must still be confirmed by a person
on the viewer device.

## Current limitation

This code path is implemented, but real media delivery is not accepted until a
real MP4, a configured LiveKit service, and a second physical device verify
movie audio/video and two-way camera/microphone. Different-network and TURN
relay behavior are also unverified. See [TESTING.md](./TESTING.md).
