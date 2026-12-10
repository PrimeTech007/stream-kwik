# Current architecture — personal-use MVP

ADR-009 in `docs/DECISIONS.md` records the approved architecture change.
Earlier decisions are retained for history and are not the current
implementation target.

## Boundaries

- `apps/web`: the single Next.js website for hosts and room-code guests.
- `apps/desktop`: deprecated Electron prototype, retained until browser-host
  functionality is verified; not part of the active product architecture.
- `services/api`: the only application backend, implemented with FastAPI.
- `packages/shared`, `validation`, `design-system`, and `config`: existing
  packages extended in place; no duplicate contract package is introduced.
- Redis stores temporary room, participant, permission, and presence state with
  expiry. PostgreSQL/Prisma are postponed and are not in the MVP runtime path.
- FastAPI HTTP endpoints serve room management and signed LiveKit access tokens.
- Authenticated FastAPI WebSockets carry validated control and social events;
  they do not carry audio/video bytes.
- LiveKit is the media plane for audio/video. Token generation is implemented,
  and browser-host capture/publication/subscription code is implemented.
  Physical device and second-participant delivery are unverified and not
  claimed.
- Rooms support at most six participants including the host. A room code alone
  does not authorize access; every participant needs a server-issued session.

## Trust boundaries

Clients are untrusted. Authenticate every protected operation, verify room
membership and server-side permissions, validate every payload, and keep
service credentials out of client code. Redis room state is authoritative.
LiveKit grants derive from server-held participant permissions. WebSocket
tickets are short-lived, single-use, and are not sent in query strings.

## Current implementation state

The existing website, Stitch references, pnpm workspace, Redis/PostgreSQL
Compose configuration, and shared packages are preserved. The API implements
temporary Redis-backed room management, participant permissions, room
WebSockets, and optional LiveKit JWT generation. The web host flow and
browser-local media capture are implemented; the capability probe and physical
device/remote guest tests are still required before compatibility or completion
claims. No PostgreSQL/Prisma, Fastify, Socket.IO, or alternate backend is
introduced.

## Package boundaries

- `shared`: canonical TypeScript domain and realtime event types.
- `validation`: shared Zod schemas for web request/response contracts.
- `design-system`: existing Stitch-derived semantic tokens and primitives.
- `config`: shared frontend/tooling configuration.
- `database`, `realtime`, `sync-engine`, `media-engine`: postponed capabilities,
  not new packages created for Sprint 1.

Do not import server-only packages into the web bundle or introduce microservices
without a documented reason.
