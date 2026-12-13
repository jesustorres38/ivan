---
name: "ivanbcn — Olympic Ring Blue & Red"
description: "Mobile-first light-mode design system for ivanbcn, a boxing coaching PWA built for logging sessions in under 30 seconds."
---

## Overview

**ivanbcn** is a sober, high-contrast, thumb-first training log built for a boxing coach working ringside between consecutive clients, and for athletes reviewing their progress at home. The aesthetic pairs **Olympic Boxing** clarity (`#F7F9FB` ring-canvas ground, `#0037B0` / `#1D4ED8` blue-corner primary, `#B6191A` red-corner accent) with **Athletic Condensed** typography and crisp **shadcn-tight** borders (`1px` structural outlines, `6px`–`10px` radii, flat tonal layers).

Everything is engineered for one-handed speed in bright gym lighting: minimum `16px` body copy, `>= 44×44px` touch targets, large tappable chips instead of typing, and primary actions anchored in the lower thumb zone.

## Colors

The palette uses crisp ring-canvas surfaces (`#F7F9FB` and `#FFFFFF` cards) so text stays effortless to read under harsh gym LEDs without glare. Olympic blue (`#0037B0` for high-contrast primary actions and `#1D4ED8` for active containers) represents the blue corner, paired with Olympic red (`#B6191A`) for the red corner, secondary CTAs, and high-priority actions.

- **Primary (`#0037B0`):** Main CTAs ("Guardar sesión", "+ Sesión", "Entrar"), active chips, and focus rings.
- **Secondary & Accent (`#B6191A`):** Red-corner primary highlights, "Nuevo cliente" action, and secondary badges.
- **Semantic Status:** Success (`#15803D`) for active access and saved confirmations; Error (`#BA1A1A`) for destructive actions and expired links.

```yaml
colors:
  accent: "#B6191A"
  on-accent: "#FFFFFF"
  success: "#15803D"
  on-success: "#FFFFFF"
  success-container: "#DCFCE7"
  on-success-container: "#14532D"
  light:
    primary: "#0037B0"
    on-primary: "#FFFFFF"
    primary-container: "#1D4ED8"
    on-primary-container: "#CAD3FF"
    secondary: "#B6191A"
    on-secondary: "#FFFFFF"
    secondary-container: "#D9352F"
    on-secondary-container: "#FFFBFF"
    tertiary: "#7F2500"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#A73400"
    on-tertiary-container: "#FFC9B7"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#F7F9FB"
    on-background: "#191C1E"
    surface: "#F7F9FB"
    surface-dim: "#D8DADC"
    surface-bright: "#F7F9FB"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F2F4F6"
    surface-container: "#ECEEF0"
    surface-container-high: "#E6E8EA"
    surface-container-highest: "#E0E3E5"
    on-surface: "#191C1E"
    surface-variant: "#E0E1F4"
    on-surface-variant: "#434655"
    outline: "#747686"
    outline-variant: "#C4C5D7"
    inverse-surface: "#2D3133"
    inverse-on-surface: "#EFF1F3"
    inverse-primary: "#B7C4FF"
```

## Typography

**Barlow Condensed** gives headings and metrics the punchy, space-efficient presence of a gym fight card, while **Commissioner** provides `16px+` body and label legibility with generous x-height. **Reddit Mono** handles tabular session durations, dates, and intensity scores (`1–10`) so numbers align cleanly.

Icons: Lucide

```yaml
typography:
  display-lg:
    fontFamily: "Barlow Condensed"
    fontSize: 40px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Barlow Condensed"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Barlow Condensed"
    fontSize: 34px
    fontWeight: 700
    lineHeight: 38px
    letterSpacing: -0.25px
  headline-lg-mobile:
    fontFamily: "Barlow Condensed"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: 0px
  headline-md:
    fontFamily: "Barlow Condensed"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: 0px
  title-lg:
    fontFamily: "Commissioner"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: 0px
  title-md:
    fontFamily: "Commissioner"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Commissioner"
    fontSize: 17px
    fontWeight: 400
    lineHeight: 25px
    letterSpacing: 0px
  body-md:
    fontFamily: "Commissioner"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Commissioner"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Commissioner"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Commissioner"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.2px
  mono-md:
    fontFamily: "Reddit Mono"
    fontSize: 15px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
```

## Layout & Spacing

Mobile-first `390px` fluid layout with `16px` horizontal page margins and a strict `4px` / `8px` spacing rhythm. Every interactive control (chips, list action buttons, bottom sticky CTAs, tab triggers) maintains a minimum `44px` height for reliable one-handed use. Primary submit actions sit in a sticky bottom bar (`pb-6 pt-3`) within immediate thumb reach.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  gutter-xl: 24px
  section: 32px
  page-margin: 16px
```

## Elevation & Depth

Flat tonal layering with crisp `1px` borders (`outline-variant` `#C4C5D7`) inspired by shadcn/ui. Cards sit on `surface-container-lowest` (`#FFFFFF`) over a crisp `surface` (`#F7F9FB`) canvas. Sticky bottom action bars and headers use solid surface fills with a `1px` top/bottom border—never glassmorphism or backdrop blur.

## Shapes

Crisp **shadcn-tight** geometry: `6px` default radius for inputs and standard buttons, `10px` for cards and sheets, `8px` for tappable option chips, and `9999px` only for compact status pills and avatar initials.

```yaml
rounded:
  sm: 4px
  DEFAULT: 6px
  md: 8px
  lg: 10px
  xl: 16px
  full: 9999px
```

## Motion & Micro-interaction

Fast, mechanical, zero-fluff feedback. Chip selections and button presses respond in `100ms` (`ease-out`) so rapid tapping between clients feels instant. Expandable sections (like the "Añadir nota" toggle) reveal in `200ms`. Respects `prefers-reduced-motion`.

```yaml
motion:
  state-change:
    duration: 100ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Icono y nombre de la app

Guante blanco con puño rojo sobre el azul `primary`, sin texto. Archivos en `public/icons/`, enlazados desde el manifest y el layout (F5-06, [#74](https://github.com/jesustorres38/ivan/issues/74); valores en `src/lib/pwa/config.ts`):

| Archivo | Tamaño | Uso |
| --- | --- | --- |
| `icon-192.png` | 192 × 192 | Manifest (`purpose: any`) |
| `icon-512.png` | 512 × 512 | Manifest (`purpose: any`) y pantalla de carga en Android |
| `icon-maskable-512.png` | 512 × 512 | Manifest (`purpose: maskable`): fondo a sangre y dibujo dentro del 29 % central, por debajo del 40 % de la zona segura |
| `apple-touch-icon.png` | 180 × 180 | Pantalla de inicio en iPhone |

- **Nombre visible:** `ivanbcn`, tanto en `name` como en `short_name` (cabe bajo el icono en cualquier móvil).
- **Color de tema y de fondo:** `primary` (`#0037B0`) y `background` (`#F7F9FB`).

## Voice & Content Strategy

Direct, concise, and practical Spanish (with English parity planned, so labels leave ~25% horizontal breathing room). Sentence case for all headings, buttons, and chips.

- **Action labels:** Verb-first and specific ("Guardar sesión", "+ Sesión", "Crear cliente", "Entrar").
- **Terminology:** Always "sesión" (never "entrenamiento" or "clase"), "cliente" (never "alumno" in UI labels), "nota" for coach observations.
- **Draft & confirmation copy:** Brief and reassuring ("Borrador guardado automáticamente", "Sesión guardada").
- **Numbers & dates:** Tabular numerals (`tabular-nums`), 24h time or short Spanish dates ("Hoy", "24 nov", "45 min").

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Chip** → `@components/chip.html` — `chip-action`, `chip-input`, `chip-with-icon`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
