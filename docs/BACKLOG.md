# Backlog

One line per idea, dated. Work packages are cut from here.

## Done

- 2026-12-23 Scaffold: monorepo, health check, web shell, image, CI, docs.
- 2026-12-23 Tree tables, import of the GEDCOM X JSON export, `node ace tree:*` commands.
- 2026-12-23 Passphrase gate per tree with rate limiting.
- 2026-12-23 Database snapshots: `db:snapshot`, `db:verify-snapshot`, and the steps to restore one.
- 2026-12-23 Country and precision of each place at import, from its text.
- 2026-12-23 Unlock screen, cover with the fact of the day, bottom bar and "Más" sheet.
- 2026-12-23 "El hilo": the longest line of each grandparent, with the legendary line and events of the time.
- 2026-12-23 The page of a person, the search by name, and "¿Quién soy?" ("Cambiar" in "Más").
- 2026-12-23 "Abanico": seven generations around anybody, in five colours, with a table of the same people.
- 2026-12-23 "Datos curiosos": every fact the tree can tell, each with a link to the page behind it.
- 2026-12-23 "Dónde se corta": the persons whose parents nobody recorded, and what is known of each generation.
- 2026-12-23 Snapshot version 2, half the size on a real-shaped tree; records prefer documented persons; more historic places.
- 2026-12-23 "Línea del tiempo": who was alive in any year, how many ancestors in each period, and one line life by life.
- 2026-12-23 Second security review: blanks in one pass, no year for the living, closing in every tab, protective headers, a limit of generations.
- 2026-12-23 The surnames core: your surnames in order, how far each one goes, the ranking and the search. No page yet.
- 2026-12-23 Cards to share: a fact, the longest line, the tree in numbers or the map's headline as an image, without the names of the living. Records without sources say so.
- 2026-12-23 Delivery: scripts, styles and data files travel with Brotli or gzip, and the smoke checks read the protective headers.
- 2026-12-24 The page of a person and the thread, finished: siblings, a header that stays while they scroll, "Ir a ti", and links from a person to their year and their country.
- 2026-12-24 Sharing from every section: cards with the fan, the map, a year, the generations, the surnames or an ancestor, for a chat or a story, with a text, an optional link, and five at once from the cover.
- 2026-12-24 Portraits, the server side: `tree:portraits` loads a pack, and two routes serve the images under the redaction of the tree. No page yet.
- 2026-12-24 Portraits of the living, a setting of each tree that is off by default: `tree:policy --living-portraits`.
- 2026-12-24 Portraits in the web app: on the page of a person, in the thread, in the results of a search and in the panel of the fan.
- 2026-12-24 Portraits in the web app: on the page of a person, in the thread, in the results of a search, in "¿Quién soy?" (the closest family before any search too) and in the panel of the fan.
- 2026-12-24 Corrections of places: `tree:places` loads the owner's list for a tree, and the app says who located each one.

## Next

- 2026-12-23 Pure domain modules (dates, relationships, lineages) and a synthetic tree generator.
- 2026-12-23 A GEDCOM parser as a third `TreeSourceParser`.
- 2026-12-23 Design round: replace the placeholder tokens and icons.

## Later

- 2026-12-23 Trust the client address of proxies other than Cloudflare.
- 2026-12-23 Make the `e2e` job a required check once the first journeys are stable.
- 2026-12-23 Keep the ui-kit page chunk out of the production bundle (it is unreachable, about 1 kB).
- 2026-12-23 Bump Node by hand (`.nvmrc` and both image tags in one commit) when a 24.x patch lands; Dependabot ignores the `node` image.
- 2026-12-23 Refresh the tree when the network comes back or the app returns to the foreground (`TreeStore.refresh`).
- 2026-12-23 Let `tree:policy` tighten a tree whose import is outdated without publishing it (stop serving it instead); today the owner imports the export again first.
- 2026-12-23 Language and theme on the unlock screen; today they are on `/` and in "Más".
- 2026-12-23 Country of a place that has coordinates and no usable text (`placeCountry` leaves it `null`): needs country polygons, so it belongs to the map package.
- 2026-12-23 Life sketches on the page of a person: the export has them (`LifeSketch`, long texts) and the import only counts them.
- 2026-12-23 The longest marriage as a fact, once couples are imported with their dates.
- 2026-12-23 `placeCountry`: postal abbreviations of the United States (`Dallas, TX`), provinces of other countries, and texts without commas.
- 2026-12-23 Say on the cover how many more countries are approximate (`approximateBirthCountries`).
- 2026-12-23 Move the server status from `/` to a page about the app.
- 2026-12-23 Move the view of a person on a line (kinship by its steps, "about" dates as estimates) and the region of a place to `packages/shared`.
- 2026-12-23 Move `ViewerKinship` (the fast `kinshipFrom`), the tie of a partner and the grandparent of a path (`domain/tree`) to `packages/shared`.
- 2026-12-23 Name more relatives than the core can: in-laws, step-relatives and partners of cousins get "no encontramos un parentesco directo".
- 2026-12-23 Turn on `sources` of `syntheticImportDocument` in `e2e/write-tree-document.mjs`, so an end to end test sees a documented person.
- 2026-12-23 `Prussia` is Germany, approximate, although it also covered land of Poland and Russia; decide whether it should be unknown like Silesia.
- 2026-12-23 Search by place, and mark in each result the letters that matched.
- 2026-12-23 `pedigreeCollapse` climbs every generation and keeps every path count: on a collapsed chain of 100,000 persons its time and memory grow out of hand. `mostRepeatedAncestor` and `LAST_COUNTED_GENERATION` avoid it for the facts.
- 2026-12-23 Move the facts of a fan person (`domain/tree/ancestor_fan.ts`: country, age, known ancestors), `uniqueGrandparent` and `countryName` (`domain/fan`) to `packages/shared`.
- 2026-12-23 Move `knownGenerations` (`domain/line_ends`) to `packages/shared`, on top of `climbGenerations`, which is not exported today.
- 2026-12-23 `lineEnds` in the core takes a recorded "about 1650" for an exact year; `LineEndLists` corrects it with `datedYear`.
- 2026-12-23 The fan: remember the last colour on the device.
- 2026-12-23 `lifeSpans` in the core calls a recorded "about 1650" exact, and also a doubt that was only typed ("abt 1650"); `TimelineLives` corrects both with `recordedAbout`.
- 2026-12-23 Move `TimelineLives` (lives by year, periods, the counts by grandparent, the viewer's own life) and the scale without a year 0 (`domain/timeline`) to `packages/shared`.
- 2026-12-23 Open the timeline from other pages at a year: from a fact, from an event of the thread.
- 2026-12-23 The timeline: a filter of who was alive by grandparent.
- 2026-12-23 The map: filter by grandparent.
- 2026-12-23 The map: regions inside a country, once places say more than a country.
- 2026-12-23 Open the map at a country from the country legend of the fan.
- 2026-12-23 The map: the headline has two or three lines depending on the century. Chrome keeps the scroll in place, Safari does not: try it on an iPhone, and give the headline a fixed room if the slider moves.
- 2026-12-23 Closing a tree does not revoke the cookie on the server (stateless by design): a copy taken before still works until the passphrase changes.
- 2026-12-23 `storedText` of the API and `shownText` of the surnames clean a text in the same way; keep one in `packages/shared`.
- 2026-12-23 The import stores given names, surnames and display names as they come, without the cuts it applies to titles.
- 2026-12-23 `cutCycles` in `packages/shared` still takes the square of the number of nested cycles. The import no longer uses it, and what is served has no cycles; move `cycle_cutter.ts` and `worst_link_on_path.ts` of the API there and keep one.
- 2026-12-23 Share cards: move `cardCast` (who may be named outside the app) to `packages/shared` when something outside the web app needs it. The fan as an image did not: it is a question to the same worker.
- 2026-12-23 Share cards: a share name that the owner sets explicitly on the server, shown in the footer of the cards. The name of the tree is never used, because it can name somebody living or be an address.
- 2026-12-23 Share cards: move `ViewerCards` (what may be told outside the app) to `packages/shared` when something outside the web app needs it.
- 2026-12-23 Share cards: a name in a script the two fonts do not have is drawn with the next family of the token.
- 2026-12-23 `person-year-rules.ts` should also refuse, in the web app, the years of the core's answers about surnames (`year`, `earliest`, `earliestDated`, `centuries`): they count the living. Today only `living_year.spec.ts` and the specs of `domain/surnames` notice.
- 2026-12-23 Open the page of the surnames at one from the page of a person.
- 2026-12-24 Strip direction and other invisible control characters from names at import and in `personRef`: only the page of the surnames does (`shownText`), and a right-to-left override in a name can turn a sentence of the others around.
- 2026-12-24 `recordedYearOf` calls a year exact that was typed as "abt 1650", "before 1650" or a range: where a line ends, the cover and the cards say it without "c.". `deceasedYear` of the surnames asks `recordedAbout`.
- 2026-12-24 Under the `full` policy the page of a living person, and the lists of parents, partners and children, show the dates the server sends; siblings do not. Decide on one rule for all of them.
- 2026-12-24 Doubtful dates typed without a formal value still count as exact (`recorded_about.ts`): `c1650`, `c 1650`, `ant. 1650`, `desp. 1650`, `post 1650`, `<1650`, `1650-1720`, `1650/51`.
- 2026-12-24 Surnames: a father and a child whose shared words end in a particle (`Glim de la Tarn`, `Glim de la Fizz`) stay two whole surnames (`surname_evidence.ts`).
- 2026-12-24 Surnames: no test fails when an approximate country stops counting for a surname's origin (`origins_of_a_surname.ts`); a surname whose only place is approximate would catch it.
- 2026-12-24 `shownText` strips variation selectors, so a surname written with one loses the exact form its family uses.
- 2026-12-24 Share cards: a dead relative who is no ancestor (a great-uncle, a wife) has no card, because `CardAncestor` speaks of a line of descent. Give them one with their kinship and no line.
- 2026-12-24 Share cards: the text of a message is one sentence for every card; let the sender edit it in the sheet.
- 2026-12-24 The index of 20,000 portraits is 1.4 MB of JSON, sent as it is: compress it, or write it in columns like the snapshot.
- 2026-12-24 No command removes a tree. The one that does must delete `portraits/<database file>/<tree id>` too; the rows go by themselves.
- 2026-12-24 A command that makes a portrait pack from a folder of images, and says which file breaks a rule. It runs on the owner's machine, so it may name files.
- 2026-12-24 Star chart: open it from the page of a person with that ancestor already selected.
- 2026-12-24 Star chart: going back from a person returns to the whole sky with nobody selected; keep the window and the star in the entry of the history, as the surnames do with what is typed.
- 2026-12-24 Portraits on share cards: a shared image leaves the passphrase gate, so the owner decides first.
- 2026-12-24 Portraits on the map: the lists of who was born in a country.
- 2026-12-24 Portraits on the timeline: who was alive in a year.
- 2026-12-24 Portraits in the feed of facts.
- 2026-12-24 Portraits on the page of the surnames.
- 2026-12-24 A gallery of all the portraits of a tree.
- 2026-12-24 Portraits of the family on the page of a person (parents, siblings, children, the steps of a path) and of the persons seen lately on the search page: `withPortrait` of `PersonList` and `portrait` of `rt-thread-row` are ready.
- 2026-12-24 Portraits: a tab that stays open does not read the index again until the tree is opened, unlocked or restored, so somebody withdrawn stays on it. Ask again when the tab comes back to the front.
- 2026-12-24 The journey: a card to share it, with the river and the country it comes from.
- 2026-12-24 The journey: follow several countries at once; today a second one asks to clear the first.
- 2026-12-24 The journey: words for a step written by a model, from the counts alone.
- 2026-12-24 The journey: walk back one line person by person. The longest thread does it without a map.
- 2026-12-24 Country colours exist on the journey alone: the fan inks one chosen country and the map shades by number. Use the five colours there too, if they help.
- 2026-12-24 Places out of their time: the rule also doubts the few true placements before those years (native lineages written down later, such as those of the Mexica and the Inca, and the Norse in Newfoundland around 1000). The owner can vouch for one with `tree:places`. Left out too: other lands reached late, and guessing the right place.
- 2026-12-24 Corrections of places: a tool that proposes them, a way to edit them in the app, and a command that prints the stored list.
- 2026-12-24 Corrections of places: coordinates of the right place, for a point on the map and the distance to it.
- 2026-12-24 Corrections of places: one for a single person or a single kind of event. Today every event of the place and century gets the same.
- 2026-12-24 Family tree: the descendants of an ancestor as a whole tree, not only the children of the focus.
- 2026-12-24 Family tree: the brothers and sisters of the focus, beside them.
- 2026-12-24 Family tree: print it, or save it as an image of one sheet, with the cards at the size of paper.
- 2026-12-24 Family tree: a card to share. It follows the rules of "Questions for the cards to share", so it needs a question of its own.
- 2026-12-24 Family tree: say that somebody is also on a branch that is not drawn, and open it. Today the mark is only for whoever is drawn twice.
- 2026-12-24 Family tree: open it from the page of a person, with them in focus.
- 2026-12-24 Family tree: the table has every row of the branches that are open, 540 for a line of 270 generations. Read it in pages when somebody opens several.
- 2026-12-24 Portraits: initials in the frame of whoever has none also in lists, panels and the page of a person (`initials` of `rt-portrait` is ready). Today the design says that nothing stands there.
