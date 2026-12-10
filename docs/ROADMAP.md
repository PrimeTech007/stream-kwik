# Roadmap — browser-only hosting

The active product is a browser-based watch-party platform: hosts and guests
use the same Next.js website. FastAPI, Redis, LiveKit, shared contracts, room
authorization, and playback synchronization remain the existing architecture.
Electron is deprecated, not deleted, and must not be used as evidence that
browser hosting works. The permanent DigitalOcean migration plan is unchanged.

## Current sprint gates

| Phase                                                     | Status                                | Exit evidence                                                                                                                                                                                                                                                 |
| --------------------------------------------------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0 — Deprecate Electron and reuse browser-safe media logic | Complete                              | Electron explicitly deprecated and retained; shared browser-compatible LiveKit media/session lifecycle reused.                                                                                                                                                |
| 1 — Verify browser media capabilities                     | In progress                           | Physical Android Chrome and desktop Chrome capture tests still need actual local MP4 results; investigate iOS Safari separately.                                                                                                                              |
| 2 — Browser host room creation                            | Implemented; deployment unverified    | Website uses the existing FastAPI room/session contract and renders host controls for the server-issued host participant. Mocked E2E only; live Redis/API acceptance remains outstanding.                                                                     |
| 3 — Local movie capture and publishing                    | Implemented; cloud acceptance pending | Explicit Start captures and publishes distinct `movie-video` and `movie-audio` tracks; missing tracks fail clearly; no original file upload. Local remote receipt is owner-reported, not independently reproduced.                                            |
| 4 — Host/guest LiveKit integration                        | Implemented; cloud acceptance pending | Host and guest clients use named movie tracks and separate camera/microphone tracks. The product owner reports decoded remote video and playing audio in two local browser sessions; physical-device, cross-network, and cloud acceptance remain outstanding. |
| 5 — Mobile-first behavior                                 | Partial; physical tests required      | Responsive controls and foreground interruption warning are implemented; rotation, backgrounding, permissions, and interruption recovery require real mobile-browser testing.                                                                                 |
| 6 — Playback synchronization                              | Implemented; acceptance pending       | Host play, pause, seek, and rate updates use the existing server-authoritative WebSocket state; real end-to-end and reconnect checks remain outstanding.                                                                                                      |
| 7 — Security and deployment readiness                     | Not started                           | Role-sensitive API validation, atomic room capacity, rate limits/TTL, Vercel Python runtime, health checks, Redis, and WebSocket routing verified.                                                                                                            |

## Current evidence

The browser capability page is `/media-capabilities`; its methodology and
compatibility record are in `BROWSER_MEDIA_COMPATIBILITY.md`. The website now
has host room controls, local-file capture, LiveKit publication, guest
subscription, and playback synchronization code. Automated tests validate
control flow and cleanup, not real browser capture or remote media delivery.
The product owner reports that a remote guest received decoded movie video and
playing audio in two local browser sessions. That report has not been
independently reproduced in this workspace and does not establish physical
device, cross-network, or cloud behavior. No physical Android Chrome, desktop
Chrome, or iOS Safari results have been collected.

The existing `@stream-kwik/media` adapter provides browser-safe LiveKit room
connection, track subscription/publication lifecycle, permission checks, and
media cleanup. The existing website guest and playback synchronization remain
the integration baseline. Host UI/session code in `apps/desktop` is deprecated
and will be preserved until browser functionality is verified.

## Constraints

- Do not add a backend, media provider, database, or hosting provider.
- Do not upload the selected original movie file.
- Do not claim browser/device compatibility or production readiness before the
  capability gate has real target-browser evidence.
- Do not claim iOS support or uninterrupted mobile background hosting.
- Do not claim LiveKit publication success from an SDK object/event alone;
  verify live tracks and actual guest receipt.
- Keep Vercel as the existing single project. Do not alter the permanent
  DigitalOcean migration plan.
- Chat, reactions, advanced moderation, native Android, and file hosting remain
  out of scope.

## Next milestone

Run `/media-capabilities` and the complete host-to-guest flow with an audible
local MP4 on desktop Chrome and normal-mode Android Chrome. Record browser/OS
versions, codec details, captured track readiness/settings, frame progression,
audio RMS, playback actions, and track cleanup. Confirm remote guest video and
audible audio on a separate device/network. Investigate iOS Safari separately;
do not infer its behavior from Chromium or desktop tests.
