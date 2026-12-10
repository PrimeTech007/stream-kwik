# Product requirements

## Vision

Stream Kwik is a private, account-free watch-party and video-conferencing
application for 2–6 people, including the host. The product promise is:
**Watch together. Wherever you are.**

## Audience and devices

Hosts and guests use the same responsive Next.js website in normal mobile and
desktop browsers. Mobile hosting is a product requirement, subject to actual
browser capture validation. Electron is deprecated and retained only until
browser functionality is verified.

## Core flow

Host creates a temporary private room and receives a host session → selects a
local video file without uploading it → explicitly starts streaming after
browser capability checks → shares the room code/link → guests join with
individual sessions and see live room presence and permissions. Room state
reconnects through an authenticated session while its Redis TTL is active.

## Product scope

- Private rooms with at most six participants including the host.
- No account or login requirement for initial room participation.
- Host-controlled participant roles and permissions.
- Redis-backed temporary room, participant, and presence state.
- FastAPI HTTP endpoints and authenticated WebSocket application events.
- LiveKit/WebRTC audio/video media plane with server-issued short-lived tokens.
- Existing Next.js and Stitch design remain the host and guest experience.
- Local movie data remains in the host browser; no original movie upload.
- Light-first design with semantic dark theme support.

## Postponed or out of scope

- PostgreSQL/Prisma persistence, user accounts, and permanent room history.
- Electron hosting, temporary upload, and claims that streaming works before
  browser capture and second-device receipt are verified.
- Public room discovery, OTT/DRM integration, payments, and permanent media
  storage.

## Functional requirements

1. A host creates a private room and receives a random room code plus a
   server-issued host session credential.
2. Guests join with a room code, display name, and avatar. Knowing the code
   alone does not grant access to existing room state.
3. The server enforces the six-person cap atomically, validates session
   credentials, and expires room data.
4. The host can change individual participant permissions and assign co-hosts.
   Clients cannot elevate their own role or permissions.
5. LiveKit tokens are room/participant scoped, short-lived, and generated only
   by the backend. Media grants reflect the participant's allowed publish
   sources and subscribe permission.
6. FastAPI WebSockets authenticate through short-lived single-use tickets,
   provide initial state/presence recovery, and validate control/chat/reaction
   events.
7. HTTP and realtime failures, full rooms, invalid/expired rooms, and
   reconnection are reported truthfully.
8. No API credentials, raw session credentials, or media bytes are written to
   Redis logs, WebSocket events, or frontend bundles.
9. The host can select a local file with a browser file picker; selection alone
   never starts capture or publication.
10. Host movie video/audio are published separately only after an explicit
    Start Streaming action and server-authorized host session.

## Acceptance and quality

See the approved architecture and Sprint 1 acceptance results in
`docs/DECISIONS.md` and `docs/ROADMAP.md`. Never claim real video/audio,
cross-device support, or LiveKit connectivity without validating the relevant
external service and a second device.
