# STREAM KWIK — MASTER PROJECT CONTROL DOCUMENT

> **Document type:** Product + Architecture + Engineering + Agent Operating Specification  
> **Project:** Stream Kwik  
> **Status:** Baseline / Living document  
> **Primary audience:** AI coding agents, Copilot Agent Mode, developers, reviewers  
> **Workspace:** `P:\streamkwik`  
> **Stitch reference ZIP:** `P:\streamkwik\stitch_stream_kwik_ui_guide.zip`  
> **Default product theme:** Light  
> **Last updated:** 2026-12-10

## Current approved product decision — browser-only hosting

This decision supersedes conflicting platform and media-source instructions in
the historical baseline below. Stream Kwik is a browser-based watch-party
platform: hosts and guests use the same Next.js website, and mobile hosting is
mandatory. Preserve Next.js, FastAPI, Redis, LiveKit, current room/session
authorization, shared packages, and playback synchronization. Do not add a
backend, media provider, database, hosting provider, or original-file upload.

The host selects a local video in the browser and explicitly starts publishing
captured video/audio through LiveKit. Implement the flow without waiting for
manual device testing; API presence or a UI/build is not proof of working
capture. Android Chrome and desktop Chrome require actual track, frame, audio,
playback, cleanup, and remote guest receipt evidence before compatibility or
completion claims. iOS Safari is investigated separately and must not be
claimed without testing. Electron under `apps/desktop` is deprecated, but its
source must be preserved until browser functionality is verified. Do not
change the permanent DigitalOcean migration plan.

See ADR-010 in `docs/DECISIONS.md` and the current phase gates in
`docs/ROADMAP.md`. When an instruction below conflicts with this decision,
follow this decision; the conflicting section remains historical context, not
active scope.

---

## 0. READ THIS FIRST — AGENT CONTROL RULES

This document is the project's **single source of truth** for product scope, architecture, implementation order, constraints, and acceptance criteria.

Every AI agent or developer working in this repository must:

1. Read this file completely before making changes.
2. Inspect the current repository and existing work before creating, replacing, or deleting files.
3. Read the Stitch design reference and `docs/UI_MAPPING.md` before implementing UI.
4. Follow the approved architecture and phase order.
5. Update this document or the relevant project documentation when a decision changes.
6. Update `docs/DEVELOPMENT_LOG.md` after each meaningful milestone.
7. Run relevant checks and report their actual results.
8. Never claim a feature works unless it has been implemented and tested.
9. Never replace a difficult feature with a fake UI, mock success state, or misleading placeholder.
10. Never silently change product scope, core technology, media architecture, or design direction.

### 0.1 Work discipline

- Work in small, reviewable milestones.
- Prefer the next incomplete milestone over starting unrelated work.
- Do not rewrite working modules just to match personal preferences.
- Do not add dependencies without a clear reason.
- Do not create abstractions before they are needed.
- Do not introduce microservices prematurely. Use a modular monorepo with separately deployable apps/services only where justified.
- Do not start production deployment, purchase services, or use real credentials without explicit authorization.
- If blocked, document the blocker, options, trade-offs, and recommended next action.
- If requirements conflict, this document takes precedence over assumptions in generated code. Ask for clarification only when the conflict cannot be resolved safely.

### 0.2 Definition of done

A task is not complete merely because code was generated.

A task is complete only when:
- The implementation exists.
- It follows the architecture and design system.
- Types and validation are in place where applicable.
- Loading, error, empty, and permission states are considered.
- Relevant tests/checks pass.
- Known limitations are documented.
- The development log is updated.

### 0.3 Mandatory agent response format

After each milestone, report:

1. **Milestone:** name and status.
2. **Implemented:** concrete functionality.
3. **Files changed:** key files/directories.
4. **Verification:** commands run and actual pass/fail results.
5. **Limitations/blockers:** honest, specific details.
6. **Next milestone:** the next item in the roadmap.

Do not provide vague statements such as “everything is done” without evidence.

---

# 1. PRODUCT DEFINITION

## 1.1 Product vision

**Stream Kwik** is a private browser-based watch-party platform for 2–6 participants, including the host. Hosts and guests use the same Next.js website, with a FastAPI backend, temporary Redis room state, and LiveKit/WebRTC media. Electron is deprecated and retained only until browser functionality is verified.

**Product promise:** Watch together. Wherever you are.

The product should make remote shared entertainment feel effortless, natural, and enjoyable.

## 1.2 Core user experience

1. A person creates a private room.
2. The host shares an invitation link or room code.
3. Other people join from desktop, tablet, Android, or iPhone.
4. The host chooses one of two content sources:
   - Select a local video file from their device; the original file is not uploaded.
5. Participants enter the room and watch the same content.
6. Authorized participants can play, pause, seek, and interact according to room permissions.
7. Participants can communicate through voice, text chat, and emoji reactions.
8. If someone disconnects, the application attempts to reconnect and restore the latest valid room state.

## 1.3 Product decisions — approved baseline

| Decision | Approved value |
|---|---|
| Product name | Stream Kwik |
| Audience | People watching together remotely |
| Participants | 2–6 people per room, including host |
| Platforms | Same responsive website for hosts and guests; mobile hosting required |
| Delivery | Existing responsive Next.js website |
| Voice/video | LiveKit/WebRTC media; optional mic/camera and push-to-talk permissions |
| Account requirement | No login/account for initial personal-use MVP |
| Video source | Host-selected local file captured and published by the browser |
| Playback | Shared authoritative state |
| Permissions | Host and configurable participant controls |
| Theme | Light first; dark theme supported |
| Initial room type | Private / invitation-based |
| Primary language | English initially; UI copy should be easy to localize |
| OTT integration | Not part of initial MVP |
| Permanent user media library | Not part of initial MVP |

## 1.4 Explicit non-goals for initial MVP

Do not expand scope into these without a deliberate product decision:

- Netflix, Prime Video, Disney+, or other DRM-protected OTT embedding/control.
- Public social network or public room discovery.
- Unlimited participant rooms.
- Permanent cloud media library.
- User-generated video hosting platform.
- Screen sharing as the primary content mode.
- Native iOS and Android apps before validating the PWA and media constraints.
- Payments, subscriptions, ads, creator monetization.
- AI recommendations or social feeds.

---

# 2. USERS, DEVICE COMBINATIONS, AND USER FLOWS

## 2.1 Supported device combinations

All of these are product requirements, not optional polish:

1. Desktop host → Desktop viewer.
2. Desktop host → Mobile viewer.
3. Mobile host → Mobile viewer.
4. Mobile host → Desktop viewer.
5. Tablet participation where browser capabilities permit.

## 2.2 Important cross-device principle

Do not merely scale desktop UI down to mobile.

- Desktop: use wide layout for video, participant presence, and chat.
- Tablet: use a flexible layout with collapsible drawers.
- Mobile portrait: prioritize video, essential controls, one-handed use, and bottom sheets.
- Mobile landscape: maximize video area and auto-hide non-essential controls.
- The host and viewer may use different device classes in the same room.
- A participant's device layout must not change the shared room state or permissions.

## 2.3 Primary user journeys

### Journey A — create room and watch

Landing → Create room → Configure room → Room lobby → Select local file → Verify browser capability → Explicitly start streaming → Participants watch together.

### Journey B — join an existing room

Invitation link / room code → Login or guest entry → Display name/avatar → Room lobby → Wait for media/host → Join playback.

### Journey C — reconnect

Connection lost → Show reconnecting state → Reauthenticate/rejoin room → Verify membership → Fetch authoritative room state → Rejoin voice if permitted → Reconcile playback.

### Journey D — mobile browser host

Host opens the same website on mobile → Creates a room and receives a host
session → Selects a local file → Reviews capability and foreground/background
limitations → Explicitly starts streaming → Leaves or ends the room and browser
tracks are stopped.

### Journey E — local file mode

Host selects local file → Browser capability check → Validate supported file → Establish media transport → Publish media to authorized participants → Synchronize playback through room state.

The local-file flow must not be represented as successful until real media bytes/tracks reach another device and playback is verified.

---

# 3. STITCH DESIGN REFERENCE — VISUAL SOURCE OF TRUTH

## 3.1 Reference location

Original archive:

`P:\streamkwik\stitch_stream_kwik_ui_guide.zip`

Expected extracted directory:

`design-reference/stitch_stream_kwik_watch_party_platform/`

The original ZIP must be preserved.

## 3.2 Archive contents verified

The supplied archive contains the following 16 HTML screen designs and a design system markdown file:

| Reference directory | Screen |
|---|---|
| `landing_page/code.html` | Landing page |
| `sign_up/code.html` | Sign up |
| `login/code.html` | Login |
| `guest_entry/code.html` | Guest entry |
| `main_dashboard/code.html` | Main dashboard |
| `create_room/code.html` | Create room |
| `join_room/code.html` | Join room |
| `room_lobby_media_source/code.html` | Room lobby and media source |
| `media_prep_countdown/code.html` | Media preparation and countdown |
| `desktop_cinema_room/code.html` | Desktop cinema room |
| `mobile_cinema_room_portrait/code.html` | Mobile portrait cinema room |
| `mobile_cinema_room_landscape/code.html` | Mobile landscape cinema room |
| `cinema_room_participants_host_controls/code.html` | Participants and host controls |
| `settings_audio_playback_general/code.html` | Settings |
| `system_states_error_recovery/code.html` | System states and error recovery |
| `mobile_room_lobby_media_picker/code.html` | Mobile lobby and media picker |

The archive also includes:

`stream_kwik_design_system.md`

### Important reference limitation

The design-system markdown refers to a `components/` directory containing individual HTML sticker sheets for badges, buttons, cards, inputs, and typography. Those separate component sticker-sheet files were **not present in the supplied archive**.

Therefore:
- Treat the design-system markdown and 16 supplied screen HTML files as the available visual references.
- Derive reusable React components from the supplied screens.
- Do not claim to have inspected missing sticker-sheet files.
- If additional design assets are supplied later, inspect and integrate them without discarding the current design baseline.

## 3.3 Design implementation rules

- Inspect every supplied screen before implementing the corresponding route.
- Extract repeated patterns into reusable components.
- Preserve hierarchy, spacing, colours, typography, and responsive intent.
- Do not paste whole HTML documents directly into React pages.
- Do not replace the supplied visual direction with generic dashboard styling.
- Do not invent unrelated UI patterns without a clear usability reason.
- Use real application state for controls; no decorative non-functional controls.
- Use local or properly licensed assets; do not rely on temporary Stitch preview URLs.
- Keep cinema media surface dark even when the overall application theme is light.

## 3.4 Design system — exact supplied baseline

### Brand personality

Approachable, crisp, social, calm.

### Visual style

Modern light-first UI, clean structural borders, subtle tonal surface shifts, restrained elevation.

Avoid:
- Excessive gradients.
- Glassmorphism.
- Neon glows.
- Heavy drop shadows.
- Frosted glass over the video player.

### Colours

| Token / purpose | Value |
|---|---|
| Primary blue | `#315FEA` |
| Primary hover | `#244ECC` |
| Primary container | `#EEF3FF` |
| Secondary teal | `#18A999` |
| Accessible teal text | `#006B60` |
| Reaction coral | `#FF795D` |
| Background | `#F7F8FC` |
| Surface | `#FFFFFF` |
| Main text | `#182438` |
| Secondary text | `#68758A` |
| Outline | `#E5EAF1` |
| Success | `#159B83` |
| Warning | `#E7A23B` |
| Error | `#DC5555` |
| Light player surface | `#0F1C2D` |
| Dark background | `#0F1C2D` |
| Dark surface | `#182438` |
| Dark player surface | `#000000` |

The full light and dark semantic colour token definitions are in the supplied `stream_kwik_design_system.md`. Read and implement the complete token set rather than relying only on this summary.

Semantic status colours must be used only for system feedback, not decoration. Pair colour with an icon or text label.

### Typography

| Usage | Font |
|---|---|
| Headings | Afacad Flux |
| Body and UI | Radio Canada Big |
| Room codes, timestamps, file sizes | Source Code Pro |

Rules:
- Minimum body text: 14px.
- 12px reserved for compact metadata and timestamps.
- Responsive display styles above 32px must have mobile counterparts.
- Timestamps and durations use tabular numerals.

### Layout and spacing

| Device class | Supplied design rule |
|---|---|
| Desktop | `>= 1024px`; max-w-7xl standard pages; full-bleed cinema room |
| Desktop top bar | 64px |
| Desktop social sidebar | 340–380px |
| Tablet | 768–1023px; 8-column fluid grid; panels become drawers |
| Mobile | `< 768px`; 390px baseline; single-column |
| Mobile gutter | 16px |
| Minimum touch target | 44–48px |
| Mobile safe area | Respect device safe areas |
| Horizontal overflow | Avoid |

Base spacing grid: 4px / 8px.

Supplied spacing values:
- 4px, 8px, 16px, 24px, 32px.
- Section spacing: 48px.
- Standard page margin: 24px.

### Shape tokens

- Small: 6px.
- Default: 10px.
- Medium: 12px.
- Large: 16px.
- Extra large: 24px.
- Full/pill: 9999px.

### Motion

- Small state change: 100ms ease-out.
- Surface enter: 220ms decelerating.
- Surface exit: 150ms accelerating.
- Floating reactions: approximately 1200ms, never obscuring subtitles or playback controls.
- Mobile landscape player controls: approximately 200ms auto-hide fade.
- Respect `prefers-reduced-motion`.

### Product terminology

Use consistently:
- Room
- Host
- Participants
- Watch together

Avoid:
- Meeting
- Attendees
- Admin (for room host)
- Stream or broadcast as user-facing replacement for “watch together”

Use concise, sentence-case labels:
- Create room
- Join room
- Select video
- Copy invite link
- Retry connection
- Allow microphone
- Choose another file

---

# 4. TECHNICAL ARCHITECTURE — APPROVED BASELINE

## 4.1 Architecture principles

- Existing pnpm TypeScript monorepo; keep current Next.js application and UI.
- One FastAPI backend at `services/api`; do not add Fastify or duplicate backends.
- `apps/web` is the active host and guest client. `apps/desktop` is deprecated,
  preserved source only, until browser hosting is verified.
- Account-free initial personal-use MVP with server-issued room sessions.
- Redis is the source of truth for temporary room and presence state.
- PostgreSQL/Prisma persistence is postponed; preserve configuration and history.
- FastAPI WebSockets are the application control/event channel.
- LiveKit/WebRTC is the audio/video media plane.
- Separate worker process only for asynchronous jobs that justify it.
- Shared types and schemas between frontend and backend.
- Server-authoritative room and playback state.
- Media transport separated from playback synchronization.
- Voice communication separated conceptually from movie media transport.
- Object storage for uploaded media; never store video binaries in PostgreSQL.
- Redis for ephemeral state and presence.
- Keep interfaces replaceable where browser support or transport technology is uncertain.

Do not prematurely create many microservices.

## 4.2 Technology choices

| Layer | Approved baseline | Responsibility |
|---|---|---|
| Monorepo | pnpm workspaces | Package management |
| Frontend | Next.js App Router + React + TypeScript | Web/PWA UI |
| Styling | Tailwind CSS | Layout and styling |
| Components | Shadcn UI, customized to Stitch design | Accessible primitives |
| Client state | Zustand | Local UI and client state |
| Forms | React Hook Form + Zod | Form state and validation |
| Backend | Python + FastAPI | The only application API |
| Realtime | FastAPI WebSockets | Authenticated room/control events |
| Media | LiveKit / WebRTC | Real-time audio/video |
| Database | Postponed for personal-use MVP | No SQL persistence in initial runtime |
| ORM | Prisma postponed | No Prisma dependency in initial runtime |
| Ephemeral state | Redis | Temporary room, permissions, sessions, presence |
| Local media | Browser File API, object URL, HTMLMediaElement capture | Local movie capture; no file upload |
| Validation | Zod | Runtime validation |
| Tests | Vitest + Playwright | Unit, integration, E2E |
| Containers | Docker / Docker Compose | Reproducible local/prod services |
| Reverse proxy | Nginx | TLS termination/routing |
| Monitoring | Sentry-compatible integration | Error tracking |

### Technology decision caveats

1. LiveKit is the preferred candidate for voice and SFU-based distribution, not a guarantee that every local browser `File` can be published as a normal LiveKit video track.
2. A local-file media transport technical spike is mandatory before selecting the final implementation.
3. Browser APIs vary. In particular, `HTMLMediaElement.captureStream()` support is not uniform across browsers and iOS Safari.
4. PWA support does not imply native-level background playback or unrestricted file access.
5. STUN/TURN is required for robust WebRTC connectivity. TURN relay can materially increase bandwidth cost.
6. The approved personal-use MVP supports at most six participants including
   the host; it is not an unlimited-room product.

## 4.3 Logical system diagram

```text
Desktop / Android / iOS Browsers
              |
              v
       Next.js Web Client
              |
       HTTPS / WebSocket
              |
              v
       FastAPI Application API
              |
      +-------+------------------------+
      |                                |
      v                                v
 Redis temporary state         LiveKit / WebRTC
 rooms, sessions, presence     audio/video media

Local media flow:
Browser file picker -> object URL -> media element capture
       -> separate LiveKit video/audio tracks -> authorized room participants
```

This is a logical diagram. Do not assume media bytes pass through FastAPI or
WebSockets.

---

# 5. MONOREPO STRUCTURE

Use the following as the target structure. Adjust only with a documented reason.

```text
stream-kwik/
├── apps/
│   ├── web/
│   │   ├── app/
│   │   ├── components/
│   │   ├── features/
│   │   ├── hooks/
│   │   ├── stores/
│   │   ├── lib/
│   │   └── public/
│   ├── desktop/           # Deprecated; preserve until browser host is verified
│   └── android/           # Future; not implemented
├── services/
│   └── api/               # FastAPI application backend
│       └── app/
├── packages/
│   ├── shared/
│   ├── database/
│   ├── config/
│   ├── design-system/
│   ├── realtime/
│   ├── sync-engine/
│   ├── media-engine/
│   └── validation/
├── infrastructure/
│   ├── docker/
│   ├── nginx/
│   └── livekit/
├── design-reference/
├── docs/
├── scripts/
├── docker-compose.yml
├── package.json
├── pnpm-workspace.yaml
├── pnpm-lock.yaml
├── .env.example
├── .gitignore
└── README.md
```

### Package boundaries

- `shared`: domain types and shared contracts.
- `validation`: Zod schemas shared across client/server where safe.
- `database`: Prisma schema, migrations, repositories or database utilities.
- `design-system`: semantic tokens and reusable design primitives.
- `realtime`: typed FastAPI WebSocket event contracts; extend existing shared
  types rather than creating duplicate contracts.
- `sync-engine`: deterministic playback state calculations and drift logic.
- `media-engine`: media source/transport interfaces and browser capability detection.
- `config`: shared lint, TypeScript, and tooling configuration.

Avoid importing server-only packages into the browser bundle.

---

# 6. DOMAIN MODEL AND FUTURE DATABASE BASELINE

The entities below describe possible later durable records. PostgreSQL and
Prisma are postponed for the account-free personal-use MVP. The current API
stores temporary room, participant, permission, and playback state in Redis
with TTLs; do not add SQL migrations in the MVP.

## 6.1 Initial entities

### User
- id
- email (nullable only if guest model requires it)
- passwordHash or external auth identity
- displayName
- avatar
- createdAt
- updatedAt

### Room
- id
- roomCode (unique, short-lived, non-guessable enough when combined with authorization)
- name
- hostUserId / hostParticipantId as appropriate
- status
- privacy
- maxParticipants (must not exceed 6, including the host, in MVP)
- createdAt
- expiresAt
- closedAt

### Participant
- id
- roomId
- userId or guest identity
- displayName
- avatar
- role (HOST, CO_HOST, PARTICIPANT)
- connectionStatus
- joinedAt
- leftAt

### MediaAsset
- id
- roomId
- sourceType (LOCAL_HOST or TEMPORARY_UPLOAD)
- filename
- mimeType
- sizeBytes
- durationSeconds where available
- status
- createdAt
- expiresAt

Do not persist a local host's actual file path or assume the server can access a browser-local file.

### Upload
- id
- mediaAssetId
- storageKey
- uploadStatus
- bytesUploaded
- expiresAt
- createdAt

### PlaybackSession
- id
- roomId
- status
- positionSeconds
- playbackRate
- version
- updatedAt
- updatedByParticipantId

### Message
- id
- roomId
- participantId
- content
- createdAt

### RoomEvent
- id
- roomId
- eventType
- eventPayload (validated, avoid secrets)
- sequence/version
- createdAt

## 6.2 Data rules

- A room has a maximum of six active participants, including the host.
- One active media asset per room in the initial MVP.
- A room has one authoritative playback state.
- Room state changes must be authorized server-side.
- Redis stores temporary room state, sessions, permissions, and presence.
- PostgreSQL durable records and Prisma are postponed.
- Do not persist every playback tick.
- Apply retention and deletion policies to guest data, room history, messages, and temporary media.
- Avoid collecting unnecessary personal data.

The exact schema, indexes, constraints, and cascade behavior must be documented in `docs/DATABASE.md` before migrations are treated as stable.

---

# 7. AUTHENTICATION, GUESTS, ROOMS, AND PERMISSIONS

## 7.1 Authentication

Initial MVP:
- Account-free guest entry with display name and avatar.
- Secure session handling.
- Room-scoped session leave/revocation.
- Session expiry and revocation.

Email/password account UI is preserved but paused and is not required for room
participation in the initial MVP.

Guest access must still use a server-issued identity/session and room authorization. Do not trust a client-provided display name as proof of membership.

## 7.2 Room lifecycle

Initial room states may include:
- WAITING
- PREPARING
- READY
- PLAYING
- PAUSED
- RECOVERING
- ENDED
- EXPIRED

Define allowed state transitions in code and documentation.

Room lifecycle must handle:
- Create.
- Join.
- Leave.
- Full room.
- Host disconnect.
- Host return.
- Room close.
- Expiry.

Host migration is a future/recovery policy, not an assumed automatic behavior. Define what happens if the host disappears, especially in local-file mode where the host is the media source.

## 7.3 Permissions

Initial roles:
- HOST
- CO_HOST
- PARTICIPANT

Possible permissions:
- Invite participants.
- Select/replace media.
- Start playback.
- Play/pause.
- Seek.
- Change playback rate.
- Mute own microphone.
- Remove participant (host/co-host only).
- Change room controls.

The room's permission configuration must be enforced on the server, not only hidden in the UI.

A participant may be allowed to control playback even if they are not the host, depending on room settings.

---

# 8. REALTIME AND PLAYBACK SYNCHRONIZATION

## 8.1 Separation of concerns

FastAPI WebSockets handle:
- Room membership events.
- Playback commands and state broadcasts.
- Chat and reactions.
- Participant presence.
- Application control and presence updates only.

WebRTC/LiveKit handles:
- Voice and video media.
- Peer/SFU media transport as selected by the media architecture.

Do not send audio/video or movie binary chunks through application WebSockets.

## 8.2 Authoritative playback state

Baseline model:

```ts
interface PlaybackState {
  status: "playing" | "paused";
  positionSeconds: number;
  playbackRate: number;
  updatedAt: number;
  version: number;
  updatedByParticipantId: string;
}
```

The server is authoritative.

When status is `playing`, expected position is estimated from the last authoritative position, server timestamp, and playback rate.

## 8.3 Playback command flow

1. Client sends a command with room ID, event ID, and expected state version.
2. Server authenticates the participant.
3. Server verifies room membership.
4. Server checks playback permissions.
5. Server validates command and position bounds.
6. Server updates authoritative state and increments version.
7. Server broadcasts the accepted state.
8. Clients reconcile their local player.
9. Clients reject or ignore stale state versions.

## 8.4 Synchronization requirements

- Play.
- Pause.
- Seek.
- Playback rate.
- Late join.
- Drift detection.
- Small drift correction.
- Large drift correction.
- Reconnect and state restore.
- Duplicate/stale event handling.
- Race handling for simultaneous commands.

Suggested initial drift policy to validate in testing:
- Small drift: gradual correction if supported by the player.
- Large drift: seek to authoritative position.
- Do not repeatedly seek for tiny timing differences.
- Do not assume identical decoder timing across devices.

The actual thresholds must be configurable and established through tests, not hard-coded as universal truth.

## 8.5 Voice behavior

- Voice is available in the room.
- Microphone is optional and can be muted.
- The user must explicitly grant microphone permission.
- Show accurate connection/mute/speaker states.
- Voice should not require the movie player to be captured as a camera stream.
- Do not claim voice is connected before the LiveKit client confirms it.

---

# 9. MEDIA ARCHITECTURE — CRITICAL RISK AREA

This is the highest-risk technical part of the project. It must be proven before being described as production-ready.

## 9.1 Mode A — host-selected local file

Expected user behavior:
- Host selects a file from their device.
- Host remains the source of the media.
- Other participants watch without independently selecting/downloading the same file.
- Playback commands remain synchronized.

Technical requirements:
- Browser file selection.
- File type/size validation.
- Browser capability detection.
- Media stream creation/transport.
- Delivery to 1–4 viewers.
- Seeking and replay behavior.
- Multiple receiver handling.
- Connection recovery.
- Host source-loss behavior.
- Mobile browser constraints.

### Mandatory technical spike

Before full media-engine implementation, build a separate proof of concept:

1. Host selects an MP4 in desktop Chrome.
2. A second device joins.
3. Actual video and audio reach the second device.
4. Play and pause synchronize.
5. Seek is tested.
6. Test a desktop-to-mobile combination.
7. Test a mobile-host combination if the browser supports the required APIs.
8. Record actual browser/device results.

Evaluate:
- File API.
- HTMLMediaElement.
- `captureStream()` / vendor-specific support where relevant.
- MediaStream.
- RTCPeerConnection.
- LiveKit custom media track options, if suitable.
- WebCodecs only if genuinely justified.
- SFU topology and upload bandwidth.

Do not assume browser compatibility based on desktop Chrome alone.

### Important limitations

- A browser-local file path is not accessible to the server.
- A selected File object is not automatically a WebRTC track.
- Browser capture APIs differ across browsers.
- iOS Safari may impose additional media and lifecycle restrictions.
- Host upload bandwidth is a limiting factor for direct P2P fan-out.
- TURN relay may increase bandwidth and operational costs.
- Seeking may require a media pipeline that supports the chosen file/track strategy.

If local browser capture cannot be verified on a device, show a clear
capability limitation and do not claim that hosting works. Temporary upload is
not an approved fallback.

## 9.2 Temporary upload — out of scope under the current product decision

Do not implement this historical flow. The selected original movie file must
not be uploaded. Local browser capture and LiveKit are the approved media path.

Requirements:
- File size limits.
- MIME and actual file validation.
- Safe filenames.
- Signed URLs with short expiry.
- Multipart upload for large files where appropriate.
- Upload progress and retry.
- Storage quotas.
- Temporary retention.
- Cleanup jobs.
- Private access only for authorized room members.
- No public permanent media URL.
- No video binary stored in PostgreSQL.

Define supported formats and browser playback limitations explicitly. A file extension alone does not guarantee codec compatibility.

## 9.3 Media abstraction

Create a stable interface such as:

```ts
type MediaSourceType = "LOCAL_HOST" | "TEMPORARY_UPLOAD";

interface MediaSourceAdapter {
  getCapabilities(): Promise<MediaCapabilities>;
  prepare(): Promise<PreparedMedia>;
  start(): Promise<void>;
  stop(): Promise<void>;
  dispose(): Promise<void>;
}
```

This is an illustrative contract, not a mandate to implement these exact method signatures without checking the chosen transport.

Keep source selection separate from transport implementation.

---

# 10. VOICE AND GROUP MEDIA

## 10.1 LiveKit baseline

Use LiveKit as the preferred voice communication layer.

Backend responsibilities:
- Generate room access tokens.
- Validate room membership.
- Enforce participant limits/permissions.
- Keep API secrets server-side.

Client responsibilities:
- Join voice room.
- Request microphone permission.
- Publish microphone audio.
- Subscribe to other participants.
- Mute/unmute.
- Show active speaker and connection status.
- Reconnect where supported.

## 10.2 SFU decision

Use LiveKit as the selected audio/video media plane for rooms of up to six
participants. Verify actual receipt on a second device before claiming media
works; do not send media bytes through FastAPI WebSockets.

Do not assume the same media transport must carry both:
- Voice communication.
- Host's browser-local movie media.

Keep the architecture capable of using separate transports if required.

---

# 11. API AND SOCKET CONTRACTS

## 11.1 REST API areas

Design versioned API routes, for example `/api/v1`.

Areas:
- `/auth`
- `/users`
- `/rooms`
- `/rooms/:roomId/participants`
- `/rooms/:roomId/media`
- `/rooms/:roomId/uploads`
- `/rooms/:roomId/playback`
- `/rooms/:roomId/voice-token`
- `/rooms/:roomId/messages`
- `/settings`

Use Zod validation and consistent error responses.

Never expose internal stack traces or secrets to clients.

## 11.2 Socket events baseline

Client-to-server examples:
- `room:join`
- `room:leave`
- `playback:play`
- `playback:pause`
- `playback:seek`
- `playback:rate-change`
- `voice:mute`
- `voice:unmute`
- `chat:message`
- `reaction:send`
- `session:reconnect`

Server-to-client examples:
- `room:state`
- `participant:joined`
- `participant:left`
- `participant:updated`
- `media:ready`
- `media:failed`
- `playback:sync`
- `chat:message`
- `reaction:received`
- `session:restore`

This list is a baseline. Define exact payload schemas, direction, authorization, acknowledgements, errors, and versioning in `docs/REALTIME_EVENTS.md`.

Do not accept arbitrary unvalidated event payloads.

---

# 12. FRONTEND ROUTES AND SCREEN MAPPING

Create routes based on the supplied 16 screen references.

| Route | Reference screen |
|---|---|
| `/` | Landing page |
| `/signup` | Sign up |
| `/login` | Login |
| `/guest` | Guest entry |
| `/dashboard` | Main dashboard |
| `/rooms/create` | Create room |
| `/rooms/join` | Join room |
| `/room/[roomId]` | Room lobby and media source |
| `/room/[roomId]/prepare` | Media preparation/countdown |
| `/room/[roomId]/watch` | Desktop/mobile cinema room |
| `/settings` | Settings overview |
| `/settings/audio` | Audio settings |
| `/settings/playback` | Playback settings |
| `/settings/general` | General settings |

Additional states may be implemented as route states, dialogs, drawers, or overlays rather than separate routes.

## 12.1 Cinema room requirements

### Desktop
- Main video area.
- Right-side participant/chat panel around the supplied design width.
- Room header.
- Playback timeline and controls.
- Voice status and controls.
- Reactions.
- Fullscreen and subtitles where supported.

### Mobile portrait
- Video near top.
- Compact participant row.
- Reachable essential controls.
- Chat and participant bottom sheets.
- Safe-area-aware controls.
- No compressed desktop sidebar.

### Mobile landscape
- Maximum practical video area.
- Auto-hide controls.
- Minimal overlays.
- Accessible voice/chat controls.
- Respect reduced-motion settings.

### All devices
- Same room state and permission model.
- Different responsive presentation.
- No horizontal overflow.
- Clear status feedback.
- No fake playback or connection state.

---

# 13. PRODUCT MODULES

Build these as coherent modules:

1. Authentication and guest identity.
2. User profile.
3. Room lifecycle and invitations.
4. Participant presence.
5. Room permissions.
6. Media source selection.
7. Local media transport.
8. Temporary upload pipeline.
9. Playback synchronization.
10. Voice communication.
11. Text chat.
12. Emoji reactions.
13. Reconnection and recovery.
14. Settings and preferences.
15. Room/media expiry and cleanup.
16. Monitoring and diagnostics.

Keep domain logic out of presentation components.

---

# 14. SECURITY, PRIVACY, AND RELIABILITY

Mandatory controls:

- Runtime input validation.
- Authentication and authorization.
- Room membership validation for every protected operation.
- Server-side role/permission enforcement.
- Rate limiting for room creation, joining, chat, and sensitive events.
- Non-guessable invitation/access tokens.
- Short-lived signed upload/download access.
- File size and content validation.
- Safe filename handling.
- CORS allowlist.
- Secure cookies/session strategy.
- Environment variable validation.
- No secrets in client bundles.
- No permanent public media URLs.
- Temporary upload expiry and cleanup.
- Log redaction for credentials/tokens.
- Data retention policy.
- Appropriate deletion behavior for expired rooms and guest data.
- Abuse prevention for room invitations and uploads.

Do not imply that end-to-end encryption exists unless it is actually designed and implemented. WebRTC transport encryption alone should not be described as application-level end-to-end encryption in all SFU configurations.

---

# 15. ERROR, LOADING, AND RECOVERY STATES

The supplied system-state reference includes:

- Waiting for host.
- Reconnecting to room.
- Poor internet connection.
- Microphone access blocked.
- Video format unsupported.
- Room full.
- No recent watch sessions.

Also implement or account for:
- Media loading.
- Media preparation failed.
- Upload failed.
- Upload cancelled.
- Host disconnected.
- Host source unavailable.
- Voice connection failed.
- Autoplay blocked.
- Unsupported local media capability.
- Session expired.
- Room ended.
- Participant joined late.
- Network offline.
- Permission denied.
- Storage quota exceeded.

Every error should:
1. Explain what happened in plain language.
2. State whether the room/content is safe.
3. Offer a clear next action.
4. Avoid false success indicators.

---

# 16. DEVELOPMENT ROADMAP AND GATES

The order below is intentional. Do not skip technical validation gates.

## Phase 0 — Workspace audit and project control

Tasks:
- Inspect existing workspace.
- Inspect/extract supplied Stitch ZIP.
- Preserve original archive.
- Read the design-system markdown.
- Inspect all 16 HTML references.
- Create project documentation.
- Map screens to routes/components.
- Identify existing files and avoid destructive overwrite.

Deliverables:
- `docs/PRD.md`
- `docs/ARCHITECTURE.md`
- `docs/UI_MAPPING.md`
- `docs/ROADMAP.md`
- `docs/DEVELOPMENT_LOG.md`
- `docs/DECISIONS.md`
- Initial repository audit.

Exit gate:
- Workspace state documented.
- All available UI references inspected.
- Architecture and product scope recorded.

## Phase 1 — Monorepo and tooling foundation

Tasks:
- pnpm workspace.
- Next.js web app.
- FastAPI service under `services/api`.
- Worker skeleton only if required.
- Shared packages.
- Strict TypeScript.
- Tailwind and Shadcn setup.
- ESLint and Prettier.
- Vitest and Playwright setup.
- Environment validation.
- Docker Compose development services.
- Design tokens and theme system.

Exit gate:
- All packages install.
- Apps start.
- TypeScript checks pass.
- Lint passes.
- Basic test suite passes.
- No real secrets committed.

## Phase 2 — UI implementation using Stitch

Tasks:
- Design system and reusable components.
- Landing page.
- Signup/login/guest entry.
- Dashboard.
- Create/join room.
- Room lobby.
- Media source selection.
- Media preparation/countdown.
- Desktop cinema room.
- Mobile portrait cinema room.
- Mobile landscape cinema room.
- Participant/host controls.
- Settings.
- System states and error recovery.

Exit gate:
- All supplied screens mapped and implemented.
- Desktop/tablet/mobile layouts reviewed.
- Light theme matches supplied design.
- Dark theme uses semantic tokens.
- All visible controls have real behavior or clearly marked not-yet-integrated behavior.
- No horizontal overflow at agreed test viewports.

## Phase 3 — FastAPI/Redis backend foundation

Tasks:
- FastAPI server.
- Environment validation.
- Redis temporary room and presence state.
- Account-free, server-issued room sessions.
- Room CRUD/lifecycle.
- Participant membership.
- Permission model.
- Authenticated FastAPI WebSockets and room joining.
- Typed contracts.

Exit gate:
- API integration tests pass.
- Room create/join/leave works.
- Participant limit enforced server-side.
- Unauthorized room actions rejected.

## Phase 4 — Media transport technical spike (critical gate)

Tasks:
- Build isolated local-file-to-second-device prototype.
- Verify actual media bytes/tracks reach viewer.
- Test audio/video.
- Test play/pause and seek.
- Test desktop-to-desktop.
- Test desktop-to-Android.
- Assess iOS Safari and mobile-host feasibility.
- Measure bandwidth and connection behavior.
- Verify LiveKit/WebRTC audio/video for up to six participants.
- Document the selected transport and fallback behavior.

Exit gate:
- Working demonstration on explicitly listed tested browser/device combinations.
- Known unsupported combinations documented.
- Transport decision recorded in `docs/MEDIA_ARCHITECTURE.md`.
- No claim of universal browser support.

If local-file capture is not viable on a target device, record the limitation
and stop the rollout for that device; do not introduce a file-upload fallback.

## Phase 5 — Playback synchronization

Tasks:
- Authoritative playback state.
- Versioned commands.
- Play/pause/seek/rate.
- Drift measurement and correction.
- Late join.
- Reconnect and state restore.
- Race/duplicate event handling.

Exit gate:
- Two or more real browser clients remain synchronized through tested actions.
- Stale/unauthorized events rejected.
- Reconnect restores the latest valid state.

## Phase 6 — Voice and social interaction

Tasks:
- LiveKit token endpoint.
- Voice join/leave.
- Microphone permission.
- Mute/unmute.
- Device selection where supported.
- Active speaker.
- Connection status.
- Chat.
- Reactions.
- Participant presence.
- Host controls.

Exit gate:
- Voice verified on at least two separate devices.
- Mute and permission states accurate.
- Chat and reactions work in shared room.
- Unauthorized controls rejected.

## Phase 7 — Temporary upload and media lifecycle

Tasks:
- Object storage integration.
- Signed upload flow.
- Multipart upload if needed.
- Upload progress/retry.
- Media validation.
- Metadata extraction.
- Optional worker/transcoding after format requirements are decided.
- Authorized playback access.
- Expiry and cleanup.
- Quotas and size limits.

Exit gate:
- Authorized upload and playback verified.
- Expired media becomes inaccessible and is cleaned up.
- Unauthorized access tests pass.

## Phase 8 — Reliability, security, and cross-device QA

Tasks:
- TURN configuration.
- ICE restart/reconnection.
- Network loss testing.
- Host disconnect behavior.
- Mobile foreground/background behavior.
- iOS Safari testing.
- Android Chrome testing.
- Desktop browser testing.
- Rate limiting.
- Security review.
- Storage cleanup.
- Logging and monitoring.
- Accessibility audit.

Exit gate:
- Known device matrix recorded.
- Critical security tests pass.
- Recovery behavior is verified.
- Remaining limitations are documented.

## Phase 9 — Production deployment and beta

Tasks:
- Production Docker configuration.
- Nginx.
- HTTPS.
- Secrets configuration.
- Database backups.
- Redis configuration.
- LiveKit/TURN deployment or managed configuration.
- Object storage configuration.
- Monitoring.
- Error reporting.
- Build and smoke tests.
- Beta onboarding and feedback process.

Exit gate:
- Production build passes.
- Health checks pass.
- Smoke tests pass.
- Backup/restore procedure documented.
- No deployment performed without explicit authorization.

### Schedule policy

Do not invent guaranteed delivery dates. Estimate after repository audit and media spike. Media compatibility, network infrastructure, and cross-device testing are major schedule variables.

---

# 17. TESTING AND QUALITY GATES

## 17.1 Tooling

Use:
- TypeScript strict checks.
- ESLint.
- Prettier check.
- Vitest.
- API integration tests.
- Socket/realtime tests.
- Playwright E2E.
- Browser/device manual test matrix for media.

## 17.2 Core test journeys

1. Register/login.
2. Guest enters with display name.
3. Host creates room.
4. Participant joins with invitation.
5. Room rejects sixth active participant.
6. Host selects local media.
7. Actual media is delivered to another device.
8. Host pauses and viewer pauses.
9. Viewer seeks and room synchronizes.
10. Late participant joins at current position.
11. Participant disconnects and reconnects.
12. Voice joins and works.
13. Microphone mute/unmute works.
14. Chat message is delivered.
15. Reaction is visible.
16. Unauthorized participant cannot control room.
17. Upload mode works.
18. Expired upload is inaccessible.
19. Mobile portrait layout works.
20. Mobile landscape layout works.
21. Desktop/mobile mixed-device room works.

## 17.3 Responsive viewports

At minimum test:
- 390 × 844 mobile portrait.
- 430 × 932 mobile portrait.
- 844 × 390 mobile landscape.
- 768 × 1024 tablet.
- 1024 × 768 compact desktop/tablet landscape.
- 1440 × 900 desktop.

These are test viewports, not a claim that every physical device has identical dimensions.

## 17.4 Quality policy

Never:
- Disable a failing test to make a build green without documenting why.
- Hide TypeScript errors with broad `any`.
- Claim media works based on a mock stream.
- Claim voice works based on a static “connected” badge.
- Claim upload works based on a fake progress bar.
- Claim mobile support based only on desktop responsive emulation.

---

# 18. ENVIRONMENT AND CONFIGURATION

Create `.env.example` with placeholders only.

Expected variable categories (exact names can be standardized by the implementation):

### Application
- NODE_ENV
- WEB_URL
- API_URL
- API_PORT
- CORS_ORIGINS

### Database
- DATABASE_URL

### Redis
- REDIS_URL

### Authentication
- SESSION_SECRET or appropriate auth secrets

### LiveKit
- LIVEKIT_URL
- LIVEKIT_API_KEY
- LIVEKIT_API_SECRET

### TURN/STUN
- TURN_URL
- TURN_USERNAME
- TURN_CREDENTIAL

### Object storage
- S3_ENDPOINT
- S3_REGION
- S3_BUCKET
- S3_ACCESS_KEY_ID
- S3_SECRET_ACCESS_KEY

### Monitoring
- SENTRY_DSN

Do not require every integration to be configured for the frontend to start in development. Clearly report missing optional integrations. Production readiness requires the relevant services to be configured and tested.

Never put secrets in `NEXT_PUBLIC_*` variables.

---

# 19. DOCUMENTATION CONTRACT

Maintain these files:

| File | Must contain |
|---|---|
| `README.md` | Setup, scripts, architecture summary, local run instructions |
| `docs/PRD.md` | Product requirements, users, flows, scope, non-goals |
| `docs/ARCHITECTURE.md` | System boundaries, data flow, packages, infrastructure |
| `docs/UI_MAPPING.md` | All 16 Stitch screens, routes, components, responsive notes |
| `docs/DATABASE.md` | ERD description, models, indexes, constraints, retention |
| `docs/API.md` | REST endpoints, request/response/error patterns |
| `docs/REALTIME_EVENTS.md` | Socket event contracts, payloads, authorization |
| `docs/MEDIA_ARCHITECTURE.md` | Local and upload media flow, compatibility matrix, transport decisions |
| `docs/SECURITY.md` | Threat model, auth, authorization, upload security, privacy |
| `docs/ROADMAP.md` | Phases, status, exit gates |
| `docs/DEVELOPMENT_LOG.md` | Chronological implementation and test record |
| `docs/DECISIONS.md` | Architecture decision records and changes |

Do not leave contradictory documentation. When a decision changes, update all affected documents.

---

# 20. ARCHITECTURE DECISION RECORDS

Record important decisions in `docs/DECISIONS.md`.

Initial decisions:

### ADR-001 — TypeScript monorepo (historical)
Decision: Use pnpm workspaces with Next.js and shared packages. Fastify was
documented in the old baseline but was not present in the audited repository.
Reason: Shared contracts, consistent tooling, manageable code boundaries.

### ADR-002 — Server-authoritative playback
Decision: Server validates and broadcasts shared playback state.
Reason: Avoid client disagreement and unauthorized control.

### ADR-003 — Separate control plane and media plane
Decision: FastAPI WebSockets for room/control events; WebRTC/LiveKit for media.
Reason: Do not transport large media through ordinary application events.

### ADR-004 — Two media source modes
Decision: Host-local media and temporary upload.
Reason: Support the product's core user experience across devices while providing a fallback.

### ADR-005 — LiveKit preferred for voice/SFU
Decision: Evaluate/use LiveKit for voice and group media where suitable.
Reason: Avoid implementing low-level SFU infrastructure from scratch.

### ADR-006 — Light-first design
Decision: Implement supplied Stitch light design first; dark theme through semantic tokens.
Reason: Match supplied design and preserve accessible daylight UI.

### ADR-007 — PWA-first (superseded)
Decision: The website remains the guest-join client; the host will use a Windows
Electron app. Android is postponed. See ADR-009 in `docs/DECISIONS.md`;
ADR-010 supersedes the platform decision and makes browser hosting active.

Any reversal or significant modification requires a new ADR with:
- Context.
- Options considered.
- Decision.
- Consequences.
- Migration impact.
- Date/status.

---

# 21. CURRENT PROJECT STATUS TEMPLATE

The current phase status is maintained in `docs/ROADMAP.md`; the table below is
the initial project template and is retained as historical guidance.

| Phase | Status |
|---|---|
| 0 — Audit and documentation | Not started |
| 1 — Monorepo foundation | Not started |
| 2 — Stitch UI implementation | Not started |
| 3 — Backend foundation | Not started |
| 4 — Local media technical spike | Not started |
| 5 — Playback synchronization | Not started |
| 6 — Voice and social features | Not started |
| 7 — Temporary upload | Not started |
| 8 — Reliability/security/QA | Not started |
| 9 — Production/beta | Not started |

Use only:
- Not started
- In progress
- Blocked
- Needs review
- Complete

Never mark a phase Complete without its exit gate evidence.

---

# 22. FIRST ACTIONS FOR THE IMPLEMENTING AGENT

On receiving this document:

1. Read this entire document.
2. Inspect `P:\streamkwik`.
3. Identify whether the project folder already contains code or is empty.
4. Verify the ZIP exists.
5. List and extract archive contents without deleting the original.
6. Read `stream_kwik_design_system.md`.
7. Inspect all 16 HTML files.
8. Record the actual workspace state.
9. Create/update the documentation files.
10. Create a screen-to-route/component mapping.
11. Create a phase checklist and development log.
12. Begin Phase 1 only after the audit is recorded.
13. Do not jump directly into a full media implementation.
14. Reach the media technical spike in the planned order and prove it with real devices.

If the current workspace differs from the expected paths, use the actual workspace path and document the discrepancy. Do not fabricate file locations.

---

# 23. FINAL PRODUCT ACCEPTANCE CRITERIA

Stream Kwik MVP is not ready for beta until:

- Users can enter securely as guests without an account in the personal-use MVP.
- A host can create a private room.
- Up to six participants, including the host, can join.
- Room membership and permissions are server-enforced.
- Both media source modes have honest, tested behavior on supported devices.
- At least one real cross-device local media flow is proven, or the unsupported device combinations have a clear upload fallback.
- Temporary upload works with authorization and expiry.
- Playback is synchronized through server-authoritative state.
- Voice works between separate devices.
- Chat and reactions work.
- Reconnection restores room state where technically possible.
- Desktop, mobile portrait, and mobile landscape UIs follow the Stitch design.
- Critical error and permission states exist.
- Security and storage cleanup checks pass.
- Production build and smoke tests pass.
- Known limitations are documented.

**Do not declare universal cross-device support unless the actual browser/device matrix proves it.**

---

# END OF MASTER PROJECT CONTROL DOCUMENT

This file governs the product and engineering direction. It is a living specification: update it deliberately when approved decisions change, and keep the implementation aligned with it.
