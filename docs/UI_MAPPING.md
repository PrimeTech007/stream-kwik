# Stitch screen-to-route mapping

The original HTML and Tailwind classes under
`design-reference/stitch_stream_kwik_watch_party_platform/` are the visual
reference. Remote preview image URLs are not production assets. Shared
typography, colour, spacing, shape, and motion values are specified in
[`DESIGN_IMPLEMENTATION.md`](./DESIGN_IMPLEMENTATION.md).

| #   | Reference screen                                   | Application route/state                                                   |
| --- | -------------------------------------------------- | ------------------------------------------------------------------------- |
| 1   | `landing_page/code.html`                           | `/`                                                                       |
| 2   | `sign_up/code.html`                                | `/signup`                                                                 |
| 3   | `login/code.html`                                  | `/login`                                                                  |
| 4   | `guest_entry/code.html`                            | `/guest`                                                                  |
| 5   | `main_dashboard/code.html`                         | `/dashboard`                                                              |
| 6   | `create_room/code.html`                            | `/rooms/create`                                                           |
| 7   | `join_room/code.html`                              | `/rooms/join`                                                             |
| 8   | `room_lobby_media_source/code.html`                | `/room/[roomId]`                                                          |
| 9   | `mobile_room_lobby_media_picker/code.html`         | Responsive mobile state of `/room/[roomId]`                               |
| 10  | `media_prep_countdown/code.html`                   | `/room/[roomId]/prepare`                                                  |
| 11  | `desktop_cinema_room/code.html`                    | Desktop state of `/room/[roomId]/watch`                                   |
| 12  | `mobile_cinema_room_portrait/code.html`            | Portrait state of `/room/[roomId]/watch`                                  |
| 13  | `mobile_cinema_room_landscape/code.html`           | Landscape/fullscreen state of `/room/[roomId]/watch`                      |
| 14  | `cinema_room_participants_host_controls/code.html` | Participants/host-controls panel on `/room/[roomId]/watch`                |
| 15  | `settings_audio_playback_general/code.html`        | `/settings`, `/settings/audio`, `/settings/playback`, `/settings/general` |
| 16  | `system_states_error_recovery/code.html`           | Shared route-level empty, loading, error, and recovery states             |

## Screen implementation notes

### 1. Landing page — `/`

- **Layout:** Sticky brand header; responsive hero split with text/actions and a
  cinema preview; three-step “how it works” section; four feature cards; footer.
- **Reusable components:** Marketing navigation, brand mark, primary/secondary
  CTA, status pill, cinema preview, participant avatars, feature cards.
- **Typography/colour/spacing:** Display-lg heading, body-lg copy, blue primary
  actions, teal connected-state accent, coral reaction accent; 24px page gutters
  and 48px section spacing.
- **Responsive:** Header navigation collapses below `md`; hero and feature grids
  become single-column; image/video preview remains 16:9.
- **Interactions:** Anchor navigation, theme toggle, login, create-room and
  join-room navigation. Preview is illustrative, not a live room.

### 2. Sign up — `/signup`

- **Layout:** Brand header and centered bordered account card with social-provider
  affordances, email/password form, account-switch link, and footer.
- **Reusable components:** Auth card, labeled inputs, primary button, divider,
  inline validation/status hint.
- **Typography/colour/spacing:** Headline-md, body-md, white surface, 24px card
  padding, 16px form spacing, 44–48px controls.
- **Responsive:** Single-column form with 16px page gutters.
- **Interactions:** Email/password submit and login/guest navigation. Social
  provider actions must not imply OAuth until configured.

### 3. Log in — `/login`

- **Layout:** Centered auth card between compact brand header and footer.
- **Reusable components:** Auth card, labeled inputs, password field, recovery
  link, primary and secondary actions, divider.
- **Typography/colour/spacing:** Same auth tokens and dimensions as sign up.
- **Responsive:** Single-column card with touch-sized controls.
- **Interactions:** Login form, forgot-password entry point, guest entry, signup.

### 4. Guest entry — `/guest`

- **Layout:** Compact back/logo header; centered room-context card; four-avatar
  selection grid, display-name field, enter action, explanatory footer.
- **Reusable components:** Avatar picker, room-code pill, input, primary button.
- **Typography/colour/spacing:** Headline-md, body-md, teal room context, 16px
  gutters, 44px minimum controls.
- **Responsive:** Avatar grid and card remain a single-column mobile flow.
- **Interactions:** Select exactly one avatar, validate display name, submit
  guest entry. A client name is not proof of room membership.

### 5. Main dashboard — `/dashboard`

- **Layout:** Sticky shared app header; welcome/quick-action banner; recent-room
  cards in the main column and invitations in a side column.
- **Reusable components:** App navigation, profile chip, action buttons,
  room/session cards, avatar stack, invitation card, empty state.
- **Typography/colour/spacing:** Headline and title hierarchy; 24px page gutters;
  white cards with 1px borders; room codes use Source Code Pro.
- **Responsive:** Main content stacks on mobile; recent sessions become a
  single-column list; desktop uses a 12-column content grid.
- **Interactions:** Create/join, rejoin/start recent rooms, accept/decline
  invitations, settings navigation. Empty history must use the documented empty
  state rather than invented recent activity.

### 6. Create room — `/rooms/create`

- **Layout:** Context header with back action and brand; centered form card.
- **Reusable components:** Labeled text field, privacy choice cards, participant
  limit selector, playback-permission choice cards, action row.
- **Typography/colour/spacing:** Headline-lg; 24–32px card padding; 48px fields
  and buttons; selected choices use primary-container.
- **Responsive:** Choice grids collapse to one column; form width is capped.
- **Interactions:** Room name, private/host-approval mode, participant limit
  (2–5), playback authority; submit creates a room only through a real adapter.

### 7. Join room — `/rooms/join`

- **Layout:** Centered form card with back action, room-code field, divider,
  invitation-link field, display-name field, and submit action.
- **Reusable components:** Labeled text inputs, monospace room-code field,
  primary button, explanatory footer.
- **Typography/colour/spacing:** Mono-md uppercase room code; 44–48px controls;
  16px gutters.
- **Responsive:** Single-column form.
- **Interactions:** Normalize and validate code/link, validate display name, then
  request authorized join; show room-full/not-found/approval states honestly.

### 8. Desktop room lobby — `/room/[roomId]`

- **Layout:** Full-width lobby header with room title/code and invite/leave;
  8/4-column media-source and participants layout; bottom ready/action bar.
- **Reusable components:** Room header, media-source cards, selected-file summary,
  upload drop zone, participant rows, ready indicators, action bar.
- **Typography/colour/spacing:** Headline-md and title-lg; 24px page gutter;
  16px cards; semantic teal ready status.
- **Responsive:** At narrower widths, source cards and participants stack; mobile
  uses the dedicated media-picker composition below.
- **Interactions:** Select a local file, choose temporary upload, copy invite,
  track readiness, advance only after actual preparation. No fake file selection
  or upload completion.

### 9. Mobile room lobby/media picker — `/room/[roomId]`

- **Layout:** Compact safe-area-aware header; participant strip; phone-oriented
  media choices; sticky full-width start action.
- **Reusable components:** Compact room header, avatar stack, media choice row,
  sticky CTA.
- **Typography/colour/spacing:** Title-md and body-md; 16px horizontal gutters;
  44px icon controls and 48px primary CTA.
- **Responsive:** Intentional mobile hierarchy rather than a scaled desktop
  sidebar; footer includes device safe-area padding.
- **Interactions:** Native file picker, temporary-upload selection, invite, start
  flow only after source readiness.

### 10. Media preparation/countdown — `/room/[roomId]/prepare`

- **Layout:** Room-context header; 7/5-column validation/settings and countdown
  cards; inline retry/recovery notice.
- **Reusable components:** File metadata card, validation checklist, audio and
  subtitle selectors, participant stack, countdown, notice/action.
- **Typography/colour/spacing:** Headline-md, mono file details, 24px surfaces;
  teal for confirmed state, warning for recoverable issue.
- **Responsive:** Two-column composition collapses to a vertical sequence.
- **Interactions:** Choose audio/subtitles, retry validation, start when readiness
  is confirmed. Never count down from a fabricated “ready” state.

### 11. Desktop cinema room — `/room/[roomId]/watch`

- **Layout:** Room top bar; dominant 16:9 cinema player and social/voice bar;
  fixed-width 360px right sidebar with chat/participants tabs.
- **Reusable components:** Room header, sync/connection badges, video controls,
  timeline, subtitle pill, reaction stage, voice controls, quick reactions,
  social sidebar, chat composer, participant list, toast.
- **Typography/colour/spacing:** Dark `player-surface` (#0F1C2D) even in light
  theme; high-contrast white player controls; 360px sidebar; 24px workspace
  padding; mono timestamps.
- **Responsive:** Side panel becomes a drawer below desktop breakpoint; controls
  remain accessible without horizontal overflow.
- **Interactions:** Real HTML media controls when a source is available; play,
  pause, seek, volume, fullscreen, text-track selection, voice mute only when
  a real voice adapter confirms state, chat/reaction transport explicitly
  identified as demo until integrated.

### 12. Mobile portrait cinema room — `/room/[roomId]/watch`

- **Layout:** Compact room header; unobstructed 16:9 video near the top;
  thumb-zone playback/mic row; participant/reaction strip; chat sheet below
  rather than a compressed sidebar.
- **Reusable components:** Compact header, player overlay controls, participant
  avatars, mic control, reaction buttons, expandable chat sheet, composer.
- **Typography/colour/spacing:** Dark cinema surface, mono timestamps, 16px
  horizontal gutters, 44–48px touch targets, safe-area bottom inset.
- **Responsive:** Separate portrait composition; chat expansion changes available
  sheet height and does not cover player controls.
- **Interactions:** Playback, scrub, mute, reactions, chat expand/collapse, invite
  copy; unsupported connected features show disabled/unavailable state rather
  than fake success.

### 13. Mobile landscape cinema room — `/room/[roomId]/watch`

- **Layout:** Fullscreen landscape 16:9 player with minimal top overlay,
  subtitles, bottom timeline/transport, compact reactions and voice/chat entry.
- **Reusable components:** Fullscreen player controls, safe-area overlay,
  voice/chat buttons, subtitle line, timeline.
- **Typography/colour/spacing:** Black/dark player surface; white text and
  controls; mono time; horizontal safe-area padding.
- **Responsive:** Distinct orientation/fullscreen treatment; controls fade after
  inactivity and reappear on interaction, respecting reduced motion.
- **Interactions:** Exit fullscreen, playback, seek, reaction, mic/chat controls;
  timer/visibility behavior must be real and accessible.

### 14. Participants and host controls — watch-room panel

- **Layout:** Room header and video stage with a 380px participant/permissions
  sidebar; Chat/People tabs; capacity and sync status; participant-specific
  role, mic, and playback controls.
- **Reusable components:** Participant row/card, role badge, microphone state,
  grant/revoke playback, co-host, remove actions.
- **Typography/colour/spacing:** Title/label hierarchy, compact 12px metadata,
  16px cards and 44px actions.
- **Responsive:** Sidebar becomes an accessible drawer/sheet on tablet/mobile;
  destructive participant removal requires confirmation.
- **Interactions:** Permission mutations are server-authorized; client-only role
  toggles are not authoritative.

### 15. Settings — `/settings` and section routes

- **Layout:** Shared app header; Audio & Voice and Playback cards side by side;
  full-width General & Appearance card.
- **Reusable components:** Settings navigation, device selectors, level meter,
  range control, preference selects, toggle rows, theme control.
- **Typography/colour/spacing:** Headline-md section titles; white bordered
  panels; 16–24px spacing; 44px controls.
- **Responsive:** Sections stack on mobile; forms retain full-width touch targets.
- **Interactions:** Device selectors reflect actual enumerated devices, test/meter
  reflects actual permissions/audio, preferences persist; theme and reduced
  motion are functional.

### 16. System states and error recovery — shared route states

- **Layout:** Responsive 3-column state gallery in the reference; application
  renders each state in the relevant route instead of presenting a gallery.
- **Reusable components:** Empty state, inline notice, status badge, retry button,
  permission prompt, room-full state, offline/reconnecting state.
- **Typography/colour/spacing:** Body-md messages, title-lg headings; semantic
  status colours paired with icon/text; 16px cards and 44px recovery actions.
- **Responsive:** 3/2/1-column reference gallery; actual state components adapt
  to the containing route or mobile sheet.
- **Interactions:** Waiting, reconnecting, poor connection, microphone blocked,
  unsupported media, room full, empty dashboard/chat, and offline each offer a
  truthful next action.

## Screen inventory note

The archive contains 16 screens, including three distinct cinema layouts and two
room-lobby layouts. The design-system markdown references separate `components/`
sticker sheets, but those files are absent from the supplied archive; reusable
components are derived from the supplied HTML instead.
