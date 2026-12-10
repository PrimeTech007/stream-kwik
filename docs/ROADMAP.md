# Roadmap

Phase status uses only the project-approved values. A phase is not Complete
without its stated exit-gate evidence.

| Phase                           | Status      |
| ------------------------------- | ----------- |
| 0 — Audit and documentation     | Complete    |
| 1 — Monorepo foundation         | Complete    |
| 2 — Stitch UI implementation    | In progress |
| 3 — FastAPI/Redis room backend  | Complete    |
| 4 — Local media technical spike | In progress |
| 5 — Playback synchronization    | In progress |
| 6 — Voice and social features   | Not started |
| 7 — Temporary upload            | Not started |
| 8 — Reliability/security/QA     | Not started |
| 9 — Production/beta             | Not started |

## Phase 0 — audit and documentation

**Completed:** Workspace state recorded, supplied ZIP preserved/extracted,
design system and 16 screens reviewed, and initial product/architecture/UI docs
created. Missing sticker sheets are recorded as absent.

## Phase 1 — monorepo and tooling foundation

**Completed:** Established pnpm workspaces, the web app, strict TypeScript,
styling, shared packages, environment configuration, local services, and
focused checks. A foundation production build passed before the latest UI
routes were added.

**Exit gate:** All packages install; apps start; type checks, lint, formatting,
and basic tests pass; no real secrets committed.

## Phase 2 — Stitch UI

Implement all mapped screens using the shared semantic tokens and reusable
components, including the intentionally distinct desktop, portrait, and
landscape cinema compositions.

**In progress:** Landing, authentication/guest entry, room setup/join,
dashboard, room lobby, and a settings placeholder route are implemented. The
existing create/join/guest/lobby surfaces now use the room API; media and
settings capabilities remain unfinished. Remaining screens and responsive
QA are still outstanding.

## Phase 3 — FastAPI/Redis room backend

**Approved target (ADR-009):** One FastAPI backend, Redis temporary state,
server-issued guest room sessions, room lifecycle/membership and permissions,
authenticated FastAPI WebSockets, and optional LiveKit token generation. The
limit is six participants including the host. PostgreSQL/Prisma are postponed;
Fastify and Socket.IO are not introduced. The existing Next.js room forms and
lobby are wired to these services without recreating the UI.

**Sprint 1 complete:** Backend source, Redis scripts, shared contracts, and web
integration have been added. Automated tests use fakeredis; live Redis smoke
checks passed for room creation, five guest joins, six-person capacity, and
host leave. LiveKit tokens are permission-scoped.

**Sprint 2 in progress:** A shared LiveKit JS v2 layer, web guest media
subscriptions/device controls, host movie capture/publishing, Electron
development app, and versioned playback controls are implemented. Runtime
checks confirmed room creation, Redis, host LiveKit signaling, and separate
movie track publication from a temporary H.264/AAC fixture. A real user movie,
remote guest receipt, two-way camera/microphone, viewer playback
synchronization, and second-device/network acceptance remain unverified.

**Sprint 3 in progress:** The guest now distinguishes remote track subscription
from decoded movie frames, reports track subscription and browser playback/
decode failures, and offers an explicit video playback action when autoplay is
blocked. Opt-in LAN development commands and setup steps address the default
loopback-only API/web bindings. No physical two-device test was available;
remote movie audio/video, two-way media, playback synchronization, TURN, and
reconnection/cleanup remain blocked pending real-device verification.

**Exit gate:** Electron host launch; selected real MP4 video and audio
publication; website guest receives both; host and guest cameras/microphones
work; playback controls synchronize; resource cleanup works; different-network
test documents TURN behavior.

Windows Electron host is a later milestone. Android remains postponed.

## Phase 4 — local-media technical spike (critical gate)

Prove actual file media transfer to another physical device, test play/pause,
seek, and record browser/device combinations and limitations. Do not begin a
production local-file transport before documenting the decision.

## Phases 5–9

Implement authoritative playback, real LiveKit voice and social features,
private temporary uploads and cleanup, recovery/security/cross-device QA, then
production preparation only with explicit deployment authorization. Refer to
the master control document for detailed tasks and exit criteria.
