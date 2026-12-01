---
name: Naya
description: HR and payroll for Indian companies. The payroll engine calculates, people decide, Naya Assist reads and drafts.
scope: app/ only (the v8 prototype in src/ and the root index.html are legacy and not covered)
colors:
  # Blue theme, Glass look, Light mode (the default). Source of truth: app/tokens.css.
  canvas-top: "#d4d9ef"
  canvas-bottom: "#f1f3f8"
  canvas-ink: "#0b0e1a"
  canvas-ink-soft: "#4f5672"
  surface: "#ffffff"
  surface-2: "#f1f3f8"
  surface-3: "#e6e9f1"
  text-strong: "#0b0e1a"
  text: "#252a3f"
  text-muted: "#4f5672"
  line: "rgba(11,14,26,.10)"
  action: "#0b0e1a"
  on-action: "#ffffff"
  accent: "#3b55d9"
  accent-tint: "#eef0f8"
  mark: "#3346b8"
  focus: "#3b55d9"
  success-ink: "#1f6b3a"
  success-bg: "#e3f3e8"
  warning-ink: "#8a4b00"
  warning-bg: "#fff0db"
  danger-ink: "#b42318"
  danger-bg: "#fde8e6"
  info-ink: "#1d5a96"
  info-bg: "#e3eefb"
  chart-1: "#257de0"
  chart-2: "#f47230"
  chart-3: "#00b894"
  chart-4: "#f2a600"
  chart-5: "#ee7fac"
  chart-6: "#008a17"
  chart-7: "#6a4ce2"
  chart-8: "#ec4647"
typography:
  hero:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Display', system-ui, 'Segoe UI', Roboto, sans-serif"
    fontSize: "2.625rem"
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: "-0.02em"
  display:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Display', system-ui, 'Segoe UI', Roboto, sans-serif"
    fontSize: "2.125rem"
    fontWeight: 700
    lineHeight: 1.15
  h1:
    fontSize: "1.75rem"
    fontWeight: 600
    lineHeight: 1.2
  h2:
    fontSize: "1.375rem"
    fontWeight: 600
    lineHeight: 1.25
  h3:
    fontSize: "1.0625rem"
    fontWeight: 600
    lineHeight: 1.35
  body:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', system-ui, 'Segoe UI', Roboto, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.45
  small:
    fontSize: "0.8125rem"
    lineHeight: 1.35
  micro:
    fontSize: "0.6875rem"
    fontWeight: 600
  mono:
    fontFamily: "ui-monospace, 'SF Mono', Menlo, Consolas, monospace"
rounded:
  xs: "6px"
  sm: "10px"
  md: "14px"
  lg: "20px"
  xl: "24px"
  2xl: "28px"
  pill: "999px"
spacing:
  s-1: "4px"
  s-2: "8px"
  s-3: "12px"
  s-4: "16px"
  s-5: "20px"
  s-6: "24px"
  s-8: "32px"
  s-10: "40px"
  s-12: "48px"
components:
  button-primary:
    backgroundColor: "{colors.action}"
    textColor: "{colors.on-action}"
    rounded: "{rounded.pill}"
    height: "44px"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text-strong}"
    rounded: "{rounded.pill}"
    height: "44px"
  tab:
    textColor: "{colors.text-muted}"
    height: "44px"
  tab-selected:
    textColor: "{colors.text-strong}"
  table-header:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.text-muted}"
    height: "44px"
  table-row:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    height: "60px"
  tile:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.xl}"
    padding: "20px"
  button-soft:
    backgroundColor: "{colors.surface-3}"
    textColor: "{colors.text-strong}"
    rounded: "{rounded.pill}"
    height: "44px"
  entry:
    textColor: "{colors.text-strong}"
    height: "48px"
  plate:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.xl}"
    padding: "20px"
  avatar:
    backgroundColor: "{colors.mark}"
    textColor: "#ffffff"
    rounded: "{rounded.pill}"
    size: "32px"
  badge-success:
    backgroundColor: "{colors.success-bg}"
    textColor: "{colors.success-ink}"
    rounded: "{rounded.pill}"
---

# Naya design system

## Overview

Naya is an Operate surface: payroll admins, HR and Finance use it for hours to close a payroll run on time. Every screen answers "what needs me, by when, and what happens if I don't". Calm and exact, a little warm: the chrome stays quiet so the one thing that is blocking pay can be loud.

Where things live:

| Layer | File | Status |
|---|---|---|
| Tokens (primitives + semantic roles) | `app/tokens.css` | v2.0, locked; changes need the owner's approval |
| Reset, icons, focus | `app/base.css`, `app/icons.js` | shared |
| Components (`n-` prefix) | `app/components.css`, `app/components.js` | v1.2, locked; catalog in `app/library.html` |
| Screens | `app/screens.js`, `app/app.css` | consume the library; role tokens only |
| Living token reference | `app/foundations.html` | |

Four appearance axes on `<html>`: `data-look` glass (default) | flat, `data-mode` light | dark, `data-theme` blue (default) | steel | green | graphite, `data-transparency` auto | reduced. Text size is the html font size; everything is in rem.

## Colors

- Components use semantic role tokens only (`--surface`, `--text`, `--action`, `--accent`, `--success-ink` ...). No hex outside `tokens.css`. Primitives (`--n-*`, `--c-*`, `--cat-*`) are never used by components.
- Themes swap the hue ramp (`--c-*`) only. Dark mode swaps surfaces and text, keeps accents.
- Glass Light is light: a pale tint of the theme at the top fading to neutral (changed 1 Dec 2026; before that the top of the page was night navy, which made Light mode dark and hid primary buttons).
- One coloured spotlight per screen: the `--feature-*` card (the week strip on Today). Everything else is neutral.
- Status is a word plus a colour, never colour alone: `n-badge--success|warning|danger|info|plain`.
- Charts use the validated categorical set in fixed order (`--chart-1..8`); calendar event types map onto it (`--ev-*`) so charts and events never collide. Slots 2 to 5 are below 3:1 on white, so those charts show direct labels or a table view.

## Typography

- The device's system face (SF Pro, Segoe UI, Roboto); one family for UI and display, a mono for IDs, masked numbers and amounts in tables.
- Scale: hero 42px, display 34px, h1 28px, h2 22px, h3 17px, body 15px, small 13–14px, 2xs 12px, micro 11px.
- Floor: 11px. Nothing renders smaller, including avatar initials and the day labels under dates.
- Sentence case everywhere. No uppercase badges or tracked labels.
- Numbers use tabular figures; money is Indian grouping (`₹44,83,392`) or lakh short form (`₹44.8 L`), one form per context.

## Layout

- Phone (below 1024px): one column, max 440px, bottom dock with 5 items (Today, Tasks, Calendar, People, Chat). More areas sit in the All areas sheet.
- Web (1024px and up): fixed sidebar (15rem) aligned to the top of the page header, with brand, Search (Ctrl/Cmd+K) and every area; content is fluid to 96rem.
- Grid standard (one everywhere, never restyled per screen): tables have a 44px header, 60px rows (48px compact), 12px side padding, 14px text, 96px minimum columns. Tile grids (stats, time-off cards, report KPIs, directory cards) use a 16px gap and 20px tile padding. Panel grids use a 16 to 24px gap.
- Page anatomy: title and one line of context, then section tabs if the page has sections, then the tab panel.

## Elevation & Depth

- No borders on cards, panels or plates; separation comes from surface plus shadow (`--e-1`, `--e-2`, `--card-shadow`).
- Hairline edges only on floating layers (dialogs, drawers, menus, listboxes, palette) and on controls (inputs, buttons, tags).
- Glass panels blur what is behind them (`--panel-blur`). Data (tables, charts, forms, drawers, menus) always sits on a solid `--surface` plate, in every look.
- Reduced transparency (user or OS setting, or no `backdrop-filter`) turns glass panels opaque.

## Shapes

- Controls 44px tall, pill radius. Cards and plates 20–28px. Inner radius = outer radius minus padding, never below 6px.
- Day cells, chips and event tags use small radii (6–14px) so text is never clipped by the curve.

## Components

Use the library first. If a screen needs something the library lacks, add it to `components.css` and `library.html` first, then use it.

| Need | Use | Notes |
|---|---|---|
| Page sections (Overview, Payroll runs ...) | `n-tabs` (`role=tablist/tab/tabpanel`) | arrow keys, Home, End; scrolls sideways, never wraps |
| A view switch inside a section (Day/Week/Month, List/Directory/Org chart, Chart/Table) | segmented control, `aria-pressed` | never wraps |
| Any data table | `NayaTable` | views, search, per-column filters, columns, export, 50 per page |
| Charts | `NayaChart.bar/line/hbar/heat` | every chart has a table view |
| Dialogs | `n-dialog` | focus trapped, Esc closes, focus returns |
| Search and jump | `n-palette` | Ctrl/Cmd+K or sidebar Search; pages and people |
| Calendar events | `n-ev--TYPE` | type colours from `--ev-*`; time off is hatched |
| Status | `n-badge--TONE` | word + colour |
| Person | `n-drawer n-drawer--wide n-drawer--tinted`: flyout on web, bottom sheet on phone; close button top right |
| Person picture | `n-avatar` with an `<img>` inside, initials underneath | photos only where the face fits the person |
| Rows people open (tasks, agenda, contacts, upcoming time off) | `n-entries` / `n-entry` (`--static`, `--2`) | |
| Label/value pairs | `n-dl`; two columns with `n-dl--grid` | |
| Stat tiles | `n-kpis` grid of `n-kpi` | same size on every screen |
| Approval chains, history, notes | `n-timeline` (`is-current`, `is-done`) | |
| Records that disagree (bank vs PAN) | `n-compare` with `<mark>` on the differing letters | |
| The one blocking item | `n-evidence` | one per page |
| Chat | `n-thread`, `n-msg--me`, `n-msg--naya`, `n-bubble`, `n-mark`, `n-composer` | |
| Buttons | `n-btn` + `--primary/--secondary/--ghost/--glass/--soft`, `--sm/--lg`, `--icon`, `--block`, `n-btn__meta` | `--glass` on the canvas, `--soft` on plates |
| Filters | `n-filter` (`aria-pressed`) | |
| Toasts | `NayaUI.toast(msg)` | lives in `<body>`, survives re-renders |

Still app-local, by decision (1 Dec 2026): the calendar grids (`.month`, `.week`, `.strip`, `.mini`) because `NayaCalendar` has no day or week view yet, and the org chart (`.org`) because `NayaOrg` cannot open a profile. Extend those library parts first, then move the screens. Screen compositions (`.tw-*` on Today, `.top` page header, `.dock` navigation, `.psec`/`.phead` profile layout) are layout, not components, and stay in `app.css`. Do not add new local copies of anything in the table.

## Do's and Don'ts

Do:
- Check every change across 2 looks × 2 modes × 4 themes × (1440, 390) + reduced transparency. axe must stay clean.
- Keep one primary action per view, and say what it does ("Fix Kavya", "Approve run").
- Explain a disabled action next to it ("Resolve 4 open items first. See them").
- Keep the product rule visible where pay moves: "Naya never releases pay on its own."

Don't:
- Hex, rgba or per-screen colours outside `tokens.css`.
- Restyle a table or tile for one screen.
- Use toggle buttons for page sections, or let a tab strip wrap.
- Put text under 11px, uppercase labels, or gradient text anywhere.
- Repeat the same action on every card when one header action does the job.
