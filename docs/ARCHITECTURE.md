# Architecture

One Docker image, one process, one SQLite file.

```
browser (PWA) ── HTTPS ── reverse proxy ── node: API + web app ── /data/monki-roots.sqlite
```

## Decisions

| Decision                                 | Why, and what it costs                                                                                                                                                                                                       |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The API serves the web app               | Same origin: no CORS, one deployment, one version.                                                                                                                                                                           |
| SQLite on a `/data` volume               | One family, few writes, a backup is a file. Cost: a single container, stop-first updates, no preview deployments, additive migrations.                                                                                       |
| WAL, foreign keys, 5 s busy timeout      | Set on every new connection by the pool hook (`sqlite_pragmas.ts`), because SQLite keeps two of the three per connection.                                                                                                    |
| Migrations in the entrypoint             | `MIGRATE_ON_START`. If they fail the server does not start, so the deployment rolls back.                                                                                                                                    |
| Backups are snapshots                    | `db:snapshot` runs `VACUUM INTO` in its own process, so the server and imports go on. Cost: free space of twice the database.                                                                                                |
| Trees are managed with `node ace`        | No administration surface on the network, no admin secret. Cost: the owner needs a shell on the server.                                                                                                                      |
| No table of persons                      | Every calculation runs in the browser on one snapshot. The database holds whole payloads.                                                                                                                                    |
| Two versions of one wire format          | Tree pack and stored source are `TreeSnapshot` (version 1, with every id). What is served is `CompactSnapshot` (version 2), half the size. Only `buildServedSnapshot` makes it, redacted first. `decodeSnapshot` reads both. |
| Unlock state in an encrypted cookie      | No session table. A random token per passphrase revokes every cookie at once, and stays revoked after a restore.                                                                                                             |
| Assistants read the served snapshot      | A tool is a question to the same annotated tree as the web worker's, so it cannot say more than the app. Cost: that tree is in the memory of the server while somebody asks.                                                 |
| An OAuth server of our own               | The MCP SDK only checks tokens and builds the challenge; its authorization server is frozen. There are no accounts, so the proof is the passphrase of one tree.                                                              |
| Rate limit in memory                     | One process. Cost: a restart forgets the counts.                                                                                                                                                                             |
| Pure domain modules in `packages/shared` | The same rules can run on the server and in a browser worker.                                                                                                                                                                |
| Tokens and an `rt-*` ui-kit              | Features never style, so the design round changes `tokens.css` and `shared/ui` only.                                                                                                                                         |
| Placeholder colours                      | Neutral until the design round. `scripts/check-contrast.mjs` already guards the pairs.                                                                                                                                       |

## API (`apps/api`)

Request order: container bindings → `X-Robots-Tag` → protective headers →
compressed copies → static files → routes.

Every answer (web app, files, API, errors, refusals before the middleware)
carries `PROTECTIVE_HEADERS` (`app/domain/protective_headers.ts`): a
`Content-Security-Policy` whose only origin is `'self'`, `nosniff`, no referrer,
no opener, no frame and no use by another origin. So the web app has no inline
script, no inline event handler and nothing from another host: `inlineCritical` is off in `angular.json`
because it writes a handler into `index.html`. Inline styles are allowed, Angular
writes them, and so are `data:` and `blob:` images. `j11-content-policy.spec.ts`
opens every page under it.

- `start/env_schema.ts`: every environment variable, validated at boot.
- `app/domain`: pure rules. `app/services`: I/O. `app/controllers`: HTTP only.
- `/api/*` answers JSON, errors included (`{ code, message }`). Any other GET
  that matches no file gets `index.html`.
- `commands`: `tree:create`, `tree:rename`, `tree:passphrase`, `tree:policy`, `tree:pack`,
  `tree:import`, `tree:rollback`, `tree:list`, `tree:portraits`,
  `tree:places`, `tree:connections`, `tree:invitations`, `tree:visitors`,
  `tree:feedback`, `db:snapshot`,
  `db:verify-snapshot`. They print counts and kinds of
  problems, never names of persons or whole places (`tree:import` lists the
  endings of places it does not know); an unexpected error shows its kind and stack only.
  `tree:visitors` and `tree:feedback` are the exception the owner asked for: they print
  what visitors typed, and nothing else of the server does.
- `static_cache_policy.ts` decides `Cache-Control` for every static file.
- **Static files are compressed when the image is built.** `node ace static:compress`
  writes a Brotli and a gzip copy of every text file from 1 kB up into
  `public-compressed/<encoding>/`, next to `public/`, so the copies have no address and
  nothing is written at run time. `compressed_files_middleware.ts` answers with the copy
  that the request accepts, Brotli first; a file without one, a range and a precondition
  get the file as it is. The decoded bytes are the file's own, which the service worker
  checks.

### Importing a tree

`app/domain/tree_import`, pure: `parseTreeSource` picks a `TreeSourceParser`
(export document or tree pack) → `buildImport` cuts cycles, counts, warns and reports on the places and on what each person carries →
`buildServedSnapshot` redacts and encodes. `TreeImporter` adds the file, the
compression and the transaction.

| Table               | Holds                                                                                          |
| ------------------- | ---------------------------------------------------------------------------------------------- |
| `trees`             | slug, name, root person, passphrase hash and version, policies, the snapshot served now        |
| `imports`           | one file each: hash, counts, warnings and the **unredacted** tree (private, no route reads it) |
| `snapshots`         | what is served: redacted, brotli, one version number per tree                                  |
| `portraits`         | who has which image: person id, hash, size. The images are files                               |
| `place_corrections` | what the owner says of the places of a tree, by their texts (private, no route reads it)       |

The last 5 imports of a tree stay, with their snapshots. A policy change makes a
new version from the stored source. A rollback never serves a version that
shows more about living persons than the current policy. Neither publishes an
import that an older `PARSER_VERSION` read. Limits: 64 MB
compressed, 768 MB of JSON, 1,000,000 persons, 1,000 generations in one line
(`refuseTooManyGenerations`, after the cycles are cut), 20,000 cuts of cycles
(`cycle_limit.ts`). `cutCyclesOnce` makes the cuts of the core's `cutCycles` without
reading each cycle whole, so the time grows with the tree and not with its cycles.

### Another address or name

`trees.slug` is the only place that holds the address of a tree. Rows, folders of images,
cookies, grants and the caches in memory all go by its id or by that of a snapshot, and each
request looks the slug up. Keep it so: `tree_rename.spec.ts` gives the old slug to another
tree and tries what the first one left. The name is also in the body of every snapshot and of
every stored import (`treeName`), so `TreeRenamer` rewrites them all: before the transaction,
which then fails when a version came meanwhile. It is the one exception to "a snapshot never
changes": its people do not, so `ExploredTrees` may keep them. `lockTree` compares the name,
or an import begun under the old one would serve it.

### Corrections of places

`app/domain/place_corrections`, pure: `parsePlaceCorrections` reads the file of the owner and
`correctPlaces` marks each event that one of them reaches with `correctedCountry`. They
belong to the tree and not to an import, so `buildServedSnapshot` applies them each time it
builds what is served, after the redaction, and the stored source stays as it was imported.
`eventPlace` of the core decides what a mark does. `rebuildSnapshot` is the one way to a new
version without a new file, for `tree:places` and `tree:policy`.

### Portraits

`app/domain/portrait_pack`, pure: `TarReader` takes the archive in parts and gives one
file at a time, `readWebpHeader` reads the container and never the pixels, and
`PortraitPackReader` puts the two together with the id rule and the limits.
`PortraitLoader` writes each new image under a temporary name while it reads, and
accepts them all in the transaction that changes the rows. What no row names any more
is deleted after the commit. A file that is there already counts only when its content
has the hash of its name.

- The images are in `portraits/<database file>/<tree id>/<sha256>.webp` next to the
  database (`config/portraits.ts`): one file for each content, however many people share
  it. Trees are numbered from 1 in every database, hence its name in the path.
- `PortraitFiles` follows no link, neither as the folder of a tree nor as an image, and
  deletes only regular files with the names it gives.
- **They belong to the tree, not to an import.** A new import and a rollback keep them;
  who is shown depends on the snapshot being served.
- `mayShowPortrait` is the only rule about who may be shown: the policy of the tree, the
  one of the snapshot, and the setting `trees.living_portraits_shown`. `ShownPortraits` asks
  it on every request. `ServedPersons` keeps in memory who is in the last four snapshots
  and who is living, by the hash of the snapshot, because reading one of 35,000 persons
  takes about 50 ms. It never keeps a decision.
- Folders of source code cannot be called `portraits`: `.gitignore` leaves them out.

### Assistants (`app/mcp`, `domain/oauth`, `domain/tree_questions`)

```
client ─ POST /mcp ─ McpDoor ─ TokenService ─ createMcpServer ─ tool ─ ToolSlots ─ TreeOpener ─ ExploredTrees
         token · origin · batch · limit     one for each request    3 at once    what is served now   two in memory
```

- `domain/tree_questions` is pure: an `ExploredTree` (graph, annotations, who is who for a
  viewer), rows, filters, groups and pages. `app/mcp/tools` holds one tool per file: its
  words, its schemas and which question it asks. What the web says about a person moved to
  `packages/shared` (`domain/explorer`, facts, kinship) and both use it.
- `ExploredTrees` keys a tree by its snapshot and legend cutoff. A snapshot never changes, and which one is
  served is asked on every call, so a stricter policy counts from the next one.
- A call opens its tree inside its slot and asks the grant again there: what was read before
  it waited may have changed. `served_methods.ts` lists what is served and
  `AnswerTimeLimit` ends the rest, whatever a new SDK learns to do.
- `ToolSlots` bounds the work. Tools compute on the one thread and wait only for the database
  and the decompression of a tree, so none should hang; if one does, its slot goes back after 60 s.
  Tools and `tree_questions` may import nothing that reads (`safe_readers.spec.ts`). The rest of
  `app/mcp` does the reading, so it has no such rule.
- `services/oauth` is the authorization server; `domain/oauth` has its rules and lifetimes.
  The consent page is the web's `features/connect`; its API is behind the same-site check.
- The SDK gets the raw body and headers (`web_bridge.ts`): the framework rewrites `Accept`
  and turns empty texts into null. Clients of the protocol before 2026 go through a
  transport that answers JSON; the handler of the SDK would send them a stream.
- The version of the SDK in the root is another one, which the Angular CLI pins, so the
  image also copies `apps/api/node_modules`; the image smoke asks `/mcp`.

### Who is let into a tree (`unlock_cookie.ts`, `tree_door.ts`, `invitation_registry.ts`)

```
request ─ TreeDoor.inside ─ UnlockCookie.session ─ entry of the cookie: tree, passphrase token, age
          TreeDoor.keeper     the one check         └ from a link: InvitationRegistry.keepsOpen (one row)
```

- **One place decides.** `UnlockCookie.session` says whether a request is let into a
  tree and how it came in: with the passphrase (`invitationId: null`) or with a link.
  Every route of a tree asks it, through `TreeDoor`, `UnlockedSnapshot` or directly.
  `tree_door.spec.ts` pins who each route answers (`tests/support/tree_routes.ts`) and
  walks them all with the session of a withdrawn link, with no cookie and with the
  cookie of another tree. A new route with a slug fails it until it is listed.
- **A session remembers its link** in its entry of the encrypted cookie. That entry has
  a shape of its own, without a `treeId`, which the version from before links cannot
  read: a rollback runs that code on these cookies, and it would take a link for the
  passphrase. `parseUnlockedTrees` and `cookieEntries` are the two sides, in
  `unlocked_trees.ts`, and `tests/support/previous_unlocked_trees.ts` is the old reader,
  frozen, that the tests ask. The row is
  asked on every request: of this tree, of its current passphrase, not withdrawn.
  Withdrawing marks a link and all that descend from it in one recursive statement, so
  the check reads one row and never climbs. `make` takes the write lock first and asks
  again about its maker, so a link is never born from a withdrawn one. Rows are never
  deleted alone: the chain stays whole.
- **Age and uses limit who comes in, not who is inside**: `domain/visitor/invitation_state.ts`
  (`letsSomebodyIn`, `keepsItsSessions`), pure, with the moment passed in.
- **Who keeps a tree** is one rule, `domain/tree_keeper.ts`: whoever came in with the
  passphrase. `TreeDoor.keeper` asks it for the routes that read and erase what
  visitors said and sent, and `summarizeTree` for `keeper`. To change who qualifies,
  change that function and its tests.
- **A session has a name outside its cookie**: `session_key.ts`, a hash of its entry
  with a random `sid` that every way in makes new. It keys what a visitor said
  (`tree_visitors`), ties a note to its sender (`tree_feedback`), and counts what a
  session does in an hour (`SessionAllowance`, in memory like the other limiters:
  20 links, 30 changes of an answer, 10 notes). That is the cheap first line. A link
  gives fifty sessions, so what a tree holds is counted in the tables, inside the
  transaction that writes: links (`invitation_limits.ts`), visitors
  (`visitor_limits.ts`), waiting notes (`feedback_limits.ts`). Links have a pool for
  the passphrase and, for guests, a share for each line under a ceiling for the tree. A
  line is a link made with the passphrase and all that descend from it: every link of a
  guest has its root in `root_invitation_id`, written when it is made, so a count reads
  one index and never climbs. A row that a version from before the column wrote gets
  its root the next time a guest of the tree makes a link.
- **What visitors type** goes through one reader for each body
  (`readVisitorAnswer`, `readFeedbackNote` in `packages/shared`), which keeps plain
  text only (`plain_text.ts`). The two commands that print it put each typed value
  between quotes that nothing typed can close (`domain/quoted_text.ts`), on a line or in
  a cell of its own. Controllers log numbers of rows, never a field of a
  body, and every refusal has a fixed text: `visitor_privacy.spec.ts` records the log
  of real requests, unmasked, and looks for what was typed.
- **Assistants** are for whoever typed the passphrase: a session from a link is not
  told `connectorUrl` and cannot approve a connection, which would outlive the link.

### Backing up the database

`app/domain/database_snapshot`, pure: file names, which copies expire, which
unfinished ones were abandoned. `DatabaseSnapshotter` copies, checks and
compresses inside a `.partial-*` folder next to the finished copies, and renames
the file as its last step. `config/backup.ts` says what is copied and where to.
Not to be confused with the `snapshots` table, which holds what is served.

## Web (`apps/web/src/app`)

| Folder      | May import                              | Holds                                         |
| ----------- | --------------------------------------- | --------------------------------------------- |
| `domain`    | itself, `@monkiroots/shared`            | pure rules                                    |
| `core`      | `domain`                                | theme, language, clock, API clients, the tree |
| `shared/ui` | itself, Angular                         | `rt-*` components, the only styled code       |
| `layouts`   | all of the above                        | the shell, the frame of a tree                |
| `features`  | all of the above, never another feature | pages, lazy loaded                            |

`/__kit` shows the ui-kit in both themes. It is routed in development only.

A kit component that fills its own `<a>` or `<button>` from its inputs
(`<a rt-person-row>`, `<button rt-option>`) is named in two lists, or a feature cannot use
it: `BUTTON_COMPONENTS` in `src/testing/feature-style-rules.ts` and the allow list of
`elements-content` in `eslint.config.js`.

### The frame of a page (layout primitives)

Four components of the kit arrange a whole page. Each has a page of its own under `/__kit`
(`/__kit/app-frame`, `/split`, `/columns`, `/first-visit-frame`), outside the shell, because a
frame needs the whole screen; `/__kit/navigation` shows the navigation in a frame the same
way. The app stands in them: the pages of a tree in `rt-app-frame` (`TreeLayout`), and the
passphrase, the question of who looks and the pages outside a tree in `rt-first-visit-frame`
(`TreeLayout`, `ShellLayout`).

| Primitive              | Regions, in the order they are read                                                                                                   | From a desktop on                                                                                              |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `rt-app-frame`         | `rtFrameRail`, `rtFrameTopLine` (the banner), the page (the one `main`), `rtFrameNews`, `rtFrameNav`                                  | the rail at the left, 88px wide and 264px from `wide`; no navigation at the foot; the content up to 1240px     |
| `rt-split`             | the main part, then `rtSplitSide`, and `rtSplitLast` where there is one (after the side on a phone, under the main part on a desktop) | two columns: `panel` (the rest and 360 to 400px), `column` (560px and the rest), `person` (540px and the rest) |
| `rt-columns`           | its children, as they are given                                                                                                       | two or three equal columns                                                                                     |
| `rt-first-visit-frame` | `rtFirstVisitName` and the language (desktop), the page (the one `main`), the language (phone, in the `footer`)                       | one column of 920px; the name of the tree at the top left and the language at the top right                    |

- **Two breakpoints, named once.** `desktop` (1024px) and `wide` (1280px) are theme values in
  `tokens.css`, because a media query cannot read a custom property: Tailwind makes the
  variants `desktop:`, `max-desktop:` and `wide:` of them. Every width of the layout is a token
  beside them. `architecture.spec.ts` refuses a width of the window written as a number
  anywhere else, a variant of these two outside the kit, and a feature or a layout that asks
  the window how large it is.
- **The document is the one thing that scrolls.** The top line and the navigation are
  `sticky`, the rail as tall as the window. So the browser keeps its own bars, its search and
  its way back to a place, and `scroll-padding` (`styles.css`) keeps what gets the focus clear
  of both bars.
- **What is not there is not displayed.** The rail and the bottom navigation are both in the
  page and one has `display: none`, as has the part of a split that a phone does not show
  (`phone="main"` or `"side"`, for a side that is a mode there): nobody reads or reaches it.
- **What changes its place is drawn once, where it is seen.** The language of the first visit
  stands after the page on a phone and before it on a desktop. Moving it with CSS would leave
  the reader and the Tab key with the other order, so the frame asks the window
  (`desktop-width.ts`, the one place that does, with the token) and draws it there.
- **Reaching the foot of the window** is asked for, never automatic: the page of the frame is
  a column whose children keep their height, `<rt-stack fill>` takes what is left of it, and
  an `rt-split` of kind `panel` inside lets the last thing of each part grow.
- **What is empty takes no room.** The notices of the app go in `rtFrameNotice`, over the page,
  and the page begins right under the top line while there are none. `<rt-stack fill>` reaches
  through a router outlet, so a page can fill the window with a stack of its own.
- The bottom navigation and the rail bring their own `nav` and their own paper, and pad
  themselves over the safe area at the foot. The frame pads the top line and the gutters.
- **The frame says how much of the window it takes**, measured and not from the tokens: on the
  root, `--frame-top` (the top line, which grows with the text and with the strip of whoever
  looks as somebody else), `--frame-foot` (the bottom navigation) and `--frame-left` (the
  rail). `scroll-padding` reads the first two; so does whatever stands still under the top
  line (`rt-sticky`, `rt-running-head`) or sizes itself to what is left
  of the window (the stage of the family tree). Under the frame `--frame-safe-top` is 0: the
  top line already cleared the safe area.
- **A page that was not drawn for a desktop keeps one column there** (`column`, 560px in the
  middle of what the rail leaves). A route says that its page takes the width with
  `data.wide`; `TreeLayout` hands it to the frame. Today "Tú y este árbol", the four modes of Mi gente and the three of Lugares do: each
  screen says so when it is redone.

### Entering a tree (`/t/:slug`)

```
TreeLayout ── TreeGate ─┬─ TreeAccessClient   summary, unlock, lock
 unlock · who · pages   ├─ TreeStore          the tree on the device
                        └─ OpenedTrees        what `/` lists
```

- One address for the passphrase, the question of who looks and the pages.
  `TreeGate.screen` joins what the summary says with what `TreeStore` could
  load; `TreeLayout` shows one screen for each value, and `WhoScreen` in place
  of the pages while `TreeStore.viewerQuestion` has something to ask. The
  passphrase and the question are the first screens of a relative, so both end
  with the theme and the language (`PreferencesComponent`), which the pages
  have in "Tú y este árbol".
- The passphrase lives in the field and in one request body.
- **Closing asks the server first.** The cookie is out of the page's reach, so
  without an answer the tree stays open and the sheet says so. Then the saved
  tree, its viewer and its place in the list are erased. The answer has
  `Clear-Site-Data: "cache"`, for the portraits in the HTTP cache; `"storage"` would
  take the service worker and every other tree away.
- The list of `/` is this device's own: `localStorage`, `monkiroots:trees`,
  slug and name only, written when a tree is unlocked.
- The summary's `legendCutoffYear` travels with every question to the worker
  and is saved with the snapshot, so offline says the same.
- The fact of the day: `facts/` in the genealogy code answers what is true,
  `fact_of_the_day.ts` picks one from the date and the version of the tree,
  and `fact_phrase.ts` finds its sentence in the catalogs.

### Going around a tree (five destinations)

```
TreeLayout ── rt-app-frame ─┬─ rt-rail / rt-bottom-nav ── destinationsOf (domain/address/destination.ts)
                            ├─ TopLine ── rt-top-line ── viewerWords ── TreeStore.whoLooks
                            └─ the page ── PageHead ── rt-page-head ─┬─ rt-mode-tabs      the modes of its destination
                                                                     └─ rt-more-options   "Compartir", what the page offers
YouPage ("Tú y este árbol") ── rt-who · PreferencesComponent · CloseTree · the five destinations
```

| Destination | Address              | Modes, each a page under it                                                        |
| ----------- | -------------------- | ---------------------------------------------------------------------------------- |
| Inicio      | `/t/:slug`           | none; the curious facts are a page reached from it (`/datos`)                      |
| Mi gente    | `/t/:slug/mi-gente`  | `abanico` (and `abanico/:personId`), `arbol`, `cielo`, `lista`                     |
| Lugares     | `/t/:slug/lugares`   | `mapa`, `viaje`, `paises`                                                          |
| Tiempo      | `/t/:slug/tiempo`    | `la-linea`, `donde-se-corta`, `quien-vivia`                                        |
| Apellidos   | `/t/:slug/apellidos` | its own address (one's own), `hasta-donde-llegan`, `mas-comunes`, `por-generacion` |

- **One list says what there is** (`destination.ts`): the five, their order, their modes and
  the first mode, where the address of a destination leads. The rail, the bottom navigation,
  the tabs and the routes are made of it, and a route says where it belongs
  (`data.destination`, `data.mode`), so a page reached from another (a person, the search)
  marks no destination and the page of a person keeps the one it was reached from out of it.
- **A mode is a page with an address.** A tab is a link: it is a new entry of the history,
  and going back from a mode leads to the mode before. Two modes are a look of another page:
  `lista` is the table of the fan and `paises` the table of the map, each without the switch
  between chart and table (`look` and `lookIsSet` in the route's data).
- **Every address a page ever had still leads to it** (`OLD_ADDRESSES` in `old_address.ts`,
  and the English words): a redirect of the whole path, relative, so the query goes with it.
  `app.routes.spec.ts` follows each one. Installed apps, shared links, invitations and cards
  say the old ones.

  | Before (`/t/:slug/…`)                                            | Now                           |
  | ---------------------------------------------------------------- | ----------------------------- |
  | `hilo`, `thread`                                                 | `tiempo/la-linea`             |
  | `donde-se-corta`, `line-ends`                                    | `tiempo/donde-se-corta`       |
  | `linea-del-tiempo`, `timeline`                                   | `tiempo/quien-vivia`          |
  | `abanico`, `fan` (and `/:personId`)                              | `mi-gente/abanico` (the same) |
  | `arbol`, `tree`                                                  | `mi-gente/arbol`              |
  | `carta-celeste`, `star-chart`                                    | `mi-gente/cielo`              |
  | `mapa`, `map`                                                    | `lugares/mapa`                |
  | `viaje`, `journey`                                               | `lugares/viaje`               |
  | `datos`, `apellidos`, `buscar`, `persona/:personId`, `quien-soy` | where they were               |

- **One navigation, drawn twice.** The rail and the bottom navigation are both in the page
  and the frame displays one. A test that looks for a destination asks which one is
  displayed (`e2e/navigation.ts`, `checkVisibility()`), never for the first match.
- **The top line says who looks, in four cases** (`viewer_words.ts` from
  `TreeStore.whoLooks`): somebody of the tree, somebody the tree does not have, the tree as
  somebody else would see it (with the way back, a strip on a phone and a pill on a desktop),
  and a device that only looks (with the way to say who it is). Looking as somebody else is
  for a while and in memory: `TreeStore.lookAs`, `lookAsYourself`. The search of the top line
  is a link to the page that searches on a phone and a field with its answers under it on a
  desktop (`TopSearch`); `/` follows the one and goes to the other, from anywhere but a field.
  The page that searches says so in its route (`data.searches`): a phone has its field in
  place of the top line there, and a desktop has no second field over it.
- **"Compartir" is once on a page**, in "Más opciones" (`PageHead`), which a page with nothing
  to offer does not show. `share_everywhere.spec.ts` asks every page for it. The popover is
  not in the page while it is closed: a test opens it first (`testing/more-options.ts`,
  `shareAction` in `e2e/navigation.ts`).
- **The branch of a grandparent is chosen once** (`rt-branch-picker`): the pages that ask for
  one read it from their own query, and without it from `BranchMemory`
  (`core/navigation`), which keeps the last one chosen while the app is open and writes
  nothing down.
- **"Tú y este árbol"** (`/t/:slug/tu`, `features/you`) is where the top line leads: who
  looks and how to change it, theme and language, inviting the family and the links made,
  what each destination holds, the assistants and closing the tree. It replaces the sheet "Más" and the
  strip about the viewer.

### Addresses

- A page has one address, with its name in Spanish, the default language:
  `/t/:slug/tiempo/la-linea`. The English word redirects there and keeps the query
  (`/t/:slug/time/the-line`), and so does every address the page had before. A new page
  follows the same rule, with its words in `domain`, next to its rules.
- What is chosen on a page lives in the query, so it can be shared. Keys and
  values are English in both languages, a default is left out, and a choice is
  a position: `?grandparent=2&ranking=documented&line=3`, `?path=2`. A value
  that makes no sense any more falls back to the default.
- **No address carries a person's name, a place or typed text**, in its path,
  query or fragment: it would stay in the history of the browser and in the
  logs of every server on the way. The id in `/persona/:personId` is accepted.
- The tab says the view and the tree ("Persona · …"), never a person:
  `data.view` of the route, written by `TreeLayout`.
- A choice replaces the entry of the history: going back leaves the page. A mode of a
  destination is a page, so a tab is a new entry.
- A locked tree shows the unlock screen on the same address, then the page.
- One key belongs to every address of a tree and to no page: `?you=<person id>`,
  an invitation of before one link let the whole family in
  (`domain/invitation/invitation_address.ts`). The app writes none any more; relatives hold
  them, so they are read as ever, and `testing/links_people_hold.ts` writes them for the
  tests. The layout reads
  it and takes it out of the address, in the same entry of the history, once it
  is answered or has nothing to ask. A key that is empty or written twice says
  nothing and is taken out the same way. Like the id in `/persona/:personId` it
  is an id and never a name, and no server of ours writes it down: the API logs
  no request. A proxy in front logs it as it logs the path of a person's page.
  `readInvitation` gives an `Invitation` with a kind: another thing to say about
  the reader is another key and another kind.
- The second kind is `?ancestor=<person id>&through=<letters>`, with
  `&partner=<person id>` when its reader also descends from somebody the tree
  has beside that person. The reader is not in the tree and descends from that
  person; `through` is the way up from the reader, a letter `m` or `f` for each of
  one to three steps, the ancestor last: `through=mf` is "my mother's father". A
  link whose sender did not say the way is `?ancestor=<person id>` with
  `generations=2` or `3` (a child is the default and left out): its reader is
  asked the rest after "It's me", and nothing is guessed. These are keys of
  their own, and not values of `you`, so a copy of the app from before them
  asks nothing where it would have asked "Are you …?" about the ancestor. A line
  or a distance that is not written as it should be, a line beside a distance
  that is not its own, a partner without a line or equal to the ancestor, a key
  written twice, or an address with both `you` and `ancestor`, says nothing.
  All the keys are taken out together, from the address of any page of the
  tree: none of them is a key of a page (`INVITATION_KEYS`, and
  `architecture.spec.ts` reads the query of every page to hold it; `line` is
  the thread's).
- **No address is made of somebody who exists on a device only**
  (`shareablePersonId`): `personPath` gives `null`, `familyTreeQuery` leaves the focus out, the fan has no such centre,
  and `readInvitation` reads none back.

### The longest thread (`/t/:slug/tiempo/la-linea`)

```
ThreadPage ─┬─ TreeStore.grandparentReach, longestLines   from the worker
            ├─ HistoryClient   /content/history/<language>.json
            └─ LineThread ── thread_rows.ts ── line_events, lifespan_phrase
```

- A long line is folded: the first four, the row that opens the rest, and the oldest
  (`foldPath`). `?whole=1` has everybody, and going back finds it as it was. The ranking and
  the lines of a grandparent are in "Más opciones".
- `app-how-to-read` ("Cómo leer esta página") stands under the head on a phone, open on the
  first visit (`PagesMet`, names of pages in `localStorage`), and at the top of the side on a
  desktop. Going back finds it as it was left, or the page would be another height.
  Where the page is a drawing it stands under it, and under what is said of it on the tree. Under the tour a page does not count as visited.

### The tour

- `TreeTour` (`layouts/tour/tree_tour.ts`) says whether it is offered, on, and at which step.
  Any screen under `/t/:slug` calls `start()`, or `start({ instead: true })` when that screen
  comes before the pages and is over then, as the answer to a link: the first page takes its
  entry in the history, and "back" in the tour lands there. `decline()` turns it down.
  The layout draws it (`view`) and loads it when it starts: nothing of it is in the first script.
- `domain/tour/tour_steps.ts` chooses the steps and their words from who looks, the window, the
  keeper, a guest and how much of the album there is (`albumFill`). A step names its piece, and the page marks it
  with `data-tour`; a spec looks for each of them in its page.
- `rt-tour` measures its piece in every frame, so a page that loads, a turned phone and a larger
  text need no case of their own. `placeTour` is the pure rule of where both stand.
- `?tour=1` on the first page gives the tour an entry of its own in the history: "back" leaves
  the tour and nothing else. An address that still has it with no tour on loses it.
- `TourMemory` keeps one word for each tree in `localStorage` from the moment it starts or is
  turned down, and forgets it when the device forgets the tree. A tree that is closed ends it.

- The counts beside the grandparents are always the total. The ranking only
  changes the lines below.
- The separator sits above the first legendary person of the line, and every
  row after it looks legendary.
- `line_events.ts` places what happened in the world: strictly between the
  years of two persons, at most one for every three rows, the region of the
  line first and then the world. Without the catalog the thread is whole.
- The history catalogs are our own words. Both languages have the same events:
  `history_catalogs.spec.ts`.
- Every row of an open line is in the page, also with 150 generations (about 2,000 elements):
  no windowing, so find in page and screen readers see the whole line.
- Every row leads to the page of its person. The events and the separator lead nowhere.
- `rt-running-head` names the generation at the top of the view. On every scroll it
  measures a few rows by halves, and sets a signal only when the answer changes. The
  person page has the same one with the name. While it is there, `scroll-padding-top`
  (`styles.css`) keeps what gets the focus out from under it.

### The fan (`/t/:slug/mi-gente/abanico`)

```
FanPage ─┬─ TreeStore.ancestorFan   seven generations around one centre, from the worker
         ├─ domain/fan ── fan_places, fan_colouring (tones, values, legend), fan_address
         ├─ rt-fan ── chosenPerson() ── rt-person-peek (phone), rt-person-panel (desktop)
         ├─ FanOptions   the look, the colours and how to read it, behind "Más opciones"
         └─ FanPeople ── rt-generation-list   the same places as rows, by generation
```

- The centre is in the path (`/abanico/:personId`) and is a new entry of the
  history. One route serves both addresses, so the page stays while the centre
  changes. The rest is in the query, as positions:
  `?colour=country&country=2&place=9&look=table&gen=3`. `gen` is the generation the list shows on a phone.
- "Lista" is this page with the list open (`lookIsSet`). Choosing somebody in the drawing beside it on
  a desktop leads to the address of the fan. Its last row leads to the list of the sky, which
  goes on after the seventh generation.
- A place is an Ahnentafel number: 1 the centre, 2n the father of n, 2n + 1
  the mother. Somebody who fills several places is selected in all of them.
- `kinship` is always to the viewer. The four colours are the grandparents of
  the centre, so the marker of a branch is in the panel only while the centre
  is the viewer.
- `rt-fan` knows sectors, tones and texts, never a person. Its arcs are a few
  lines of trigonometry (`fan-geometry.ts`): the kit may import Angular only.
- Completeness counts the known ones among the 14 places up to the
  great-grandparents of each ancestor, also those outside the fan.
- The outer sectors are smaller than a finger: the relatives in the panel, the
  arrow keys and the list reach the same people.

### Curious facts (`/t/:slug/datos`)

```
FactsPage ─┬─ TreeStore.feedFacts   every fact the tree can tell, from the worker
           └─ domain/facts ── fact_card (words, number, small table), fact_destination
```

- One card for each fact of the core's `feedFacts`. A kind without words does
  not compile; at run time one from a newer worker is left out.
- Records say "by the dates in the tree", ages, averages and distances say
  "about", and a tie is never called the only one.
- `number_in_words.ts` writes numbers above a million in words, rounded down
  ("more than 8 million"). The count of paths crosses as a `bigint`.
- A name or a surname leads to the search with its text in the state of the
  navigation (`entryTextState`), never in the address.
- **Whose ancestors.** To whoever has not said who they are (`whoLooks` is `watching`) Inicio
  and the feed speak of the tree: every sentence of a fact has a twin under `ofTree`
  (`fact_of_the_tree.ts`), and its spec finds one that is missing or says "tus".
- Inicio keeps its five facts (`treeFacts`) for the fact of the day, with its own words. Its
  three rows ("Datos curiosos") say one value each and lead to the page behind it.

### Cards to share

```
page ── TreeStore.cardFacts, cardLine, cardNumbers, cardOrigins, cardFan, cardSky, cardGenerations,
  │     cardTimeline, cardSurnames, cardSurname, cardAncestor
  │       └── worker: ViewerCards ── the tree without the living ── card_facts, card_line, card_numbers, card_cast
  └── domain/sharing ── fact_share_card, line_…, numbers_…, origins_…, fan_…, surnames_share_card…
        └── app-share-button ── CardSharing (the open card, in words) ── app-share-sheet
              ├── rt-share-card ── share-card-layout (pure) → share-card-painter → PNG
              ├── SharePreferences   format, link and text, on the device
              └── DeviceSharing   share sheet, download, clipboard
```

- Whatever can describe itself as a `ShareCard` can be shared: a heading, a
  figure or a drawing, and one or two lines. Image, alternative text and
  copied text are made from the same words.
- **A card speaks for its sender**, in the first person: "your grandfather" would be
  false for whoever reads it in the chat. The model is the page's; only the key of
  the sentence changes, `facts.x` to `card.facts.x`. A new sentence of a fact needs
  its twin there, and `card_voice.spec.ts` fails without it.
- **Names, years and places on a card are computed as if the living were absent**, whatever the tree's policy.
  The worker answers the questions of the cards from a copy where the living keep
  only their place in the family and their gender (`treeForCards`), so no year,
  place, distance or count on a card comes from them. A card never uses the answer
  a page shows, and its figure can be smaller than the page's. Only the timeline
  and the counts of recorded ancestors and generations take the living like the dead, because a gap or a difference
  between two cards would tell on them (the list is in `CONTRACTS.md`).
- **A card never names a living person, nor puts a word in their place.** `cardCast` and
  `nameOnCard` are the only source of names. A kinship word where a dead person has a name
  would say who is alive, so a fact that needs somebody living has no card, and a line
  says its grandparent by the branch alone. "Born on my day" and "the farthest birthplace"
  need the birth of the viewer, so they have none while the viewer lives.
- A year on a card is recorded for that very person (`recordedYearOf`), never
  estimated from the family. Without one the line speaks of generations. The
  exception is the card of an ancestor: it shows an estimate as the page does,
  with "c.", worked out from relatives who died too.
- **A drawing is data until the kit paints it** (`card_drawing.ts`): which places of the
  fan are filled, which countries are inked, how long a bar is. Words inside a
  drawing are in the alternative text and in the copied text as well.
- The share button is in a row right under the sentence that its card says, or in "Más
  opciones": Inicio has its three there (the numbers, the fact of the day, "Mi árbol en 5
  tarjetas"). With nothing to say there is no button.
- The map of a card is the file the page of the map uses, `/geo/world.json`. The cover
  asks for it when somebody presses "Mi árbol en 5 tarjetas". Without it the card
  says the same in words.
- A card does not carry the name of the tree: it can name somebody alive or be an
  address, and no rule tells for sure. The footer is a text of the catalogs.
- The open sheet closes when the version of the tree, the viewer or the screen
  changes, also when the tree is closed in another tab (`TreeLayout`).
- Nothing is uploaded or asked for. The share sheet of the device gets the image and,
  where it takes both, a short text. The sender can leave the text out. The file name
  is the same for every card.
- **The address is only ever in the text**, on its last line and when the sender turns
  it on: the cover of the tree, `/t/<slug>`, without a person, a query or a
  fragment (`coverAddress`). Never in the `url` field, which makes some apps drop the
  image. A card goes to anybody and lets nobody in; the link that does is of the family
  (`entryLinkAddress`), and only `InviteSheet` puts it in a text.
- `SharePreferences` keeps the format and both switches in `localStorage`, for every
  tree: nothing in it says which trees this device has seen.
- Colours come from the tokens, read on a light element of the page. A card has two
  families of its own (`--family-card-serif`, `--family-card-sans`): the faces of the
  atlas, whatever the app is set in, until its sizes are fitted again. They are loaded
  before the first stroke. After 3 seconds without them the sheet says that there is no
  image, and the text can still be copied.

### Where it ends (`/t/:slug/tiempo/donde-se-corta`)

```
LineEndsPage ─┬─ TreeStore.lineEnds       counts for each grandparent and generation
              ├─ KnownGenerationsChart    rt-share-bars and the same numbers as a table
              └─ LineEndsSection (2) ── LineEndsPart (one per page) ── TreeStore.lineEndsPage
```

- A tree can have thousands of ends. The worker works them out once for each
  viewer (`LineEndLists`) and answers 50 persons at a time.
- The query holds positions: `?grandparent=2&ends=3&half=2`, where `ends` and
  `half` say how many pages are open; without them the five nearest are shown. Going back from a person finds the row.
- "Known" counts places, not persons: somebody reached by two paths fills two,
  as in the fact of the feed.
- The row says whether a person is documented, without documents, uncounted or
  legendary. About a living one it only says that they are alive.

### Surnames (`/t/:slug/apellidos`)

```
SurnamesPage ─┬─ SurnameOrderSection ─────── TreeStore.surnameOrder        "my eight surnames"
              ├─ SurnameThreadsSection ───── TreeStore.surnameThreads      the viewer's and four more
              ├─ SurnameRankingSection ───── SurnameRankingPart (one per page) ── surnameRanking
              │                               └─ SurnameCarriersPanel ─────────── surnameCarriers
              └─ SurnameGenerationsSection ─ TreeStore.surnameGenerations  rt-share-bars and a table
```

- One component for the four tabs: `mode` comes from the route and says which section is drawn.
- On a desktop the chosen surname stands beside the list: `SurnameSide` for one of your own, by
  its place in the list, and `SurnameCarriersPanel` for the most common ones. A phone leads to
  the person, or opens the panel under its row.
- The core counts; `domain/surnames` turns its answers into what the page says.
  **Core answers about surnames carry years and countries of the living** when the
  snapshot has them: the web layer takes every year from `deceasedYear`, which
  also says whether it is a guess or a death, and the centuries and the country of
  a surname from its dead carriers (`originsOfASurname`).
- A gap says which one it is: nobody recorded the person, nobody recorded the
  surname, or they are living and the server hides it (`MissingSurname`).
- A thread says the year of its farthest _dated_ person, and says so when others
  without a year come after.
- The worker answers 25 surnames, or 25 carriers, at a time. The text of the
  most common surname is a whole field, so a search that finds nothing tries
  again without its last word, and the page says what it looked for.
- Numbers are in the query, each on its tab: `?count=16`, `?pages=2&people=2`, `?look=table`. **What is
  typed and which surname is open are not**: `SurnamesEntry` puts both in the one
  text that `EntryText` keeps in `history.state`, which closing the tree voids.
  The page reads it again on every navigation but its own.
- Surnames become a blur in the first generation with at least 20 ancestors with
  a surname where 8 in 10 of them carry one that nobody else of that generation
  has (`surname_blur.ts`). Without one, the page names the closest. The chart and
  its table stop a little after it, at 12 to 30 generations, until all are asked for.

### The star chart (`/t/:slug/mi-gente/cielo`)

```
SkyPage ─┬─ rt-star-chart ───── TreeStore.sky       positions, lines and marks of every star
         ├─ chosenPerson() ──── TreeStore.skyStar   who the selected star is, asked one at a time
         └─ SkyTable ── ConstellationPanel ── ConstellationPart (one per page) ── skyPersons
```

- **Everybody once.** `spanningTree` walks from the viewer up, generation by generation and
  the father first, so each ancestor hangs from the child on the shortest path to them. Its
  generation is the one of that path: the numbers of the cover count the longest one, and
  the page says which it means.
- `skyLayout` gives each branch room by what hangs from it, to the power of 0.6, or the
  largest one would leave no room for the rest. `skyRadii` gives the first six generations
  the same room and each one after that less, so the deepest is always inside the rim.
  The same tree and viewer give the same bytes.
- The worker lays the sky out once for each viewer (`ViewerSky`) and sends typed arrays,
  without names. Who a star is, and the persons of a constellation, 25 at a time, are
  questions of their own.
- `rt-star-chart` draws the stars into a canvas larger than the stage. While a finger moves
  the sky only that image moves; it is drawn again, sharp, when the finger lets go or when
  the image no longer covers the stage. There is one path for each size of star.
- A tap waits 220 ms before it chooses: the panel it opens can cover the place where the
  second tap of a double one lands.
- A `StarView` has the stars of the family of whoever it is (`near`, by id), so the relatives in the
  panel lead from star to star; one who is no star opens their page.
- What the list shows is in the query, as numbers: `?look=table&open=3&from=12&pages=2`.
  The selected star stays in the page.

### The journey (`/t/:slug/lugares/viaje`)

```
JourneyPage ─┬─ TreeStore.journey       every generation at once: how many, when, where, the news
             ├─ JourneyControls         slider, one step back or forth, the walk by itself
             ├─ rt-journey-map ──────── TreeStore.journeyStep     places and lines of one step
             │    JourneyMarks          the step as marks, their legend and what they leave out
             ├─ rt-place-panel          beside the map on a desktop, under it on a phone
             │    ├─ JourneyStory       the step in words, a live region
             │    ├─ JourneyCountries   the countries of the step, largest first
             │    └─ JourneyPeople ──── TreeStore.journeyPersons  25 at a time, for the open country
             ├─ JourneyRiver            rt-generation-river: a column for each generation
             ├─ JourneyOptions          behind "Más opciones"
             └─ JourneyTable            the same rows as a table
```

- **Everybody once**, in the generation of the shortest path, with the `spanningTree` of the
  star chart. The rules are in `CONTRACTS.md`.
- `ViewerJourney` reads the birthplace of each ancestor once (`birthplaceOf`), and keeps the
  table of the whole journey and the one of the last filter. A step
  reads them and adds up only its own places: `viewer_journey.spec.ts` has a budget for each.
- `birth_point.ts` is the only reader of coordinates here, and it asks `certainCountry` first,
  so the counts, the colours and the map refuse the same places.
- `map_projection.ts` puts a point on the plane of `/geo/world.json`. Its spec compares it
  with the points that the script of the map wrote there.
- `rt-journey-map` cannot be moved by hand: it glides to the places of the step, or jumps
  under `prefers-reduced-motion`. `rt-generation-river` draws only the columns near the view.
- Under the map, "Tus bisabuelos, hacia 1900" and "De España a México: 3 veces" (`moves` of the
  step): every pair of countries counts, also those without a point, which no line can show.
- A country keeps its colour in every filter: it comes from its place among the countries of
  the whole journey (`journey_colours.ts`).
- The query has numbers, modes and codes: `?step=14&river=size&grandparent=2&follow=ES&from=9`.
  How many pages of persons are open stays in the page.

### The family tree (`/t/:slug/mi-gente/arbol`)

```
FamilyTreePage ─┬─ rt-family-tree ───── TreeStore.familyTree   who stands in each place
                ├─ GrowingTree ──────── .familyTreeBranches    what opens while one moves
                ├─ chosenPerson ─────── TreeStore.person       rt-person-peek, rt-person-panel
                ├─ FamilyTreeOptions                           what is behind "Más opciones"
                ├─ FamilyTreeTable                             the same places, in rows
                ├─ OtherParentsSheet ── TreeStore.person       parents of another record
                └─ FamilyTreeWindows                           how each drawing was left
```

- **The worker picks the places, the page draws them.** `familyTree` walks from the focus
  up, 3 to 12 generations and along each line that is followed, and never looks at the
  rest: a tree of 75,000 costs what one of 100 does. Twelve complete generations are 8,191
  persons, so the first drawing goes no deeper; the rest opens as one moves. How many
  generations are known above each person is one pass over the tree, once for each worker
  (`generationsAbove`).
- A place is its Ahnentafel number in base 16, exact at any depth. `AncestorHomes` walks up
  from the focus by generations, only as far as somebody asks, and says which place of each
  person is the full one. The worker keeps it for the last focus.
- **The page joins what grew with the first drawing** (`grownTree`): `TreeGrowth` has the
  families that opened, by the place of the child, and when each place was last near the
  view. `foldedGrowth` decides what goes. All of it is pure (`domain/family_tree/tree_growth.ts`);
  `GrowingTree` asks the worker and waits until the chart is at rest.
- **The layout does not know the zoom.** `treeLayout` is a tidy tree without recursion, in
  "rooms": one is what a card near the focus has across, and the zoom is how many pixels that
  is. Branches come as close as their nearest cards allow at each height. The room of a card
  in a generation is that of the one below, or four rooms shared by all of it if that is less.
  Rows are as high as their cards at any zoom, worked out from the text, which nothing
  measures. It is worked out once for each drawing.
- **What grows changes the size of nobody in the first drawing.** All that grew has cards of
  one size, that of the last generation, and smaller by steps of a quarter when they would push
  the grandparents apart. The zoom takes such a step back for whoever stays in place, so among
  what grew nothing seems to change; between it and the first drawing the lines get longer.
- **`treeSight` says what has to be on the page** for a zoom and a part of the drawing: cards
  for whoever has at least 40 px, up to 240 faces, and everybody else as points of a few
  paths, with all lines in three. So the number of elements depends on the stage and not on
  the family. `TreeSlots` gives the element of a card that leaves to one that comes. The
  portrait is made anew each time, or it would show the face of the one before.
- **A face stands at the top of its box and its words under it.** The box is as tall as the
  zoom needs (`family-tree-sizes.ts`), so nothing is measured. Lines meet at `faceMiddle`: a
  couple is joined there whatever the size of each face, and everything a line passes behind
  (a face, a ring, a name) has the paper of the plate.
- **Who is missed has a place only in the nearest family**: the parents and grandparents of the
  viewer (`TreeMark.missing`) are dashed rings with words, two of them for a pair that is
  missing whole. Everywhere else a gap is a short dashed line and takes no room.
- **The person in the middle is the person who was chosen**, unless it is the viewer.
  `chosenPerson` (`layouts/people`) says the same of them to the peek and to the panel, and
  every drawing can use it. `?look=table` is a mode of the page on a phone and the tab "Lista
  de todos" of the panel on a desktop: the drawing stays mounted in both.
- **One set of actions in three places.** `rt-family-tree` has `zoomIn`, `zoomOut`,
  `showWhole`, `showFocus` and `openHigher` as methods. `rt-stage-controls` shows them as pills
  on a desktop and round over the whole screen; on a phone the page has them behind "Más
  opciones".
- **`openingFrame` and `frameOfLine` compose the view that nobody has moved** (`family-tree-frame.ts`):
  the most generations that are whole on the free part of the stage while the nearest family has
  its names (`nameFrom`, 52 px for a room), and then the largest zoom for them. Where the
  grandparents do not fit with names it is the parents, and then the focus alone (`focusFrom`,
  42 px). A line that is followed is framed with names instead. Both are worked out again when
  the stage changes.
- **The rows of the nearest family have sizes of their own** (`RowSizes`): wider (`apart`), as low
  as a given name under a face allows, and with a whole name only once the zoom gives it the
  height (`fullFrom`). `personSize` is the one answer to what a person of a row is at a zoom.
- **Growth holds one person in place by their foot**: whoever stands nearest to the middle, and
  the same one at each step until somebody moves the drawing.
- While a finger moves the drawing only one `transform` changes, until it has gone half a
  stage. Measured with 35,000 persons and 280 generations on a processor four times slower:
  85 to 131 ms to open the default six (the first time 253); at the ceiling, 4,631 rows, a
  step of a pan 5 in the middle and 9 at the 95th percentile, one of a pinch 7 and 20; a step
  of growth 85 in the middle and up to 150; one that also folds a third of the drawing 217 to
  322, over several turns of which the longest takes 57 to 75; 17 MB of heap against 12 at the opening, and 234
  elements at most in the chart.
- The century beside a generation reads what `treeSight` left (`personsInView`): with 4,094
  persons in view, 0.3 ms on a fast processor for each step of a pan.
- The marks of the drawing (`PersonMark`, `EdgeMark`) work out names, years and labels when a
  card asks for them. The table shows 300 rows at a time.
- **Following a line** opens the place nine generations above the edge along the longest line
  (`climb`), in the address too, where it replaces the step before: a hundred generations are
  one place and not ten.
- More or fewer generations leave whoever was in the middle of the stage where they were. If
  they are no longer drawn, it is the last one below them who is.
- Another focus is a new entry of the history; generations, branches and the table replace
  the one there is. `FamilyTreeWindows` keeps in memory how the last fifty drawings were
  left, so going back finds the same place.

### The timeline (`/t/:slug/tiempo/quien-vivia`)

```
TimelinePage ─┬─ TreeStore.timeline      range, periods, how many have no date
              ├─ TreeStore.aliveInYear   YearCount, YearSplit and the first page of AliveSection
              │                          AlivePart (one per page after it), AliveRows in both:
              │                          rows on a phone, rt-life-bars on a desktop
              ├─ TreeStore.lifeLine      LifeLineChart (rt-life-bars, and its table)
              └─ HistoryClient           YearJumps, EventsNear
```

- The worker works out every life once for each viewer (`TimelineLives`, over
  the core's `lifeSpans`) and answers small questions. The main thread never
  holds more than the open pages of one year.
- The year follows the finger at once. `whenFree` asks the worker one question
  at a time and then the latest year, never the ones in between, and the last
  answer stays until the next one is there.
- The query holds numbers: `?year=1650&pages=2&grandparent=3&whole=1`. Without `pages` the six
  nearest are shown. The year
  is written 300 ms after it stops moving and always replaces the entry, so
  going back leaves the page.
- Years have no 0. The slider, the axis and the periods move over `toScale`,
  where they are consecutive.
- Periods are half-centuries, centuries for a tree of more than twenty of them,
  and twice that as often as needed: never more than forty bars.
- The count of each grandparent has only whom you reach through no other one,
  and a sentence counts the rest: the numbers add up.
- A line is drawn in stretches of twelve generations (`lifeBlocks`), each on its
  own axis. A stretch ends sooner when its years would make a life too narrow to
  read. The table has everybody at once.
- A recorded "about" is an estimate here (`recordedAbout`), though the core
  calls it exact.
- `grandparentChoice` (`layouts/people`) is shared with the thread: the four
  options, and the farthest one until somebody chooses.

### The origins map (`/t/:slug/lugares/mapa`)

```
MapPage ─┬─ TreeStore.origins        every century at once: countries, moves, what has no country
         ├─ rt-world-map ──────────── WorldMapClient (/geo/world.json), OriginsMarks
         ├─ CenturyChooser           rt-year-slider over "all" and each century, and the play button
         ├─ rt-place-peek            the chosen country over the map of a phone
         ├─ rt-place-panel           beside the map on a desktop, under it on a phone
         │    ├─ TreeStore.bornInCountry  BirthsSection, BirthsPart (one per page after the first)
         │    └─ CountryRanking      every country, and MovesTable on "Países"
         └─ MapOptions               behind "Más opciones"
```

- "Países" is the same page (`look=table`): on a phone the panel alone, on a desktop the map
  with the whole list beside it.

- The worker counts all the centuries once for each viewer (`ViewerOrigins`, over
  the core's `originsByCountry` and `migrations`). The slider asks it for nothing.
- `scripts/build-world-map.mjs` writes `public/geo/world.json` from Natural Earth
  1:50m: simplified, already projected and in whole units, 181 kB as it is and
  57 kB with Brotli. The app has no projection code: moving the map is one transform.
- The file is no script on purpose. The service worker takes every script when it
  installs, and this file only once a map has been opened.
- Four classes, each ten times the one before (`country_class.ts`). A linear scale
  would shade one country and leave the others alike.
- The first view frames the largest countries until they have nine in ten births
  (`first_view.ts`); for the moves, the countries that the lines join. A century never
  moves the map: only the frame button frames the chosen one.
- `rt-world-map` tells which countries are out of sight when it stands still, and a
  sentence counts them, the country of the viewer first.
- The headline counts certain countries, as the cover does, and guesses apart.
- A country under 24 px gets a mark. One whose shape can be seen gives way to a mark
  beside it; one without a visible shape never does (`map-marks.ts`).
- The query holds numbers and codes: `?century=11&country=FR&pages=2&layer=moves`,
  `look=table` and `all=1`. It follows the rules of the timeline.

### The whole screen (`rt-stage-frame`)

- Four pages wrap their drawing in `rt-stage-frame`: the tree, the map, the fan and the star
  chart. The map of the journey has no zoom and nothing to press, so it does without.
- **Nothing is taken out of the page.** The drawing becomes `fixed` and one rule of
  `styles.css` hides the rest with `visibility`, which also covers what the page adds
  meanwhile. So there is no state to carry over, and no list of what has to be inert.
- The browser is asked for the real full screen of the whole document, because a sheet over the
  drawing has to be on the screen too. The mode does not wait for the answer. When the
  browser ends one, the mode ends.
- What stands over the foot of a drawing (`rt-person-peek`, `rt-place-peek`: `peekPlace`) tells the frame (`standing`), and
  the drawing takes what is covered from its free part, so whoever was chosen stays in sight
  above it. Below 200px of what would be left it is ignored.
- In the page of a phone the same sheet covers the foot of the window: `keepClearOfThePeek`
  scrolls the page once for each choice, and only when whoever was chosen is under the sheet or the sheet is
  not whole. Moving the drawing by hand never scrolls it.
- `rt-fan` and `rt-star-chart` share their plate (`stage-plate.ts`) and `coveredFoot`.
- **One entry of the history** (`StageEntry`): "back" leaves the mode. Every other way out
  takes the entry away, and the page is left with the address that the mode had. The router does not
  hear these steps. A page that is loaded again on that entry goes one step back by itself.
- In the mode another focus of the tree, or another centre of the fan, replaces the entry: one
  step back always leaves the mode.

### What covers the page (`rt-sheet`, `rt-dialog`, `rt-popover`)

- **A sheet and a dialog are one native modal `<dialog>`** with one directive on it,
  `rtModalCover` (`shared/ui/cover`). `showModal()` makes the page behind inert and takes
  it out of the tree that a screen reader reads; the veil is its `::backdrop`. Nothing in
  the app sets `inert` or `aria-hidden`, and no page has to step back by itself.
- The directive is the only code that moves the focus for them. It goes to the title that
  names the dialog, Tab and Option+Tab stay inside, and when it closes the focus returns
  to what had it. Safari gives a pressed button no focus: it goes to the nearest thing
  around it that takes it (`main`, in the frame of the app) or to nobody. `LastPress`
  remembers the control that was pressed last and stands in for both.
- Escape, the back gesture and a press that begins and ends on the veil ask to close.
  Whoever owns `open` answers, so the signal and the dialog never disagree. While an
  `rt-dialog` is `busy` nothing closes it: what was sent cannot be taken back, and its answer
  has to be read.
- `rt-sheet` is a sheet at every width. `rt-dialog` is the same sheet below 1024px and a
  dialog in the middle from there on, where it names its key ("Cerrar (Esc)"). Both take
  `backLabel` inside a flow. The look of both is `cover-look.ts`.
- The page does not scroll behind them (`html:has(dialog[open])` in `styles.css`), and
  what is taller than the screen scrolls inside the sheet, which leaves a strip of the
  veiled page above it.
- `rt-popover` is not modal and has no veil: the page beside it stays in reach. Its
  trigger (`rtPopoverTrigger`) opens and closes it; Escape, a press outside and the focus
  going elsewhere close it. Below 1024px it stands in the page under its trigger instead
  of hanging over it.
- Focus that goes to something **around** a popover is no way out of it: that is what a
  press inside looks like where the thing pressed takes no focus, and it comes before the
  click. What the popover holds can have the focus as a whole (`tabindex="-1"`), so Escape
  and Tab go on from there.
- The 1024px of both is the `desktop:` variant of the token file.

### A person, the search and "Who am I?"

```
PersonPage ── TreeStore.person ── PersonView ─┬─ PersonPaths ── PathThread (compact rt-thread)
                                              ├─ PersonFamily ─┬─ rt-family-figure          a phone
                                              │                └─ PersonList                a desktop
                                              └─ InviteSheet ── LivingLink          everybody, the dead too
SearchPage ─┬─ SearchAnswers ─┬─ searchAnswer ── TreeStore.search
TopSearch ──┘                 ├─ TreeStore.surnameRanking
                              └─ rt-search-results
WhoPage, WhoScreen ── WhoOrOutside ─┬─ WhoQuestion ───── PersonFinder ── PersonChooser
                                    └─ OutsideQuestion ─ PersonFinder ── PersonChooser
TreeLayout ─┬─ WhoScreen ── TreeStore.viewerQuestion ── domain/invitation   before any page
            └─ TopLine           who looks; YouPage changes it
CoverPage ─┬─ FamilyAlbumOfViewer ── domain/album ── ancestorFan             Inicio: the faces, and
           └─ CoverDoors, CoverRecords                                       what there is behind each door
FanPage ── OneSideNote                                                      a viewer the tree does not have
```

- No snapshot names the policy of the tree for the living. `tellsOfTheLiving` reads it from
  the served tree: one date, source, title, lineage or marriage of somebody living can only
  come from a tree that shows them in full. `TreeStore.withholdsLiving` is false then, and
  the person, the fan and the sky do not say that anything is hidden. A tree in full with
  nothing recorded of anybody alive looks the same as one that withholds it, and is taken
  for one.
- The family of a person has two shapes, faces on a phone and rows on a desktop, and only
  one of them is in the page (`rt-sized`). A spec is on a phone unless it says otherwise
  (`testing/desktop-window.ts`). `family_word.ts` says what each one is, to the viewer
  when they are related and to that person when not.
- `personFaces()` is the one place that makes a name, a face and a branch of a person.
- The search shows the five closest first. That all of them were asked for goes with the text
  in the entry of the history (`search_entry.ts`), so going back finds them, and the popover
  of the top line leads to them. `foundLetters` marks what was typed, as the search compares
  it. A surname among the answers comes from the ranking of the ancestors.
- `kinship_view.ts` says what a person is to the viewer; `kinship_phrase.ts`
  finds the sentence and its short form. Nobody is called a wife or a husband:
  the tree has no marriage records, so a partner "had children with" somebody,
  and one without children "appears as the partner of".
- `ViewerKinship` gives the answers of the core's `kinshipFrom`, fast enough
  for thirty rows at every letter. A spec compares both for whole trees.
- `domain/tree/person_year.ts` is the only place that takes a year from a person,
  and it has none for the living; `architecture.spec.ts` fails for any other. One rule
  looks for the names of the core's functions, another asks the compiler where each
  `LifeEvent` goes (`src/testing/life-event-rules.ts`): read its year with
  `recordedYear` or `eventYear`, and never pass it as a wider type. A new kind of
  question does not compile until `living_year.spec.ts` asks it.
- A living sibling has a name and the word "living" on the page (`sibling_row.ts`), also
  when the snapshot dates them: beside dated siblings anything else would place them.
- The links to the timeline and the map (`birth_moment.ts`) carry the recorded year of
  birth and the country code, and do not exist for the living.
  They exist only where the page opens there: a year the timeline reaches, a country
  where an ancestor of the viewer was born.
- A person has at most `EXAMPLE_PATHS` paths written out, the shortest first;
  `pathCount` is the exact number, and above a million the page says it in words.
- About a living person the page shows what the snapshot carries, never a year
  estimated from their family.
- "No sources" and "the export did not count them" are two sentences.
- What is typed in a search lives in the state of its history entry
  (`EntryText`): going back restores it, a reload or a new visit starts empty.
  Closing the tree voids it: a page can rewrite only the entry it is on, so the
  ones behind are emptied when somebody goes back to them.
  Results stay until the next ones arrive.
- The persons looked at lately are in the memory of `TreeStore` only.
- `chooseViewer` changes every question at once, and stays. `lookAs` does the
  same for a while, from the page of a person: the top line says whose eyes the
  tree is seen with and offers the way back (`lookAsYourself`), and the answer
  of the device is not touched.
- **The first visit asks.** A device that has no answer for a tree gets
  "Who am I?" before any page, whatever the address, and then the page that
  the address asks for: the question is a screen of the layout, so there is
  nothing to carry over. From the address of the question itself an answer
  leads to the cover. `viewerQuestion` (`domain/invitation`) decides from what
  the device remembers, what the address says and who is in the tree. Who of
  them is living is asked of the worker (`living`), which read the snapshot
  once: the page has no second reading of that column. Somebody without a name
  is "a living relative" or "a relative without a name" by that
  (`nameless_key.ts`), never the first for somebody who died.
  "Not now" is an answer too (`NOBODY_CHOSEN`): the tree stays as its root sees
  it, whoever that comes to be, and the device is not asked again. The question
  says so beside the button, with the name of the root or the words for a name
  that the tree hides. Closing the tree forgets the answer with the rest, so the
  next opening asks. "Cambiar" on the page about whoever looks (`YouPage`) and
  `/quien-soy` stay the way back to the question, for whoever keeps the tree; a guest
  is asked in "Coming in by a link".
- **An answer stands while the tree has its person** (`standingAnswer`).
  Somebody who left the tree is not seen as its root in silence: the device is
  asked again, and the id is deleted once the server has confirmed a tree
  without them. A saved copy alone deletes nothing.
- The answer is kept in `localStorage`. Where that is blocked `ViewerStorage`
  keeps it in memory, so it lasts until the page is loaded again. A tab that
  still asks takes the answer given in another tab (the `storage` event); a
  tab that has a viewer keeps its own.
- `WhoQuestion` is the question itself, for the page and for the first visit:
  the closest family, the search, and "I am not in the tree" for whoever it
  does not have (see below). **Until somebody
  answers nothing speaks as the root**: a row is a person and their years,
  without "tú" or "tu padre", also among the persons found by a name, none is
  marked, and the heading says whose closest family it is. After an answer the
  rows say what each one is to the viewer, as everywhere else.
- **An invitation never chooses for anybody.** `?you=<id>` makes the layout ask
  "Are you …?" first, also on a device that has a viewer, and only "It's me"
  changes it. "I'm somebody else" takes the key out of the address: a device
  without an answer gets the plain question, one with a viewer goes on as it
  was. It asks about the living whom the served tree has: an id from elsewhere,
  or of somebody who died, gets the plain question and says nothing about
  itself. A living person whose name the tree hides is asked about as "a living
  relative", the words of the top line. The key survives the passphrase
  because unlocking is no navigation. While a saved copy waits for the server
  the key stays: its person may only be in the newer tree.
- **Inviting names nobody** (`layouts/inviting/invite_sheet.ts`): the same sheet on every
  page of a person and in "Tú y este árbol", see "Inviting" below.
- **A link of before for a descendant** still says of whom, through whom and how far below.
  Opening the link asks "Are you a child of …?" (`descendant_words.ts`: never
  "son" or "daughter"), about the dead as about the living, and shows what the
  link says of the way up ("According to the link, he is your mother's
  father"), because "It's me" answers that too. Only "It's me" changes the
  viewer; on a link without a line it leads to `LineQuestion` first.
- `WayBack` goes back inside the app, or to the cover for somebody who opened
  a link. `ScrollReturn` waits for the content of a page before it restores
  the scroll, and its patience only runs out while nothing is loading. A page that came
  back shorter is scrolled to its foot.

### A viewer the tree does not have (`domain/tree/descendant_*`, `device_only_person.ts`)

A cousin, an aunt or an uncle is often not in the tree, and their mother or
their grandfather is. "I am not in the tree" (`OutsideQuestion`, in the place of
"Who am I?" through `WhoOrOutside`) asks for that person, with the same closest
family and search. No name is asked and nothing is typed but the search.

- **Nothing is guessed.** `LineQuestion` then asks what that person is to
  whoever asks, as one list of whole ways up (`linesTo`): "She is my mother",
  "He is my grandfather: my mother's father", "… my great-grandfather: the
  father of my mother's mother". Seven answers for a person whose gender the
  tree knows, fourteen otherwise, which is how a person without a gender is
  said to be a mother or a father. One press says every relative in between.
  When the tree has somebody beside that person (a co-parent or a partner), a
  second step asks whether the viewer descends from them too, or only from the
  one chosen. Four presses at most, from "I am not in the tree" to the cover.
- **Who they are.** A `DescendantViewer` is a person of the tree, the `line` up
  to them (one to three steps, each `mother` or `father`, the nearest first)
  and a `partnerId` or `null`. The viewer is "you" (`DEVICE_VIEWER_ID`), and
  with two or three steps there are one or two relatives in between
  (`relativeBetweenId`). The last of the chain hangs from the person by the
  last step of the line and from the partner by the other role, so a child of
  two persons of the tree has both sides of it.
- **Ids that no tree has.** Theirs begin with a space. An export document is
  read without the spaces around an id, and a pack with such an id is refused
  (`imported_person_id.ts` in the API: `E_INVALID_TREE_PACK`). A tree stored
  before that check could still serve one: `takesOutsiders` is then false, "I
  am not in the tree" is replaced by a sentence that says so, the invitation
  for a descendant is not offered, and a remembered descendant is asked again.
- **Where they live.** In the memory of the worker and of the tab. The device
  keeps the answer in the place of the viewer (`remembered_viewer.ts`:
  `monkiroots:viewer:<slug>`, as ` descendant:` and a JSON list of the letters
  of the line, the person and the partner), so every rule of the viewer holds
  for it without a second path: forgotten by a lock, kept across reloads and
  new versions, asked again when a new version no longer has the person or the
  partner (`standingAnswer`), kept in memory where the storage is blocked, and
  taken from another tab by a tab that still asks. What a copy of the app from
  before the line kept (a distance and no way up) is asked again, not
  completed. The snapshot, IndexedDB and the server never see any of it.
- **How the worker sees it.** Every question carries `viewerDescends` beside
  `viewerId` (since `TREE_WORKER_PROTOCOL` 18), and the reader of the worker refuses
  one without a whole line. `treeSeenByDescendant` copies the arrays of the
  graph with room for one to three more rows, after everybody, and keeps what
  was worked out for each person: nothing of the tree is indexed again. The
  engine keeps the last such tree (`#seenBy`), so the cost is paid when the
  viewer changes. `device_only_viewer.spec.ts` holds the switch under a tenth
  of indexing a tree of 100,000 persons (some 10 ms against 600 ms on a laptop).
- **They are no records.** `TreeGraph.recordedPersons` is how many rows the
  tree itself has, and `isRecorded` tells them from the rows of a device. A walk
  goes through a row of the device and never lists, counts, names or dates it:
  known ancestors, "N of M", stars, generations filled, parents known, the
  timeline's undated, the map's unknown country, surnames, the journey, line
  ends and the cover count the persons of the tree only, and a relative in
  between is neither a known ancestor nor one whose data is missing. Their
  generation is still a generation, so the persons of the tree keep their true
  distance from the viewer.
- **A place outside the tree is no gap.** The parent that a row of the device
  does not have (the other parent of "you", the other side of a relative in
  between) is nobody the tree could know. `isPlaceOutside` (shared) says so for
  a way up, the family tree has the place kind `outside` (an empty ring that
  says "not in the tree" when it is a parent or a grandparent of the viewer, else nothing; no
  row in its table, no "nobody knows who the mother of … was"), and the
  surnames page has `missing: 'outside'` and calls its gaps an invitation only
  when one of them is a gap of a person of the tree (`hasGapsToFill`).
- **The oracle.** `device_only_relatives_are_no_ancestors.spec.ts` asks every
  kind of question as a child, a grandchild and a great-grandchild of a person,
  with and without a partner, and compares with the same tree plus a recorded
  child without data (`withRecordedChild`): one step below, every answer is
  that child's less what a record adds; further below, the totals are the
  child's and the series move by a generation. `every-answer.ts` is a record
  of all kinds of question, so a new kind does not compile until it is asked.
- **What the pages say.** `name_placeholder.ts` gives "Tú" and "A relative who
  is not in the tree" in the place of a name, never "a living relative", and
  `said_to_live.ts` keeps the word "living" from a relative nobody recorded.
  The worker gives no page, no card and no drawing around a relative in between
  (`inTheTree`, `notInBetween`: the error of somebody the tree never had), no
  page offers to open one or to start a tree or a fan from one, and the closest
  family and the search list persons of the tree only. The words for a side
  ("your mother's father", paternal and maternal lines, the order of the
  surnames) are the recorded ones, because the viewer said every step.
- **The album of Inicio.** `familyAlbum` (`domain/album`) puts the fan of whoever looks into
  places: the viewer, two parents, four grandparents, and for a viewer the tree does not
  have the couple it does know, further up (`beyond`). A place without a person is drawn
  dashed and is no link. `layouts/album` gives it names, portraits (`PortraitStore`) and
  addresses; a living person that the policy hides has no name in the snapshot, so the
  album has none to show. `rt-album` is a list in the order it is read, top row first, and
  each face says its relation to a screen reader; its lines are decoration.
- **What the tree does not have.** The top line and the page about whoever
  looks say "A grandchild of …" (`viewer_words.ts`), and `OneSideNote` says once under the fan
  what the tree holds: "This tree only has the family of X" or "of X and Y",
  "the rest of your family is not here". Inicio says it in the place of its lead, with the
  side that is missing: "Your other side, your mum's, is not here". A child of two persons of the tree
  has both sides and gets no note.
- **The guard.** `device_only_viewer_everywhere.spec.ts` walks every page as a
  child, a grandchild and a great-grandchild, of one person and of two, in both
  languages, and below a person whose parents nobody recorded. It fails on an
  error, a question the worker refuses, a missing translation, or anything of
  the device in the page or its address (`leftOfTheDevice` reads the text as
  an address, a markup or a JSON text wrote it, from the values themselves).
  It marks the words for "you" and for a relative in between in the catalogs it
  loads, takes every sentence of the page with a mark, and fails on one that is
  not in its list of what may be said of them, by shape; a sentence of the list
  that no page says any more fails too. `device_only_people_on_cards.spec.ts`
  dumps every share card: one step below, each is word for word the card of a
  recorded child; further below, the cards about all the ancestors are the
  child's; and none names "you", a relative in between or an id of the device.

### Coming in by a link (`layouts/entry`)

`/t/:slug/invitacion` is a route of its own beside the tree (`EntryLayout`), in the frame
of a first visit and with none of the pages. `TreeGate.screen` says whether the tree is
open here, and the layout shows one of: the welcome, a link that opens nothing, "open your
link again", the questions, or `TreeTrouble`, which `TreeLayout` shares.

```
EntryLayout ─┬─ WelcomeScreen ─ LinkEntry.enter      only from its button
             ├─ *.question.ts ─ EntryVisit ─ TreeStore.choose… + VisitorAnswers.say
             └─ ResultScreen  ─ EntryVisit.enterTree
```

- **One question is one entry of the history**, `?step=` (`domain/entry/entry_step.ts`), so
  the back gesture goes one question back. The address says which question and never an
  answer. `entryStep` shows the first question that was not answered whenever an address
  asks for one that lost what it needs, as after a reload.
- **What was typed and chosen lives in `EntryVisit`**, provided by the layout, and nowhere
  else: no storage, no address, no `history.state` (which has only how many questions are
  behind, `entryDepth`). It leaves the page once, in the answer that is sent, and is
  emptied when the tree is closed. An answer without a connection waits on the device
  (`WaitingAnswers`, below).
- **The link** is never read by a screen. Coming in takes it out of the address before it
  is sent (`LinkEntry`), and every question writes its address anew without a fragment.
- **A press on a suggestion does not answer**: `confirm` asks first. `asks` and
  `parentOrGrandparent` go to `kinship`, `through` and `partner`, which are also the
  questions about somebody chosen in "No me encuentro".
- **Going into the tree** goes back to the first entry of the visit and replaces it: the
  back button does not walk through the questions again.
- **Who is not asked**: whoever keeps the tree, and a guest whose device has an answer.
  They go on to the tree, and the link they opened is not used. `?step=side` asks again:
  "Corregir" in "Tú y este árbol" and `/quien-soy` lead a guest there.
- **A guest never sees the door or the question of whoever keeps the tree.** `CameByLink`
  is a yes on the device for each tree that was entered by a link (`monkiroots:by-link:<slug>`,
  with no link and no name): the gate writes it when the server says that the tree is open
  and not kept here, a lock leaves it, and the passphrase or a tree that is gone deletes it. `TreeGate.isGuest` is
  what the server says or, while it has not answered or cannot be asked, that yes;
  `wasGuest` is the yes over a closed tree. `TreeLayout` leads both here (`comesByLink`) and
  shows no question before it knows whose it is. "Yo cuido este árbol" is the way out for a
  keeper on such a device (`showDoor`, for that visit).
- **An old link** (`?you=`, `?ancestor=`) asks a guest nothing of its own: who never answered
  is led to these questions, and who did sees the tree as they said.
- **A tree that does not open** after "Entrar", as when a part of the app does not load,
  leaves them on the result with their answer (`EntryVisit.notOpened`).
- **The tour** is offered on `ResultScreen` while nobody answered about it on the device
  (`TreeTour.isNew`). It starts, or is turned down, only once `EntryVisit.enterTree` says that
  they are inside: a tree that did not open remembers nothing.
- **The summary has 30 seconds** (`TreeAccessClient.lookUp`), its body included, and then counts
  as no connection: the first question waits for it.

### The first visit, under its screens (`domain/visitor`, `core/visitor`)

Somebody who comes in by a personal link is asked who they are. This section is the
logic; its screens are in "Coming in by a link", above. Where a screen needs a label, a
type has a `kind` to choose it by.

```
address #secret ─ KeptLink (read at the app's start) ─ LinkEntry ─ TreeGate.entered ─ TreeStore
typed name ─ TreeStore.sides / whoMayBe / parentsMayBe ─ worker ─ VisitorFamily (built once)
ending ─ visitorAnswer ─ VisitorAnswers ─ PUT /visitor      drawnFrom ─ TreeStore.choose…
```

**Three questions to the worker** (`TREE_WORKER_PROTOCOL` 20). All three are about the
tree as it is served and its root, whoever the viewer is: nobody of a device is ever in
an answer (`first_visit_queries.spec.ts`).

| `TreeStore`           | Kind           | Asks                              | Answers                                                     |
| --------------------- | -------------- | --------------------------------- | ----------------------------------------------------------- |
| `sides()`             | `sides`        | nothing                           | `TreeSides`: `paternal` and `maternal`                      |
| `whoMayBe(typed)`     | `whoMayBe`     | `name`, `side`, `limit`, `page`   | `WhoMayBe`: `candidates`, `total`, `page`, `livingAreNamed` |
| `parentsMayBe(typed)` | `parentsMayBe` | the same, `thisYear` and `except` | `ParentsMayBe`: `suggestions`, `total`, `page`              |

`typed` is `() => { name, side, page? } | undefined`, and for `parentsMayBe` also
`except?`. Both stay idle without a name. The store sends no more of the name than the
worker reads (`typedNameRead`: 400 letters, of which 12 words count), asks for pages of
eight (`NAMES_OFFERED`) and adds the year from `CLOCK`.

- **Pages, for "show more".** An answer is one page, the likeliest first, with `page`
  (from 0) and `total` over all pages: there is more while
  `(page + 1) * NAMES_OFFERED < total`. A screen keeps the pages it has and asks for
  the next one with `page: page + 1`; a new name or side starts again at 0. A page
  costs the same whatever its number (`page_in_order.ts` selects it without sorting
  the rest), and the worker reads pages 0 to `LAST_PAGE_ASKED` (999,999): `total` is
  never above the persons of a tree, so with one person a page that is still more
  than any tree this app can load; a page past the end is empty, with its `total`.
- **The two sides** (`tree_sides.ts`). Each `TreeSide` has the `parent` of the root, the
  `grandfather` and the `grandmother` (any may be `null`) and a `title`:
  `{ kind: 'surname', surname }` for "Los {surname}", `{ kind: 'names', names }` when
  both sides share the surname or this one has none (the given names of the couple,
  else of the parent), or `{ kind: 'unknown' }`. A person is on a side
  (`side_members.ts`) as an ancestor through that parent, or as a child or a partner
  of one; an ancestor stays on their own side, so the father is not of the mother's
  family for having a child with her. `both` and `unknown` mark nobody.
- **"Is this you?"** (`name_candidates.ts`, `name_closeness.ts`). Only the living whom
  the tree names. A name fits when every typed given name and the first surname are
  the record's, whatever the case, accents, order, particles and spaces; the second
  surname may be missing on either hand, and a typed one that the record lacks must be
  the first surname of that parent. One given name of two, or a nickname, fits nobody.
  An ending "de <surname>" is a word of the name like any other ("de la Morplington"
  as a surname, "de Jesús" as a given name) unless the tree supports a married name
  (`married_name.ts`, `married_reading.ts`): a living woman with a surname on her record,
  whom the words before one of the "de" are by name and surname (`confirmed_name.ts`: a
  word that is merely forgiven is no evidence), recorded beside a man whose surnames,
  one or both, the words after it may be (`surnames_of.ts`). Every "de" is tried, so
  "de Montes de Oca" is read whole. Only she is also found by the reading without the
  ending. "Viuda de" and "vda. de" say themselves whose surname follows: they and what
  comes after are never part of a name, whatever the tree has (`widow_name.ts`). Each `NameCandidate` has `person`, `onSide`, `father`,
  `mother`, `partners`, `namesakes` and `toldApartBy`: `'parents'`, `'partner'` or
  `null` for what tells it from its namesakes, never a year. Both are said of the
  whole answer and not of the pages so far, so no later page takes back what an
  earlier one said. The order: the chosen side first, then the nearest name, then the
  order of the tree; the side hides nobody. Under a policy that hides the names of the living the answer is empty with
  `livingAreNamed: false`.
- **"Are you a child of these two?"** (`parent_suggestions.ts`, `name_readings.ts`), for
  somebody the tree does not have. Every split of the typed words into given names, a
  first and a second surname is tried against the first surnames of the tree, and each
  reading that finds somebody is kept. What is possible is wide; what is likely is the
  order.
  - _Kinds._ A `couple` (the man's first surname is the typed first, the woman's the
    typed second); a `father` or a `mother` alone where a reading finds no couple, or
    a `parent` when the tree does not say whether they are a man or a woman;
    `grandparents` through the father, for every man of the first surname who could
    be a grandfather with each woman beside him who could be a grandmother, beside
    the parents and not instead of them (a man with nobody beside him only when no
    man of the surname could be the father). The words of the name are read the same
    way wherever they stand: "de la Morplington" finds its father after two given
    names as after one, and "María de Lourdes Wexby Tolland" the couple.
  - _Never offered._ `except` (pass the id of whoever was just chosen in "Is this
    you?"), also not as the other parent of a suggestion; and somebody who cannot have
    an adult child today (`adult_descendant_span.ts`: born less than 12 + 18 years ago,
    twice 12 for a grandparent, or dead before 12; without a year they stay possible).
  - _Always offered._ Two parents whom both surnames of the whole typed name find
    together, whatever else the name may be: "Carla de la Vorn de la Vorn" is the
    married name of a woman of the tree and the name of her daughter.
  - _The family somebody made_ (`own_family.ts`). However the name was read, and only
    by a part of it or alone: a living person whose name and surname the typed ones are
    (`confirmed_name.ts`), or a woman whose married name they may be
    (`married_reading.ts`), and the partners, children and grandchildren of each, are
    not offered. With such a wife no first surname is read inside the ending, so the
    father and the brothers of her husband are not found either; her own parents are
    found by the words before it. Nobody is left out for the ending alone. A namesake
    loses no real parent by it, because a child carries the father's first surname and
    then the mother's. So of these relatives stay whoever has all that was typed for a
    surname, or begins with it (the father of Ana Thorn, daughter of an Ana Thorn; the
    son of an Anselm Thorn, for a grandson called like him), and a partner with whom a
    child would carry both typed surnames, also where a record has two surnames as one.
    "Ana Thorn Wexby", daughter of Ana Wexby, is not her mother's name at all: the
    surnames count in their order. The living who share a name are judged once
    (`namesakes.ts`): the families they made are kept as numbers side by side, with
    each kind of relative (first surname, partner or not, father or mother) once.
  - _Order._ The kind (couple, one parent, grandparents); the living first; how near
    their generation is to that of the root's parents, or grandparents for
    `grandparents`; the chosen side; born most recently. The side sits below what the
    tree knows and above the year: it is what the visitor said, often a guess, so it
    never puts a couple of another century above a living one.
  - _One press or a question._ Exactly one of three fields is set: `viewer`, a
    `DescendantViewer` ready for `TreeStore.chooseDescendantOf`, when one press
    finishes; or `asks`, a `DescendantInvitation` without a line, for the question
    that already exists (`{ kind: 'invitedDescendant', of: asks }`), when the surname
    cannot tell the rest: whether the visitor descends from the partner too, which
    child of the grandparents is the parent, and whether somebody of unknown gender
    is the father or the mother (`parent`, or a couple with such a member), and whether
    a parent alone is one at all when another reading of the name explains more of its
    words (`weighed_readings.ts`: a surname that nobody of the tree has, or a surname of
    the tree taken for a given name, is not explained). It is a question too, and never
    one press, for whoever may be the visitor or of the family they made (here it is
    enough that nothing in the tree speaks against the name, `name_closeness.ts`), and
    for everybody else beside a couple of these; for a parent alone found only by a
    surname that stands where that of a husband would, after "de" and at least two
    words ("Carla Wexby de Thorn", "Ana Lucía de Thorn"), whether the tree knows of a
    marriage or not; and, beside a couple of the whole name, for whoever else a
    married name finds. Or
    `parentOrGrandparent`, for a `father` or a `mother` with nobody beside them who is
    of the generation of the root's grandparents or older and could have a grown
    grandchild: "your father or your grandfather?". Its `parent` is the viewer for the
    first answer, its `grandparent` the invitation for the second, to ask as `asks`
    is. So `asks` may come with a `father` or a `mother` who has nobody in `beside`.
    `said` is the hint for that screen, `beside` and `children` tell namesakes
    apart.
  - _The principle, checked_ (`generated_families.spec.ts`). Thousands of families made
    from a seed: an absent child finds a parent, two parents of the whole name are
    offered together, and nobody of the family a recorded visitor made is a whole
    answer. The exceptions have a name and an exact count in the spec, so a change of
    the rules that adds one fails. So do the real parents who come in one press, those
    who come with a question, and the wrong ones in one press, by who they are.
- **Who could have a living child** (`living_descendant_span.ts`, with "today" passed
  in): the living; the dead born late enough that a child of theirs could still be
  alive (a child by 50 for a woman and 70 for a man, a life of 120 years: born from
  1856 and 1836 on in 2026), one more generation of 70 years for a grandparent; without
  a year, up to three generations above the root, four for a grandparent. Nobody from
  before the legend cutoff, nobody when the tree serves a reserved id, and no place in
  the family without a record of its own.
- **What is sent and what is drawn** (`visitor_ending.ts`, `visitor_said.ts`). A
  `VisitorEnding` is `person`, `descendant` (with its viewer), `other` (a person or
  none, and a note) or `nobody`. `visitorAnswer({ name, side, ending, descends? })` is
  the wire `VisitorAnswer`. Nobody of a device is ever in it: "you" goes as the way up
  it stands for (`descends`, from `TreeStore.descendantViewer`), or as another relation
  about nobody; a relative in between or a partner of the device is left out. It has
  the name and the note as the server would keep them, by its own rule (`plainText` of
  the shared package: nothing that nobody sees, single spaces), cut where the server
  stops; a text with nothing to see in it is `null`. `drawnFrom` says whom to draw
  from: the person, the descendant, or `beside` somebody for the last two (next point).
- **Beside a person, without being them.** After "Otro parentesco" the tree is drawn from
  the person they chose. The first rule drew it from the root, because being close to
  somebody is not being them. That is still true, but it is a rule about whom the app speaks
  to, not about whose family it shows: a godchild came to see the family of their godfather.
  The owner tried it and asked for what the design had said, so the two are apart now:
  - `TreeStore.chooseBeside(personId)` keeps ` beside:["id"]` in the place of the viewer, and
    `[null]` for "No conozco a nadie". `viewerFrom` gives that person while the tree has them
    and knows a parent of theirs, else the root, on every load: a later import can take the
    person away or bring them back, and nobody is asked again.
  - Who has parents is what the worker says, with who is alive (`living`): the page never
    reads the columns of a snapshot, whose meaning depends on its format.
  - Only a guest is beside somebody. When the server says that this browser keeps the tree,
    `TreeGate` drops that answer (`forgetBeside`) and the device is asked like any other.
  - `whoLooks` is `watching`, as for anybody who only looks: no greeting, no "Tú eres".
    `TreeStore.you` is nobody, and `speaksOfTheTree` is true.
  - Then `TreeLayout` turns the `Voice` of the app: `SinglePassTranspiler` says a text with
    its twin under `ofTree`, wherever the catalogs have one ("Es abuelo paterno de la persona
    al pie del árbol"), cards included. No page asks for it. A new text that speaks to its
    reader needs a twin: `speaks_of_the_tree.spec.ts` walks the pages.
  - A guest who had answered so before was kept as "not now". `EarlierAnswer` takes the person
    from the answer that waits on the device, or from `GET /visitor`, once.
- **Built once.** `VisitorFamily` reads the names of the living, the sides and the
  first surnames of the possible parents the first time one of the questions is asked,
  and the engine keeps it for the tree and its cutoff. `first_visit_budget.spec.ts`
  holds the budget of a keystroke on 100,000 persons of whom 20,000 are alive, also
  where everybody alive shares its two surnames.

**Services** (`core/visitor`, `HttpClient` through `TreeRequests`). No method rejects.
Each answers its own `kind` or a `Refusal` (`domain/visitor/refusal.ts`), one name for
each thing somebody can do about it: `offline`, `locked`, `closedLink`,
`tooMany` (with `retryAfterSeconds`), `full`, `keeperOnly`, `invalid`, `gone`,
`rejected` (the server will never take this request: sending it again changes
nothing) and `failed` (later it may work). No request waits longer than
`REQUEST_LIMIT_MS` (`time_limits.ts`); one that reaches it is `offline`.

| Service           | Methods                                                                                                            | Its own kinds                                      |
| ----------------- | ------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------- |
| `DeviceKey`       | `read()`, `isKept()`                                                                                               |                                                    |
| `InvitationLinks` | `make(slug)`, `list(slug)`, `withdraw(slug, id)`                                                                   | `made`, `listed`, `withdrawn`                      |
| `LivingLink`      | `ask(slug)`                                                                                                        | `made`                                             |
| `LinkEntry`       | `hasLink(slug)`, `enter(slug)`                                                                                     | `entered`, `noLink`                                |
| `VisitorAnswers`  | `say(slug, answer)`, `sendWaiting(slug)`, `own(slug)`, `waiting(slug)`, `forget(slug)`                             | `sent`, `waiting`, `refused`, `nothing`, `own`     |
| `FeedbackNotes`   | `send(slug, note)`, `isSending(slug)`, `keep(slug, note)`, `unsent(slug)`, `mayHaveArrived(slug)`, `discard(slug)` | `sent`                                             |
| `KeeperInbox`     | `visitors`, `notes`, `countNew`, `newNotes`, `mark`, `eraseNote`, `eraseVisitor`, `isKeeper`                       | `visitors`, `notes`, `counted`, `marked`, `erased` |

- **Inviting** (`layouts/inviting`, `features/invitations`). `InviteSheet` asks
  `LivingLink` when it opens; whoever opens it owns only `open`.
  - _One link of this device._ Asked again, `LivingLink` reads the list first: the link that
    is still `open` is given again with its use of now, any other is replaced. It is never
    shown before the server said so. Two asks at once share one answer, and one that
    arrives after a lock is given to nobody.
  - _What is stored, and why._ `LivingLinkStore` keeps the number, the secret and the last
    day of that link in `localStorage`, `monkiroots:living-link:<slug>`, one for each tree.
    Only the answer that made a link has its secret, so without this every reload would
    make another and spend the share of the line. It lets in whoever reads it, and so does
    the session of this browser: it is kept no longer than that session is known to last.
  - _Until when._ `TreeGate` drops it when the tree is locked here or in another tab, found
    locked or gone, or entered by a link, and `TreeStore` when it wipes the tree: neither
    needs `LivingLink` to exist. `InvitationLinks` drops it when it is withdrawn, or listed
    as anything but `open`. The store drops it once its day came, at the next start of the
    app at the latest, whatever tree that start is for (`provideLivingLinkSweep`). A link
    that was on its way when another was forgotten works and is not stored. A storage that is refused or full leaves it in the memory of the page.
  - _A link this device no longer has._ `withdraw` says `gone` when the key of the device is
    another one. The link may be open, so the page reads the list again and says "done"
    only if the list says `withdrawn`. An answer that was lost, or a server that failed,
    says nothing of the link either: the question says that it is not known, and closing it
    reads the list again.
  - _Where the address goes._ Into the text that is shared or copied, and on the screen
    only when copying failed. Closing the sheet drops it from the component. The list has
    no secret to show. The journeys of inviting record no trace and compare secrets
    without printing them.
  - _Words._ All of them are under `inviting` in the catalogs, and
    `inviting_says_no_secret_word.spec.ts` walks them, the screens and the message for a
    phrase, a password or a key, in both languages.
- **The secret of a link is in a fragment and in one request body.** `made.address`
  is `/t/<slug>/invitacion#<secret>` (`entry_link.ts`, which also has the path for the
  route and reads a link from an address: its tree and its secret together).
  - _Read at the start._ `KeptLink` takes the link of the address into the memory of
    the page when the app starts (`provideLinkAtStart` in `app.config.ts`), before the
    first navigation: a redirect or a change of the query, such as the layout taking
    an invitation out of it, drops the fragment. Nothing is sent, and the address is
    left as it is.
  - _Of one tree._ `hasLink(slug)` and `enter(slug)` use the link only for the tree
    it came for: it is never sent to the route of another. A link in the address is
    used before one the page kept.
  - _Out of the address before it is sent._ `enter(slug)`, for the button, has the
    Router go to the same address without its fragment, in place (`replaceUrl`); only
    then is the secret sent, and `TreeGate.entered` loads the tree as an unlock does.
    The Router itself forgets it that way: rewriting `history` behind its back would
    leave the fragment in `router.url`, and the Router writes its own address back
    whenever a navigation is refused or a lazy chunk fails. A navigation on its way is
    waited for, never cancelled; the Router is asked `FORGET_TRIES` (3) times while
    the address or `router.url` still has the link, and if they still do, nothing is
    sent and the answer is `failed`, with the link kept for another press. The same
    when all of it takes longer than `ADDRESS_LIMIT_MS`: a navigation may never end.
    After an `enter` that sent something neither the address, `router.url` nor
    `history.state` holds the secret, whatever the answer (`link_entry.spec.ts`, on the
    real Router and `history`).
  - _Out of the entries behind it when somebody goes back._ Whoever opened the link, went
    to another page and came in there still has it in an earlier entry of the history,
    which no page can reach. A link that let somebody in or was refused for good is
    spent: `KeptLink` remembers it with its tree in the memory of the page, `hasLink`
    is false for it wherever it appears, and `LinkEntry` takes the fragment out as soon
    as a navigation ends on an address that has it, and as soon as it is spent, for
    whoever went back while the answer was on its way. Where that way back never ends
    the Router cannot do it: after `ADDRESS_LIMIT_MS` the bar is cleaned without it,
    and if even so something has the link, no tree opens (`failed`). Another link works
    as ever. A
    reload forgets what was spent, so going back after one finds the link again.
  - _Kept or forgotten._ `tooMany`, `offline`, `full` and `failed` keep it in the page
    for another press. It is forgotten when it let somebody in, at `closedLink` and
    at any refusal that a second try cannot change (then `failed` with
    `hasLink(slug)` false), and when `TreeGate` locks its tree here, hears the lock of
    another tab or finds no such tree. A tree that is found locked keeps it: that is
    how every newcomer finds it. A reload forgets it, and the link itself still
    opens. A second tab with the same link just comes in: the server knows the
    browser. Nothing stores, logs or returns the secret.
- **The key of a device** is 32 random bytes as base64url, made at the first link and
  kept for the origin: a lock of a tree does not delete it. `listed.areRemembered` is
  false when the storage refused it: the list is of this visit only.
- **An answer is never lost, and never sent for ever.** `say` writes it to the device,
  then sends it; without a connection it is `waiting`, and `TreeGate` sends it whenever
  it finds the tree open, as does the `online` event. One request at a time for each
  tree and each browser (`TAB_TURNS`), always with the last answer: when the storage
  does not take a newer one, the older one it has is removed. Only `offline`,
  `tooMany`, `full` and `failed` wait. `invalid` and `locked` are not kept, and any
  other refusal is `{ kind: 'refused', why }`: the answer is dropped from the device
  and the screen can say so.
- **A lock ends the visit.** A lock on this device, in another tab, or a tree the
  server reports locked or gone: the waiting answer and the unsent note of that tree
  are wiped, nothing is sent for it, `VisitorAnswers.forget` ends what the visit said,
  and `TreeGate.timesClosed(slug)` grows, for that tree alone, by which
  `KeeperInbox.newNotes` forgets its count.
- **A note is sent when somebody presses**, with its text as the server would keep it
  (`note_to_send.ts`, the same shared rule). One with nothing to see in it, or longer
  than the server takes, is `invalid` without a request. One that fails stays in
  `unsent(slug)`, in the memory of the tab, for another try. One that left the device and
  got no answer is `mayHaveArrived(slug)` until it is sent or given up: another try may
  make it arrive twice, so the row and the sheet say so.
- **The inbox is for the keeper.** `TreeGate.keeperOf()` is the slug this browser
  keeps, from `keeper` in the summary; for anybody else the inbox asks nothing and
  answers `keeperOnly`. The server has no count of new notes: `countNew` reads up to
  ten pages and says whether that was all (`isWhole`); `mark` and `eraseNote` take the
  note as it was read and keep `newNotes(slug)` right.
- **"¿Algo no cuadra?"** (`layouts/feedback`). `NoteRow` offers it, on the page of a
  person and in "Tú y este árbol", and makes its `NoteSheet` at the first press. What
  was typed and not sent goes to `FeedbackNotes.keep`: the memory of the tab, one note
  for each tree. While there is one, `UnfinishedWork` holds a new build back. A lock
  drops it, and a sheet that is open then keeps nothing. A page that the browser brings
  back is rechecked and drawn again, which is no lock: what was typed is kept. A note on
  its way is not kept by its sheet (`isSending`), only by `send` when it is refused.
- **"Buzón"** (`features/inbox`, `domain/inbox`). The route has a `canMatch`
  (`keeperRoute`, loaded when it is needed), so for a guest the address has no page
  and goes where any unknown address goes, without a request for the inbox. The page
  leaves by itself when the tree is entered again as a guest. `/you/inbox` is a plain
  redirect to it.
  - `NewNotes` counts once the keeper is known and when somebody comes back to the
    app, never more often than `SHORTEST_COUNT_MS`. It asks nothing for a guest.
  - `PagedRows` reads again from the first page to the one that was open, because a
    row that arrived or went moves all the others, and drops an answer that a later
    change made old. A list that is read again quietly keeps its rows when it cannot be.
  - The entries and the notes live in the memory of the page. Their address says which
    list (`?list=notes`) and nothing else, and so does the title.
  - The sentences come from `domain/inbox/said_phrases.ts`, which gives what somebody
    typed apart (`typed`): inside a sentence it could imitate the app. `rt-message` draws
    it as a quotation.

### The tree on the device (`core/tree`, `domain/tree`)

```
SnapshotClient ─┐
SnapshotCache ──┼─ TreeStore ── TreeEngineLoader ── tree.worker.ts ── TreeQueryEngine ── domain/tree
ViewerStorage ──┘                              └── this thread, when there is no worker ─┘
```

- `TreeStore` is all a screen needs. `open(slug)` shows the saved copy at once
  and asks the server for a newer one (`If-None-Match`). Questions
  (`summary()`, `person(id)`, `search(text)`…) are resources that run again
  when the viewer or the tree changes.
- One worker holds one snapshot. A new version gets a new worker; the old one
  ends when the new one can answer. Forgetting a tree is ending its worker.
- `tree_worker_protocol.ts` is the only shape on the wire: plain values,
  versioned, errors as codes that never quote the tree.
- **An app older than the tree** (`E_UNSUPPORTED_SNAPSHOT_VERSION`, a version
  from the future) is not a failure. `AppUpdater` asks the service worker for a
  newer build and reloads into it, once for each tab. Without one, the layout
  says that this copy is old and offers to load the page again. A saved tree
  stays on screen all along. A damaged snapshot (`E_DAMAGED_SNAPSHOT`) is a
  failure.
- **A lock wipes.** A 404, or `treeLocked(slug)`, deletes the saved snapshot,
  the worker and the viewer of that tree. A tree is written to IndexedDB
  (`monkiroots`, one record per slug) and `localStorage`
  (`monkiroots:viewer:<slug>`: the id of a person, whose descendant the viewer
  is and through whom, the person a guest is something else to, or empty after "not now")
  and nowhere else: `tree_privacy.spec.ts`. A lock also drops the answer that a
  tab kept in memory because the storage was blocked, what a visitor said about
  themselves and the server does not have yet (`monkiroots:visitor-answer:<slug>`),
  a note they did not send and the link this device gives to the family, with its secret
  (`monkiroots:living-link:<slug>`). The key of the device (`monkiroots:device-key`)
  is of no tree and stays, and so does the yes that this device came in by a link
  (`monkiroots:by-link:<slug>`), which says how to come back.
- **In every tab.** `TreeLockChannel` (a `BroadcastChannel`) carries the slug of
  the closed tree. The other tabs stop their requests, drop the tree and its
  worker and ask for the passphrase; the tab that closed it deletes the copy.
  `OpenedTrees` listens too, so the list of `/` forgets it.
- `SavedTrees` writes the copies one at a time per tree, and never one that was
  asked for before a lock. A part of a record (the cutoff, the index of the portraits) is
  written with `SnapshotCache.update`, which reads and writes in one transaction, so two
  tabs do not undo each other.
- A page that the browser brings back from its back/forward cache
  (`ON_PAGE_RESTORED`) shows nothing of the tree until the server has answered.
- `readTreeQuery` checks the type, length and range of every field of a question.
- All of it loads lazily, and the genealogy code only inside the worker or its
  fallback: `lazy_loading.spec.ts`.

### A new build in an open app (`core/app_update`)

Alone, the service worker downloads a new build during a page load and uses it from the
next one, so an open tab would stay on the old build. `NewBuild` brings it over:

- **It looks** (`BuildLookout`) as the app starts, when somebody comes back to it (at
  most once a minute), and every 5 minutes while it is open and in sight, counted from the
  last look. A hidden tab asks nobody. Offline, or without a service
  worker in control, nobody is asked and nothing is shown.
- **It loads the page again at once** when nobody has touched it: under 20 seconds since it
  started, and no pointer, touch, wheel or key (`UntouchedPage`). Otherwise at the next move
  to another path, or when the tab is hidden, and `NewBuildNotice` offers it meanwhile.
  Going back is no such move: it returns to a place and a text that a page load loses.
- **It never interrupts** what `UnfinishedWork` lists: an open dialog, a text in a field, a
  text kept beside the address (`EntryText`), and entering or closing a tree or saving an
  image. Whoever adds something of that kind calls `begin()`. Only the button overrules it.
- **It is a popup** (`rt-news`) at the foot of the window, wherever the page is scrolled:
  over the navigation of a phone, in the right corner of a desktop. The frame holds it
  (`rtFrameNews`, and `rtFirstVisitNews` outside a tree) in a sticky box that is in the flow,
  so the page ends above it, and `--frame-foot` counts it. A sheet, a dialog and a drawing
  with the whole screen cover it; it waits for the end of the tour, and on a phone gives way
  to `rt-person-peek` and `rt-place-peek`. Before the pages of a tree, on the door and the
  first question, it stands in the page and does not float.
- **"Ahora no" puts that build aside** (`putAside`, `PutAsideBuild` in `sessionStorage`): it
  is not offered again in that tab (`offer`), and still arrives by the rules above. A later
  build is offered again.
- **It cannot loop.** `AdoptedBuilds` keeps the hashes this tab loaded itself again for, in
  `sessionStorage`. One of them never counts again, and without storage nothing happens.
- The address, the viewer, the theme and the language are not touched, and `KeptPlace`
  takes the reader back to how far down they were.
- After the `unrecoverable` event the same popup offers to load the page again, and does not
  do it alone. That one cannot be put aside.
- Never call `activateUpdate()` without a reload: the page would ask the new build for the
  chunks of the old one. `AppUpdater`, for a copy too old for the tree, reloads right after.

### The faces (`core/portrait`, `domain/portrait`, `rt-portrait`)

```
PortraitStore ─┬─ TreeStore  the tree on screen, when the server confirmed it, the index kept with it
               ├─ PortraitClient  GET …/portraits, once for each confirmation, with its ETag
               └─ SavedTrees.savePortraits  the index, inside the record of the saved tree
```

- `PortraitStore.of(personId)` is the only source of the address of an image, and it has
  one only for somebody in the index. So nothing is ever asked about anybody else, and the
  web app has no rule of its own about who may be shown.
- The index lives in the record of the snapshot, so closing the tree, another version and a
  copy that cannot be read erase both at once. It counts only for the slug and the version
  it was read for.
- An index that cannot be read is no error on screen, and the next load asks again. Without
  an answer the kept one stays; an answer without an index, whatever its status, takes it
  away, because the server may have withdrawn somebody. A 504 without a `Date` is the
  service worker's way to say that there is no network.
- `hasAddress` leaves out the entries whose id breaks the rule of the pack
  (`CONTRACTS.md`): in an address `..` would be another route.
- **No image is stored by the app**: neither in IndexedDB nor by the service worker, whose
  configuration has no pattern of addresses. They are in the browser's HTTP cache only,
  which `Clear-Site-Data` empties when a tree is closed. `pwa.spec.ts` and J15 check it.
- `rt-portrait` makes a new element for each address, because a browser shows the old image
  in the same one until the next is there: the face of somebody else beside a name.
- `rt-list-row`, `rt-thread-row`, `rt-fan-panel` and `rt-person-header` take a `portrait`.
  `PersonList` shows them only where a page asks for it (`withPortrait`).
- `rt-face` is the round face of the album, and everybody has one: it takes a `Face`, which
  is the portrait (what `PortraitStore.of` gives fits as it is), or the initials
  (`monogram` in `domain/fan/short_name.ts`) on the tint of the branch, or a dashed ring for
  somebody who is not in the tree. An image that fails gives way to the initials.
  `rt-person-row`, `rt-option` and `rt-table-person` take a `face`. The screens still use
  `rt-portrait` (4:5, after the name) and `rt-list-row kind="person"`, which J15 measures;
  they move to the face with their screens, and the two old ones go with their last caller.

## Genealogy (`packages/shared/src/domain/genealogy`)

The tree is a graph: a person is stored once and reached by many paths. Real
trees have more paths than a double can count, so nothing walks paths or
recurses on depth. `buildTreeGraph` puts persons in an order where children
come before their parents (typed arrays, cycles cut), and each calculation is
one pass over the ancestors in that order. `slow_reference.test.ts` compares
every algorithm with plain path enumeration on hundreds of small random trees;
`performance.test.ts` runs them on 100,000 persons.

`facts/` has one generator per file. Each takes the graph and the viewer and
returns values, never text, or `null` when the tree cannot tell. None names a
living person. There are two registries: `tree_facts.ts` is what the fact of the
day picks from, and `feed_facts.ts` adds the facts for a feed.

What several generators ask about a viewer is read once and remembered with the
graph (`last_viewer_memo.ts`): `viewer_ancestry.ts` has the ancestors with their
years and places, `given_name_groups.ts`, `exact_births.ts` and
`parent_age_pairs.ts` the rest. A new generator starts from these instead of
walking the tree. `feed_facts_reference.test.ts` keeps the first, slow version of
every generator and compares the answers.

`life_spans.ts` (timeline), `origins.ts` (map) and `line_ends.ts` (where lines
end) answer one view each, for the viewer it is given.

`event_place.ts` is the only way from an event to its place: it takes the country and the
point away from an event that is out of the time of its land (`out_of_its_time.ts`). The
last year of an event without one comes from the family (`latest_undated_year.ts`), which
is remembered for each `TreeGraph`, so whoever asks needs nothing but the graph. What
the owner of the tree says of the event comes first: the country they give, a doubt, or their
word that the place is right.

`domain/places` beside it tells the country of today from what somebody typed.
It runs once, at import (`PlaceCatalog`), and the answer travels in the
snapshot. Of it the web app imports only `isTooBroadPlace`, in the worker: the map
counts the places that name no single country. The table of countries stays out of the
bundle, and `scripts/build-world-map.mjs` reads the codes and points of the map.

Import: parse → `buildTreeGraph` cuts cycles → store without the cut links. Read: `redactLiving` → `encodeCompactSnapshot` →
wire → `decodeSnapshot` → `buildTreeGraph` in the browser. `compact_snapshot.ts` has the
columns, `_writer` and `_reader` the two directions, and `written_date.ts` the ways
to write a date that need no text.

## Tests

| Layer      | Tool               | Where                                        |
| ---------- | ------------------ | -------------------------------------------- |
| unit       | Japa, `node:test`  | `apps/api/tests/unit`, `packages/shared/src` |
| functional | Japa + SQLite file | `apps/api/tests/functional`                  |
| component  | Vitest + TestBed   | next to the code in `apps/web/src`           |
| guards     | `node:test`, bash  | `scripts/`, `docker/`                        |
| end to end | Playwright + axe   | `e2e/tests`                                  |
| smoke      | Bruno              | `bruno/`                                     |

The end to end run imports an invented family with the owner's own commands
(`scripts/e2e.sh`). `unlock.setup.ts` enters it once for every test that starts
inside, because a client gets few attempts per minute. It writes two devices:
one that answered "not now" to who it is, for journeys about something else, and
one that was never asked. A test that opens a tree for the first time answers
through one helper (`sayNotNow` in `e2e/who.ts` and in `testing/who-is-asked.ts`),
or starts as a device that answered (`notAFirstVisit`).

`tree_unlock.spec.ts` and `tree_door.spec.ts` share one list of the routes of a tree
(`tests/support/tree_routes.ts`): the first proves that a cookie opens its own tree and
no other, the second who each route answers.

The journeys run on a phone (`mobile-chromium`). The ones named `desktop-*.spec.ts` run in a
window of 1440 by 900 with a mouse and the browser's own scroll bar (`desktop-chromium`): the
rail, the top line, the tabs, "Más opciones" and every destination under axe. A journey goes
somewhere through `e2e/navigation.ts` (`goTo`, `openSearch`, `openYou`, `shareAction`), which
presses whichever navigation is displayed, so the way is written once.

Every test process blocks the internet (`scripts/test/no-network.mjs`).
