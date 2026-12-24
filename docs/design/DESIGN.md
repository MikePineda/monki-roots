---
name: monki-roots
colors:
  background: '#f3eddf'
  on-background: '#221c15'
  surface: '#f3eddf'
  surface-dim: '#e8e0cd'
  surface-bright: '#fbf7ec'
  surface-container-lowest: '#fbf7ec'
  surface-container-low: '#fbf7ec'
  surface-container: '#f3eddf'
  surface-container-high: '#e8e0cd'
  surface-container-highest: '#e8e0cd'
  surface-variant: '#e8e0cd'
  on-surface: '#221c15'
  on-surface-variant: '#51463a'
  inverse-surface: '#12161c'
  inverse-on-surface: '#f1e9d8'
  outline: '#857660'
  outline-variant: '#cfc3ab'
  surface-tint: '#f3eddf'
  primary: '#9e2a22'
  on-primary: '#fff8ec'
  primary-container: '#f2dcd2'
  on-primary-container: '#221c15'
  inverse-primary: '#f0897a'
  secondary: '#51463a'
  on-secondary: '#fbf7ec'
  secondary-container: '#e8e0cd'
  on-secondary-container: '#221c15'
  tertiary: '#221c15'
  on-tertiary: '#fbf7ec'
  tertiary-container: '#e8e0cd'
  on-tertiary-container: '#221c15'
  error: '#221c15'
  on-error: '#fbf7ec'
  error-container: '#fbf7ec'
  on-error-container: '#221c15'
  surface-0: '#f3eddf'
  surface-1: '#fbf7ec'
  surface-2: '#e8e0cd'
  ink-1: '#221c15'
  ink-2: '#51463a'
  ink-3: '#665949'
  hairline: '#cfc3ab'
  hairline-strong: '#857660'
  accent: '#9e2a22'
  accent-hover: '#84211a'
  accent-pressed: '#691813'
  accent-soft: '#f2dcd2'
  accent-fill: '#9e2a22'
  accent-fill-hover: '#84211a'
  accent-fill-pressed: '#691813'
  on-accent: '#fff8ec'
  branch-1: '#1f5596'
  branch-2: '#9d7b2a'
  branch-3: '#1e6534'
  branch-4: '#bb5c84'
  country-1: '#4684c7'
  country-2: '#b46b1c'
  country-3: '#405b0b'
  country-4: '#b35791'
  country-5: '#4f4597'
  century-1: '#b99b83'
  century-2: '#a0826b'
  century-3: '#886b54'
  century-4: '#70543e'
  century-5: '#593f29'
  century-6: '#402712'
  focus: '#9e2a22'
typography:
  number-hero:
    fontFamily: Libre Caslon Condensed
    fontSize: 60px
    fontWeight: '500'
    lineHeight: 60px
    letterSpacing: -0.6px
  display:
    fontFamily: Libre Caslon Condensed
    fontSize: 34px
    fontWeight: '500'
    lineHeight: 40px
    letterSpacing: 0px
  number:
    fontFamily: Libre Caslon Condensed
    fontSize: 30px
    fontWeight: '500'
    lineHeight: 34px
    letterSpacing: 0px
  title:
    fontFamily: Libre Caslon Condensed
    fontSize: 24px
    fontWeight: '500'
    lineHeight: 30px
    letterSpacing: 0px
  name:
    fontFamily: Libre Caslon Condensed
    fontSize: 21px
    fontWeight: '500'
    lineHeight: 26px
    letterSpacing: 0px
  name-legendary:
    fontFamily: Libre Caslon Condensed
    fontSize: 21px
    fontWeight: '400'
    lineHeight: 26px
    letterSpacing: 0px
  lead:
    fontFamily: Libre Caslon Condensed
    fontSize: 21px
    fontWeight: '400'
    lineHeight: 28px
    letterSpacing: 0px
  body:
    fontFamily: Source Sans 3
    fontSize: 17px
    fontWeight: '400'
    lineHeight: 26px
    letterSpacing: 0px
  body-strong:
    fontFamily: Source Sans 3
    fontSize: 17px
    fontWeight: '600'
    lineHeight: 24px
    letterSpacing: 0px
  year:
    fontFamily: Source Sans 3
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 22px
    letterSpacing: 0px
  label:
    fontFamily: Source Sans 3
    fontSize: 15px
    fontWeight: '500'
    lineHeight: 20px
    letterSpacing: 0px
  caption:
    fontFamily: Source Sans 3
    fontSize: 14px
    fontWeight: '500'
    lineHeight: 18px
    letterSpacing: 0px
rounded:
  none: 0px
  sm: 2px
  DEFAULT: 2px
  md: 4px
  lg: 4px
  xl: 4px
  full: 9999px
spacing:
  space-1: 4px
  space-2: 8px
  space-3: 12px
  space-4: 16px
  space-6: 24px
  space-8: 32px
  space-12: 48px
  target: 48px
  row: 64px
  nav: 64px
  safe-bottom: 34px
  container-max: 480px
---

## Brand & Style

monki-roots is a private family-tree explorer for one extended family, used mostly on phones by people aged 12 to 80. It is an antique atlas and a family ledger: warm paper, ink, engraved lines. It should feel like opening a family heirloom, and the oldest person in the family must be able to read it without help.

Principles, in priority order:

1. **Ink carries the hierarchy.** Size and typeface say what matters; colour does not.
2. **Red means "you can tap this".** Sealing-wax red marks links, buttons, selection and focus. It is never a data mark, a status or decoration.
3. **Hairlines, not boxes.** At most one raised sheet per screen area, and no cards inside cards.
4. **Say how sure we are.** Records are solid, legends are dashed and italic, and gaps are named ("sin fechas").
5. **Legible at 80.** Nothing under 14px, running text at 17px, targets of at least 48px, AA contrast in both themes.

Two devices carry the atlas idea. The **neatline** is the black-and-white scale border of an old map, used only around the river drawing and on the image of a card to share. The **river** draws the tree as a basin: you are the mouth and your four grandparents are the tributaries.

**Voice.** Spanish (Mexico) by default, English second. Sentence case, "tú", short sentences, no exclamation marks. Years before the common era are "50 a. C." / "50 BCE", with non-breaking spaces. Uncertain years take "c.". Large numbers use a comma for thousands ("1,284").

## Colors

Components use tokens only. Light values are the default on `:root`; dark values apply under `[data-theme="dark"]`, and under `prefers-color-scheme: dark` when no theme is chosen. The front matter holds the light theme in Material role names for Stitch, plus the semantic tokens. `error` maps to ink on purpose: errors are an icon, a 2px ink border and a sentence.

| Token                   | Light     | Dark      | Use                                                                                           |
| ----------------------- | --------- | --------- | --------------------------------------------------------------------------------------------- |
| `--surface-0`           | `#f3eddf` | `#12161c` | Page and bottom navigation. Paper by day, iron-gall ink by night.                             |
| `--surface-1`           | `#fbf7ec` | `#1b212a` | The one raised sheet on a screen: fact card, text field, chart frame.                         |
| `--surface-2`           | `#e8e0cd` | `#232a34` | Sunken: loading bars, pressed rows, disabled fills.                                           |
| `--ink-1`               | `#221c15` | `#f1e9d8` | Primary text, big numbers, engraved linework, selected thread.                                |
| `--ink-2`               | `#51463a` | `#cabfab` | Secondary text and tentative (legendary) names.                                               |
| `--ink-3`               | `#665949` | `#a89d8a` | Captions, ruler labels, inactive navigation. Smallest allowed ink; still AA on every surface. |
| `--hairline`            | `#cfc3ab` | `#363e4a` | 1px dividers. Decorative only: never the sole edge of a control.                              |
| `--hairline-strong`     | `#857660` | `#7d8490` | Control borders, ruler outline, ticks. At least 3:1 on every surface.                         |
| `--accent`              | `#9e2a22` | `#f0897a` | Sealing wax, as text, icon or line: links, selected tab, focus ring. Interaction only.        |
| `--accent-hover`        | `#84211a` | `#f6a598` | Accent text or icon under a pointer.                                                          |
| `--accent-pressed`      | `#691813` | `#f9c0b6` | Accent text or icon while pressed.                                                            |
| `--accent-soft`         | `#f2dcd2` | `#3b2226` | Wash behind a selected row or segment. Always with a second cue (check, line or weight).      |
| `--accent-fill`         | `#9e2a22` | `#c23e32` | Primary button fill.                                                                          |
| `--accent-fill-hover`   | `#84211a` | `#ad352a` | Primary button fill under a pointer.                                                          |
| `--accent-fill-pressed` | `#691813` | `#952b22` | Primary button fill while pressed.                                                            |
| `--on-accent`           | `#fff8ec` | `#fff8ec` | Label on accent-fill.                                                                         |
| `--branch-1`            | `#1f5596` | `#5a91d7` | Data: first grandparent branch. Marker: circle. Never text, never a control.                  |
| `--branch-2`            | `#9d7b2a` | `#c88f34` | Data: second grandparent branch. Marker: square.                                              |
| `--branch-3`            | `#1e6534` | `#42b389` | Data: third grandparent branch. Marker: diamond.                                              |
| `--branch-4`            | `#bb5c84` | `#b16483` | Data: fourth grandparent branch. Marker: triangle.                                            |
| `--country-1`           | `#4684c7` | `#4ca5e4` | Data: the country with the most ancestors of a journey. Always with its name.                 |
| `--country-2`           | `#b46b1c` | `#c19322` | Data: the second one.                                                                         |
| `--country-3`           | `#405b0b` | `#48812a` | Data: the third one.                                                                          |
| `--country-4`           | `#b35791` | `#d97aa7` | Data: the fourth one.                                                                         |
| `--country-5`           | `#4f4597` | `#825da5` | Data: the fifth one. The others share `ink-3`; nobody's country is hatched.                   |
| `--century-1`           | `#b99b83` | `#675136` | Data ramp, oldest: 15th century and before. Ink fades with age.                               |
| `--century-2`           | `#a0826b` | `#7c6449` | Data ramp: 16th century.                                                                      |
| `--century-3`           | `#886b54` | `#91785d` | Data ramp: 17th century.                                                                      |
| `--century-4`           | `#70543e` | `#aa9074` | Data ramp: 18th century.                                                                      |
| `--century-5`           | `#593f29` | `#c6ac8f` | Data ramp: 19th century.                                                                      |
| `--century-6`           | `#402712` | `#e7ccae` | Data ramp, newest: 20th and 21st centuries.                                                   |
| `--on-ramp-3`           | `#fbf7ec` | `#05070a` | Text on step 3 of the ramp, where neither ink nor paper reads well in both themes.            |

`--ramp-1` to `--ramp-6` are the century ramp under a neutral name, for other ordered measures: ages, how much is known.

Dark is iron-gall ink at night, a blue-black page with paper-coloured text, and its data colours are chosen for that page. `accent` (text, icons, lines) and `accent-fill` (button fill) are separate tokens because in the dark theme no single red works both as text on ink and as a fill under a cream label.

### Validation

The full output is in `palette-validation.txt`. Every run exits 0.

- **Branches** pass with all pairs compared, on `surface-0` and `surface-1` in both themes. The worst colour-blind separation is ΔE 10.6 in light and 9.0 in dark (target 8). Under tritanopia, which the validator reports but does not gate, the light gold and rose come close (ΔE 3.4), so the marker shape and the name are mandatory.
- **Countries** pass with all pairs compared on the same surfaces: ΔE 9.4 in light and 10.0 in dark. They never share a page with the branch colours, because the two sets look alike.
- **Centuries** pass as an ordinal ramp on the same surfaces.

| Pair                             | Light | Dark  | Minimum |
| -------------------------------- | ----- | ----- | ------- |
| `ink-1` on `surface-0`           | 14.45 | 15.02 | 4.5     |
| `ink-2` on `surface-0`           | 7.87  | 9.98  | 4.5     |
| `ink-3` on `surface-0`           | 5.82  | 6.79  | 4.5     |
| `ink-3` on `surface-1`           | 6.35  | 6.05  | 4.5     |
| `ink-3` on `surface-2`           | 5.17  | 5.41  | 4.5     |
| `ink-1` on `accent-soft`         | 12.81 | 12.05 | 4.5     |
| `ink-2` on `accent-soft`         | 6.97  | 8.01  | 4.5     |
| `accent` on `surface-0`          | 6.41  | 7.40  | 4.5     |
| `accent` on `surface-1`          | 6.99  | 6.60  | 4.5     |
| `accent` on `accent-soft`        | 5.68  | 5.94  | 4.5     |
| `on-accent` on `accent-fill`     | 7.08  | 4.94  | 4.5     |
| `hairline-strong` on `surface-0` | 3.78  | 4.82  | 3       |
| `accent-fill` on `surface-1`     | 6.99  | 3.10  | 3       |
| `branch-2` on `surface-0`        | 3.39  | 6.42  | 3       |
| `branch-4` on `surface-0`        | 3.61  | 4.34  | 3       |
| `on-ramp-3` on `century-3`       | 4.59  | 4.85  | 4.5     |
| `ink-1` on `century-2`           | 4.74  | 4.60  | 4.5     |
| `surface-1` on `century-4`       | 6.48  | 5.36  | 4.5     |
| `surface-1` on `ink-2`           | 8.58  | 8.90  | 4.5     |

## Typography

- **Display: Libre Caslon Condensed** (variable, 400 to 700, with italics; SIL OFL 1.1). Titles, people's names, big numbers and the fact of the day. Never below 18px. Fallback: Libre Caslon Text, Georgia.
- **Interface: Source Sans 3** (variable; SIL OFL 1.1). Everything else. Years and table columns use `font-variant-numeric: tabular-nums`. Fallback: Segoe UI, system-ui.

Self-host both in the product. The mocks load them from Google Fonts.

| Style            | Font                   | Size / line | Weight | Use                                                             |
| ---------------- | ---------------------- | ----------- | ------ | --------------------------------------------------------------- |
| `number-hero`    | Libre Caslon Condensed | 60 / 60     | 500    | The single largest number on a screen. Lining figures.          |
| `display`        | Libre Caslon Condensed | 34 / 40     | 500    | Screen title.                                                   |
| `number`         | Libre Caslon Condensed | 30 / 34     | 500    | Stat tiles.                                                     |
| `title`          | Libre Caslon Condensed | 24 / 30     | 500    | Section and opened-thread titles.                               |
| `name`           | Libre Caslon Condensed | 21 / 26     | 500    | A person’s name in a row.                                       |
| `name-legendary` | Libre Caslon Condensed | 21 / 26     | 400    | A name past the legendary line. Italic, ink-2.                  |
| `lead`           | Libre Caslon Condensed | 21 / 28     | 400    | The fact of the day.                                            |
| `body`           | Source Sans 3          | 17 / 26     | 400    | Running text.                                                   |
| `body-strong`    | Source Sans 3          | 17 / 24     | 600    | Buttons, row titles, selected segments.                         |
| `year`           | Source Sans 3          | 16 / 22     | 400    | Years and places. Tabular figures.                              |
| `label`          | Source Sans 3          | 15 / 20     | 500    | Field labels, stat labels.                                      |
| `caption`        | Source Sans 3          | 14 / 18     | 500    | Bottom navigation, ruler centuries. The floor: nothing smaller. |
| `fan`            | Source Sans 3          | 14 / 14     | 600    | Inside the fan only, in the units of its drawing.               |
| `fan-centre`     | Libre Caslon Condensed | 19 / 19     | 500    | "Tú" or initials in the middle of the fan.                      |
| `card-name`      | Libre Caslon Condensed | 18 / 21     | 500    | A name on a card of the family tree. Italic 400 for legendary.  |

Italic is reserved for legendary names and for "Tú" on the river drawing. Text must survive 200% zoom: rows grow, names wrap to two lines, and nothing is cut with an ellipsis.

## Layout & Spacing

A 4px base with a 16px gutter. One column on phones, 480px at most; wider screens add margin, not columns. Only the stage of the family tree leaves that column, up to 1280px: a pedigree is wide. Rows are at least 64px and targets at least 48px, with 52px for buttons. The bottom navigation is 64px plus the safe area.

The thread uses fixed columns: century label 0 to 42px, ruler 48 to 58px, thread axis at 84px, text from 108px.

## Elevation & Depth

There are no shadows, blur or gradients. Depth has three tones: `surface-2` (sunken), `surface-0` (page), `surface-1` (raised sheet, with a `hairline` edge). Sheets that cover the page add a `hairline-strong` top edge.

## Shapes

Corners are cut paper: 0 for rules, ruler and tiles, 2px for buttons, fields and sheets, 4px for the segmented control. Only thread nodes are round.

## Iconography

Lucide (ISC licence), 24px, 1.6 stroke, round caps. Ink by default; accent when the icon is the control. Icons sit beside a word, except back, show/hide, row chevrons and the controls of a drawing, which have an accessible name. Four corners (`maximize`) mean the whole screen and nothing else, and the same corners turned in (`minimize`) leave it. A square inside a square (`square-square`) fits a drawing into its frame. No emoji.

## Motion

- 120ms ease-out for press and selection; 180ms ease-out for opening a line or switching chart and table; 320ms ease-out for going from one person of the family tree to another.
- The thread does not animate while scrolling. Nothing loops, pulses or counts up.
- `prefers-reduced-motion: reduce` removes every transition.

## Components

The code prefix is `rt-`.

### rt-button

Filled (one per screen), quiet (outlined) and text. 52px tall. Focus is a 3px accent ring with a 3px gap. Disabled has a dashed edge. A button without an edge (text, icon, the ends of a stepper) keeps its shape and only goes to `ink-3`: a dashed box is somebody whom nobody knows.

### rt-text-field

The passphrase and the search. Visible label, 56px box, show/hide button, paste allowed. The search has its icon first and a button to empty it. An error is a 2px ink border, an icon and what to do next.

### rt-list-row

At least 64px, hairline between rows, the whole row is the target, chevron in accent. People in serif, destinations in sans. As a choice it has a word in accent ("Soy yo") instead of the chevron, and the chosen one is washed, underlined and checked.

### rt-numbered-row

A line of a list whose order means something, such as "my eight surnames". At least 64px: number, branch marker, the word in serif, who it comes from, and up to two quiet remarks. A gap is said in sans and secondary ink, so it never looks like a name. With a page to open, the whole row is the target and has the chevron in accent.

### rt-stat-tile

A number over its label, without a box. One hero number per screen. The column widths fit "50 a. C.". For the four grandparents: marker and name as the label, a second line, and columns of one width. An `rt-stat-link` under the label leads to the page behind the number, and the whole tile can be pressed.

### rt-fact-card

An ink rule, what the fact is about, its number, and a sentence that says it whole. The number is for the eye only. A small table when one sentence cannot hold the numbers, then one row that leads to the page behind the fact. Beside the heading goes one text button at most, such as "Compartir".

### rt-share-bars

Bars that are each a part of their own whole: "43 de 128 sextos abuelos" written above, ink on `surface-2`. For values on one scale use `rt-bar-chart`.

### rt-year-slider

A year in hero type, a native slider over the whole range, and four step buttons. The thumb is a rectangle of cut paper; the area that listens is 48px tall. The slider says the year in words, "50 a. C." included. For centuries the text is a title, "Todos los siglos" is the first position, and a play button joins the steps.

### rt-period-bars

One stacked bar for each stretch of time, on one scale, the latest first. Each row is a button. The four branch colours in their order, then ink for those of no single one, 1px of paper in between. The legend has every marker with its name. Selected has wash, line and weight.

### rt-life-bars

A stretch of a line, one life in each row, on one axis of at most 490 years, the past on the left: a life of 40 years is never under 24px on a phone. A long line is several of them, each with its generations and years as heading and its own axis. Two lines of text and an 8px bar, 56px in all. The bar is in the colour of its branch: solid where the year is recorded, an empty dashed outline where it is worked out, hatched for a legendary person. An ink rule marks the chosen year; the text of a row covers it. A sentence under the heading says what the rule marks, or that the year is before or after. A life without years has a row and no bar.

### rt-person-chip

Marker, name, optional years. Selected: accent-soft, accent edge and a 3px accent line. Legendary: dashed edge and italic name.

### rt-segmented-control

Two to four options, or up to six when they are numbers (2 to 64 surnames). Used for the four grandparents and for chart and table. Selected has three cues: wash, line and weight.

### rt-switch

One setting that acts at once: the label on the left, the switch on the right, the whole row 52px high. On has three cues: the side of the thumb, its tick and the fill. For a choice between views use the segmented control.

### rt-bottom-nav

Destinations with words, only for views that exist: Inicio, El hilo, Abanico, Buscar, Más.

### rt-empty-state

Says what is missing and offers one way on: "Aquí se acaba lo que sabemos".

### rt-loading-state

A sentence, a line of real progress and still blocks. No shimmer.

### rt-thread

One person per row, from you upwards. The century ruler counts rows, not years. It takes the century ramp, the thread takes the branch colour, and historical events are open diamonds on the ruler with a year and a short name.

The compact one, inside another page, has no ruler. Its middle folds into dots and "Ver 6 generaciones más" (`rt-thread-gap`).

### rt-fan

Seven generations around one person: the father's side above, the mother's below, each generation a ring, clockwise from nine o'clock. It reaches both edges of the page. A known ancestor is a sector and an unknown one a dashed outline.

- Rings 1 and 2 print names and rings 3 and 4 the value of the colour. A text that does not fit gives way to a shorter one, then to none. Nothing is cut.
- No ink reads well on all four branch colours, so the grandparents' names stand on paper with a crest in their colour, and the sectors beyond carry no text.
- One country at a time takes `ink-2`, the others `surface-2`; an approximate one is outlined.
- Selected: a 3px accent outline with a page-coloured halo on every sector of that person, and an ink line back to the centre.
- Two fingers, or 48px buttons in the empty corners, enlarge it up to 6 times. One finger scrolls the page until then.
- `rt-fan-legend` says every colour in words with its count. Countries are buttons there.
- `rt-fan-panel`, in its `rt-fan-dock`, names the selected person above the navigation, with one step to the child and to each parent.

### rt-world-map

The world on paper, from edge to edge: hairline meridians, land in `surface-1`, borders in `hairline-strong`. No neatline.

- Four classes of the ramp, steps 1, 3, 4 and 6. A country that is only a guess is hatched in `ink-2` with a dashed border.
- A country under 24px has a dot of 11px with an ink ring and a halo. The larger count stays on top.
- Moves are curves in `ink-1`, 1.5, 3 or 5px wide, with an arrowhead. A 2px casing of `surface-0` keeps them apart from the darkest class in both themes. There and back bend to different sides. Twelve at most.
- Selected: a 2.5px accent outline with a halo, or a ringed dot.
- The first view has nine in ten births. A giant that is not the first country counts by the place of its name, not by its whole shape. A sentence under the map (`rt-world-map-caption`) counts the countries outside it and leads to the whole world; it keeps room for two lines, so the slider below never leaves the finger. A century never moves the map.
- Lines and dots keep their width at any scale. 48px buttons in the corners: whole world, back to the first view, out and in. One finger scrolls the page until it is enlarged.
- `rt-world-map-legend` says every class and width in words.

### rt-stage-frame, rt-stage-toggle

Around every drawing that one moves or enlarges (tree, map, fan, star chart): it can take the whole screen.

- The drawing reaches every edge, also under a notch. The page, its heading and the navigation are hidden from the eye, the keyboard and screen readers. Nothing else changes: same place, same size, same colours.
- The controls of the drawing are a row of 48px buttons at the top left, and the one that leaves is alone at the top right, all inside the safe area. An `rt-fan-dock` stands at the foot, 480px wide at most.
- The button that enters is in the top right corner of the drawing, or last in the row under the tree.
- It appears and goes without motion. The focus goes from one button to the other.

### rt-star-chart

The whole known ancestry on one engraved sky, on a canvas: the pole in the middle, a ring for each generation, a star for each person.

- Ink only: `ink-1` for the stars, `ink-2` for the rim, `hairline` for the rings, `hairline-strong` for the lines from child to parent, `ink-3` dashed for the limits between constellations. No branch colours: the constellation has its name.
- A star says how near somebody is by its size, in five steps. They grow much less than the sky when it is enlarged. A legendary person is an outline in `ink-2`; while the star is too small to have a hole it is a paler grain, in `ink-3`. Somebody reached by several paths has a bar through the star, and the page says it in a sentence.
- Rings and lines get thinner where they crowd: rings go in steps of 1, 2, 5, 10, 20, 50 with 9 px between them, and those with 24 px say their generation, in `type-caption` on the free seam at the top.
- The name of a constellation is in `type-label`, beyond most of its stars, on a halo of `surface-0`; what tells it apart is under it in `type-caption`, `ink-2`. Names never touch: the larger constellation goes first and the rest appear when the sky is enlarged.
- `accent` is for the selected star alone: a ring of 3 px with a halo.
- One finger scrolls the page until the sky is enlarged, and from then on moves the sky. Two fingers, a double tap or the buttons enlarge it, up to 64 times. A corner button shows the whole sky. Nothing twinkles or moves by itself, so `prefers-reduced-motion` has nothing to turn off.
- `rt-star-legend` says every mark in words. The page has the same persons in a list, by constellation.

### rt-family-tree

The chart a genealogist draws by hand: the focus, the ancestors above, partners beside, children below, on cards joined by lines with right angles.

- **Vertical on every screen.** A phone is tall, a generation is a row, and names stay level. The father is on the left and the child under the middle of both parents.
- **As wide and as tall as the family.** Nothing is left out because it does not fit: one moves over the drawing and comes nearer. The rest goes on around the first view.
- **The first view is a tree.** On opening, with another focus and with another number of generations it has the focus with its name (a room of 42px or more) and as many whole generations as fit, whatever size their cards have then: generations come before large cards. Of the zooms with the same generations it is the largest, up to whole cards, 6px from every edge, with the partners and children there is room for. No card is cut: the next generation is above the edge, where a line says how much there is ("75 generaciones más arriba"). When everything drawn fits, the first view is the whole drawing. On the whole screen the frame is what the controls, the stepper and a notch leave free, and the line at the top is a band behind the controls. Moving it afterwards may cut whatever it wants. If somebody else was being read when the generations change, the frame is made for them.
- **The zoom decides what a card is**, so anybody can be read without putting them in focus. By the room across for one card:

  | Card    | From  | What it has                                                                                                                                                                                              |
  | ------- | ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | Focus   | 84px  | Portrait `large` with the words beside it. From 42px on a small card with its name, and a portrait `small` beside it when there is room. With less zoom a frame with the edge in `accent`, on any screen |
  | _Full_  | 164px | Portrait `medium`, whole name in `card-name`, years and marks in `caption`                                                                                                                               |
  | _Small_ | 84px  | Portrait `small`, given name and first surname on two lines (or the given name on one), the years                                                                                                        |
  | _Mini_  | 34px  | The frame alone, 56px wide at most                                                                                                                                                                       |
  | _Dot_   | less  | A dot of 1 to 10px in `ink-3`: full with a portrait, hollow without from 4px on. It asks for no image                                                                                                    |

- **Only who is known takes room.** The four grandparents have a room each, and a whole generation never takes more than four: with more persons each has less, never more than the generation below. The grandparents stay together: branches that would push them apart have smaller cards from the great-grandparents up. A line that goes on alone is a narrow, tall branch.
- **A generation is even.** All its cards have one width, one height and one layout: frame, name, years. Only the focus is larger than its partners. Couples are joined at one height.
- **Everybody has the frame.** Without a portrait it holds one or two letters of the name in the display serif, `ink-2` on `surface-2`; "?" for a name that nobody wrote or that is hidden. Never the accent.
- **Among dots there are only persons and hairlines:** no gaps, no edges, no double lines. Below 2.5px of room there are no lines either.
- **Paper:** `surface-0` with an edge of `hairline-strong` and 2px corners. The card is opaque and the lines run behind it. What it offers besides itself hangs under its foot, so the cards stay even.
- **Lines:** `hairline-strong`, 1px. A couple is a double line in `ink-3`, and the child hangs from its middle. Several partners each have a line of their own, one above another.
- **What is not known is a short dashed line**, beside the parent who is known or over whoever has neither. It has no frame and no words; the table says "No se sabe" and "Hasta aquí sabemos". A legendary person has a dashed edge in `ink-3`, with the name in italics.
- **Each person is there once.** Wherever else a line leads to them there is a reference: a small card at any zoom, the portrait and the name with an arrow and "Ya está" in `accent`, and an edge of 3px in `accent` at its foot. From afar it is a frame or a dot two thirds or half as large as the others. Nobody stands above it. It goes to the full card, which has a double edge and says "También en otra rama" or "En 3 ramas más", and leads from there to each reference in turn. Whoever one arrives at has an outline in `accent` for four seconds.
- **It goes on growing.** Once somebody moves the drawing, the next generations open by themselves where they look, a few branches at a time and only while nothing moves. Whoever is under the finger or in the middle stays where they are, as large as they are. The first drawing never changes its cards; what grows has cards of one size. "Abrir más arriba" (an arrow up, in the row of the buttons) does the same without moving.
- **The ruler.** From the first move on, the left edge names the generations beside their rows, with the century of the births in view, "Gen. 12 · s. XVI", or "Gen. 12 · s. XVI–XVII" when they are of several, in `type-caption`, `ink-2`, on `surface-0` over a hairline. Where rows are closer than 44px the round ones have their name first. It takes no finger and a screen reader does not say it: the way back does.
- `accent` is for what can be done: the focus (its edge, the line under it and "Ver su página"), what opens a branch (an arrow and how many generations), and the buttons.
- One finger moves it and two enlarge it, and a row under the stage, over it only on the whole screen, has a button for smaller, larger, all of it and back to the focus. The stepper of the generations goes with the drawing, also to the whole screen. A tap on a card with a name puts them in focus. One on a frame without a name, on a dot or within 22px of one comes nearer until the name reads, since nobody can choose whom they cannot tell. Outside its frame the page scrolls as always.
- **A line that goes on** says how many generations more are known ("+64") until it opens, and is a button of 44px or more, or a note: a tap on a note comes nearer to the button. It opens ten generations more of that one line and leaves the others alone, and the next step is where the last one ended. After a step the stage has the new end of the line, with its button, whole and in the middle, and as many generations below it as fit.
- **The way back.** Once the focus is out of sight and one is three generations up or more, a row says the way from the focus: the focus, the parent, the last person at a multiple of ten, and "Generación 34". Each name goes there.
- The next focus glides from where its card was, in 320ms, and coming nearer takes 420ms. Nothing that is in sight moves by itself, and with `prefers-reduced-motion` it is just there.

### rt-stepper

A small whole number between "−" and "+", each a button of 52px with a name, and the number in words between them ("6 generaciones"). At an end its button is disabled.

### rt-ranked-bar

A row of a ranking that is not about people: name, number and a bar against the largest. The whole row is a button. Selected has wash, line and check.

### rt-person-header

Name in display (italic past the legendary line), years and places, how far to trust it with an icon and a sentence, and the relationship as a lead sentence with the marker of its branch. The portrait goes beside the name, large, and pressing it opens it enlarged in an `rt-sheet`.

### rt-viewer-row

"Ves el árbol como", the name in serif, and one action in accent. Hairline above and below.

### rt-disclosure

A row that opens what comes right after it: marker, sentence, quiet detail, chevron down or up.

### rt-section, rt-sticky

A part of a page under an ink rule with its title. A strip that stays at the top while the page scrolls under it, for the search field.

### rt-running-head

Where the reader is, at the top of a page that scrolls: "Generación 13 de 68" with "Ir a ti" over the thread, the name with "Volver" over a person. One row on `surface-0` with a `hairline-strong` edge, one action in accent. It comes without motion once the heading (over the thread, your own row) has left the screen, and goes when it returns. It names the first row below itself, never one it covers. It is plain text: a screen reader hears nothing while it changes. It is the one place where a name may be cut, after two lines, because the whole one is the heading of the page.

### rt-legendary-line

A double rule where the line passes 1500 or loses its dates: "Aquí empieza la leyenda", plus the reason. After it: no ruler fill, dashed ruler and thread, hollow nodes, italic names in `ink-2`, and "c." before uncertain years. The text stays at full size and above 7:1.

### rt-table

The first column is a name, the others are figures. Cells break anywhere, so that a table fits a phone; `rt-table-years` does not: "1885–c. 1968" goes on in a second line after its dash, and a year with its "c." stays whole.

### rt-chart-frame

The finding as a title, a chart/table switch, the marks, and the name of the measure. The title states what the marks draw, never another fact. When a mark takes a sentence to read, that sentence goes under the title.

## Portraits

A face is evidence, like a year: it is shown when the tree has one and never replaced by anything. `rt-portrait` is the only component that draws one.

| Size     | Token               | Box       | Where                                                                                       |
| -------- | ------------------- | --------- | ------------------------------------------------------------------------------------------- |
| `small`  | `--portrait-small`  | 40 × 50   | A row: the thread, the results of a search, "¿Quién soy?"; a small card of `rt-family-tree` |
| `medium` | `--portrait-medium` | 64 × 80   | `rt-fan-panel`, a full card of `rt-family-tree`                                             |
| `large`  | `--portrait-large`  | 96 × 120  | `rt-person-header`, the focus of `rt-family-tree`                                           |
| `full`   | `--portrait-full`   | 320 × 400 | Enlarged, in an `rt-sheet`                                                                  |
| `fill`   |                     | its frame | A mini card of `rt-family-tree`                                                             |

- **Frame:** 1px of `hairline`, 2px corners, always 4:5, and the image fills it (`cover`). Never round, no shadow, no filter, no caption inside.
- **The box has its size before the image is there.** While it loads it is flat `surface-2`: no spinner, no shimmer, no fade.
- **An image that cannot be loaded takes its frame with it.** No broken image and no second try.
- **Nobody gets a silhouette or an empty frame.** In lists, panels and the page of a person nothing stands where there is no portrait. Only `rt-family-tree`, where a row of cards has to be even, gives everybody a frame, with initials in it (`initials` of `rt-portrait`), also when an image fails. They are in the display serif, 500, at 38 % of the width of the frame (`--portrait-initials`).
- **In a row the portrait stands at the end, before the chevron.** So every name begins at the same edge and every chevron ends at the same one, with and without a face, and no row keeps an empty space for a missing one. Rows stay 64px tall: the portrait takes some of their padding. In the narrow column of the thread the text goes around it.
- **Beside a name it is decorative** (`alt=""`). On the page of a person and enlarged it says whose it is: "Retrato de …". The large one is a button, because it opens the sheet.

## Share cards

Something of the tree as an image for the family (`rt-share-card`), drawn on the device.

- **Two formats.** 1080 by 1350 for a chat or a feed, 1080 by 1920 for a story. The sheet has one control for them and the device remembers it. A story keeps everything but the neatline between 250px from the top and 340px from the bottom, where the apps put their own buttons. It is laid out again, never stretched: text begins one step larger (360/92/52) and a drawing takes the room there is.
- **The button.** "Compartir" (`app-share-button`, text variant) is in a row of its own right under the sentence that the card says. Same place on every page. Without a card there is no button, never a disabled one.

- **The sender's voice.** Others read a card, so it says "mi abuelo paterno", never "tu" nor "we". The page and the sheet keep talking to the viewer, and a quiet line under the preview explains it: "La tarjeta habla por ti."
- **Always on paper.** The card takes the light theme's tokens, also when the app is dark: what the family receives looks like one set.
- **Frame.** 48px of bare paper on every side, then the neatline. The text starts 128px from the edge.
- **From top to bottom.** An ink rule, what the card is about (Source Sans 600), the figure (Libre Caslon 500) or a drawing, the sentence (400), a second line (Source Sans, `ink-2`), a hairline and "Del árbol de mi familia" (Source Sans 500), level with the mark. Never the name of the tree nor an address.
- **Mark.** The mouth of the river from above, four rings in ink, bottom right. It is the only decoration, and it is not red: red means "you can tap this", and nobody can tap an image.
- **Fitting.** Words wrap whole. Figure, sentence and second line step down together: 300/78/44, 260/70/42, 220/62/40, 190/56/38, 160/50/36, 130/44/34, 110/40/32, 90/36/30, 72/32/28. A figure also shrinks by itself to stay on one line, down to 130, then takes two. The heading goes from 46 to 34 and the footer from 40 to 34. Only at the last step may a word break. What does not fit even then ends in an ellipsis, as late as possible: the names of a list or the figure first, then the sentences. A card always has an image, and its whole text can be copied. This is the one place where a long name may make the text smaller: a card cannot scroll.
- **Figures.** Years and numbers of four digits or more have digits of one width.
- **Drawings.** Ink on paper, as large as the words leave them, and never a person's name except the ancestor the card is about. Under one, the sentence starts at 50px (62 in a story); under the steps to an ancestor the name leads, at the sizes of a card without a drawing. Below its smallest size a drawing makes the words step down first.

  | Drawing                  | What is ink                                                                | Size                                     |
  | ------------------------ | -------------------------------------------------------------------------- | ---------------------------------------- |
  | Fan, 5 to 7 rings        | The centre and every recorded place; the others are hairlines              | a square, 420px or more                  |
  | Map                      | Countries in ramp 1, 3, 4 and 6; a guess is hatched; small ones get a ring | 340 to 860px high, framed as on its page |
  | Periods, up to 7         | The one of the year in `ink-1`, the others in `ramp-2`, the count on top   | 340 to 760px high                        |
  | Generations, up to 10    | The best known one in `ink-1`, the others in `ramp-3`                      | rows of 48 to 92px                       |
  | Ledger, 2 to 16 surnames | Libre Caslon 500, a hairline under each; two columns from 9                | 52px down to 24                          |
  | Steps to an ancestor     | A line on its side with a node for each generation                         | 72px high                                |
  | Sky                      | A star for each recorded ancestor, all of them drawn alike, never hollow   | a circle, as large as the words leave it |

- **A stranger cannot tell the living.** A card never names, dates or places a living person, and never shows which one is alive. In a fan and in a list of generations their place is filled like any other recorded one, so there is no gap to read; such a card has no line about who is counted. A line says "Por mi abuelo paterno" whether he lives or not, without his name. The surname of somebody alive reads "no aparece aquí" in `ink-2`, the same as an unknown one.
- **A worked out year is said.** When the timeline has any, its second line is "Cuando falta una fecha, la calculo." No card says that the living are left out, except the largest family.
- **Legend stays legend.** A surname that goes back beyond the cutoff has the line "El último tramo ya es leyenda.", an estimate keeps its "c.", and a year of death says "al menos".
- **Only what the page says now.** While the next answer is on its way there is no button, never the card of the year, list or viewer before.
- **The accent is not on a card**, for the same reason as the mark is not red.
- No emoji, gradient, photo or shadow. The card is not drawn until both fonts are there.

### rt-journey-map

One step of a journey: a dot for each place, on the map of the world, from edge to edge of the page.

- A dot is in the colour of its country and in three sizes: one person, up to nine, ten or more. It has 1.5px of paper around it. The places of the step before are small hollow rings in `hairline-strong`.
- A line goes from the birthplace of a parent to the one of a child in another country, in `ink-1` with paper around it and a tip at the child, in the three widths of `rt-world-map`. At most 24.
- It frames all of that by itself, in 450ms, and jumps under `prefers-reduced-motion`. Nothing on it can be pressed.

### rt-generation-river

A column of 28px or more for each generation, the nearest on the left, so walking back goes to the right like the slider above it.

- Bands from the floor up: the five country colours in their order, the others in `ink-3`, and whoever has no known country hatched in `hairline-strong`. 1px of paper between two.
- In one mode all columns are 116px high, in the other the height is the number of persons, never under 3px.
- `accent` frames the column on screen alone. The strip scrolls to keep it in sight. Every fifth column has its number.
- `rt-journey-legend` names every mark of both. `rt-country-mark` is the sample next to the name of a country in a list.

## Charts

- A table view exists for every chart.
- Bars are 18px, square at the baseline, 2px at the data end, labelled with their value. One axis, no donut or pie.
- A branch keeps its colour and shape on every screen. A single series uses `ink-2`.
- Text never takes a data colour. It may stand on the ramp, with the inks of the validation table. The accent is never a mark.
- Centuries use the ramp; older is closer to the page.

## Do's and Don'ts

- Do keep red for things that can be tapped. Don't use it for errors, data or decoration.
- Do name what is unknown. Don't leave a blank, a dash or "?".
- Do pair every branch colour with its shape and name.
- Do let long names wrap. Don't shrink or cut them.
- Don't add paper textures, torn edges, wax-seal pictures or parchment stains. The atlas is in the type and the line.
- Don't use the neatline as a general border: the river and the share cards have it, nothing else.
- Don't put a sheet inside a sheet.
