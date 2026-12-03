# Naya

HR and payroll web app prototype. The product is built in `app/`; its design system is written up in `DESIGN.md`.
The v8 prototype (`src/`, root `index.html`, `reference/Naya-v8.html`) is archived: see `src/ARCHIVED.md`.

## New base: `app/` (28 Nov 2026)

`app/` is the starting point. Do not mix in the v8 prototype (`src/`, root `index.html`): no v8 data, layout or shell.
- `app/tokens.css` – design foundations v2.2, LOCKED 3 Dec 2026, 265 tokens (v2.0 of 30 Nov plus the `--z-*`, `--dnd-*`, `--now-line` and `--nbox-*` roles, minus 12 unused tokens; passed 2 looks x 2 modes x 4 themes x 2 widths + reduced
  transparency). Changes need the owner's approval. Primitives + semantic roles, incl. calendar event roles `--ev-*`.
  Axes on `<html>`: `data-look` glass (default) | flat, `data-mode` light | dark, `data-theme` blue (default) | steel | green | graphite,
  `data-transparency` auto | reduced. Text size = html font-size; everything in rem.
- `app/appearance.js` – Settings → Appearance (look, mode incl. System, theme, text size, transparency). Load in `<head>`.
- `app/base.css` – reset, icons, focus, appearance controls, popover.
- `app/icons.js` – the one icon sprite (`#ni-name`) for library, Storybook and app. Add icons only here.
- `app/index.html` – the phone app (mounts `app/screens.js`, hash routes like #tasks, #task-kavya).
- `app/data.js` – the one shared mock data file. `app/screens.js` – Today, Tasks, Task detail, Calendar, the Ask Naya side panel, People,
  Person drawer, Payroll and the bottom dock. `app/app.css` – their styles (role tokens only; phone column below 1024px, sidebar web layout from 1024px).
- Storybook: `npm run storybook` / `npm run build-storybook`; stories in `stories/naya-app.stories.js` (Pages/Naya App).
- HRIS layer (30 Nov 2026): data.js holds 72 people with job, India payroll (PAN, UAN, ESIC, IFSC, regime, PF/ESI/PT),
  personal, bio and emergency fields, plus time off (India types), calendar events (birthdays, anniversaries, tasks, time off,
  Indian holidays), payroll runs, payslips and deductions. screens.js adds a generic `table()` (saved views, search,
  per-column filters, column chooser, export, 50 per page), People list/directory/org chart, person profile (a flyout over the current screen on web,
  bottom sheet on phone) with Edit forms that write back into NayaData, Calendar (day/week/month, Absence tracking, Add event),
  Time off (Overview, Requests, Balances, Policies), Tasks table, Payroll tabs and Ask Naya threads. Web sidebar adds Time off
  and Payroll; the phone dock keeps 5 items. Data screens (tables) are exempt from the ~15 visible text items rule.
- `app/foundations.html` – living reference of every token in the current look. Its "Every token" table is generated: `npm run tokens:index`.
- Token lock: `tests/tokens.test.mjs` fails when tokens.css differs from `tests/tokens.lock.json`, when a `var()` has no token, when
  foundations.html falls behind, or when a stylesheet holds a colour, font-size, shadow, duration or z-index literal. After the owner
  approves a token change: `npm run tokens:lock`. `npm run tokens` lists unused and undefined tokens.
- `app/components.css` + `app/components.js` – component library v1.7, LOCKED 3 Dec 2026 (class prefix `n-`; `tests/components.test.mjs` compares both files with
  `tests/components.lock.json`; a change needs the owner, then `npm run components:lock`). The screens now use it
  for buttons, tabs, segmented controls, lists (`n-entries`), plates, field grids, stat tiles, chat, composer, drawer, toasts, timeline,
  compare and the evidence card. Since v1.5 the Calendar screen runs on `NayaCalendar` and the People org chart on `NayaOrg`
  (mounted after render through the `CHARTS` hook); new parts go into the library (and `library.html`) instead of the screens, and `npm run visual` must stay clean. `NayaUI.init()` wires menus,
  tabs, dialogs, drawers (bottom sheet on phones), toasts, combobox, command palette (Ctrl/Cmd+K), date presets, sign-off.
  `NayaTable` data table (state/render/handle/mount: views, search, per-column filters, columns, compact rows,
  selection + bulk, totals, masked pay, paging, loading and error states; every app table uses it); `NayaChart.bar|line|hbar|heat(el, cfg)` SVG charts with tooltips and table view.
  `NayaCalendar(el, cfg)` day, week, month and agenda calendar (event chips by type, all-day row, current-time line, marks such as Payday,
  search and type filters; arrow keys, Page Up/Down; week strip and month dots below 720px; `onSelect/onView/onNavigate/onOpen` and `n-cal-*` events).
  `NayaOrg(el, cfg)` org chart as an ARIA tree (fold/unfold, find a person, photos, `open`/`focus`/`onToggle`, `onOpen` opens a profile; indented list on phones).
- `app/library.html` – catalog of every component with HR examples. New components go here first.
Edges (owner decision 30 Nov 2026): no borders on cards, panels or plates (separation comes from surface + shadow);
hairline edges only on floating layers (dialogs, drawers, menus, listboxes, palette) and on controls (inputs, buttons, tags).
Grids (owner request 1 Dec 2026, one standard everywhere): every table (NayaTable) has a 44px header, 60px rows (48px
compact), 12px side padding, 14px text and 96px minimum columns; every tile grid (stats, time-off cards, report KPIs, directory
cards) uses a 16px gap and 20px tile padding; panel grids use a 16 to 24px gap. Never restyle a table or tile per screen.
Visual regression: `npm run visual` renders the 11 shell routes in 4 looks/widths and diffs against `tests/visual/golden`, checks the area
routes (`AREAS` in `tests/visual/visual.mjs`) against 16px-cell colour fingerprints in `golden/areas.json` (exact hashes flaked: glass
blur rounds edge pixels by one level between runs); it also checks every
section of `library.html` and `foundations.html` against pixel hashes in `golden/pages.json` (a changed section lands in `tests/visual/out`);
`npm run visual -- --update` rewrites the goldens after you have looked at the diffs. Profile photos: `app/img/people/<id>.jpg`
(AI-generated faces supplied by the owner), set in `data.js` (`PHOTO`); only faces that fit the person's name, gender and age.
Design audit fixes (1 Dec 2026, owner approved "ok fix it"): `DESIGN.md` at the root is the written design system for `app/`
(tokens, type, layout, components, do's and don'ts); keep it current. Glass Light now has a light canvas (the night-hero top is gone;
Glass Dark keeps the night canvas). Page sections use the library's `n-tabs` (tablist/tab/tabpanel, arrow keys, scroll, never wrap);
segmented controls are only for view switches. `NayaUI.init` runs once for the command palette (Ctrl/Cmd+K, sidebar Search) over pages
and people; `n-palette` fires a cancellable `n-palette-pick` event. Web sidebar is pinned to the top, aligned with the page header.
Text floor 11px. `npm test` runs `node --test tests/*.mjs`.
Other HR areas are modules (3 Dec 2026, owner asked for a complete sample HR app): `app/modules/<id>.js` registers a screen with
`NayaApp.register({ id, label, icon, render, overlay, after, act, submit, change, input, key, palette })`, `app/modules/<id>.data.js`
extends NayaData under ONE namespace and must load in Node with only `{ window }`, `app/modules/<id>.css` is layout only. Areas:
`performance` (D.perf), `hiring` (D.hiring), `onboarding` (D.onboard, with offboarding), `documents` (D.docs), `attendance` (D.att),
`me` (D.self: My space, the employee and manager home). Every tab and detail page is a route (`#hiring-jobs`, `#hiring-candidate-<id>`,
`#performance-review-<id>`, `#onboarding-plan-<id>`), module ids have no dashes, module clicks use `data-mact` + `data-v`, forms
`data-mform`, and module state lives in `api.ms` (`ms.dialog`, `ms.drawer`, `ms.from` are reserved for the shell). Load order in
`index.html` and `.storybook/preview.js`: data.js, every `*.data.js`, screens.js, every module js. A new area is three files plus
those script tags, a test `tests/<id>.test.mjs`, a route in `tests/visual/visual.mjs` (AREAS) and a story in
`stories/naya-areas.stories.js`. All state changes go through the data file; every function that can refuse returns
`{ error }` and the screen must show it (never toast success on a refused action or a refused Undo).
View as (demo personas): `D.persona` is `hr` (Aarav Rao, default), `manager` (Rahul Iyer) or `employee` (Pooja Nair); `D.setPersona`,
`D.viewer()`, `D.can(area[, personId])` is the one access check. `D.me` follows the persona. The shell hides and guards areas, profile
tabs, the palette and payroll actions by persona; non-HR personas get `me` as Home. The web sidebar keeps brand and search at the top
and Reports, Settings and View as at the bottom; only the list of areas scrolls.
Demo state persists (3 Dec 2026): `D.persist` (end of `data.js`) saves all of NayaData plus each registered namespace in one
localStorage key `naya:demo-state` (or `window.NayaStore = {get,set,remove}`), as one reference-keeping graph. It restores in
place before the first render, so aliases and closures keep pointing at live objects. A new data module ends with
`if (D.persist) D.persist.register('hiring');` (pass `{get,set}` for state held in a closure, or to fix id counters after a restore).
A namespace name is the D key it owns, or a name not used on D (the shell's Ask Naya threads are 'shell'). Any change to seed data or seeding
code changes the fingerprint, so old saves fall back to the seed with a console.warn. Settings → Company → Reset demo data clears it.
Harnesses that need seed state must remove `naya:demo-state` before every load. Tests: `tests/persist.test.mjs`.
Audit fix round (3 Dec 2026, owner asked "fix all issues"): library v1.4 adds the Naya agent parts (`NayaAgent`: `n-answer`, `n-action`,
`n-action--pay`, `n-approval`, `n-agentrun`, `n-agentfail`, `n-nudge`, `n-agentlog`), review and hiring parts (`NayaRating`, `NayaEditor`,
`NayaBoard`, `NayaNineBox`, `NayaTimeGrid`, `NayaGoals`, `NayaChecklist`, `NayaViewer`, `NayaComments`, `n-combo--multi`, `n-compare--text`,
`n-drawer--docked`, `n-slider`, e-sign blocks, `NayaChart.dist|funnel|stack`), `NayaUI.toast(msg, 'Undo', fn)`, palette groups and
keywords, NayaTable inline edit and sticky first column. tokens.css got additive roles only (`--z-*` layers, `--dnd-*`, `--now-line`,
`--nbox-*`); they are part of the v2.1 lock. The run is a real state machine in `data.js` (`D.decide`, lock, sign-off, withdraw,
unlock, send back; `D.counts` is the one source for Today, Tasks and Payroll). Anything that changes or holds pay asks to confirm,
shows the consequence and can be undone until the run is locked. Use `var(--z-*)` for layers, never raw z-index numbers.
Rules: controls are 44px (n-btn, n-btn--sm, n-switch--lg in forms); dialogs use n-dialog; event chips use n-ev--TYPE.
Components use role tokens only (no hex outside tokens.css); data (tables, charts, forms, drawers, menus) sits on
solid `--surface` plates in every look; one feature card per page; status = word + colour; chart colours are the validated
fixed-order set in tokens.css. Check every change across 2 looks × 2 modes × 4 themes × (1440, 390) + reduced transparency;
axe must stay clean. Build other pages only when the owner asks.
Review fix round (3 Dec 2026, owner asked "finish it"): one work list. `D.work()` reads what each area says needs someone
(Hiring `needs()`, Attendance requests, Documents waiting, Onboarding overdue tasks, Performance reviews), `D.openWork()` is
payroll tasks plus those rows (the Tasks table, with a Source column), `D.myWork()` is the signed-in person's share (Today's
focus and count, the phone To do list). `D.runPhase()` / `D.runWords()` supply every sentence about the run on Today;
`D.isLate`, `D.dueLabel` and `D.byFocus` give the Overdue mark, the one due format and the focus order. Dates outside the
current year show the year. Holidays carry `offices`. Toasts: `NayaUI.toast(msg, action, fn, { kind, scope })`, at most two,
they time out (5 s, 15 s with Undo), a same-kind toast replaces the old one, and the shell drops Undo toasts that no longer
apply. A modal dialog, sheet or drawer makes the page behind it inert. A manager writes reviews on the HR form at
`#me-review-<id>` (`window.NayaPerfReview`), approves offers, submits scorecards and ticks onboarding tasks from My space;
an employee reads a letter at `#me-documents-doc-<id>` before signing (`D.docs.bodyOf` is the one source of a document's
text; a letter with no text or no pay on record cannot be signed or sent). An unsubmitted self review is readable only by
its author (`D.perf.selfView`). Offer and appointment letters carry Annexure A from the payroll split and state PF, ESI and
PT per person. After the run is locked, November attendance requests show as closed instead of offering a dead Approve.
Known and left open: at 390px a control scrolled under the floating phone dock is partly covered at that scroll position
(axe target-size); every page's last control can scroll clear of the dock.
Chat and Naya split (3 Dec 2026, owner: "Chat is people chat; I need a separate Naya chat, agentic, in a side panel"): route `chat` is the
module `app/modules/chat.js` (`nav: false`, it keeps its place in `DOCK`) on `D.talk` (`chat.data.js`): direct messages and groups,
`#chat`, `#chat-<conversation>`, `#chat-with-<person>` (profile buttons use it). `D.talk.open(id)` is null for anyone not in the
conversation, HR included; never render a conversation from `byId`. Unread is `D.talk.unread()` (the nav count). Naya, the assistant,
is NOT a route: it is the shell's side panel (`st.naya`, `nayaPanel()`, `openNaya(ctx)`, `closeNaya()`; `opts.naya` for stories),
opened by the sidebar's Ask Naya button, Ctrl/Cmd+J, the phone header's N button, the palette, or `api.ask(question)` from a module.
Docked from 1440px (`.app--naya`; below that the page would drop under 690px), floating from 1024px, a modal sheet on phones. Its threads stay in `D.chat` and `st.threads`.
Library v1.7 adds the people chat parts (`n-convs`, `n-conv`, `n-unread`, `n-msg--them`, `n-msg__by`, `n-msg__at`, `n-daysep`),
calendar chips that open (`n-ev--go`), a quieter board and rows that wrap (`n-entry--2`, checklist). Tokens v2.2: Flat takes canvas and
dark surfaces from the theme ramp, so a theme shows in Flat too. `.cols` is two columns only from 1200px; check 1168px (the width of
an embedded preview) as well as 1440 and 390. Left open: Glass Dark surfaces are fixed navy in every theme; the Naya panel's page
context is the suggested questions only; nobody answers a chat message (switch persona with View as to read it from the other side).

## Layout (v8 prototype, legacy)

- `index.html` – page markup, loads styles and scripts in order
- `src/styles/tokens.css` – design tokens: primitives, semantic roles, themes, dark mode
- `src/styles/components.css` – base + components (button, badge, card, table, drawer, payslip, ...)
- `src/styles/layout.css` – app shell and page layouts, responsive rules
- `src/styles/shell.css` – locked shell B: workspace sidebar, widget homepage, Naya Assist docked right
- `src/js/data.js` – fictional data (Meridian India, November 2026 run), global consts
- `src/js/app.js` – the app: one state object, one render, event delegation on `data-action`

No build step. Open `index.html` directly or serve the folder statically.
Stylesheet order and script order matter: `data.js` must load before `app.js`.

## Archived: v8 design system v1.1 (28 Nov 2026)

Everything in this section describes the archived v8 prototype in `src/`, not `app/`.

`src/styles/tokens.css` and `src/styles/components.css` are locked.
Do not add, rename or change tokens or component styles without explicit approval from the owner.
Accessibility fixes that keep the look (contrast, semantics) are allowed; note them in the commit.
Page layouts (`layout.css`, `shell.css`) and the Today composition are NOT locked; they are being reworked (see `mocks/`).

v1.1 adds a third appearance axis, Look, next to accent theme (`data-theme`) and mode (`data-mode`):
- `data-look="flat"` | `"glass"` on `<html>`, set by `applyLook()` in app.js.
- The company sets the default (`S.brand.look`, default `glass`, in Company branding); each person can override it
  in the profile menu (`S.look`, `null` = company default). Glass is free on every plan.
- Glass falls back to Flat automatically when the browser lacks `backdrop-filter` or the user asks for reduced transparency.
- Only surfaces that use `--bg-glass` turn translucent: cards, rail, agent panel, search and run chips.
  Tables, drawers, modals, menus, inputs, payslips and the mobile dock stay on solid `--bg-surface` in every look,
  so dense text always sits on a solid plate.
- New tokens: `--bg-glass`, `--glass-blur`, `--glass-edge`, `--bg-shell`. Flat renders exactly as v1.0.
- Check every change in 2 looks × 2 modes (light, dark) at desktop and 390px; axe must stay clean.

## Design system rules (from the v8 file, keep them)

- Components use semantic tokens only. No hex values outside `tokens.css`.
- Themes swap accent roles only. Dark mode swaps surfaces and text, keeps accents.
- One `--accent` spotlight fill per screen.
- Status is word + color, never color alone.
- Type: Inter (UI), Inter Tight (display), JetBrains Mono (ids, amounts where needed).

## Product rules

- The payroll engine calculates; people decide; Naya Assist reads and drafts.
- Run stages: inputs → locked → approved → released → paid → published. HR locks, Finance approves.
- All people, amounts and records are invented. Statutory math (PF, ESIC, PT, TDS) is simplified;
  verify against EPFO, ESIC and income-tax rules before any real use.
- Routes still on v7.1 (time, leave, onboarding, offboarding, routines) render a placeholder;
  rebuild them from existing parts: DataTable, Drawer, Badge, Card, Stepper.

## Checking changes

Any refactor that should not change the UI: compare against `reference/Naya-v8.html`
(rendered DOM, computed styles and boxes per route, light and dark, desktop and 390px).

## Project skills

`.claude/skills/impeccable` (pbakaus/impeccable @ 2fc5e14), `.claude/skills/unslop`
(heydamir/unslop @ 620163e) and `.claude/skills/apple-design` (emilkowalski/skills @ 64eb3de, MIT) are installed as skills only. Impeccable's auto-run hooks are not installed.
