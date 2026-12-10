# Component inventory

This inventory derives reusable UI from the 16 supplied Stitch screens. The
missing `components/` sticker sheets are not assumed or fabricated. Components
belong in `apps/web/components/` or a feature package only when shared usage is
established.

## Foundations

- Semantic theme variables and light/dark theme provider.
- Typography styles: display, headline, title, body, label, monospace.
- Page container and responsive section/grid primitives.
- Button variants: primary, secondary, quiet, destructive, icon-only.
- Labeled input, textarea, select, checkbox, radio/choice card, range.
- Card/panel, status badge, role badge, room-code badge.
- Avatar, avatar stack, participant indicator, connected/speaking/muted states.
- Focus-visible treatment, reduced-motion utilities, safe-area padding.

## Application shell

- Brand mark using local `Stream-Kwik-Logo.png`.
- Public top navigation and signed-in app navigation.
- Profile chip and notification affordance.
- Room context header with code, sync/connection state, invite and leave actions.
- Toast/status message with accessible live region.

## Room and social features

- Room/session card and invitation card.
- Participant row/card and host permission actions.
- Chat/People tab switcher.
- Chat message list, system event, message composer.
- Quick reaction group and floating reaction stage.
- Empty, waiting, reconnecting, offline, permission-denied and unsupported-media
  states with specific recovery action.
- Responsive drawer and mobile bottom sheet; destructive actions use confirmation.

## Media and playback

- Local-file picker and file metadata/validation summary.
- Temporary-upload chooser/drop zone with progress, retry, and cancel states.
- Media preparation checklist, audio/subtitle selectors, countdown.
- Video player surface (dark in both themes).
- Timeline with accessible current/duration state, transport controls, volume,
  subtitle/text-track selection, playback speed, fullscreen.
- Portrait player controls and mobile chat sheet.
- Landscape fullscreen controls with inactivity auto-hide and safe-area handling.

## Settings

- Settings section navigation.
- Microphone/speaker selectors, real input-level state, voice volume.
- Playback defaults and appearance preferences.
- Theme switch and reduced-motion preference.

## Implementation constraints

- UI components do not own server-side domain rules.
- A “connected”, “ready”, “uploaded”, or “synced” indicator must be backed by an
  actual adapter response/state.
- Keep accessible names and keyboard focus; do not make role/status colour-only.
- Do not add a component library abstraction beyond the established usage.
