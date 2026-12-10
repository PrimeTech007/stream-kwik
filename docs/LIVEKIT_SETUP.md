# LiveKit setup

## Required configuration

Configure these values in the ignored root `.env` file. Do not commit the file,
paste its contents into logs, or use `NEXT_PUBLIC_` prefixes for credentials.

```dotenv
LIVEKIT_URL=wss://your-livekit-host
LIVEKIT_API_KEY=your-server-api-key
LIVEKIT_API_SECRET=your-server-api-secret
```

`LIVEKIT_URL` is delivered to the clients; the API key and secret stay on the
FastAPI server. The API signs a short-lived access token after validating the
room session. Empty credentials allow room management but intentionally disable
media token requests.

For a local API and browser, the root `.env.example` contains local Redis, web,
and Electron custom-protocol CORS origins. A separately hosted API must allow
the website origin and the desktop renderer origin (`streamkwik://app`) in
`CORS_ORIGINS`.

## Startup

From the repository root, in separate terminals:

```powershell
pnpm dev:infra
pnpm dev:api
pnpm dev
pnpm dev:desktop
```

The desktop renderer is rebuilt in watch mode and served to Electron through
its restricted `streamkwik://app` protocol. It loads no remote website and
does not enable Node integration. The website continues to use its existing
room-code join route.

### Testing a guest on the same local network

The default web/API development commands use loopback addresses, which are
reachable only from the host computer. For a second device on the same trusted
LAN, first find the active private Wi-Fi IPv4 address in PowerShell:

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
"Guest URL: http://${LanIP}:3000/rooms/join"
```

Start Redis on the host:

```powershell
pnpm dev:infra
```

In a new API terminal, set `$LanIP` to the address found above and start FastAPI:

```powershell
$LanIP = "192.168.1.20" # replace with the address printed above
$env:CORS_ORIGINS = "http://localhost:3000,http://${LanIP}:3000,streamkwik://app"
pnpm dev:api:lan
```

In a new website terminal, set `$LanIP` again and start Next.js:

```powershell
$LanIP = "192.168.1.20" # replace with the address printed above
$env:NEXT_PUBLIC_API_BASE_URL = "http://${LanIP}:4000"
pnpm dev:web:lan
```

`NEXT_PUBLIC_API_BASE_URL` is compiled into the Next.js browser bundle. If
`NEXT_PUBLIC_API_BASE_URL` is left empty, the guest client also derives the
API/WebSocket host from the page hostname and uses port 4000. The Electron
host stays on the local API address and only needs its invitation URL changed.

```powershell
$LanIP = "192.168.1.20" # replace with the address printed above
$env:VITE_API_BASE_URL = "http://127.0.0.1:4000"
$env:VITE_WEB_BASE_URL = "http://${LanIP}:3000"
pnpm dev:desktop
```

The host firewall may need an inbound rule on the **Private** profile only.
Run these commands in an elevated PowerShell only if the guest cannot connect;
remove the rule after testing:

```powershell
New-NetFirewallRule -Name "StreamKwik-Dev-LAN" -DisplayName "Stream Kwik development LAN" -Direction Inbound -Action Allow -Protocol TCP -LocalPort 3000,4000 -Profile Private
```

After testing, remove the rule:

```powershell
Remove-NetFirewallRule -Name "StreamKwik-Dev-LAN"
```

Do not open Redis port 6379, disable Windows Firewall, or expose these
development services publicly. The API uses unencrypted HTTP, including for
temporary room session credentials. Use only a trusted, isolated test LAN;
never use public Wi-Fi or a shared network. Use HTTPS for broader testing.

This LAN procedure only makes the website and API reachable on one network.
The guest browser still needs a reachable `wss://` LiveKit service for signaling
and media. Camera/microphone access from a non-localhost website also requires
a secure HTTPS origin; HTTP over a LAN is suitable only for testing movie
playback, not guest camera/microphone capture. Different-network acceptance
requires reachable hosting and may require TURN.

## Network and media constraints

- Use a reachable `wss://` LiveKit endpoint for a remote friend. A `localhost`
  LiveKit URL only works on the host computer.
- Set `LIVEKIT_URL` in the ignored root `.env` to the LiveKit Cloud `wss://`
  endpoint. FastAPI returns that URL with the scoped token; never put the API
  key or secret in a frontend environment variable.
- LiveKit signaling and WebRTC media must be reachable through the configured
  LiveKit deployment/firewall. For restrictive NATs or different networks,
  enable a TURN relay in the LiveKit deployment and configure its relay ports
  and credentials there; Stream Kwik does not implement its own TURN server.
- TURN has not been proven necessary or sufficient in this environment.
- Movie playback compatibility depends on Chromium decoding the file and
  LiveKit supporting the resulting captured track codecs. The preferred
  first-pass sample is an MP4 with H.264 video and AAC audio. Unsupported
  formats/codecs must be reported, not silently transcoded.
- Camera and microphone access prompts occur only after the user enables those
  devices. The app does not open devices before that action.

## SDK and security references

- [LiveKit JavaScript client SDK](https://docs.livekit.io/reference/client-sdk-js/)
- [Electron security](https://www.electronjs.org/docs/latest/tutorial/security/)
- [Electron context isolation](https://www.electronjs.org/docs/latest/tutorial/context-isolation/)
