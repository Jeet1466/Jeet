---
name: "Kinetic Light — Jeet Patel Portfolio"
description: "High-contrast technical portfolio system pairing electric volt (#DFFF00) and telemetry cyan (#006B75) with warm-olive paper daylight surfaces and deep obsidian dark mode."
---

## Overview

Kinetic Light is the daylight-paired design system for Jeet Patel's engineering portfolio (`PortfolioLightKinetic.html`), derived directly from the dark-mode telemetry architecture (`PortfolioDark.html`) and grounded on warm-olive paper surfaces (`#F9FBE5`).

- **Audience:** Engineering leads, technical recruiters, and open-source collaborators.
- **Style:** Cyberpunk Minimalist / Kinetic Technical with 1px structural borders, subtle 32px matrix grid lines (`.bg-grid-light`), an electric energy-trace divider (`.energy-trace`), and tabular telemetry metrics.
- **Dual Polarity:** Pairs the warm-olive paper **Kinetic Light Mode** (`#F9FBE5` ground, `#FFFFFF` cards, `#F4F5DF` inset panels, `#DFFF00` volt CTAs with `#121414` 1px borders, `#006B75` telemetry cyan) with the obsidian **Dark Mode** (`#0a0c0c` ground, `#151818` cards, `#dfff00` volt, `#00f0ff` telemetry cyan).

## Colors

Every foreground-to-surface pair meets WCAG AA contrast. Electric volt (`#DFFF00`) is always paired with `#121414` ink and a `1px solid #121414` border on light surfaces; telemetry cyan (`#006B75`) handles eyebrow labels, discipline subtitles, latency readouts, and live deployment links.

```yaml
colors:
  volt: "#DFFF00"
  on-volt: "#121414"
  success: "#116A32"
  on-success: "#FFFFFF"
  light:
    primary: "#DFFF00"
    on-primary: "#121414"
    primary-container: "#DFFF00"
    on-primary-container: "#121414"
    secondary: "#006B75"
    on-secondary: "#FFFFFF"
    tertiary: "#116A32"
    on-tertiary: "#FFFFFF"
    background: "#F9FBE5"
    on-background: "#121414"
    surface: "#F9FBE5"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F4F5DF"
    surface-container: "#F4F5DF"
    on-surface: "#121414"
    on-surface-variant: "#4A5252"
    outline: "#4A5252"
    outline-variant: "#C5C9AC"
  dark:
    primary: "#dfff00"
    on-primary: "#121414"
    primary-container: "#dfff00"
    on-primary-container: "#121414"
    secondary: "#00f0ff"
    on-secondary: "#0a0c0c"
    tertiary: "#a0ffa0"
    on-tertiary: "#0a0c0c"
    background: "#0a0c0c"
    on-background: "#e2e2e2"
    surface: "#121414"
    surface-container-lowest: "#0e1010"
    surface-container-low: "#141616"
    surface-container: "#151818"
    surface-container-high: "#181a1a"
    surface-container-highest: "#202222"
    on-surface: "#ffffff"
    on-surface-variant: "#c6c9ab"
    outline: "#a0a5a5"
    outline-variant: "#282a2a"
```

## Typography

A three-font technical hierarchy: **Space Grotesk** for uppercase display and section headlines, **Ubuntu** for subtitles and body copy, and **Space Mono** for system eyebrows, telemetry readouts, filter chips, and buttons. All numeric metrics use `tabular-nums`.

```yaml
typography:
  display-lg:
    fontFamily: "Space Grotesk"
    fontSize: 56px
    fontWeight: 700
    lineHeight: 56px
    letterSpacing: -1.4px
  display-lg-mobile:
    fontFamily: "Space Grotesk"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.6px
  headline-lg:
    fontFamily: "Space Grotesk"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 40px
    letterSpacing: -0.6px
  headline-lg-mobile:
    fontFamily: "Space Grotesk"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 28px
    letterSpacing: -0.3px
  headline-md:
    fontFamily: "Space Grotesk"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 30px
    letterSpacing: -0.25px
  title-lg:
    fontFamily: "Space Grotesk"
    fontSize: 20px
    fontWeight: 700
    lineHeight: 26px
    letterSpacing: -0.1px
  title-md:
    fontFamily: "Ubuntu"
    fontSize: 16px
    fontWeight: 500
    lineHeight: 22px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Ubuntu"
    fontSize: 17px
    fontWeight: 400
    lineHeight: 26px
    letterSpacing: 0px
  body-md:
    fontFamily: "Ubuntu"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 23px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Space Mono"
    fontSize: 13px
    fontWeight: 700
    lineHeight: 18px
    letterSpacing: 0.6px
  label-md:
    fontFamily: "Space Mono"
    fontSize: 12px
    fontWeight: 700
    lineHeight: 16px
    letterSpacing: 0.8px
  label-sm:
    fontFamily: "Space Mono"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 14px
    letterSpacing: 0.8px
```

## Layout & Spacing

A **12-Column Max-Width Grid** (`max-w-7xl` / `1280px` container) with `64px` section rhythm, `24px`–`32px` card padding, and a `32px × 32px` subtle matrix grid overlay (`rgba(26, 29, 16, 0.045)` in light mode, `rgba(255, 255, 255, 0.035)` in dark mode).

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 64px
  page-margin: 32px
```

## Elevation & Depth

Hierarchy is conveyed through **Tonal Layers** and **1px Structural Borders** (`#C5C9AC` default, `#121414` on hover and primary volt actions) rather than drop shadows.

- **Page Ground:** `#F9FBE5` (`kinetic-ground`)
- **Card Surface:** `#FFFFFF` (`kinetic-surface`)
- **Inset Telemetry & Projects Band:** `#F4F5DF` (`kinetic-inset`)
- **Energy Trace:** `linear-gradient(to right, #dfff00, #00e5ff, #121414)` (`2px` top bar)

## Shapes

Compact architectural corners tuned for technical density:

```yaml
rounded:
  sm: 4px
  DEFAULT: 6px
  md: 10px
  lg: 14px
  full: 9999px
```

## Motion & Micro-interaction

Crisp, mechanical transitions (`150ms`–`220ms`) on border color, opacity, and filter chip state changes with no scroll-jacking.

```yaml
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  card-hover:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```
