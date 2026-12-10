# Stream Kwik

Stream Kwik is a private, account-free, browser-based watch-party application
for rooms of up to six participants, including the host. Hosts and guests use
the same Next.js website. The Electron app is deprecated and retained only
during browser-host verification. Product scope, architecture, media
constraints, and acceptance gates are governed by
[`STREAM_KWIK_MASTER_PROJECT_CONTROL.md`](./STREAM_KWIK_MASTER_PROJECT_CONTROL.md).

## Project status

The existing website, pnpm workspace, and supplied Stitch references are
preserved. FastAPI room/session APIs use Redis temporary state and issue
LiveKit tokens. The website host flow captures a selected local movie and
publishes separate video/audio tracks through LiveKit. Actual Android,
desktop-browser, and remote guest media delivery are not yet verified and are
not claimed as working.

## Design references

The original ZIP is preserved at `stitch_stream_kwik_ui_guide.zip`; the extracted
HTML and design-system markdown are under
`design-reference/stitch_stream_kwik_watch_party_platform/`. See
[`docs/UI_MAPPING.md`](./docs/UI_MAPPING.md) and
[`docs/DESIGN_IMPLEMENTATION.md`](./docs/DESIGN_IMPLEMENTATION.md).

## Development setup

Requirements: Node.js 22+, pnpm 12.8.1, Python 3.11+, uv, and Docker Desktop.
Install dependencies from the workspace root:

```powershell
pnpm install
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
pnpm dev:infra
```

In separate terminals, start the API and web application:

```powershell
pnpm dev:api
pnpm dev
```

Redis is started by `pnpm dev:infra`; PostgreSQL is retained in Compose but is
paused and not used by the MVP. Stop the local containers with
`pnpm dev:infra:down` without removing their named data volumes.

Set `NEXT_PUBLIC_API_BASE_URL` in the root `.env` if the API is not at
`http://localhost:4000`. Set `LIVEKIT_URL`, `LIVEKIT_API_KEY`, and
`LIVEKIT_API_SECRET` for server-side token generation; never use `NEXT_PUBLIC_`
for LiveKit credentials. The frontend and room API work without LiveKit
credentials, but no media connection is then available.

Useful checks:

```powershell
pnpm test:api
pnpm typecheck
pnpm lint
pnpm format:check
pnpm test
pnpm build
```

To run just Redis, use:

```powershell
docker compose up -d redis
```

The PostgreSQL service can be enabled explicitly with its `database` profile
when a future persistence phase is approved.

## Documentation

- [Product requirements](./docs/PRD.md)
- [Architecture](./docs/ARCHITECTURE.md)
- [UI mapping](./docs/UI_MAPPING.md)
- [Design implementation](./docs/DESIGN_IMPLEMENTATION.md)
- [Component inventory](./docs/COMPONENT_INVENTORY.md)
- [Roadmap](./docs/ROADMAP.md)
- [Browser media compatibility report](./docs/BROWSER_MEDIA_COMPATIBILITY.md)
- [Development log](./docs/DEVELOPMENT_LOG.md)
- [Decisions](./docs/DECISIONS.md)
- [Workspace audit](./docs/WORKSPACE_AUDIT.md)
