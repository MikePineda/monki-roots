# Design

`DESIGN.md` is the approved design system. **It wins over any mock, screenshot
or older component.** To change the look, change `DESIGN.md` first, then the
tokens.

`DESIGN.md` is the family album of round 3, and the app is being rebuilt to it.
The tokens and the fonts are already its own. A component, a layout or a share
card that is not rebuilt yet still has the shape of rounds 1 and 2, in the new
type, colours and corners; the last section of `DESIGN.md` lists what changes.

| Layer    | Where                        | Rule                                                                                 |
| -------- | ---------------------------- | ------------------------------------------------------------------------------------ |
| Spec     | `DESIGN.md`                  | Values, roles and rules, in words                                                    |
| Tokens   | `apps/web/src/tokens.css`    | The only file with raw colours, font names, font sizes and breakpoints               |
| Mapping  | `apps/web/src/styles.css`    | Tokens as Tailwind utilities, and one `type-*` class per text style                  |
| Kit      | `apps/web/src/app/shared/ui` | `rt-*` components, the only code that styles                                         |
| Kit page | `/__kit` (`npm run dev`)     | Every component, in both themes and both languages; a page for each layout primitive |
| Screens  | `apps/web/src/app/features`  | Compose the kit and pass it translated text. They never style                        |

## Checks

- `scripts/check-contrast.mjs` checks every colour token against the surfaces
  and washes it is used on, in both themes. A new colour token must be added to
  its pairs. The veil is see-through, so what stands on the veiled page (a
  sheet, the lit piece of the tour) is checked against what the veil leaves of
  the page. It runs in `npm run verify:quick`.
- `architecture.spec.ts` rejects raw colours, font names, pixel font sizes and
  breakpoints outside the token file, and any styling in a feature.
- `e2e/tests/kit.spec.ts` opens the kit at 360, 390 and 1280 px: overflow, axe,
  touch targets, fonts and reduced motion; and it measures what a class name
  cannot say: the size of a face and of its initials, the height and the corners
  of buttons and fields, the edge of a field in use, the small pieces at 200 %.
  It opens what covers the page and closes it by each way: the box, the edge,
  the corners and the veil of a sheet and of a dialog, where the focus goes and
  where it returns, that the page behind cannot be reached, pressed, scrolled or
  read by a screen reader, a sheet taller than the screen, a popover under its
  button, and the round buttons of a drawing on the whole screen.
- `e2e/tests/kit-layout.spec.ts` opens the page of each layout primitive at 360,
  390, 1024 and 1440 px and past the limit of the content: the widths that
  `DESIGN.md` gives, overflow at 200 % text, axe, the order of the Tab key, and
  that nothing it stops at is under the top line or the navigation.
- `palette-validation.txt` is the output of the palette validator for the data
  colours, from the design round.
- `shots/` shows the kit of rounds 1 and 2 at 390 px in each theme, as it was
  before the album. Every person in it is invented.

## Fonts

Self-hosted in `apps/web/public/fonts`, next to their licences. Nothing loads
from a font service. All are variable fonts under the SIL Open Font License 1.1.

| Font                   | Files                                  | Axes                                    | Source                                              | Licence                          |
| ---------------------- | -------------------------------------- | --------------------------------------- | --------------------------------------------------- | -------------------------------- |
| Fraunces               | Latin and Latin Extended, with italics | optical size, weight, `SOFT` and `WONK` | `@fontsource-variable/fraunces` 6.0.2               | `OFL-fraunces.txt`               |
| Nunito Sans            | Latin and Latin Extended               | optical size and weight                 | `@fontsource-variable/nunito-sans` 6.0.1            | `OFL-nunito-sans.txt`            |
| Libre Caslon Condensed | Latin and Latin Extended               | weight                                  | `@fontsource-variable/libre-caslon-condensed` 5.3.2 | `OFL-libre-caslon-condensed.txt` |
| Source Sans 3          | Latin and Latin Extended               | weight                                  | `@fontsource-variable/source-sans-3` 5.3.2          | `OFL-source-sans-3.txt`          |

The files are unmodified copies from those packages, which are not
dependencies, under the names they have there. The licence texts of the first
two are the `LICENSE` of their package; the other two come from the Google
Fonts repository. Each `@font-face` has the range its file was cut for, copied
from the package. The service worker keeps the Latin files offline; a browser
fetches Latin Extended only when a name needs it. The page asks for the two
Latin files of its text before it needs them (`index.html`).

- **Fraunces is set soft and never wonky**, everywhere: `--family-serif-axes`
  is `'SOFT' 100, 'WONK' 0` on the root. The file's own default is sharp, with
  leaning letters from 18px up, and no file of the package has the optical size
  and `SOFT` without `WONK`. Its optical size follows the size of the text. A
  canvas cannot set an axis: text drawn on one gets the file's default.
- **Figures.** Those of Nunito Sans have one width by default. Those of
  Fraunces do not, and the file has no tabular figures to turn on:
  `tabular-nums` changes nothing in a title or a big number.
- **Libre Caslon Condensed and Source Sans 3 are for the share cards only**
  (`--family-card-serif`, `--family-card-sans`), until the sizes of a card are
  fitted again for the new faces. A card has no italics. Take both families out
  with that change: the faces, the files, the licences and the worker's pattern.

## Map

`apps/web/public/geo/world.json` is Natural Earth 1:50m (public domain) as
`world-atlas` 2.0.2 packs it (ISC, `apps/web/public/geo/LICENSE`), simplified and
already projected with Natural Earth 1. `node scripts/build-world-map.mjs` writes
it, and a test fails when the committed file is not the generated one. The
libraries that read it are development dependencies: the app has no projection
code and asks no other server for a map.

## Icons

Lucide (ISC, `apps/web/icons/LICENSE`), drawn with a 1.6 stroke. To add one,
put its SVG in `apps/web/icons`, run `node scripts/build-icon-sprite.mjs` and
commit the SVG and both outputs.
