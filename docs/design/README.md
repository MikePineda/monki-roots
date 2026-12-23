# Design

`DESIGN.md` is the approved design system. **It wins over any mock, screenshot
or older component.** To change the look, change `DESIGN.md` first, then the
tokens.

| Layer    | Where                        | Rule                                                                |
| -------- | ---------------------------- | ------------------------------------------------------------------- |
| Spec     | `DESIGN.md`                  | Values, roles and rules, in words                                   |
| Tokens   | `apps/web/src/tokens.css`    | The only file with raw colours, font names and font sizes           |
| Mapping  | `apps/web/src/styles.css`    | Tokens as Tailwind utilities, and one `type-*` class per text style |
| Kit      | `apps/web/src/app/shared/ui` | `rt-*` components, the only code that styles                        |
| Kit page | `/__kit` (`npm run dev`)     | Every component, in both themes and both languages                  |
| Screens  | `apps/web/src/app/features`  | Compose the kit and pass it translated text. They never style       |

## Checks

- `scripts/check-contrast.mjs` checks every colour token against the surfaces
  it is used on, in both themes. A new colour token must be added to its pairs.
  It runs in `npm run verify:quick`.
- `architecture.spec.ts` rejects raw colours, font names and pixel font sizes
  outside the token file, and any styling in a feature.
- `e2e/tests/kit.spec.ts` opens the kit at 360 and 390 px: overflow, axe, touch
  targets, fonts and reduced motion.
- `palette-validation.txt` is the output of the palette validator for the data
  colours, from the design round.
- `shots/` shows the kit at 390 px in each theme. Every person in it is
  invented.

## Fonts

Self-hosted in `apps/web/public/fonts`, next to their licences. Nothing loads
from a font service. Both are variable fonts under the SIL Open Font License 1.1.

| Font                   | Files                                  | Source                                              | Licence                          |
| ---------------------- | -------------------------------------- | --------------------------------------------------- | -------------------------------- |
| Libre Caslon Condensed | Latin and Latin Extended, with italics | `@fontsource-variable/libre-caslon-condensed` 5.3.2 | `OFL-libre-caslon-condensed.txt` |
| Source Sans 3          | Latin and Latin Extended               | `@fontsource-variable/source-sans-3` 5.3.2          | `OFL-source-sans-3.txt`          |

The files are unmodified copies from those packages, which are not
dependencies. The licence texts come from the Google Fonts repository. The
service worker keeps the Latin files offline; a browser fetches Latin Extended
only when a name needs it. The figures of Source Sans 3 are tabular by default.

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
