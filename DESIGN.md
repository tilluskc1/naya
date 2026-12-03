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
| Tokens (primitives + semantic roles) | `app/tokens.css` | v2.2, locked 3 Dec 2026, 265 tokens; changes need the owner's approval. The lock is enforced: `tests/tokens.test.mjs` compares against `tests/tokens.lock.json`. v2.1 added layer roles `--z-*`, drag and drop `--dnd-*`, `--now-line` and 9-box tints `--nbox-*`, and removed 12 unused tokens |
| Reset, icons, focus | `app/base.css`, `app/icons.js` | shared |
| Components (`n-` prefix) | `app/components.css`, `app/components.js` | v1.7, locked 3 Dec 2026; the lock is enforced: `tests/components.test.mjs` compares both files against `tests/components.lock.json` (`npm run components:lock` after the owner approves a change); catalog in `app/library.html` |
| Screens | `app/screens.js`, `app/app.css` | consume the library; role tokens only |
| HR areas (modules) | `app/modules/<id>.js`, `<id>.data.js`, `<id>.css` | Performance, Hiring, Onboarding, Documents, Attendance, My space. Registered with `NayaApp.register`; consume the library; their CSS is layout only |
| Living token reference | `app/foundations.html` | |

Four appearance axes on `<html>`: `data-look` glass (default) | flat, `data-mode` light | dark, `data-theme` blue (default) | steel | green | graphite, `data-transparency` auto | reduced. Text size is the html font size; everything is in rem.

## Colors

- Components use semantic role tokens only (`--surface`, `--text`, `--action`, `--accent`, `--success-ink` ...). No hex outside `tokens.css`. Primitives (`--n-*`, `--c-*`, `--cat-*`) are never used by components.
- Themes swap the hue ramp (`--c-*`) only. Dark mode swaps surfaces and text, keeps accents.
- A theme must be visible in both looks (v2.2). Flat takes its canvas, container, feature accent and dark surfaces from the ramp, and marks the current nav item and the selected tab with `--accent`; Glass shows the theme in its canvas and frost. Glass Dark surfaces are still fixed navy.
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
- Web (1024px and up): fixed sidebar (15rem) aligned to the top of the page header, with brand, Search (Ctrl/Cmd+K), Ask Naya (Ctrl/Cmd+J) and every area; content is fluid to 96rem.
- Two-column page bodies (`.cols`) start at 1200px, never at 1024px: between the two a side column squeezes text to one word a line. Rows that hold a title and actions wrap (`n-entry--2`, checklist rows) instead of shrinking the title. Check 1168px as well as 1440 and 390: it is the width of an embedded preview.
- Grid standard (one everywhere, never restyled per screen): tables have a 44px header, 60px rows (48px compact), 12px side padding, 14px text, 96px minimum columns. Tile grids (stats, time-off cards, report KPIs, directory cards) use a 16px gap and 20px tile padding. Panel grids use a 16 to 24px gap.
- Page anatomy: title and one line of context, then section tabs if the page has sections, then the tab panel.

## Elevation & Depth

- No borders on cards, panels or plates; separation comes from surface plus shadow (`--e-1`, `--e-2`, `--card-shadow`).
- Hairline edges only on floating layers (dialogs, drawers, menus, listboxes, palette) and on controls (inputs, buttons, tags).
- Glass panels blur what is behind them (`--panel-blur`). Data (tables, charts, forms, drawers, menus) always sits on a solid `--surface` plate, in every look.
- Reduced transparency (user or OS setting, or no `backdrop-filter`) turns glass panels opaque.
- The lock is a test: `npm test` fails when `app/tokens.css` differs from `tests/tokens.lock.json`, when a `var()` names no token, when `app/foundations.html` does not list every token, or when a stylesheet holds a colour, font-size, shadow, duration or z-index literal. A token change needs the owner; then run `npm run tokens:lock` and `npm run tokens:index`.
- Layers use the z-index roles, never raw numbers: `--z-base` 0, `--z-raised` 1, `--z-sticky` 5, `--z-dock` 30, `--z-dropdown` 40, `--z-popover` 45, `--z-scrim` 60, `--z-modal` 61, `--z-toast` 70. The one exception is `z-index:-1` on a pseudo-element inside its own component.

## Shapes

- Controls 44px tall, pill radius. Cards and plates 20–28px. Inner radius = outer radius minus padding, never below 6px.
- Day cells, chips and event tags use small radii (6–14px) so text is never clipped by the curve.

## Components

Use the library first. If a screen needs something the library lacks, add it to `components.css` and `library.html` first, then use it.

| Need | Use | Notes |
|---|---|---|
| Page sections (Overview, Payroll runs ...) | `n-tabs` (`role=tablist/tab/tabpanel`) | arrow keys, Home, End; scrolls sideways, never wraps |
| A view switch inside a section (Day/Week/Month, List/Directory/Org chart, Chart/Table) | segmented control, `aria-pressed` | never wraps |
| Any data table | `NayaTable` | views, search, per-column filters, columns, export, 50 per page; empty state with its own "Clear search and filters"; first column sticks below 640px; inline cell edit with `edit:{type,options,can,why}` (fires `n-table-edit`; `can(row)` false keeps a cell plain and `why(row)` gives screen readers the reason); `cfg.status` loading or error |
| Charts | `NayaChart.bar/line/hbar/heat/dist/funnel/stack` | every chart has a table view (`view`, `onView`, `n-chart-view` keep Chart or Table); show an empty state instead of an empty plot. `heat`: `month`, `label(v, day)`, `legend`, `columns`, `format`, `emptyText`, `table()`. `dist`: `words {same, over, under, noun}` or `diffText` |
| Dialogs | `n-dialog`; `n-dialog--wide` (44rem) for a form in two columns | focus trapped, Esc closes, focus returns |
| Search and jump | `n-palette` | Ctrl/Cmd+K or sidebar Search; items `{label, kind, icon, group, keywords}` grouped as Actions, Pages, People, Tasks; 50 rows at most |
| Calendar events | `n-ev--TYPE` | type colours from `--ev-*`, one flat tint per type; `n-ev--pending` is paler with a dashed edge; `n-ev--go` (a chip that opens its event) darkens on hover |
| Calendar (day, week, month, agenda) | `NayaCalendar(el, cfg)` | `cfg.view`/`views`, `date`, `today`, `now` (current-time line, `--now-line`), `types`, `events` `{date,end,type,title,note,time,state,badge}`, `marks` (Payday), `search`, `filter`; all-day first, then timed in order; arrow keys, Home/End, Page Up/Down; `onSelect`/`onView`/`onNavigate`/`onOpen`/`onSearch`/`onFilter`, also fired as `n-cal-select`, `n-cal-view`, `n-cal-nav`, `n-cal-open`, `n-cal-search`, `n-cal-filter`; below 720px (or `compact`) a week strip, a month of dots and the selected day's list. Helpers `NayaCalendar.days/shift/title/time/clock/on` |
| Org chart | `NayaOrg(el, cfg)` in `n-orgwrap` | ARIA tree, one tab stop; node `id` and `photo`; `open` (ids unfolded), `focus` (keeps the tab stop, centred); `onOpen` / `n-org-open` opens a person (the count chip only folds); `onToggle` / `n-org-toggle`; Find; indented list on phones |
| Status | `n-badge--TONE` | word + colour |
| Person | `n-drawer n-drawer--wide n-drawer--tinted`: flyout on web, bottom sheet on phone; close button top right |
| Person picture | `n-avatar` with an `<img>` inside, initials underneath | photos only where the face fits the person |
| Rows people open (tasks, agenda, contacts, upcoming time off) | `n-entries` / `n-entry` (`--static`, `--2`) | |
| Label/value pairs | `n-dl`; two columns with `n-dl--grid` | |
| Stat tiles | `n-kpis` grid of `n-kpi` | same size on every screen |
| Approval chains, history, notes | `n-timeline` (`is-current`, `is-done`) | |
| Records that disagree (bank vs PAN) | `n-compare` with `<mark>` on the differing letters | |
| The one blocking item | `n-evidence` | one per page |
| Ask Naya (side panel) | `n-thread`, `n-msg--me`, `n-msg--naya`, `n-bubble`, `n-mark`, `n-composer` | Naya answers only in its panel |
| People chat | `n-convs`, `n-conv`, `n-unread`, `n-msg--me`, `n-msg--them`, `n-msg__by`, `n-msg__at`, `n-daysep`, `n-composer` | People talking to people; Naya never posts here |
| An answer Naya writes | `n-answer` via `NayaAgent.stream` | says what it is reading, streams, Stop and Esc, sources underneath; no sources shows "No records found for this" |
| A record Naya read | `n-source` (`--stale`, `--denied`) | goes to the record |
| A change Naya proposes | `n-action`; `n-action--pay` for anything that moves or holds pay | before and after, sources, Confirm that names the action, Edit, Dismiss, Undo; the pay variant needs a typed reason or a ticked check and never focuses Confirm; `restoreTo` + `onRestore`, `n-action-change` |
| A request several people approve | `n-approval` | approver chain, due time, Approve, Send back with a note (note required); `comments` from the page + `onComment`, `onApprove`, `onSendBack`, `onUndo`, `onChange` / `n-approval-change`; `undo:false` when the page owns Undo |
| A multi-step job Naya runs | `n-agentrun` | each step has a status word; pause, cancel, waiting on a person; `state:'paused'`, `restart {label}` + `onRestart`, `onPause`/`onResume`/`onHand`, `onChange` / `n-run-change` |
| Naya failed or cannot do it | `n-agentfail` (`--retry`, `--permission`, `--scope`) | what failed, what was not done, Retry or hand to a named person |
| Naya starts the conversation | `n-nudge` | reason, deadline, consequence, one action, Not now; neutral surface; `state:'later'` survives a re-render, `facts`, `onUndo`, `onChange` / `n-nudge-change` |
| Who did what | `n-agentlog` | tells "by Aarav" from "by Naya for Aarav" |
| Review scores | `n-rating` (`NayaRating`) | native radios, Not applicable (fades the options only; the end labels keep full contrast), comment, read-only form |
| Long formatted answers | `NayaEditor` | bold, italic, lists, links; paste as plain text; autosave state |
| Stages people or cards move through | `NayaBoard` | drag, keyboard (Space, arrows, Space) and a Move to menu; a stage can refuse a move and say why; `confirmMove(card, from, to, index, done)` holds a card (dashed, `aria-busy`) until the page decides; a click on the name opens the card; names wrap at word breaks; 5 columns fit 1440 without scrolling |
| Calibration | `NayaNineBox` | grid and sortable list; phones open in List; `onView` / `n-ninebox-view` |
| A week of time, slot picking | `NayaTimeGrid` | one day on phones; `onNavigate(date, view)` / `n-timegrid-nav`: pass `date` and `view` back to stay on the week |
| Picking several people | `n-combo--multi` (`NayaUI.multi`) | chips, select a whole team, max count; a second call applies new cfg; `n-combo-change` |
| Two long texts side by side | `n-compare--text` | one column with a switch on phones |
| Facts beside a form | `n-drawer--docked` (`NayaUI.dock`) | not modal; bottom sheet on phones |
| Goals | `NayaGoals`, `n-slider` | roll-up progress, check-in slider; status `risk` (At risk); `selected`, `onSelect` / `n-goal-select`, `onToggle` / `n-goal-toggle` |
| 1:1 agenda and action items | `NayaChecklist` | reorder by grip or Move up and Move down; `removable` with toast Undo; `onToggle`/`onAdd`/`onMove`/`onRemove`/`onRestore`/`onChange`, `n-checklist-change` |
| Reading a file in place | `NayaViewer` | pages, zoom, download; `NayaViewer(el, {page, zoom, onRetry(done), onPage, onZoom, onDownload})`, `n-viewer-*` |
| Comments with mentions | `NayaComments` | edit, delete with undo; `draft` + `onDraft`, `onAdd(comment, mentions)`/`onEdit`/`onDelete`/`onRestore`/`onChange`, `n-comments-change` |
| Signing a document | `n-doc__signs` (`NayaUI.esign`, `NayaUI.esignBlock`) | signer order, attestation before signing; `esign(root, {onSign, toast})` (return false to keep the page in charge), cancelable `n-esign-sign`; state-driven pages build blocks with `esignBlock` |
| Buttons | `n-btn` + `--primary/--secondary/--ghost/--glass/--soft`, `--sm/--lg`, `--icon`, `--block`, `n-btn__meta` | `--glass` on the canvas, `--soft` on plates |
| Filters | `n-filter` (`aria-pressed`) | |
| Toasts | `NayaUI.toast(msg)` or `NayaUI.toast(msg, 'Undo', onUndo)` | lives in `<body>`, survives re-renders; the action really reverses the change; 3 on screen at most |

Moved onto the library (3 Dec 2026, v1.5): the app's Calendar screen uses `NayaCalendar` (day, week and month) and the People org chart uses `NayaOrg`; their app-local grids (`.month`, `.week`, `.org`) are gone. Still app-local: the Today week strip (`.strip`) and the Time off mini month (`.mini`), which are small read-only summaries. Screen compositions (`.tw-*` on Today, `.top` page header, `.dock` navigation, `.psec`/`.phead` profile layout) are layout, not components, and stay in `app.css`. Do not add new local copies of anything in the table.

HR areas (3 Dec 2026): Performance, Hiring, Onboarding, Documents, Attendance and My space are modules in `app/modules/`. Each one is built from the same page pattern as Payroll and Time off: `head` (title, one-line state of the area, at most one primary action), `n-tabs` for the page sections with one route per tab, stat tiles in the standard grid, then `NayaTable` plates or `n-entries` lists, and a detail page with Back for one record (a review, a candidate, a joiner's plan, an exit). On a detail page the subtitle is body text, not a second display line. An area never restyles a library part; its stylesheet holds grids and gaps only. Anything that rejects a person, sends something outside the company, changes pay or closes a cycle confirms in an `n-dialog` that says what happens to whom, and offers Undo only while the data layer can restore the exact prior state; when it cannot (a rejection note already sent, onboarding already started), the Undo is refused with a sentence that says why. Naya parts (`n-nudge`, `n-action`, `n-approval`, `n-agentrun`) draft and propose in every area; a person decides.

View as (3 Dec 2026): the demo has three personas, HR admin, manager and employee, switched at the bottom of the web sidebar, in the phone's All areas sheet and in Settings. The label always says "View as (demo)": it is not a sign-in. A manager or an employee gets My space as Home (pay, time off, attendance, growth, documents, profile, and Team for a manager), read-only profiles of other people, and a plain "You do not have access to this area" page with a way Home for HR routes. Pay and bank details of another person are never shown outside HR, in any part, including Naya's answers. The web sidebar is three parts: brand and search (fixed), the list of areas (scrolls when it is taller than the window, and keeps the current area in view), then Reports, Settings and View as (fixed).

Demo state (3 Dec 2026): the demo keeps a person's changes in this browser only, saved as one key, `naya:demo-state` (`D.persist` in `data.js`). Settings → Company → Demo data says this and offers "Reset demo data", which opens an `n-dialog` saying what is lost before it clears the key and reloads. Appearance settings are separate and stay. A screen never saves on its own: `render()` schedules the save. A new data module adds one line at its end, `if (D.persist) D.persist.register('hiring');`, or passes `{ get, set }` when its state lives in a closure.

Callbacks and saved state (3 Dec 2026): every part reports changes through `cfg.onX` and a bubbling `n-*` event, takes its state back through cfg, and replaces its handlers when mounted again on the same element. Modules keep that state in their module state and pass it back in `after()`; no MutationObservers, cloned nodes or hand-built copies of library markup. The library's "Callbacks and saved state" section shows each option with a live event log. Screen-reader-only text (`.sr`) is pinned to the left edge of its positioned container, so it never widens a scroll area.

Chat and Naya are two things (3 Dec 2026, v1.7, owner: "Chat is people chat; Naya is a separate agent in a side panel"):
- Chat (`#chat`, `app/modules/chat.js`, data `D.talk`) is people talking to people: direct messages and groups. A list of conversations and the open one, each on a solid plate; on phones the open conversation takes the whole screen and the dock steps aside. Only the people in a conversation can read it, HR included; search and the palette reach your own conversations only. The nav item carries the unread count.
- Naya is the assistant and lives in a side panel on every page: the sidebar's Ask Naya button, Ctrl/Cmd+J, the N button in the phone header, or the palette. From 1440px it docks beside the page (the page narrows to the width it has at 1024px, nothing is covered); from 1024 to 1439px it floats over the right edge, because a docked panel would leave the page under 690px; on phones it is a full-height sheet. It keeps its thread while you move between pages, offers questions for the page you are on, and has its own history and New chat. Esc closes it. Naya never posts in a people chat, and a people chat never shows Naya's cards.
- A message a person sends is never rewritten or answered by the product. Refusals (empty, over 2,000 characters, not a member) show next to the composer.

Work list, toasts and overlays (3 Dec 2026, v1.6):
- One list of work. Tasks shows payroll tasks plus what each area says needs someone, with a Source column; Today and the phone To do list count only the signed-in person's share. Overdue is a danger badge (word + colour); every due date reads "Tue 24 Nov, 6 pm"; a date outside the current year shows the year.
- Every sentence about the run on Today comes from the run state, so the strip, the week card and the approvals card always agree.
- Toasts: at most two, newest replaces oldest, a toast of the same kind replaces the last one. Plain toasts last 5 s, Undo toasts 15 s; hover and focus pause them. A toast never covers the focused control or the primary action. An Undo that no longer applies (other area, run locked) is removed.
- A modal dialog, bottom sheet or drawer makes the page behind it inert.
- One primary per view holds inside parts too: a comment form's Post button and row actions in lists are secondary; the primary sits in the confirm dialog.
- People read what they sign: a letter opens in the viewer with its terms and annexure before the "I have read" tick; a letter with no text, or with no pay on record, cannot be signed or sent.
- An action that can no longer apply shows as closed with the reason. Never a live button that refuses after the click.

## Do's and Don'ts

Do:
- Check every change across 2 looks × 2 modes × 4 themes × (1440, 390) + reduced transparency. axe must stay clean.
- Keep one primary action per view, and say what it does ("Review bank name", "Lock run v1", "Approve run v1"). A record is fixed, a person never is.
- Anything that changes or holds pay: ask the person to confirm, say what happens to whom and when, take a reason where Finance needs one, log who decided, and offer Undo or "Change decision" until the run is locked.
- No decision changes while the run is locked (`D.decide` refuses outside the inputs stage), and pay-affecting profile edits are refused until the run is unlocked. Leaving a pay decision (lifting a hold) is itself a pay change: confirm, reason, earlier decision kept in the task's history.
- An Undo only reverses the decision it was offered for; if that changed, it says so and does nothing.
- Pay on hold comes off the net payable wherever the run total is shown (`D.runPayable`).
- Links built from data go through `NayaUI.safeHref`. `NayaUI.init` can run again after a re-render without wiring anything twice.
- Use one count vocabulary everywhere: Today, Tasks and Payroll read the same numbers from `NayaData` (`D.counts`).
- Give every route its own `document.title`, keep the skip link, and keep navigation before content in the DOM on web.
- Explain a disabled action next to it ("Resolve 4 open items first. See them").
- Keep the product rule visible where pay moves: "Naya never releases pay on its own." In chat, Naya refuses to release or approve pay and says who can.

Don't:
- Hex, rgba or per-screen colours outside `tokens.css`.
- Restyle a table or tile for one screen.
- Use toggle buttons for page sections, or let a tab strip wrap.
- Put text under 11px, uppercase labels, or gradient text anywhere.
- Repeat the same action on every card when one header action does the job.
- Make a pay action one click, or show a control that does nothing (no dead buttons, no fake voice input).
- Let Naya answer without sources and without saying so.
