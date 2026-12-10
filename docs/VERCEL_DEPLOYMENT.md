# Vercel deployment

Stream Kwik is prepared as one Vercel Services project in this repository. The root
[`vercel.json`](../vercel.json) declares a Next.js frontend service and the
existing FastAPI backend service. It does not create another project or replace
the local Docker Redis workflow.

Vercel Services are currently Beta. The repository does not contain a Vercel
project link (`.vercel/project.json`), so the Vercel dashboard's existing
project settings, branch, environment variables, and deployment logs could not
be inspected from this workspace. The configuration below is repository-side
evidence only; it is not a successful cloud deployment.

## Service layout and routing

| Service    | Root           | Runtime entrypoint            |
| ---------- | -------------- | ----------------------------- |
| `frontend` | `apps/web`     | Next.js                       |
| `backend`  | `services/api` | `app.main:app` (FastAPI ASGI) |

The API rewrite is first, so `/api/v1/*` and `/api/v1/rooms/*/ws` reach FastAPI
unchanged. All other paths, including `/`, `/rooms/*`, and Next.js assets, go to
the frontend. `/api/v1/health` and `/api/v1/health/redis` are the routed health
checks; the existing `/health` paths remain available to local development.
The API router's room create/read/join/leave, participant/permission, policy,
WebSocket-ticket, and LiveKit-token routes all use the `/api/v1/` prefix, so
they match the same backend rewrite. The WebSocket endpoint also retains its
`/api/v1/rooms/{room_code}/ws` path.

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

1. Open the existing Stream Kwik Vercel project and keep its current production
   domain. Do not create a second project for either service.
2. Set **Root Directory** to the repository root (`.`). Use the current
   top-level `services` configuration model in `vercel.json`, not the legacy
   `experimentalServices` format. Do not override the per-service frameworks,
   roots, or builds with a single-service dashboard setting.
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

### Git-triggered deployment

The repository's current branch is `main`. After confirming the Vercel
Production Branch is also `main` and reviewing `git status`, deploy by pushing
the intended changes:

```powershell
git status --short
git diff --check
git add -- README.md STREAM_KWIK_MASTER_PROJECT_CONTROL.md apps\web\components\room-lobby.tsx apps\web\components\livekit-host-media.tsx apps\web\components\media-capability-probe.tsx apps\web\app\media-capabilities\page.tsx apps\web\e2e\host-room-media.spec.ts apps\web\lib\api.ts apps\web\lib\api.test.ts packages\media\src\index.ts packages\media\src\index.test.ts services\api\app\core\config.py services\api\tests\test_config.py docs\ARCHITECTURE.md docs\BROWSER_MEDIA_COMPATIBILITY.md docs\DECISIONS.md docs\DEVELOPMENT_LOG.md docs\MEDIA_ARCHITECTURE.md docs\PRD.md docs\ROADMAP.md docs\TESTING.md docs\VERCEL_DEPLOYMENT.md
git diff --cached --check
git commit -m "Prepare Stream Kwik for Vercel deployment"
git push origin main
```

The explicit path list excludes unrelated worktree edits. Review the staged
file list and confirm no local environment files or credentials are included
before committing. The push triggers Vercel only if the `main` branch is
connected as this project's Production Branch.

## Environment variables

Set backend variables in Vercel’s **Production** environment. Add them to
**Preview** only if preview deployments should use real room services. The
"Consumed by" column identifies which service reads each value; Vercel
environment variables are configured for the project/environment. Never expose
credentials as `NEXT_PUBLIC_*`.

| Variable                   | Consumed by      | Required          | Value / notes                                                                                                                            |
| -------------------------- | ---------------- | ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `REDIS_URL`                | FastAPI backend  | Yes               | Upstash TLS TCP URL beginning `rediss://`. Production rejects missing, non-TLS, and loopback URLs.                                       |
| `LIVEKIT_URL`              | FastAPI backend  | Yes for streaming | LiveKit Cloud WSS URL, e.g. `wss://<your-livekit-host>`.                                                                                 |
| `LIVEKIT_API_KEY`          | FastAPI backend  | Yes for streaming | LiveKit API key; server-only.                                                                                                            |
| `LIVEKIT_API_SECRET`       | FastAPI backend  | Yes for streaming | LiveKit API secret; server-only.                                                                                                         |
| `CORS_ORIGINS`             | FastAPI backend  | Yes               | Include the exact deployed origin `https://<production-domain>`; no trailing slash/path. Add custom domain and any used preview origins. |
| `NEXT_PUBLIC_API_BASE_URL` | Next.js frontend | No                | Leave unset for same-origin production routing. Do not set it to localhost in production.                                                |
| `VERCEL_ENV`               | FastAPI backend  | Automatic         | Vercel-provided environment name; used to enforce production/preview Redis validation. Do not set it manually.                           |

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
Room metadata, participants, session digests, tickets, playback state, and
rate-limit counters are stored in Redis; admission and state changes use Redis
Lua scripts. WebSocket event fan-out uses Redis Pub/Sub, not process-local
state, so separate FastAPI function instances share room state.

The API reads `REDIS_URL` from the process environment (which takes precedence
over `.env`). On Vercel production/preview or when `NODE_ENV=production`, startup
requires a non-loopback TLS `rediss://` URL before attempting the connection.
Local development retains `redis://localhost:6379/0`.

The API currently does not consume `SESSION_SECRET`; room credentials are
generated randomly and stored as digests in Redis. `DATABASE_URL`, `WEB_URL`,
and `API_URL` are not needed by these Vercel services. Do not set or expose
unused values as if the application depended on them. Electron remains
deprecated and is not part of this deployment.

## Local checks before deployment

From the repository root:

```powershell
pnpm install --frozen-lockfile
pnpm typecheck
pnpm lint
pnpm test
pnpm format:check
pnpm build
pnpm test:api
uv run --directory services/api --project . python -c "from app.main import app; print(app.title)"
```

The root pnpm workspace includes `apps/*` and `packages/*`; the frontend can
therefore resolve shared workspace packages. The backend has its own existing
`pyproject.toml` and `uv.lock`. Vercel deployment builds must still be checked
from the linked project; local builds alone do not prove Vercel's independent
service builders are configured correctly. No additional `requirements.txt`,
Vercel runtime package, or speculative Python-version pin is needed for the
documented FastAPI entrypoint.

## Verify the deployed services

Replace `<production-domain>` with the one Vercel domain assigned to this
project. Do not print or paste tokens, Redis URLs, or LiveKit credentials.

### HTTP routing

Run from PowerShell:

```powershell
Invoke-RestMethod "https://<production-domain>/api/v1/health"
Invoke-RestMethod "https://<production-domain>/api/v1/health/redis"
```

Both should return `status: ok`. `/api/v1/health` is a liveness response and
does not check Redis; `/api/v1/health/redis` pings Redis and returns only a
generic status/error, not credentials or infrastructure details. Create a room
from the deployed website in one browser session and join it from a second.
Confirm the participant count changes. Use the existing UI so credentials
remain handled by the application; do not copy session credentials into logs
or reports.

### WebSocket routing and reconnect

Test this independently from the HTTP health checks:

1. Create a room and join from two separate browser sessions on the deployed
   website.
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
matches a reported Vercel-generated `vc__handler__python.py` startup failure
that occurs before the FastAPI application entrypoint is imported. It is not
evidence of a Redis, route, or FastAPI handler exception. The repository uses
the documented `services` configuration, FastAPI entrypoint, and dependency
manifest. `requires-python = ">=3.11"` permits Python 3.12, which Vercel
currently selects by default; no Python version override or `vercel-runtime`
dependency is present.

No repository-side cause or supported project-level runtime pin for this exact
generated-handler error was identified, so this task does not guess at a
version change or add a private runtime dependency. If the error occurs again,
inspect the deployment's selected Python version and build/runtime logs. If a
fresh build still fails before `app.main:app` loads, contact Vercel Support
with the deployment ID and redacted runtime trace, asking them to inspect the
generated Python runtime handler. Never include Redis or LiveKit credentials.

### Redis and LiveKit

`/api/v1/health/redis` checks a live Redis ping. Also create and join a room to
exercise the existing atomic capacity and temporary-membership operations.
Request a LiveKit token through the normal room UI and confirm the request
succeeds without exposing the token in logs. The LiveKit API key and secret
must remain backend-only; media continues directly between clients and LiveKit,
not through Vercel Functions.

Finally, test the browser host and guest against the same website domain with a
local video file. Only actual decoded remote video frames and audible audio on
a separate device count as media success. The product owner reports that this
worked in two local browser sessions; this was not independently reproduced
for this deployment preparation. No production deployment, cloud WebSocket,
cloud Redis, physical Android, or cross-network media result is claimed.

## References

- [Vercel Services](https://vercel.com/docs/services)
- [Vercel Services routing](https://vercel.com/docs/services/routing)
- [Vercel service configuration reference](https://vercel.com/docs/services/config-reference)
- [Vercel FastAPI runtime](https://vercel.com/docs/frameworks/backend/fastapi)
- [Vercel Python runtime and dependency manifests](https://vercel.com/docs/functions/runtimes/python)
- [Vercel WebSockets](https://vercel.com/docs/functions/websockets)
- [Vercel function duration](https://vercel.com/docs/functions/configuring-functions/duration)
- [Upstash Redis TCP/TLS connection details](https://upstash.com/docs/redis/howto/connect-client)
- [Reported `vc_handler` runtime failure](https://community.vercel.com/t/fastapi-deployment-fails-with-vc-handler-importerror-on-python-312/1000000090)
