# Architecture decisions

Historical decisions are retained below to preserve project context. ADR-009 is
the current approved architecture for the personal-use MVP and supersedes
conflicting earlier backend and platform decisions.

## ADR-001 — TypeScript monorepo

- **Decision:** pnpm workspaces with Next.js and shared packages.
- **Reason:** Shared contracts with clear code boundaries.
- **Status:** Historical foundation decision; Fastify was not present in the
  audited repository and is not part of the current target.

## ADR-002 — Server-authoritative playback

- **Decision:** Server validates and broadcasts versioned shared playback state.
- **Reason:** Prevent disagreement and unauthorized control.
- **Status:** Approved baseline; not yet implemented.

## ADR-003 — Separate control and media planes

- **Decision:** FastAPI WebSockets carry room/control events; LiveKit carries
  audio/video media. Do not send media bytes through application WebSockets.
- **Reason:** Separate control from high-bandwidth media.
- **Status:** Current control/media separation; actual media transport remains
  unverified until cross-device testing.

## ADR-004 — Two media source modes

- **Decision:** Host-local media and temporary upload, with explicit capability
  and fallback behavior.
- **Reason:** Product requirements across devices while acknowledging browser
  limits.
- **Status:** Approved baseline; local transport not yet proven.

## ADR-005 — LiveKit preferred for voice/SFU

- **Decision:** Evaluate/use LiveKit for voice and group media where suitable.
- **Reason:** Avoid building low-level SFU infrastructure from scratch.
- **Status:** Preferred candidate; no voice connection is claimed.

## ADR-006 — Light-first design

- **Decision:** Implement supplied Stitch light design first; dark mode uses
  semantic tokens.
- **Reason:** Match supplied reference and maintain readable daylight UI.
- **Status:** Approved baseline.

## ADR-007 — PWA-first (superseded)

- **Decision:** Start with responsive web/PWA, not native apps.
- **Reason:** Validate cross-device requirements before native clients.
- **Status:** Superseded by ADR-009. The website remains the guest-join client;
  a Windows Electron host is planned.

## ADR-008 — Treat Stitch preview URLs as non-durable assets

- **Context:** Supplied HTML references contain remote `lh3.googleusercontent.com`
  preview images, and the workspace includes a local product logo.
- **Decision:** Do not rely on Stitch preview URLs in app code; use the local
  brand asset and local/properly licensed imagery.
- **Consequences:** Some movie/participant imagery may need designed local
  substitutes or licensed assets. Do not imply those visuals are real media.
- **Status:** Adopted during Phase 0 audit, 2026-12-06.

## ADR-009 — Personal-use MVP architecture

- **Date:** 2026-12-10
- **Status:** Approved
- **Context:** The approved product is a private, account-free watch-party and
  video-conferencing MVP. The repository audit found an existing Next.js
  frontend but no Fastify service, Prisma schema/migrations, Socket.IO server,
  Redis room registry, or LiveKit integration to migrate.
- **Decision:** Preserve the existing Next.js website and Stitch design.
  Implement one FastAPI application backend, Redis temporary room/presence
  storage, FastAPI WebSockets for authorized control events, and LiveKit for
  audio/video media. Cap rooms at six participants including the host. Require
  server-issued room sessions; a room code alone does not grant access.
  PostgreSQL/Prisma are postponed and remain out of the MVP runtime path.
  A Windows Electron host is planned; Android is postponed. Login/signup UI
  remains preserved but paused for room participation.
- **Alternatives considered:** Keep the documented Fastify/Socket.IO/PostgreSQL
  baseline; run both backends during migration; or use FastAPI as the single
  application backend. No Fastify implementation was present to justify a
  parallel runtime, and the approved MVP explicitly postpones persistence.
- **Consequences:** Shared TypeScript contracts remain canonical for the web,
  with Pydantic HTTP/WebSocket schemas on the API side. Redis is required for
  room management. LiveKit credentials remain server-only. Expiring Redis data
  is the only room persistence in this MVP. Actual media is not claimed until
  a second device confirms audio/video receipt.
- **Migration impact:** Extend existing shared/validation packages; add
  `services/api`; preserve PostgreSQL Compose configuration under an opt-in
  profile; do not delete data, migrations, UI, or design references.
