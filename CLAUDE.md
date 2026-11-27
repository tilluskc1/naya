# Naya

HR and payroll web app prototype. Current build: v8, shell locked 27 Nov 2026.
Source of truth for the locked shell: `reference/Naya-v8.html` (do not edit; it is the baseline).

## Layout

- `index.html` – page markup, loads styles and scripts in order
- `src/styles/tokens.css` – design tokens: primitives, semantic roles, themes, dark mode
- `src/styles/components.css` – base + components (button, badge, card, table, drawer, payslip, ...)
- `src/styles/layout.css` – app shell and page layouts, responsive rules
- `src/styles/shell.css` – locked shell B: workspace sidebar, widget homepage, Naya Assist docked right
- `src/js/data.js` – fictional data (Meridian India, November 2026 run), global consts
- `src/js/app.js` – the app: one state object, one render, event delegation on `data-action`

No build step. Open `index.html` directly or serve the folder statically.
Stylesheet order and script order matter: `data.js` must load before `app.js`.

## Locked: design system v1.0 (27 Nov 2026)

`src/styles/tokens.css` and `src/styles/components.css` are locked.
Do not add, rename or change tokens or component styles without explicit approval from the owner.
Accessibility fixes that keep the look (contrast, semantics) are allowed; note them in the commit.
Page layouts (`layout.css`, `shell.css`) and the Today composition are NOT locked; they are being reworked (see `mocks/`).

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
