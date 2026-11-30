---
name: Reel CRM
description: The agency's daily reel board, a calm category-standard work app.
colors:
  ink: "#18181b"
  ink-2: "#3f3f46"
  muted: "#52525b"
  subtle: "#71717a"
  faint: "#a1a1aa"
  line: "#ebebee"
  line-strong: "#e4e4e7"
  panel: "#fafafa"
  hover: "#f4f4f5"
  active-fill: "#efeff2"
  row-hover: "#fafafb"
  row-selected: "#f5f5ff"
  surface: "#ffffff"
  accent: "#4f46e5"
  accent-hover: "#4338ca"
  accent-soft: "#eef2ff"
  accent-ink: "#3730a3"
  accent-dot: "#6366f1"
  posted: "#0f766e"
  posted-soft: "#ecfdf5"
  posted-ink: "#0f5f59"
  empty: "#f59e0b"
  empty-soft: "#fef3c7"
  empty-ink: "#92400e"
  empty-row: "#fffbeb"
  missed: "#dc2626"
  missed-soft: "#fef2f2"
  missed-ink: "#991b1b"
typography:
  headline:
    fontFamily: "Inter, ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif"
    fontSize: "22px"
    fontWeight: 600
    letterSpacing: "-0.015em"
    fontFeature: "\"cv11\", \"ss01\""
  title:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 600
    letterSpacing: "-0.01em"
    fontFeature: "\"cv11\", \"ss01\""
  body:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    fontFeature: "\"cv11\", \"ss01\""
  control:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 500
    fontFeature: "\"cv11\", \"ss01\""
  secondary:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "12.5px"
    fontWeight: 400
    fontFeature: "\"cv11\", \"ss01\""
  label:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 500
    fontFeature: "\"cv11\", \"ss01\""
rounded:
  swatch: "2px"
  sm: "6px"
  control: "7px"
  card: "10px"
  dialog: "12px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "20px"
  xl: "24px"
  control-h: "32px"
  control-h-compact: "28px"
  row-h: "52px"
  topbar-h: "52px"
  sidebar-w: "200px"
  panel-w: "280px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.surface}"
    typography: "{typography.control}"
    rounded: "{rounded.control}"
    height: "{spacing.control-h}"
    padding: "0 12px"
  button-primary-hover:
    backgroundColor: "{colors.accent-hover}"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.control}"
    rounded: "{rounded.control}"
    height: "{spacing.control-h}"
    padding: "0 12px"
  button-secondary-hover:
    backgroundColor: "{colors.panel}"
  button-ghost:
    textColor: "{colors.muted}"
    typography: "{typography.control}"
    rounded: "{rounded.control}"
    height: "{spacing.control-h}"
    padding: "0 12px"
  button-ghost-hover:
    backgroundColor: "{colors.hover}"
    textColor: "{colors.ink}"
  button-danger:
    textColor: "{colors.missed-ink}"
    rounded: "{rounded.control}"
    height: "{spacing.control-h}"
  button-danger-hover:
    backgroundColor: "{colors.missed-soft}"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.control}"
    rounded: "{rounded.control}"
    height: "{spacing.control-h}"
    padding: "0 10px"
  card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.card}"
  pill-made:
    backgroundColor: "{colors.accent-soft}"
    textColor: "{colors.accent-ink}"
    typography: "{typography.secondary}"
    rounded: "{rounded.sm}"
    height: "24px"
    padding: "0 8px"
  pill-posted:
    backgroundColor: "{colors.posted-soft}"
    textColor: "{colors.posted-ink}"
    rounded: "{rounded.sm}"
    height: "24px"
  pill-to-make:
    backgroundColor: "{colors.hover}"
    textColor: "{colors.ink-2}"
    rounded: "{rounded.sm}"
    height: "24px"
  pill-empty:
    backgroundColor: "{colors.empty-soft}"
    textColor: "{colors.empty-ink}"
    rounded: "{rounded.sm}"
    height: "24px"
  pill-missed:
    backgroundColor: "{colors.missed-soft}"
    textColor: "{colors.missed-ink}"
    rounded: "{rounded.sm}"
    height: "24px"
  filter-chip:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.muted}"
    typography: "{typography.control}"
    rounded: "{rounded.full}"
    height: "{spacing.control-h-compact}"
    padding: "0 28px 0 12px"
  filter-chip-active:
    backgroundColor: "{colors.active-fill}"
    textColor: "{colors.ink}"
  nav-item:
    textColor: "{colors.ink-2}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    height: "{spacing.control-h}"
    padding: "0 10px"
  nav-item-active:
    backgroundColor: "{colors.active-fill}"
    textColor: "{colors.ink}"
---

# Design System: Reel CRM

## Overview

**Creative North Star: "The Quiet Ledger"**

Reel CRM is a category-standard work app played straight, built to the craft level of Linear and Attio. The day's progress reads in one line, and every task's state and next action sit on its own row. The surface is white and dense: a #FAFAFA sidebar on the left, a 52px top bar carrying where you are and the page's actions, a grouped table, and a detail panel that opens on the right when a row is selected.

Colour is scarce and semantic. Zinc neutrals carry nearly everything; one indigo accent marks primary actions and the "Made" state; teal, amber and red each mean exactly one thing (posted, empty slot, missed). Depth is hairline borders and tonal fills, with a 1px soft shadow on controls only. Type is Inter at work sizes (12 to 22px), with tabular numerals wherever counts and times line up.

The build rejects decorative dashboards and hero metrics: the biggest type on the main screen is one sentence of progress ("3 of 8 reels posted"), set at 22px.

**Key Characteristics:**
- White work surface, #FAFAFA chrome, hairline borders.
- One indigo accent; three status colours, each tied to a single state.
- Inter with cv11/ss01 and tabular numerals.
- 7px controls, 10px cards, 6px pills, fully rounded filter chips.
- Dense rows (52px), compact controls (32px and 28px).

## Colors

A zinc ledger with one indigo voice and three status colours that each speak for exactly one state.

### Primary
- **Working Indigo** (accent): primary buttons ("Add reels", "Mark made"), checkbox and radio fills. Hover deepens to **Pressed Indigo** (accent-hover), which is also the primary button's border.
- **Indigo Wash** (accent-soft) and **Indigo Ink** (accent-ink): the "Made" pill, the input focus ring, and reference links in the task panel.
- **Signal Indigo** (accent-dot): the "Made" dot, the Made segment of the progress bar, the focus outline and the focused input border.

### Secondary (status)
- **Posted Teal** (posted, posted-soft, posted-ink): the Posted state only, as dot, pill and progress segment.
- **Empty Amber** (empty, empty-soft, empty-ink, empty-row): empty slots only, as dot, pill, a tinted row (empty-row) and the progress segment. The sidebar alert count uses the same wash because alerts report a library running dry, which is what produces empty slots.
- **Missed Red** (missed, missed-soft, missed-ink): missed tasks and destructive actions (the danger button).

### Neutral
- **Ink** (ink): primary text, active nav text, the brand mark tile.
- **Graphite** (ink-2): nav item text, body text in the panel and activity list.
- **Slate** (muted) / **Ash** (subtle) / **Haze** (faint): secondary text, then meta, column headings and placeholders, then breadcrumb separators, link icons and the "To make" dot.
- **Hairline** (line) and **Firm Hairline** (line-strong): card, sidebar and top bar borders; input, secondary button and chip borders.
- **Paper Grey** (panel): sidebar, group header rows, the notice strip, secondary button hover.
- **Soft Zinc** (hover): ghost hover fill, table row dividers, the "To make" pill, the segmented toggle track.
- **Pressed Zinc** (active-fill): active nav item and active filter chip.
- **Row Hover** (row-hover) and **Row Selected** (row-selected): table row hover, and the row whose panel is open (a faint indigo tint).
- **Surface** (surface): page, cards, inputs, panel, dialogs.

### Named Rules
**The One Meaning Rule.** Teal means posted, amber means an empty slot, red means missed or destructive. No status colour is borrowed for decoration, emphasis or charts of anything else.

**The Single Accent Rule.** Indigo is the only brand colour. It marks primary actions, the Made state, focus and links; one primary button per action group.

**The Fixed Identity Rule.** Models and people get stable identity colours from fixed eight-colour lists in `src/lib/look.tsx` (model swatches are 8px squares, avatars are 24px circles). These are identifiers, not a palette: they never fill buttons, pills or surfaces.

## Typography

**Body Font:** Inter (via next/font, falling back to ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Arial)

**Character:** One family at work sizes, sharpened with the cv11 and ss01 alternates, antialiased, with tabular numerals in every table and count. Hierarchy comes from weight (400, 500, 600) and small size steps, never from a second family.

### Hierarchy
- **Headline** (600, 22px, -0.015em): the one progress sentence on Today. Auth cards and History stats use 20px with the same tracking; reel list names use 18px.
- **Title** (600, 17px, -0.01em): the task panel heading. Dialog titles 16px; page titles in the top bar and panel section headings sit at 14px and 13px, weight 600.
- **Body** (400 to 500, 14px): table cells, nav items, panel text (13.5px in the panel's definition list).
- **Control** (500, 13px): buttons, inputs, filter chips, toggles, meta text, legend.
- **Secondary** (400, 12.5px): the second line under a handle or reel, pill labels (500).
- **Label** (500, 12px): field labels, column headings, the sidebar "Models" group label, nav counts. Sentence case.

### Named Rules
**The Work Size Rule.** Nothing on an app screen exceeds 22px. Emphasis is weight and colour (ink against subtle), not size.

**The Tabular Rule.** Every number that can line up with another (counts, times, views, likes) uses tabular numerals; tables get them by default.

## Layout

A fixed shell: a 200px sticky sidebar (brand, search with Ctrl K / Cmd K, primary nav with counts, a models list, the user at the foot) and a content column. Each page opens with the top bar (52px minimum, 20px horizontal padding, title / breadcrumb meta on the left, actions on the right). Content pads 20px (24px from md), 24px from the top, with an 18px gap between the progress block, filters and table.

On Today, selecting a row opens a 280px task panel on the right from lg (1024px), sticky and separately scrollable. Below lg it stacks under the table.

Responsive behaviour:
- Below md (768px) the sidebar becomes a top strip with a horizontally scrolling nav; search, the models list and the user block hide, and sign-out moves to the foot of the page.
- The task table is a real table from md up and a stacked list of rows below it. While the panel is open the table stays a stacked list until 2xl (1536px), so the list never crushes beside the panel.
- Filters, top bar actions and the legend wrap rather than scroll.

Rhythm: 4/8/12px gaps inside components, 20 to 24px between regions. Table rows are 52px; group header rows 36px.

## Elevation & Depth

Flat, with tonal layering. Depth is a hairline border plus a fill step (white surface, #FAFAFA chrome, zinc hover and active fills). Shadows are 1px and soft, reserved for controls so they read as pressable.

### Shadow Vocabulary
- **Control lift** (`box-shadow: 0 1px 2px rgba(24,24,27,0.12)` primary, `0.05` secondary, `0.04` inputs and search): resting state of buttons and fields.
- **Toggle thumb** (`box-shadow: 0 1px 2px rgba(24,24,27,0.1)`): the selected segment of a segmented toggle.
- **Auth card** (`box-shadow: 0 1px 3px rgba(24,24,27,0.06)`): the lone floating card on login and setup.
- **Dialog** (Tailwind `shadow-xl` over a `rgba(24,24,27,0.3)` backdrop): modal edit dialogs only.

### Named Rules
**The Hairline Rule.** Cards, the sidebar, the top bar and the panel separate by a 1px hairline, never a shadow. A card in the app body has no shadow.

## Shapes

Gently rounded, tight corners. Controls are 7px (buttons, inputs, search, the brand tile), cards 10px, dialogs 12px, pills and nav items 6px, the segmented toggle track 8px. Filter chips and the progress bar are fully round; avatars and status dots are circles; model swatches are 2px-radius 8px squares. Icons are one hand-drawn stroke family: 24-unit grid, 2px stroke, round caps and joins, drawn at 13 to 16px in currentColor.

## Components

### Buttons
Restrained and compact.
- **Shape:** 7px radius, 32px tall, 12px horizontal padding, 13px medium label, 6px icon gap.
- **Primary:** indigo fill, white text, Pressed Indigo border, control lift; hover deepens to Pressed Indigo.
- **Secondary:** white with Firm Hairline border and lighter lift; hover lifts the border to zinc-300 and fills Paper Grey.
- **Ghost:** transparent, Slate text; hover fills Soft Zinc and darkens to Ink. Used for row actions, close buttons and sign-out (icon-only ghost narrows to 8px padding).
- **Danger:** transparent, Missed Ink text, Missed wash on hover.
- **Focus:** 2px Signal Indigo outline, 2px offset. **Disabled:** 50% opacity, not-allowed cursor. Colour changes use Tailwind's 150ms transition.

### Chips (status pills and filters)
- **Status pill:** 24px tall, 6px radius, 8px padding, 12.5px medium, a 7px dot before the label. To make (zinc), Made (indigo), Posted (teal), Empty slot (amber), Missed (red). The neutral pill also carries meta such as "Assigned 06:00 UK".
- **Filter chip:** a native select styled as a 28px full-round chip. Unset: dashed zinc-300 border, white, Slate text. Set: solid zinc-300 border, Pressed Zinc fill, Ink text. A ghost "Clear" appears once any filter is set.
- **Segmented toggle:** Soft Zinc track (8px radius, 2px inset), 26px segments; the selected one is white, semibold, with the toggle-thumb shadow.

### Cards / Containers
- **Corner Style:** 10px.
- **Background:** white; notices use Paper Grey.
- **Shadow Strategy:** none in the app (see Hairline Rule); the auth card alone carries its 1px shadow.
- **Border:** 1px Hairline.
- **Internal Padding:** tables run edge to edge; empty states 40px; auth cards 28px.

### Inputs / Fields
- **Style:** 32px tall, 7px radius, Firm Hairline border, white, 10px padding, 13px Ink text, Ash placeholder, faint lift.
- **Focus:** border turns Signal Indigo plus a 3px Indigo Wash ring; no outline.
- **Label:** 12px medium Slate above, 6px gap, wrapping the control.
- **Compact:** 28px in table cells (views and likes).

### Navigation
- **Sidebar items:** 32px tall, 6px radius, 10px padding, 14px Graphite medium with an Ash icon. Hover fills Soft Zinc; active fills Pressed Zinc with semibold Ink text and an Ink icon. Counts sit right in 12px Ash tabular figures; the alert count is an amber-wash badge.
- **Models list:** same item shape, an 8px model swatch in place of the icon, account count on the right.
- **Top bar:** page title (14px semibold) / a Haze slash / meta in Slate.

### Task Table (signature)
Rows grouped by model under a Paper Grey 36px header (swatch, model name, then "n accounts · n posted · n empty" in Ash). 52px rows divided by Soft Zinc; the first column holds the handle with its variant beneath, the second the reel link with a Haze link icon. Status is a pill; the last column holds the row's next action (a primary "Mark posted" for Made rows, secondary otherwise, ghost "Take"). A whole row opens the task panel; the open row tints Row Selected. Empty-slot rows tint Empty Row with amber ink text and an "Add reels" action for admins.

### Progress Line (signature)
The Today headline sentence, an 8px full-round segmented bar (posted, made, to make, empty, 3px gaps, flex-proportional), and a legend of dot, label and tabular count. It follows the model and variant filters.

### Task Panel
280px, white, hairline left border, 16px side and 20px vertical padding with 20px gaps. A 17px title with "For @handle · model · variant" beneath, an 88px-label definition list (status, taken by, reference, why this reel), a full-width primary action beside secondary ones, then Results and Activity sections split by Soft Zinc rules.

## Do's and Don'ts

### Do:
- **Do** keep indigo for primary actions, the Made state, focus and links, with one primary button per action group.
- **Do** tie teal, amber and red to posted, empty slot and missed/destructive, and pair every status colour with a dot and a word.
- **Do** separate regions with 1px hairlines (#ebebee) and tonal fills; keep shadows to the 1px control lift.
- **Do** use 7px radii on controls, 10px on cards, 6px on pills and nav items.
- **Do** set numbers in tabular figures and keep app type between 12px and 22px.
- **Do** put a row's next action on the row, and keep filters in the URL.
- **Do** draw new icons in the existing stroke family (24 grid, 2px, round caps).

### Don't:
- **Don't** add hero metrics, stat-card dashboards or display-size numbers; progress is one sentence and one bar.
- **Don't** use amber for anything except empty slots and the alerts that cause them, or red for anything except missed and destructive.
- **Don't** put shadows on cards, the sidebar or the panel inside the app.
- **Don't** use model or avatar identity colours as fills for buttons, pills or surfaces.
- **Don't** introduce a second typeface or uppercase tracked labels; labels are 12px sentence case.
