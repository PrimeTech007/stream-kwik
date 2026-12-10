# Design implementation

This document records the tokens in the supplied
`stream_kwik_design_system.md`. UI components consume semantic CSS variables;
light is the default, dark is enabled by a root `.dark` class. Player surfaces
remain cinematic and dark in both themes.

## Brand and design principles

- Approachable, crisp, social, calm; light-first and daylight-readable.
- Structural borders and tonal surface shifts establish hierarchy.
- Avoid heavy shadows, neon, glassmorphism, and excessive gradients.
- Semantic success/warning/error colours are reserved for feedback and always
  paired with an icon or text label.
- Use “Room”, “Host”, “Participants”, and “Watch together”; avoid “meeting”,
  “attendees”, “admin”, and “stream/broadcast” as product terminology.
- User-facing actions use concise sentence case.

## Semantic colour tokens

| Token                  | Light     | Dark      |
| ---------------------- | --------- | --------- |
| primary                | `#315FEA` | `#90A7FF` |
| on-primary             | `#FFFFFF` | `#002780` |
| primary-container      | `#EEF3FF` | `#0039B3` |
| on-primary-container   | `#001551` | `#DCE1FF` |
| secondary              | `#006B60` | `#5EDAC8` |
| on-secondary           | `#FFFFFF` | `#003731` |
| secondary-container    | `#B4FFF2` | `#005048` |
| on-secondary-container | `#00201C` | `#B4FFF2` |
| tertiary               | `#FF795D` | `#FFB4A4` |
| on-tertiary            | `#3E0500` | `#640D00` |
| tertiary-container     | `#FFEDE9` | `#86210D` |
| on-tertiary-container  | `#640D00` | `#FFDAD3` |
| background             | `#F7F8FC` | `#0F1C2D` |
| on-background          | `#182438` | `#EBF1FF` |
| surface                | `#FFFFFF` | `#182438` |
| on-surface             | `#182438` | `#EBF1FF` |
| surface-variant        | `#EEF3FF` | `#243143` |
| on-surface-variant     | `#525F73` | `#BAC7DF` |
| text-secondary         | `#68758A` | `#9FACC3` |
| outline                | `#E5EAF1` | `#3B475B` |
| outline-variant        | `#D6E3FB` | `#243143` |
| player-surface         | `#0F1C2D` | `#000000` |
| on-player-surface      | `#FFFFFF` | `#FFFFFF` |

Additional shared colours:

| Purpose               | Value     |
| --------------------- | --------- |
| Primary hover         | `#244ECC` |
| Secondary teal accent | `#18A999` |
| Accessible teal text  | `#006B60` |
| Reaction coral        | `#FF795D` |
| Success               | `#159B83` |
| Warning               | `#E7A23B` |
| Error                 | `#DC5555` |

## Typography

| Style             | Family           | Size / line-height | Weight | Tracking |
| ----------------- | ---------------- | -----------------: | -----: | -------: |
| display-lg        | Afacad Flux      |          44 / 50px |    700 |   -0.5px |
| display-lg-mobile | Afacad Flux      |          32 / 38px |    700 |  -0.25px |
| headline-lg       | Afacad Flux      |          32 / 38px |    600 |  -0.25px |
| headline-md       | Afacad Flux      |          24 / 30px |    600 |   normal |
| title-lg          | Radio Canada Big |          20 / 28px |    600 |   normal |
| title-md          | Radio Canada Big |          16 / 24px |    600 |   normal |
| body-lg           | Radio Canada Big |          16 / 24px |    400 |   normal |
| body-md           | Radio Canada Big |          14 / 20px |    400 |   normal |
| label-lg          | Radio Canada Big |          14 / 20px |    600 |   normal |
| label-md          | Radio Canada Big |          12 / 16px |    600 |   normal |
| label-sm          | Radio Canada Big |          11 / 14px |    500 |   normal |
| mono-md           | Source Code Pro  |          14 / 20px |    600 |   normal |
| mono-sm           | Source Code Pro  |          12 / 16px |    500 |   normal |

Body copy is at least 14px. The 12px size is for compact metadata/timestamps;
timestamps and durations use tabular numerals. Display sizes above 32px have a
mobile counterpart.

## Spacing, layout, and shapes

- Base grid: 4px / 8px.
- Spacing: 4, 8, 16, 24, 32, and 48px section spacing.
- Standard page margin: 24px; mobile gutter: 16px.
- Desktop: `>=1024px`; max-w-7xl standard page; 64px header; 340–380px
  social sidebar; cinema room full-bleed/fluid.
- Tablet: 768–1023px, 8-column fluid grid; panels become drawers.
- Mobile: `<768px`, single-column, 390px baseline; safe-area insets; minimum
  44–48px touch targets; no horizontal overflow.
- Radius: sm 6px; default 10px; md 12px; lg 16px; xl 24px; pill 9999px.
- Overlay shadow only: `0 8px 24px -4px rgba(24, 36, 56, 0.08)`.
- Cards and panels use crisp 1px borders and tonal surfaces.

## Motion and accessibility

- State changes: 100ms ease-out.
- Surface enter: 220ms `cubic-bezier(0.2, 0, 0, 1)`.
- Surface exit: 150ms `cubic-bezier(0.3, 0, 1, 1)`.
- Floating reactions: about 1200ms and kept clear of subtitles/controls.
- Landscape controls fade in/out in about 200ms.
- Honor `prefers-reduced-motion`; do not rely on motion or colour alone for
  meaning. Keep interactive targets at least 44px.

## Reference implementation observations

The screen HTML uses Tailwind CDN utilities, font imports for Afacad Flux,
Radio Canada Big, Source Code Pro, and Material Symbols. It includes a small
Material Symbols style and, in cinema screens, example reaction animation and
simple DOM-only play/mic/tab handlers. These are reference behavior only: the
application must use React state and real adapters, not copy the prototype's
static success claims or use its remote `lh3.googleusercontent.com` preview
images as application assets.
