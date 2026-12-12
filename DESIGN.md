---
name: Bauk
description: Your design system, ready for AI. White sheets on a butter desk, one amber action.
colors:
  amber-action: "#e8b923"
  ochre-text: "#826400"
  butter-desk: "#fcfaf3"
  white-sheet: "#ffffff"
  oat-fill: "#f8f4e4"
  amber-wash: "#faf4df"
  hairline: "#ece5cc"
  hairline-strong: "#dccfa6"
  field-outline: "#8a7f6e"
  charcoal-ink: "#353335"
  body-ink: "#4d4a4d"
  quiet-ink: "#6b6b6b"
  success: "#146c43"
  success-wash: "#e6f3ec"
  warning: "#8a5a00"
  warning-wash: "#fbf0d9"
  info: "#1f5f9e"
  info-wash: "#e7f0f9"
  danger: "#b3261e"
  danger-wash: "#fbe9e7"
  night-desk: "#181716"
  night-sheet: "#1c1b19"
  night-ground: "#141312"
  night-ink: "#faf8f2"
  night-amber-text: "#f0c94a"
typography:
  display:
    fontFamily: "Newsreader Variable, Newsreader, ui-serif, Georgia, serif"
    fontSize: "clamp(44px, 6.4vw, 76px)"
    fontWeight: 500
    lineHeight: 1.02
    letterSpacing: "-0.03em"
  headline:
    fontFamily: "Newsreader Variable, Newsreader, ui-serif, Georgia, serif"
    fontSize: "clamp(28px, 3.4vw, 40px)"
    fontWeight: 500
    lineHeight: 1.12
    letterSpacing: "-0.02em"
  page-title:
    fontFamily: "Newsreader Variable, Newsreader, ui-serif, Georgia, serif"
    fontSize: "28px"
    fontWeight: 500
    lineHeight: "35px"
    letterSpacing: "-0.02em"
  section-title:
    fontFamily: "Newsreader Variable, Newsreader, ui-serif, Georgia, serif"
    fontSize: "20px"
    fontWeight: 500
    lineHeight: "26px"
    letterSpacing: "-0.02em"
  title:
    fontFamily: "DM Sans Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 600
    lineHeight: "20.6px"
  body:
    fontFamily: "DM Sans Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: "20px"
  caption:
    fontFamily: "DM Sans Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: "18px"
  label:
    fontFamily: "DM Sans Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 600
    lineHeight: "16px"
  code:
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
    fontSize: "12.5px"
    lineHeight: 1.55
rounded:
  sm: "6px"
  field: "8px"
  menu: "12px"
  sheet: "20px"
  pill: "9999px"
spacing:
  row-comfortable: "12px"
  row-compact: "6px"
  card-comfortable: "24px"
  card-compact: "16px"
  field-h-comfortable: "40px"
  field-h-compact: "34px"
components:
  button-primary:
    backgroundColor: "{colors.amber-action}"
    textColor: "{colors.charcoal-ink}"
    rounded: "{rounded.pill}"
    height: "40px"
    padding: "0 18px"
  button-outline:
    backgroundColor: "{colors.white-sheet}"
    textColor: "{colors.charcoal-ink}"
    rounded: "{rounded.pill}"
    height: "40px"
    padding: "0 18px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.body-ink}"
    rounded: "{rounded.pill}"
    height: "40px"
  button-danger:
    backgroundColor: "{colors.white-sheet}"
    textColor: "{colors.danger}"
    rounded: "{rounded.pill}"
    height: "40px"
  button-lg:
    backgroundColor: "{colors.amber-action}"
    textColor: "{colors.charcoal-ink}"
    rounded: "{rounded.pill}"
    height: "48px"
    padding: "0 24px"
  field:
    backgroundColor: "{colors.white-sheet}"
    textColor: "{colors.charcoal-ink}"
    rounded: "{rounded.field}"
    padding: "6px 12px"
  sheet:
    backgroundColor: "{colors.white-sheet}"
    rounded: "{rounded.sheet}"
  card:
    backgroundColor: "{colors.white-sheet}"
    rounded: "{rounded.sheet}"
    padding: "24px"
  badge-neutral:
    backgroundColor: "{colors.oat-fill}"
    textColor: "{colors.body-ink}"
    rounded: "{rounded.pill}"
    padding: "1px 10px"
  badge-gold:
    backgroundColor: "{colors.amber-wash}"
    textColor: "{colors.ochre-text}"
    rounded: "{rounded.pill}"
    padding: "1px 10px"
  rail-link:
    textColor: "{colors.body-ink}"
    rounded: "{rounded.pill}"
    padding: "6px 12px"
  rail-link-current:
    backgroundColor: "{colors.amber-wash}"
    textColor: "{colors.charcoal-ink}"
    rounded: "{rounded.pill}"
  gap-line:
    backgroundColor: "{colors.amber-wash}"
    textColor: "{colors.charcoal-ink}"
    rounded: "{rounded.sm}"
---

# Design System: Bauk

## Overview

**Creative North Star: "White Paper on a Butter Desk"**

Bauk inherits Ordo's world as a binding brand commitment. The page is a warm butter desk (#fcfaf3); everything you work on is a white sheet laid on it, bounded by a hairline and a 20px corner. Charcoal ink, one amber fill, ochre for accent text. Nothing glows, nothing gradients. The product's job is to make documentation gaps visible, so the system keeps its loudest colour for exactly two things: the primary action and the gap marker.

The world is calm and flat. Depth comes from white-on-butter contrast and hairlines; a shadow appears only when something leaves the page plane (drawers, dialogs, menus, and the single lifted hero sheet on the landing page). Display type is Newsreader at weight 500, which gives a printed-document voice; everything operational is DM Sans. The only illustration is the isometric cube logo; real exported Markdown/JSON/YAML and real check lists serve as imagery.

**Key Characteristics:**
- Flat sheets on a tinted desk; hairline borders, not shadows
- One amber (#e8b923) per view, on the primary pill or the gap marker
- Pill buttons, pill nav, pill badges; 20px sheets and drawers; 8px fields
- Newsreader 500 for display/titles, DM Sans for all UI
- Light and dark themes chosen by the user; print is always white paper
- Two density modes (comfortable, compact) driven by CSS variables

## Colors

A warm, near-neutral palette: butter and white surfaces, charcoal ink, one saturated amber with a darker ochre twin for text.

### Primary
- **Amber Action** (#e8b923): fill of the primary button, progress bar, skip link. Charcoal text sits on it. Never used as text colour.
- **Ochre Text** (#826400): links, leg tags, active-tab underline, focus ring, checkbox accent. The text-safe twin of amber. In dark theme it lifts to **Night Amber Text** (#f0c94a).
- **Amber Wash** (#faf4df): selected nav item, gold badge, drop-zone hover, and the gap marker fill, always with a strong hairline inset.

### Neutral
- **Butter Desk** (#fcfaf3): the page background and app header.
- **White Sheet** (#ffffff): cards, sheets, fields, outline buttons.
- **Oat Fill** (#f8f4e4): hover states, code blocks, neutral badges, the sheet peeking behind the hero.
- **Hairline** (#ece5cc): default border of sheets, tables, dividers.
- **Hairline Strong** (#dccfa6): outline buttons, menus, dialogs, drawer edge, the relay thread.
- **Field Outline** (#8a7f6e): input borders, chosen for 3:1 against white.
- **Charcoal Ink** (#353335): headings, labels, primary-button text. **Body Ink** (#4d4a4d): running text. **Quiet Ink** (#6b6b6b): hints, placeholders, table headers.

### Status
Success (#146c43), warning (#8a5a00), info (#1f5f9e), danger (#b3261e), each with a tinted wash for badges and alerts. Dark theme has lifted counterparts. Status is always paired with text or an icon, never colour alone.

### Dark theme
Night Ground (#141312) under Night Desk (#181716) and Night Sheet (#1c1b19), with Night Ink (#faf8f2). Amber fill stays #e8b923. Print overrides everything to white paper and dark ink.

### Named Rules
**The One Amber Rule.** Amber fill belongs to the primary action and the gap marker. A view holds one primary pill; it never decorates, fills charts, or highlights unrelated content.
**The Ochre Text Rule.** Amber never carries text on light surfaces. Accent text uses ochre (#826400) for AA contrast.

## Typography

**Display Font:** Newsreader Variable (with Newsreader, Georgia, serif)
**Body Font:** DM Sans Variable (with system-ui sans-serif)
**Code:** system monospace stack, 12.5px

**Character:** An editorial serif for the moments that read like a document title, a quiet geometric sans for tools. The pairing is the same on every surface.

### Hierarchy
- **Display** (500, clamp 44px to 76px, 1.02, -0.03em): landing hero headline only.
- **Headline** (500, clamp 28px to 40px, 1.12): landing leg headings.
- **Page title** (500, 28px, 35px): h1 in the app.
- **Section title** (500, 20px, 26px): h2; also demo component names at larger sizes (30px) on sheets.
- **Title** (600, 15px, 20.6px): h3, card titles.
- **Body** (400, 14px, 20px): app default. Landing lead copy runs 16-18px with 26-28px line height, capped near 30-34rem.
- **Caption / Label** (400 13px/18px; 600 12px/16px): hints, errors, field labels, table headers, badges. Sentence case only.

### Named Rules
**The Serif-For-Titles Rule.** Newsreader is for headings and the wordmark; buttons, labels, nav and data stay in DM Sans.
**The Sentence-Case Rule.** Labels and tags are sentence case at 12-13px with weight 600. No letter-spaced uppercase kickers.

## Layout

Content sits in a centred column: landing max 1180px, app main max 6xl (72rem). The app shell is a left rail of pill links plus a header on the butter desk; the component workspace uses underline tabs. The landing hero is a 1.05fr / 1fr two-column grid at 1024px and up, collapsing to one column with the primary action still above the fold at 390px. Landing legs run down the page on a single 1px thread with node dots (desktop only), alternating sheet side.

Spacing rhythm is Tailwind's 4px scale, with density as CSS variables on `data-density`: comfortable (row 12px, card padding 24px, gap 20px, field height 40px) and compact (row 6px, card 16px, gap 12px, field 34px). Tables use `row-pad`. Drawers are `min(60rem, 100vw)`, narrow `min(34rem, 100vw)`; dialogs `min(28rem, 100vw - 2rem)`.

## Elevation & Depth

Flat by default. Hierarchy comes from white sheets on the butter desk and hairlines. One shadow token exists, **Float** (`0 10px 40px -8px rgb(53 51 53 / 0.22), 0 2px 8px rgb(53 51 53 / 0.08)`, darker in dark theme), and it is used only for things that leave the page plane: drawers, modal dialogs, menus, and the landing hero's lifted spec sheet. Backdrops use a 38% charcoal scrim (55% black in dark).

### Named Rules
**The Plane Rule.** Shadow means "above the page". Resting cards and sheets never carry one.

## Shapes

Soft and round, in three registers: pills (9999px) for anything you press or navigate (buttons, rail links, badges, progress), 20px for sheets, cards, drop zones, modals and the drawer's leading edge, and smaller radii for contained controls (8px fields and menu items, 12px menus, alerts and code blocks, 6px inline code and the gap marker). Borders are 1px hairlines; the drop zone uses a 1.5px dashed strong hairline. The cube logo (isometric, amber top, charcoal left, deep gold right) is the only illustration.

## Components

### Buttons
- **Shape:** full pill (9999px), 40px tall (sm 36, xs 28, lg 48), weight 600, 14px.
- **Primary:** amber fill, charcoal text. Hover mixes 12% charcoal into the amber. Pressed scales to 0.98.
- **Outline:** white fill, strong hairline, charcoal text; hover goes to oat.
- **Ghost / Danger:** ghost is transparent with body ink; danger is outline with danger-colour text and a danger-wash hover.
- **Disabled:** 55% opacity, not-allowed cursor.

### Fields
- **Style:** white fill, 1px field outline (#8a7f6e), 8px radius, min height from density. Label above at 12px/600, hint and error at 13px.
- **Focus:** border shifts to ochre ring colour plus the global 3px, 40% ochre outline at 2px offset.
- **Error / Disabled:** danger border via aria-invalid; disabled uses oat fill at 70% opacity.

### Sheets and Cards
White, 1px hairline, 20px radius, flat. `.card` uses density padding; `.sheet` is the bare working surface for forms and documents.

### Navigation
Rail links and nav links are pills: body ink at rest, oat on hover, amber wash with a strong-hairline inset and weight 600 when current. Workspace tabs are underlined: quiet ink at rest, charcoal and a 2px ochre underline when active.

### Badges and Alerts
Pill badges (12px, 600) in neutral, gold, success, warning, info, danger, each a wash with matching text. Alerts are 12px-radius rows on the matching wash with a 35% status border.

### Gap marker (signature)
The `gap-line`: amber wash fill with a strong-hairline inset, 6px radius, used to flag a "Not provided" line. It is the product's core idea made visible and the only place besides the primary action where amber appears.

### Overlays
Native `dialog` elements: a right-edge drawer sliding in 220ms and a centred modal scaling from 0.96 in 180ms, both on a spring-out curve (`cubic-bezier(0.16, 1, 0.3, 1)`). Menus (12px radius, Float shadow, 140ms pop) and tooltips (charcoal fill, inverse text, 8px radius).

### Landing relay
Sheets are passed leg to leg: each leg sheet slides 48px in from its side with opacity 0.5 to 1 on scroll where `animation-timeline: view()` is supported, and not at all under reduced motion. The hero stacks a front sheet (Float shadow) over an oat back sheet offset by 2.4rem.

## Do's and Don'ts

### Do:
- **Do** put the page on Butter Desk (#fcfaf3) and the work on White Sheet with a 1px hairline and 20px radius.
- **Do** keep one amber primary pill per view and use amber wash only for current state and the gap marker.
- **Do** use ochre (#826400) for accent text and the focus ring; keep the 3px, 40% ring with 2px offset on every interactive element.
- **Do** set titles in Newsreader 500 and everything else in DM Sans.
- **Do** show status with words or icons alongside colour; honour `prefers-reduced-motion`.
- **Do** make print render as white paper with dark ink.

### Don't:
- **Don't** use gradients or glows; the world is flat.
- **Don't** put a shadow on a resting card or sheet; Float is only for surfaces above the page.
- **Don't** use amber as text colour on light surfaces or introduce a second accent hue.
- **Don't** use square buttons or sub-pill nav; pressable things are pills.
- **Don't** fabricate proof (testimonials, counts, logos, pricing, benchmarks); real exports are the imagery.
- **Don't** invent a second illustration style next to the cube logo.
