---
name: "Stream Kwik — Light-First Cinema Design System"
description: "A daylight-friendly, approachable, and responsive design system for Stream Kwik, a cross-device watch-together platform."
---

## Overview

Stream Kwik is a social watch-together platform designed for 2–5 people to watch locally hosted or temporarily uploaded movies in real time across desktop, tablet, and mobile devices. The visual identity balances the clarity of modern collaboration software with the warmth of shared entertainment: **cinematic without being visually dark**, **minimal yet feature-rich**, and **immediately legible for first-time users** in everyday daylight environments.

- **Brand Personality:** Approachable, crisp, social, and calm.
- **Design Style:** Modern light-first UI with clean structural borders, subtle tonal surface shifts, and restrained elevation. Excessive gradients, glassmorphism, neon glows, and heavy drop shadows are strictly avoided.
- **Cross-Device Philosophy:** Desktop layouts leverage horizontal space for simultaneous video, participant presence, and chat; mobile layouts prioritize one-handed touch targets (44–48px minimum), safe-area awareness, and expandable bottom sheets rather than compressed sidebars.

## Colors

The color system is built **light-theme first** using semantic tokens so a dark theme can be enabled later without changing component markup.

- **Primary Blue (`#315FEA`, hover `#244ECC`)**: Primary actions, selected controls, active playback states, and key navigation.
- **Secondary Teal (`#18A999` / accessible text `#006B60`)**: Connected states, active voice chat indicators, synchronized playback status, and successful operations.
- **Warm Reaction Coral (`#FF795D`)**: Floating emoji reactions, social interactions, and lively presence cues.
- **Neutrals (`#F7F8FC`, `#FFFFFF`, `#182438`, `#68758A`, `#E5EAF1`)**: Clean daylight canvas, crisp card surfaces, high-contrast typography, and subtle structural borders.
- **Semantic Status**: Success (`#159B83`), Warning (`#E7A23B`), and Error (`#DC5555`) are reserved strictly for system feedback—never used decoratively. Always pair color with an icon or text label.

```yaml
colors:
  primary-hover: "#244ECC"
  secondary-teal: "#18A999"
  reaction-coral: "#FF795D"
  success: "#159B83"
  warning: "#E7A23B"
  error: "#DC5555"
  light:
    primary: "#315FEA"
    on-primary: "#FFFFFF"
    primary-container: "#EEF3FF"
    on-primary-container: "#001551"
    secondary: "#006B60"
    on-secondary: "#FFFFFF"
    secondary-container: "#B4FFF2"
    on-secondary-container: "#00201C"
    tertiary: "#FF795D"
    on-tertiary: "#3E0500"
    tertiary-container: "#FFEDE9"
    on-tertiary-container: "#640D00"
    background: "#F7F8FC"
    on-background: "#182438"
    surface: "#FFFFFF"
    on-surface: "#182438"
    surface-variant: "#EEF3FF"
    on-surface-variant: "#525F73"
    text-secondary: "#68758A"
    outline: "#E5EAF1"
    outline-variant: "#D6E3FB"
    player-surface: "#0F1C2D"
    on-player-surface: "#FFFFFF"
  dark:
    primary: "#90A7FF"
    on-primary: "#002780"
    primary-container: "#0039B3"
    on-primary-container: "#DCE1FF"
    secondary: "#5EDAC8"
    on-secondary: "#003731"
    secondary-container: "#005048"
    on-secondary-container: "#B4FFF2"
    tertiary: "#FFB4A4"
    on-tertiary: "#640D00"
    tertiary-container: "#86210D"
    on-tertiary-container: "#FFDAD3"
    background: "#0F1C2D"
    on-background: "#EBF1FF"
    surface: "#182438"
    on-surface: "#EBF1FF"
    surface-variant: "#243143"
    on-surface-variant: "#BAC7DF"
    text-secondary: "#9FACC3"
    outline: "#3B475B"
    outline-variant: "#243143"
    player-surface: "#000000"
    on-player-surface: "#FFFFFF"
```

## Typography

Stream Kwik pairs **Afacad Flux** for expressive, geometric headings with **Radio Canada Big** for highly legible body copy and UI labels, plus **Source Code Pro** (`tabular-nums`) for room codes, timestamps, file sizes, and playback durations.

- **Minimum Body Size:** `14px` on desktop and mobile for comfortable reading; `12px` is reserved for compact metadata and timestamps.
- **Responsive Scaling:** Every level above `32px` has a `-mobile` counterpart (`<= 32px`).

```yaml
typography:
  display-lg:
    fontFamily: "Afacad Flux"
    fontSize: 44px
    fontWeight: 700
    lineHeight: 50px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Afacad Flux"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 38px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Afacad Flux"
    fontSize: 32px
    fontWeight: 600
    lineHeight: 38px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Afacad Flux"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 30px
  title-lg:
    fontFamily: "Radio Canada Big"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
  title-md:
    fontFamily: "Radio Canada Big"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
  body-lg:
    fontFamily: "Radio Canada Big"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
  body-md:
    fontFamily: "Radio Canada Big"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
  label-lg:
    fontFamily: "Radio Canada Big"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
  label-md:
    fontFamily: "Radio Canada Big"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
  label-sm:
    fontFamily: "Radio Canada Big"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 14px
  mono-md:
    fontFamily: "Source Code Pro"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
  mono-sm:
    fontFamily: "Source Code Pro"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
```

## Layout & Spacing

The layout uses a **4px/8px base spacing grid** and adapts intentionally across form factors:

- **Desktop (`>= 1024px`)**: Wide cinematic workspace (`max-w-7xl` for standard pages, full-bleed fluid grid for the Cinema Room) with a dedicated right-hand social/chat sidebar (`340px`–`380px`) and clean top bar (`64px`).
- **Tablet (`768px–1023px`)**: 8-column fluid grid; chat and participant panels collapse into toggleable drawers.
- **Mobile (`< 768px`, `390px` baseline)**: Single-column vertical stack with `16px` horizontal gutters, `44px–48px` minimum touch targets, safe-area bottom padding, and bottom sheets for chat/participants. No horizontal scrolling.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 48px
  page-margin: 24px
```

## Elevation & Depth

Hierarchy is established primarily through **tonal surface contrast** (`#F7F8FC` background vs. `#FFFFFF` primary surface vs. `#EEF3FF` subtle blue containers) and **crisp `1px` borders (`#E5EAF1`)**.

- Shadows are minimal and reserved strictly for floating overlays (modals, popovers, toasts, and floating emoji reactions), using soft, low-opacity tinted shadows (`0 8px 24px -4px rgba(24, 36, 56, 0.08)`).
- Never pair heavy shadows with hairline borders, and never use frosted glassmorphism over the video player.

## Shapes

Friendly, approachable geometry with consistent corner nesting (inner radius = outer radius minus padding):

- **Buttons & Inputs:** `10px`–`12px` (`md`) for tactile clarity.
- **Cards & Panels:** `16px` (`lg`) for main containers and video frames.
- **Modals & Bottom Sheets:** `24px` (`xl`) for elevated overlays.
- **Badges, Avatars & Reaction Pills:** `9999px` (`full`).

```yaml
rounded:
  sm: 6px
  DEFAULT: 10px
  md: 12px
  lg: 16px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Motion is crisp, purposeful, and respects `prefers-reduced-motion`:

- **State Changes:** `100ms` `ease-out` for button hovers, mute toggles, and focus rings.
- **Surface Enter / Exit:** `220ms` decelerating enter for bottom sheets and modals; `150ms` accelerating exit.
- **Floating Reactions:** Smooth upward fade-out (`1200ms`) that never obscures subtitles or playback controls.
- **Video Controls Auto-Hide:** Gentle `200ms` opacity fade in landscape fullscreen mode.

```yaml
motion:
  state-change:
    duration: 100ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone:** Warm, plain-spoken, and encouraging—never robotic or overly technical.
- **Capitalisation:** Sentence case for headings, labels, and toast messages; concise verb-first labels for buttons (`Create room`, `Join room`, `Select video`, `Copy invite link`).
- **Terminology:** Consistently use **Room** (not "session" or "meeting"), **Host** (not "admin"), **Participants** (not "attendees"), and **Watch together** (not "stream" or "broadcast").
- **Error & Empty States:** Every error explains what happened in one plain sentence and offers a clear recovery button (`Retry connection`, `Allow microphone`, `Choose another file`).
- **Formatting:** Timestamps and durations use `tabular-nums` (`01:14:28 / 02:05:10`), and room codes are uppercase 6-character groups (`KWIK-84`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
