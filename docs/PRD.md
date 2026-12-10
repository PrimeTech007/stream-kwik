# Product requirements

## Vision

Stream Kwik is a private, account-free watch-party and video-conferencing
application for 2–6 people, including the host. The product promise is:
**Watch together. Wherever you are.**

## Audience and devices

The initial host client is planned for Windows Electron. Friends join with a
room code through the existing responsive Next.js website. Android is a future
client and is not part of this sprint.

## Core flow

Host creates a temporary private room → shares its code/link → guests join with
a display name and avatar → participants see live room presence and permissions
→ host starts a media experience after the real media integration is complete.
Room state reconnects through an authenticated session while its Redis TTL is
active.

## Product scope

- Private rooms with at most six participants including the host.
- No account or login requirement for initial room participation.
- Host-controlled participant roles and permissions.
- Redis-backed temporary room, participant, and presence state.
- FastAPI HTTP endpoints and authenticated WebSocket application events.
- LiveKit/WebRTC audio/video media plane with server-issued short-lived tokens.
- Existing Next.js and Stitch design remain the guest join experience.
- Light-first design with semantic dark theme support.

## Postponed or out of scope

- PostgreSQL/Prisma persistence, user accounts, and permanent room history.
- Windows Electron implementation in Sprint 1; Android is postponed.
- Movie media transport, temporary upload, and claims that streaming works
  before a second device receives actual audio/video.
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

## Acceptance and quality

See the approved architecture and Sprint 1 acceptance results in
`docs/DECISIONS.md` and `docs/ROADMAP.md`. Never claim real video/audio,
cross-device support, or LiveKit connectivity without validating the relevant
external service and a second device.
