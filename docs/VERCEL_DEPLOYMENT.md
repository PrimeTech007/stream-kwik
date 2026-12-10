# Vercel deployment

Stream Kwik is configured as one Vercel project in this repository. The root
[`vercel.json`](../vercel.json) declares a Next.js frontend service and the
existing FastAPI backend service. It does not create another project or replace
the local Docker Redis workflow.

Vercel Services are currently documented as Beta. This setup has not been
deployed or tested against a Vercel project; the checks below are required
before treating production routing or media as verified.

## Service layout and routing

| Service    | Root           | Runtime entrypoint            |
| ---------- | -------------- | ----------------------------- |
| `frontend` | `apps/web`     | Next.js                       |
| `backend`  | `services/api` | `app.main:app` (FastAPI ASGI) |

The API rewrite is first, so `/api/v1/*` and `/api/v1/rooms/*/ws` reach FastAPI
unchanged. All other paths, including `/`, `/rooms/*`, and Next.js assets, go to
the frontend. `/api/v1/health` and `/api/v1/health/redis` are the routed health
checks; the existing `/health` paths remain available to local development.

The backend function is capped at 300 seconds. This is intentionally finite:
Vercel WebSocket connections are subject to function duration limits and are
not unlimited persistent connections. Fluid Compute must be enabled for the
project. The web and desktop control clients reconnect with capped exponential
backoff, request a fresh short-lived WebSocket ticket, and receive the current
room snapshot from Redis. Reconnecting does not rejoin the room or restart
LiveKit media. Redis membership and playback state—not process memory—remain
authoritative.

Current documented maximum function durations with Fluid Compute are 300
seconds on Hobby, 800 seconds on Pro/Enterprise, and up to 1,800 seconds in a
Pro/Enterprise beta. This project deliberately configures 300 seconds on every
plan until a longer duration is justified and tested.

The existing Redis join operation is idempotent for a saved participant
credential. A WebSocket reconnect consumes a new ticket for that same
participant and does not add another participant.

## One-project Vercel dashboard setup

1. In Vercel, choose **Add New → Project** and import this repository once.
   Do not create a second project for either service.
2. Set **Root Directory** to the repository root (`.`). Set the project
   **Framework Preset** to **Services** and leave the service roots and
   rewrites to the root `vercel.json`.
3. Keep the existing pnpm workspace and API `uv.lock`; do not add another
   lockfile or override the per-service build configuration.
4. Enable **Fluid Compute** in the project’s Functions settings. Keep the
   configured backend duration at 300 seconds unless the selected plan and
   testing justify a different limit.
5. Add the environment variables listed below to the appropriate Vercel
   environments. Never put backend credentials in `NEXT_PUBLIC_*` or `VITE_*`
   variables.
6. In **Storage → Marketplace**, add Upstash Redis to this same Vercel project.
   Use its TLS-protected TCP connection URL for `REDIS_URL` (it should begin
   with `rediss://`). If the integration exposes only a REST URL, obtain the
   provider's Redis TCP URL instead; this application uses Redis commands,
   Lua scripts, and Pub/Sub, not the Upstash REST API.
7. Deploy once from this project. Vercel CLI commands for a linked project are:

   ```powershell
   pnpm dlx vercel@latest link
   pnpm dlx vercel@latest pull --yes --environment=production
   pnpm dlx vercel@latest build --prod
   pnpm dlx vercel@latest deploy --prebuilt --prod
   ```

   `deploy --prebuilt --prod` publishes a production deployment. Do not run it
   until the project, environment variables, and deployment are authorized.

## Environment variables

Set backend variables in Vercel’s **Production** environment (and Preview only
if preview deployments should use real room services):

| Variable             | Required    | Value / notes                                                                                                                               |
| -------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `REDIS_URL`          | Yes         | Upstash TLS TCP URL, `rediss://…`; keep it server-only.                                                                                     |
| `LIVEKIT_URL`        | For media   | LiveKit Cloud WSS URL, e.g. `wss://<your-livekit-host>`.                                                                                    |
| `LIVEKIT_API_KEY`    | For media   | LiveKit API key; server-only.                                                                                                               |
| `LIVEKIT_API_SECRET` | For media   | LiveKit API secret; server-only.                                                                                                            |
| `CORS_ORIGINS`       | Recommended | Comma-separated exact origins, e.g. `https://<production-domain>,streamkwik://app`. No trailing slash or path. Add a custom domain if used. |

The website uses same-origin API requests in production, so it does not need a
public API-origin variable. Leave `NEXT_PUBLIC_API_BASE_URL` unset in Vercel.
Only set it when intentionally using a different API origin. The local
`.env.example` keeps it empty: local Next.js development then targets port 4000
on the website's hostname, while production uses the current HTTPS origin and
its WSS equivalent.

These backend settings are optional and have defaults in
`services/api/app/core/config.py`: `ROOM_TTL_SECONDS`,
`ROOM_TOMBSTONE_GRACE_SECONDS`, `ROOM_CODE_LENGTH`, `CREATE_RATE_LIMIT`,
`JOIN_RATE_LIMIT`, `RATE_LIMIT_WINDOW_SECONDS`,
`LIVEKIT_TOKEN_TTL_SECONDS`, and `WEBSOCKET_TICKET_TTL_SECONDS`.
`API_HOST`/`API_PORT` are for local Uvicorn startup, not Vercel.

Upstash's TCP endpoint supports the existing Redis client and TLS URL, but its
connection limits can matter in serverless environments. Each active room
WebSocket opens a Redis Pub/Sub connection; test the expected number of
simultaneous rooms against the selected Upstash plan before relying on it.

The API reads `REDIS_URL` from the process environment (which takes precedence
over `.env`). On Vercel production/preview or when `NODE_ENV=production`, startup
now rejects a missing/default or loopback Redis URL before attempting the
connection. Local development retains `redis://localhost:6379/0`.

The API currently does not consume `SESSION_SECRET`; room credentials are
generated randomly and stored as digests in Redis. `DATABASE_URL`, `WEB_URL`,
and `API_URL` are not needed by these Vercel services. Do not set or expose
unused values as if the application depended on them.

Set these **build-time** values to the same public deployment origin for the
Electron host. They are public URLs, not secrets:

```powershell
$env:VITE_API_BASE_URL = "https://<production-domain>"
$env:VITE_WEB_BASE_URL = "https://<production-domain>"
pnpm build:desktop
```

`apps/desktop/vite.config.ts` reads the repository-root `.env` to preserve the
existing local setup. The root `.env.example` contains local defaults; override
the two Vite values for a production desktop renderer build. Rebuild Electron
after changing them. The current desktop package has no installer/package
script; `pnpm build:desktop` builds the renderer, not a distributable installer.

## Local checks before deployment

From the repository root:

```powershell
pnpm install --frozen-lockfile
pnpm test
pnpm test:api
pnpm typecheck
pnpm lint
pnpm format:check
pnpm build
pnpm build:desktop
uv run --directory services/api --project . python -c "from app.main import app; print(app.title)"
```

The root pnpm workspace includes `apps/*` and `packages/*`; the frontend can
therefore resolve shared workspace packages. The backend has its own existing
`pyproject.toml` and `uv.lock`. Vercel deployment builds must still be checked
from the linked project; local builds alone do not prove Vercel's independent
service builders are configured correctly.

## Verify the deployed services

Replace `<production-domain>` with the one Vercel domain assigned to this
project. Do not print or paste tokens, Redis URLs, or LiveKit credentials.

### HTTP routing

Run from PowerShell:

```powershell
Invoke-RestMethod "https://<production-domain>/api/v1/health"
Invoke-RestMethod "https://<production-domain>/api/v1/health/redis"
```

Both should return `status: ok`. Build and start the Electron host with the
production Vite values above, create a room, then join it from the deployed
website in a second browser. Confirm the participant count changes. Use the
existing UI so credentials remain handled by the application; do not copy
session credentials into logs or reports.

### WebSocket routing and reconnect

Test this independently from the HTTP health checks:

1. Create a room with the Electron host and join it from the deployed website.
2. In browser DevTools **Network → WS**, find
   `/api/v1/rooms/<room-code>/ws`. Confirm the upgrade succeeds (`101`) and the
   first server message is `room.state`.
3. Change host playback state and confirm the other participant receives
   `playback.updated` over that same control connection.
4. Interrupt and restore the guest network. Confirm a fresh WebSocket ticket is
   requested, the reconnect receives a current `room.state`, and participant
   count does not increase.
5. Leave/close both clients and confirm room membership updates. Repeat after
   the configured function duration if validating duration-triggered reconnect.

If HTTP works but the WebSocket upgrade fails, inspect the Vercel function logs,
Fluid Compute setting, rewrite order, and plan duration. Do not treat successful
HTTP routing as evidence of WebSocket support.

### Python handler import error

The backend service uses the documented FastAPI `app.main:app` entrypoint and
the function config key `app/main.py`. The reported
`ImportError: cannot import name 'vc_handler' from 'vercel_runtime.vc_init'`
comes from Vercel-generated `vc__handler__python.py`, before the application
entrypoint is imported. It indicates that the generated handler expects a
symbol that the Python runtime module in that deployment does not provide; it
is not a Redis or FastAPI application exception.

The repository does not pin or vendor `vercel-runtime`, and the service
configuration matches Vercel's documented FastAPI/Services shape. There is no
supported project-level runtime pin that can safely correct this internal
handler mismatch. Do not add a private runtime dependency or change the
frontend/API rewrites to mask it. If it persists on a fresh Vercel build, send
Vercel Support the deployment ID, selected Python version, and complete
redacted runtime trace so they can identify or refresh the incompatible
builder/runtime artifact. Never include Redis or LiveKit credentials.

### Redis and LiveKit

`/api/v1/health/redis` checks a live Redis ping. Also create and join a room to
exercise the existing atomic capacity and temporary-membership operations.
Request a LiveKit token through the normal room UI and confirm the request
succeeds without exposing the token in logs. The LiveKit API key and secret
must remain backend-only; media continues directly between clients and LiveKit,
not through Vercel Functions.

Finally, test the Electron host built with the production API URL and an
Android Chrome guest against the same website domain. Only actual decoded
remote video frames and audible audio on a separate device count as media
success. No production deployment, WebSocket, Redis, Electron, Android, or
cross-network media result is claimed by this document.

## References

- [Vercel Services](https://vercel.com/docs/services)
- [Vercel Services routing](https://vercel.com/docs/services/routing)
- [Vercel FastAPI runtime](https://vercel.com/docs/frameworks/backend/fastapi)
- [Vercel WebSockets](https://vercel.com/docs/functions/websockets)
- [Vercel function duration](https://vercel.com/docs/functions/configuring-functions/duration)
- [Upstash Redis TCP/TLS connection details](https://upstash.com/docs/redis/howto/connect-client)
