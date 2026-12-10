# Development log

## 2026-12-10 — Browser media capability gate

- Recorded the approved browser-only host decision: the same Next.js website
  serves hosts and guests, mobile hosting is mandatory, and Electron is
  deprecated but preserved until browser functionality is verified. Existing
  FastAPI, Redis, LiveKit, room/session contracts, and playback synchronization
  remain the architecture.
- Added `/media-capabilities`, a local-file diagnostic that does not upload the
  selected file or publish to LiveKit. It measures media-element capture API
  availability, captured video/audio tracks and settings, decoded-frame
  progression, audio RMS activity, pause/resume/seek behavior, and track stop.
- Documented the exact probe methodology and target-environment status in
  `docs/BROWSER_MEDIA_COMPATIBILITY.md`; Android Chrome, desktop Chrome, and
  iOS Safari physical results are still untested. No compatibility or remote
  media-delivery claim is made.
- Updated the active roadmap, product/architecture docs, and legacy Electron
  testing instructions to identify the browser capability gate and avoid
  treating Electron results as browser evidence.
- The route compiled in the Next.js production build and responded with HTTP 200. Browser inspection at a 390×844 viewport confirmed the title, file
  picker, and disabled-before-selection Start button. No local MP4 was selected
  in this environment, so actual capture, codec, frame, and audio results
  remain unverified. Validation passed: 21 workspace tests, web typecheck,
  targeted ESLint, Prettier on all changed files, and the Next.js production
  build. This validates the page and code health only, not device media capture.

## 2026-12-10 — Browser host flow implementation

- Implemented website host controls using the existing FastAPI room creation,
  host session, LiveKit token, and playback WebSocket contracts. The host role
  UI is selected using the participant ID returned by the API; server-side
  permissions remain authoritative.
- Added local file selection via object URL, explicit Start Streaming, decoded
  frame readiness, separate `movie-video`/`movie-audio` LiveKit publications,
  host playback/seek/rate/volume controls, independent camera/microphone
  controls, guest camera subscription, and cleanup of tracks and object URLs.
  Movie file bytes are not sent to the API or uploaded.
- Added focused coverage for missing capture tracks, duplicate publication,
  participant ID session storage, and the mocked website create-room/file
  selection flow. Validation passed: `pnpm test` (24 tests), web and media
  package typechecks, targeted ESLint, and the host-room Playwright test (1
  passed).
- At implementation review, physical Android/desktop browser compatibility
  and independent media delivery tests were not run in this workspace. The
  product owner subsequently reported that a remote guest received decoded
  movie video and playing audio in two local browser sessions. That report is
  not independently reproduced here and does not establish physical-device,
  cross-network, or cloud behavior.

## 2026-12-10 — Sprint 2 media delivery and Windows host

- Reused the Sprint 1 FastAPI room/session, token, Redis permission, and
  authenticated playback WebSocket paths. Set local `REDIS_URL` to
  `redis://127.0.0.1:6379/0`; added the app renderer CORS origin without
  displaying environment values.
- Added the shared `@stream-kwik/media` adapter with LiveKit JS SDK v2.26.3,
  explicit connection/publication state, track subscription lifecycle,
  reconnect/error handling, and cleanup.
- Added server-authoritative `movieShare` permission. Host tokens may publish
  the two named `unknown` movie tracks; member tokens cannot unless the host
  grants that permission. Camera/microphone still use their independent
  permission flags.
- Connected website room viewers to LiveKit token acquisition, movie/camera/
  audio subscriptions, explicit guest camera/microphone controls, autoplay
  recovery, and playback commands.
- Added `apps/desktop`, a React/Vite Electron development host with isolated
  renderer, sandbox, narrow file-picker IPC, sender checks, custom range-
  capable local media protocol, and explicit media permission handling.
- Implemented HTML media `captureStream()` and separate movie video/audio
  publication. Missing audio, capture support, permission, and publication
  failures are explicit; no transcoding or fake media is substituted.
- Added media, LiveKit setup, and manual acceptance docs. Automated tests and
  builds passed: 17 FastAPI tests, 16 workspace tests, typecheck, lint,
  formatting, Next.js production build, and Electron renderer build. Electron
  was launched; its real room, Redis-backed API, control WebSocket, and LiveKit
  signaling connection succeeded. The native picker selected a temporary
  H.264/AAC MP4 fixture and LiveKit acknowledged separate `movie-video` and
  `movie-audio` publications. The initial run exposed a track-reference
  cleanup issue, which was fixed and covered by a regression test. No remote
  viewer receipt was tested. A second physical viewer, actual movie content,
  camera/microphone publication, synchronized viewer playback, and
  different-network/TURN acceptance remain unverified.
- Follow-up Electron runtime check with a 45-second fixture confirmed both
  named tracks remain published during playback; at file end they stopped
  cleanly and the host control state changed to paused. The track-reference
  exception did not recur.

## 2026-12-10 — Sprint 3 guest media observability and LAN setup

- Added browser-host-derived FastAPI HTTP/WebSocket URLs when the configured
  URL is empty or loopback, so a phone visiting the web host's LAN address does
  not call its own `localhost`. Kept explicit non-loopback API configuration
  intact and added a regression test for the LAN WebSocket endpoint.
- Added opt-in `dev:web:lan` and `dev:api:lan` commands, exact PowerShell LAN
  address/firewall/service instructions, CORS setup, and a short two-device
  movie acceptance procedure. Default loopback development commands remain
  unchanged. Electron continues to use the host-local FastAPI address.
- Rechecked the existing media path: host and guest use scoped tokens for the
  same backend room ID; guest subscribes to `movie-video`/`movie-audio`, attaches
  them to browser media elements, and detaches on track removal. Guest frame
  detection and autoplay/decode feedback were added in Sprint 3's preceding
  change. LiveKit Cloud WSS configuration presence was verified without
  printing the endpoint or credentials.
- Recorded physical device acceptance as BLOCKED because no separate physical
  device or shared browser session was available. No movie file, viewer, or
  remote playback result was simulated.
- The configured LiveKit endpoint was checked without disclosure: it uses
  WSS, is non-loopback, and has a LiveKit Cloud hostname. The active Wi-Fi
  address is `192.168.1.8`, but Windows currently classifies that network as
  Public; no firewall/profile changes were made. A trusted Private Wi-Fi and
  separate guest device are still needed for the real test.
- Validation passed: 17 API tests (with one Starlette/httpx deprecation
  warning), 17 workspace tests, all-package typecheck, lint, formatting check,
  Next.js production build, and Electron renderer build. The Electron output
  retains its 904.87 kB minified chunk warning; it was not split because no
  media-safe optimization was verified.

## 2026-12-10 — Approved architecture migration / Sprint 1

- Recorded ADR-009: account-free personal-use room access, six participants
  including host, FastAPI as the only application backend, Redis ephemeral
  state, FastAPI WebSocket control events, LiveKit media tokens, PostgreSQL/
  Prisma postponed, Windows Electron planned, and Android postponed.
- The repository audit found no existing Fastify or Prisma implementation to
  preserve. Prior audit history and UI/design work are retained.
- Extended `packages/shared` and `packages/validation`; added a modular
  `services/api` with expiring Redis rooms, hashed session credentials,
  atomic participant admission, permission enforcement, WebSocket tickets,
  rate limits, and optional LiveKit server token generation.
- Connected existing create, join, guest, and room lobby surfaces to FastAPI.
  Room state and presence are real when Redis and the WebSocket are available;
  movie/audio/video media is still not implemented or claimed.
- Added API and frontend API-client tests, including JWT scope/grants and
  active LiveKit participant permission updates. Verification: 16 API tests,
  10 frontend tests, workspace typecheck, lint, and the Next.js production
  build pass. Formatting was rerun after the final documentation edits.
- Live Redis-backed API smoke checks remain to be completed. LiveKit service
  connectivity and second-device audio/video receipt are not verified; no
  media-streaming claim is made.

## 2026-12-06 — Kickoff / Phase 0 audit

- Audited the workspace: master spec, supplied local logo, original Stitch ZIP,
  and pre-existing `.vscode/settings.json`; no app or docs existed.
- Confirmed and preserved the original ZIP; extracted all 16 reference screens
  and the design-system markdown to the expected design-reference directory.
- Read the complete design-system markdown and inspected all 16 HTML screens.
- Recorded route mapping, responsive compositions, tokens, component inventory,
  and workspace baseline in `docs/`.
- Toolchain observed: Node.js `v24.14.1`, pnpm `12.8.1`.

## 2026-12-06 — Foundation and initial UI

- Set up the pnpm workspace, Next.js app, strict TypeScript configuration,
  shared packages, semantic light/dark tokens, environment validation,
  PostgreSQL/Redis development compose file, and project documentation.
- Implemented the landing, login, signup, guest-entry, create-room, join-room,
  dashboard, room-lobby preview, and settings placeholder routes.
- Room/auth submissions are local validation only. The dashboard uses truthful
  empty states; room media selection only reads local file metadata. Auth,
  room membership, participant presence, media delivery, and uploads are not
  connected.
- Removed Next.js experimental `cacheComponents` and `partialPrefetching`
  options after the existing development server showed instant-UI validation
  and client-manifest errors. These errors have not recurred in the latest
  route checks; the existing server's owning process was not confirmed, so it
  was left running and untouched.
- Verified the app routes return HTTP 200 in the existing browser session.
  At 390, 430, 844, 768, 1024, and 1440 CSS pixels, the landing and room-lobby
  pages showed no horizontal overflow. Dashboard empty states and responsive
  navigation rendered, and a local video selection displayed its filename and
  size without enabling upload or playback. Auth and guest-entry submissions
  displayed explicit non-connected-service notices.
- `pnpm typecheck`, `pnpm lint`, `pnpm test`, and `pnpm format:check` passed;
  7 unit tests passed across 2 files. The foundation production build passed
  before the latest UI work; a new build is deferred while the unknown existing
  dev server is using the shared `.next` output.

## Milestones

| Milestone                               | Status      | Evidence                                                                              |
| --------------------------------------- | ----------- | ------------------------------------------------------------------------------------- |
| Phase 0 — workspace and reference audit | Complete    | `WORKSPACE_AUDIT.md`, `UI_MAPPING.md`, `DESIGN_IMPLEMENTATION.md`                     |
| Phase 1 — monorepo foundation           | Complete    | Workspace checks and foundation build passed; see verification notes above            |
| Phase 2 — Stitch UI implementation      | In progress | Initial routes are in place; room lifecycle, cinema, settings sections, and QA remain |
