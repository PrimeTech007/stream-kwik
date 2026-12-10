# Testing — browser-host migration

## Browser host implementation and media acceptance

The current first milestone is the browser capability probe at
`/media-capabilities`; the Electron procedures and results later in this
document are historical and do not establish browser compatibility.

1. Start Redis, FastAPI, and the Next.js website using the existing development
   commands below.
2. On desktop Chrome and normal-mode Android Chrome, open
   `http://<web-host>:3000/media-capabilities` (use HTTPS for a deployed
   non-loopback origin).
3. Select an actual local MP4 with moving video and audible audio. Confirm
   selection does not start capture, then press **Start capture test**.
4. Record browser/OS versions, file container and codecs, video/audio track
   readiness and settings, decoded-frame counter progression, RMS during an
   audible section, pause/resume/seek results, and ended tracks after **Stop
   capture and tracks**. Repeat after leaving the page.
5. Repeat on iOS Safari as a separate investigation. Do not infer its behavior
   from Chrome. Enter results in
   `BROWSER_MEDIA_COMPATIBILITY.md`; do not mark a target supported from API
   presence or automated mocks alone.

The host page uses the existing FastAPI room/session contract, selects a local
file, captures separate movie tracks, and publishes them through LiveKit only
after an explicit Start action. Guests subscribe to the named movie tracks and
playback updates use the existing authenticated WebSocket. The automated test
below validates the mocked website room flow only; it does not prove real media
capture, publication, guest receipt, or audible sound.

The product owner reports that a guest in a second local browser session
received decoded movie video and playing audio through LiveKit. This is
owner-reported local evidence; the workspace did not independently reproduce
it, and it does not establish physical-device, cross-network, or cloud
deployment behavior.

## Automated checks

Run from the repository root:

```powershell
pnpm test:api
pnpm test
pnpm typecheck
pnpm lint
pnpm format:check
pnpm build
pnpm build:desktop
```

The API tests cover authorized and unauthorized token creation, host-versus-
member movie publish grants, permissions, room capacity, and authorization of
playback events. Shared media tests cover SDK connection failure, successful
publication/subscription events, the movie permission guard, capture capability,
and cleanup. They do not prove a connection to an external LiveKit service.
Host-specific automated coverage verifies that incomplete capture is cleaned
up, duplicate movie publication is rejected, the server-issued participant ID
is stored for role-aware website UI, and selecting a file does not
auto-publish. These checks do not replace physical-device testing.

## Physical browser acceptance still required

| Acceptance target                                        | Status                              |
| -------------------------------------------------------- | ----------------------------------- |
| Two local browser sessions, remote movie video and audio | Owner-reported pass; not reproduced |
| Android Chrome host, normal mobile mode, real local MP4  | Not tested                          |
| Desktop Chrome host, real local MP4                      | Not tested                          |
| Separate physical guest sees/hears movie                 | Not tested                          |
| Pause, resume, seek, playback rate, and host leave       | Not tested                          |
| Different networks, reconnect, camera/microphone         | Not tested                          |
| iOS Safari                                               | Separate investigation; not tested  |

## Existing development setup

1. Copy `.env.example` to `.env` if needed and configure Redis, API CORS,
   `LIVEKIT_URL`, `LIVEKIT_API_KEY`, and `LIVEKIT_API_SECRET`.
2. Start Redis with `pnpm dev:infra`.
3. Start FastAPI with `pnpm dev:api`.
4. Start the website with `pnpm dev`.

The Electron application is deprecated. Do not use it as acceptance evidence
for the active browser-host product.

## Historical Electron same-Wi-Fi test (deprecated)

The following legacy procedure and acceptance tables document previous
Electron experiments only. They are retained for history and are not the
current product test. Use the browser capability gate above.

The root `.env` must contain Redis settings and a configured LiveKit Cloud
`wss://` URL, API key, and API secret. Keep the key and secret in FastAPI only;
do not print them or use `NEXT_PUBLIC_` variables for them. The LAN procedure
uses HTTP, so only use a trusted private Wi-Fi network. Ports: web `3000`,
FastAPI `4000`, Redis `6379` local-only, plus outbound LiveKit WSS/WebRTC.

On the Windows host, find its active private IPv4 address:

```powershell
$LanIP = Get-NetConnectionProfile |
  Where-Object { $_.NetworkCategory -eq "Private" -and $_.IPv4Connectivity -ne "Disconnected" } |
  ForEach-Object {
    Get-NetIPAddress -InterfaceIndex $_.InterfaceIndex -AddressFamily IPv4 -AddressState Preferred |
      Where-Object { $_.IPAddress -notlike "169.254.*" } |
      Select-Object -First 1 -ExpandProperty IPAddress
  } |
  Select-Object -First 1
if (-not $LanIP) {
  Get-NetConnectionProfile | Select-Object InterfaceAlias, NetworkCategory, IPv4Connectivity
  throw "No active private IPv4 address found. Only mark your own trusted home Wi-Fi as Private, then retry."
}
"Open http://${LanIP}:3000/rooms/join on the guest device."
```

In four separate PowerShell terminals on Device A:

1. `pnpm dev:infra`
2. Replace the sample address below with `$LanIP`; then run:

   ```powershell
   $LanIP = "192.168.1.20"
   $env:CORS_ORIGINS = "http://localhost:3000,http://${LanIP}:3000,streamkwik://app"
   pnpm dev:api:lan
   ```

3. In another terminal:

   ```powershell
   $LanIP = "192.168.1.20"
   $env:NEXT_PUBLIC_API_BASE_URL = "http://${LanIP}:4000"
   pnpm dev:web:lan
   ```

4. In another terminal:

   ```powershell
   $LanIP = "192.168.1.20"
   $env:VITE_API_BASE_URL = "http://127.0.0.1:4000"
   $env:VITE_WEB_BASE_URL = "http://${LanIP}:3000"
   pnpm dev:desktop
   ```

If needed, allow only the two app ports on the Windows Private firewall
profile from an elevated PowerShell, then remove the rule after the test:

```powershell
New-NetFirewallRule -Name "StreamKwik-Dev-LAN" -DisplayName "Stream Kwik development LAN" -Direction Inbound -Action Allow -Protocol TCP -LocalPort 3000,4000 -Profile Private
```

After testing, remove it:

```powershell
Remove-NetFirewallRule -Name "StreamKwik-Dev-LAN"
```

**Device A — Windows host:** In Electron, create a room, choose a real MP4
with video and audio, and start playback. Share the room code.

**Device B — another phone/laptop on the same Wi-Fi:** Open
`http://<HOST-LAN-IP>:3000/rooms/join`, enter the room code, and join. Wait
for **Movie frame decoded**, confirm the movie is visibly moving, and verify
the movie audio is audible. Track subscription alone does not count.

Troubleshooting: check `http://<HOST-LAN-IP>:4000/health`; verify FastAPI's
CORS origin exactly matches `http://<HOST-LAN-IP>:3000`; restart Next.js after
changing `NEXT_PUBLIC_API_BASE_URL`; confirm the LiveKit URL is WSS and
reachable; check the guest media error for decode failures; choose an MP4 the
host Chromium can decode (first try H.264 video/AAC audio); press **Enable
audio** if the browser blocks audio. Do not open Redis port 6379 or disable
Windows Firewall. For cross-network tests, use secure reachable hosting and
assess TURN separately.

## Manual media acceptance record

| #   | Acceptance criterion                    | Status      | Evidence / limitation                                                                                                                                      |
| --- | --------------------------------------- | ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Electron host application starts        | PASS        | Windows development window launched and rendered.                                                                                                          |
| 2   | Host creates a real room                | PASS        | Electron created a room using FastAPI/Redis, fetched a token, connected its control WebSocket, and reached LiveKit `connected`.                            |
| 3   | Host selects a local file               | PARTIAL     | Native picker selected a temporary H.264/AAC MP4 fixture; no user movie file was tested.                                                                   |
| 4   | Movie video track is published          | PARTIAL     | LiveKit SDK reported `movie-video` published from the fixture; it stopped when the file ended. Remote receipt is unverified.                               |
| 5   | Movie audio track is published          | PARTIAL     | LiveKit SDK reported `movie-audio` published from the fixture; it stopped when the file ended. Remote playback is unverified.                              |
| 6   | Host camera is published                | NOT STARTED | Device publication was not exercised.                                                                                                                      |
| 7   | Host microphone is published            | NOT STARTED | Device publication was not exercised.                                                                                                                      |
| 8   | Website guest joins using room code     | NOT STARTED | No website guest session was run in this acceptance pass.                                                                                                  |
| 9   | Guest receives actual movie video       | BLOCKED     | No separate viewer/physical device verified receipt.                                                                                                       |
| 10  | Guest hears actual movie audio          | BLOCKED     | No separate viewer/physical device verified audio.                                                                                                         |
| 11  | Guest camera reaches host               | BLOCKED     | Two-way device test not performed.                                                                                                                         |
| 12  | Guest microphone reaches host           | BLOCKED     | Two-way device test not performed.                                                                                                                         |
| 13  | Playback controls synchronize           | PARTIAL     | Host control channel connected and sent the paused state at file end; viewer synchronization was not observed.                                             |
| 14  | Unauthorized media publication rejected | PARTIAL     | Automated API tests and runtime-issued tokens confirm members lack the `unknown` movie source unless authorized; a forbidden publish attempt was not made. |
| 15  | Resources clean up when leaving         | PARTIAL     | Automated lifecycle tests pass; movie tracks stopped at file end and Electron leave returned to setup. Window-close cleanup remains unverified.            |

The local MP4 was generated solely as a codec/capture fixture. Its video and
audio tracks were published to the configured LiveKit service, but this is not
evidence that another participant received them. The real host/viewer and
different-network/TURN acceptance remains incomplete.

## Reproducible two-device procedure

Do not treat an SDK publication event, a LiveKit connection, or a subscribed
track as proof of rendered remote media. Use two physical devices and a real
local video file. Do not generate fixtures, simulate a viewer, or upload the
movie.

1. On the Windows host, configure the required LiveKit values in the ignored
   root `.env` file. Check presence without printing or sharing their values.
2. For a same-LAN test, follow the LAN setup in
   [LIVEKIT_SETUP.md](./LIVEKIT_SETUP.md), start Redis, then start the LAN API
   and web commands. Set `CORS_ORIGINS` for the API process and
   `NEXT_PUBLIC_API_BASE_URL` for the Next.js process. Set `VITE_WEB_BASE_URL`
   for Electron so its invitation uses the host's LAN address.
3. On the Electron host, create a room and copy the invitation. Select a real
   file that has both audio and video, start **Play & publish**, and record
   the container and video/audio codec using a local media inspection tool.
4. On the separate guest device, open the invitation in a browser, join with
   the room code, and confirm the same room is connected in the LiveKit status.
5. Require the guest UI to show **Movie frame decoded**. Confirm that the
   moving content is visible on the guest display and that the actual movie
   audio is audible. Record these observations separately; a subscribed track
   alone is insufficient.
6. Only after movie delivery is confirmed, enable camera and microphone on
   both devices and verify both directions. HTTP on a LAN is not a secure
   browser context for guest camera/microphone; use HTTPS for this phase.
7. Test host play, pause, seek, and rate changes; close/reopen the guest
   network connection and verify current playback state is recovered. Then
   leave from the guest, close the host window, and verify tracks stop and
   room presence is cleared.
8. Repeat on different networks only with an authorized reachable deployment.
   Record whether LiveKit selected a TURN relay. Do not deploy or open
   development ports publicly for this test.

### Sprint 3 device acceptance record

| Evidence                   | Result                                                                                                                                                                                                                                            |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Host device / environment  | BLOCKED — Windows host IP is `192.168.1.8`, but its active Wi-Fi network profile is Public; no Electron acceptance session was run in this pass. Use only a trusted home Wi-Fi network and set it to Private before the documented firewall rule. |
| Guest device / browser     | BLOCKED — no separate physical device or shared browser session is available here.                                                                                                                                                                |
| Network relationship       | BLOCKED — no physical guest connection attempted; LAN and different-network behavior remain unverified.                                                                                                                                           |
| Actual input file / codecs | BLOCKED — no user movie file was selected in this sprint. Prior synthetic H.264/AAC fixture is excluded as acceptance evidence.                                                                                                                   |
| Room-code guest join       | BLOCKED — no separate guest device joined during this sprint.                                                                                                                                                                                     |
| Remote decoded video frame | BLOCKED — no separate device rendered a frame.                                                                                                                                                                                                    |
| Remote audible movie audio | BLOCKED — no listener on a separate device verified sound.                                                                                                                                                                                        |
| Two-way camera/microphone  | BLOCKED — no two-device permissions or media test performed.                                                                                                                                                                                      |
| Playback synchronization   | BLOCKED — no viewer observed host play/pause/seek/rate changes.                                                                                                                                                                                   |
| Reconnection and cleanup   | BLOCKED — no cross-device disconnect/leave/window-close test performed.                                                                                                                                                                           |
| LiveKit configuration      | WSS, non-loopback, and LiveKit Cloud hostname confirmed by metadata-only check; endpoint and credentials were not printed. External connectivity and TURN selection were not tested.                                                              |

No generated UI, mocks, or token-only checks count as media acceptance. The
above blocked items require a real second-device test before any end-to-end
media claim can be made.

## Sprint 3 automated validation

Run on 2026-12-10 after the guest playback and LAN setup changes:

| Command              | Result                                                                                                                                             |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm test:api`      | PASS — 17 tests; one existing Starlette/httpx deprecation warning.                                                                                 |
| `pnpm test`          | PASS — 17 tests across 4 files.                                                                                                                    |
| `pnpm typecheck`     | PASS — all workspace packages.                                                                                                                     |
| `pnpm lint`          | PASS — all configured workspace lint targets.                                                                                                      |
| `pnpm format:check`  | PASS.                                                                                                                                              |
| `pnpm build`         | PASS — Next.js production build.                                                                                                                   |
| `pnpm build:desktop` | PASS — Electron renderer build; Vite reports a 904.87 kB minified JavaScript chunk (existing warning, not changed to avoid media-risky splitting). |

These automated results validate source/build health only. They do not change
any BLOCKED device acceptance result above.

## Media lifecycle and playback-control follow-up

The user reported a successful earlier same-Wi-Fi movie test with decoded
frames on a separate device. That report predates these lifecycle, autoplay,
mobile-layout, and host-control changes; those changes have not been retested
on a physical Android device.

Run on 2026-12-10:

| Command                                        | Result                                                                                                 |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `pnpm test:api`                                | PASS — 17 tests; one existing Starlette/httpx deprecation warning.                                     |
| `pnpm test`                                    | PASS — 19 tests across 4 files, including media disconnect/publication and secure-context regressions. |
| `pnpm --filter @stream-kwik/web typecheck`     | PASS.                                                                                                  |
| `pnpm --filter @stream-kwik/desktop typecheck` | PASS.                                                                                                  |
| `pnpm --filter @stream-kwik/media typecheck`   | PASS.                                                                                                  |
| `pnpm lint`                                    | PASS — configured workspace lint targets.                                                              |
| Targeted `prettier --check`                    | PASS — modified TypeScript, TSX, and CSS files.                                                        |
| `pnpm --filter @stream-kwik/web build`         | PASS — Next.js production build.                                                                       |
| `pnpm --filter @stream-kwik/desktop build`     | PASS — Electron renderer build; Vite reports a 910.17 kB minified JavaScript chunk.                    |

Manual status after this follow-up:

| Test                                                             | Status  | Evidence / limitation                                                                                   |
| ---------------------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------- |
| Android Chrome autoplay recovery and audible movie audio         | BLOCKED | No Android device was available to retest the new explicit tap-to-play audio recovery.                  |
| Android room layout, touch controls, and rotation                | BLOCKED | No physical-device viewport or rotation check was run.                                                  |
| Host play, pause, seek, and rate synchronization                 | BLOCKED | The host controls build and typecheck, but a separate viewer was not connected during this pass.        |
| Disconnect, reconnect, and track-replacement behavior on devices | BLOCKED | Automated lifecycle checks pass; no physical network interruption was tested.                           |
| Camera/microphone from an HTTP LAN origin                        | BLOCKED | Browsers require a secure context for device capture on non-loopback origins; use HTTPS for this phase. |

Automated success does not establish that this follow-up works on Android or
that remote audio is audible. Repeat the two-device acceptance procedure above
with this build, and record video-frame receipt and audible movie audio
separately.
