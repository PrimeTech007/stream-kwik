# Media architecture — browser-host migration

## Planes and trust boundaries

- FastAPI remains the authority for room membership, participant grants, and
  versioned playback commands. The existing Redis-backed room API and
  authenticated WebSocket are reused.
- LiveKit carries WebRTC audio/video tracks. The application WebSocket carries
  only playback/control events; it never transports media bytes.
- The active client architecture is the Next.js website for both hosts and
  guests. The deprecated Electron renderer also uses the shared
  `@stream-kwik/media` adapter over LiveKit JS SDK v2.26.3; its results are not
  evidence of browser compatibility.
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

The web capability probe at `/media-capabilities` opens a user-selected file
from an object URL and measures capture API availability, actual captured track
readiness/settings, decoded frame progression, audio activity, playback
behavior, and track cleanup. It does not publish to LiveKit. Android Chrome,
desktop Chrome, and iOS Safari results remain unverified; see
`BROWSER_MEDIA_COMPATIBILITY.md`. Do not treat the Electron capture result as
browser compatibility evidence.

The website implements local object-URL preview, explicit movie capture and
publication as separate `movie-video` and `movie-audio` tracks, host controls,
and guest subscription using server-issued permission-scoped tokens. Missing
capture tracks are surfaced as errors; no unverified Web Audio publishing
workaround is substituted. No original movie file is uploaded. Physical
browser capture and cloud playback remain unverified. The product owner
reports decoded remote video and playing audio in two local browser sessions;
this is not independently reproduced here and does not establish physical
device, cross-network, or cloud compatibility.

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
when leaving. On movie track end it unpublishes both movie tracks. The browser
host must stop captured tracks and revoke the selected file's object URL on
replacement and leave. Electron cleanup remains legacy behavior until the
browser implementation is accepted.

The guest distinguishes LiveKit track subscription from browser video
decoding. The movie player reports a decoded frame only after the browser
signals a presented video frame (or `loadeddata` where frame callbacks are not
available), and surfaces media-element decode/playback failures and failed
LiveKit subscriptions. Audio track subscription is reported separately from
successful audible playback; actual sound must still be confirmed by a person
on the viewer device.

## Current limitation

Target-browser media capture is not validated. The product owner reports local
two-browser-session remote video/audio receipt, but no Android Chrome or
desktop Chrome device result, iOS Safari investigation, cloud LiveKit
publication, or different-network/TURN acceptance is available. See
`BROWSER_MEDIA_COMPATIBILITY.md` and `TESTING.md`.
