# Contracts

Wire types live in `packages/shared/src`. This page changes in the same commit
as the behaviour.

## `GET /api/health`

Public. Runs `select 1` against the database (2 s limit). `Cache-Control:
no-store`.

| Status | Body                                                               | When                 |
| ------ | ------------------------------------------------------------------ | -------------------- |
| 200    | `{ "status": "ok", "version": "0.1.0", "sha": "<commit or dev>" }` | the database answers |
| 503    | `{ "status": "degraded" }`                                         | it does not          |

`version` and `sha` come from `APP_VERSION` and `GIT_SHA` when not empty, then
from `.app-version` and `.git-sha` written into the image.

## Trees (`/api/v1/trees/:slug`)

Types in `tree_api.ts`. There is no route that creates, imports or lists trees:
the owner does that with `node ace tree:*` (`docs/RUNBOOK.md`).

| Method | Route       | Answer                                                                                                                                                                           |
| ------ | ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/`         | 200 `{ slug, name, unlocked, snapshotVersion, legendCutoffYear }`. The last two are `null` while locked, `snapshotVersion` also before the first import. 404 `E_TREE_NOT_FOUND`. |
| POST   | `/unlock`   | `{ passphrase }` → 200 with the same summary and the cookie. 401 `E_INVALID_PASSPHRASE`, 404 `E_TREE_NOT_FOUND`, 429 `E_TOO_MANY_REQUESTS` with `Retry-After`.                   |
| POST   | `/lock`     | 204. Takes the tree out of the cookie. Also 204 for an unknown slug.                                                                                                             |
| GET    | `/snapshot` | 200 with the snapshot, 304, or 404 `E_TREE_NOT_FOUND`.                                                                                                                           |

**The 404 rule.** A snapshot that is locked, of an unknown tree, or not
imported yet gives the same 404, body and headers. That a tree exists is not a
secret: `GET /` tells its name to anybody who knows the slug.

**The POST routes** want `Content-Type: application/json` (else 415
`E_UNSUPPORTED_MEDIA_TYPE`; `lock` takes `{}`) and refuse other sites with 403
`E_CROSS_SITE_REQUEST`. `Sec-Fetch-Site` decides when the browser sends it, a
sibling subdomain counting as another site; otherwise `Origin` must name the
`Host`. A body without a passphrase is 422 `E_VALIDATION_ERROR`, malformed JSON
400 `E_INVALID_JSON`; neither counts as an attempt.

**The cookie** `monkiroots_unlocked` is encrypted, `HttpOnly`, `SameSite=Lax`,
`Secure` in production, `Path=/api`, 180 days. It holds a list of
`{ treeId, generation, issuedAt }`. `generation` is a random token that every
new passphrase replaces. A tree is unlocked when its entry has the tree's
current token and is younger than 180 days, so changing the passphrase locks
every device, and restoring an older database does not bring back a cookie
issued for a later passphrase. A cookie that does not decrypt counts as empty.

**Rate limit.** Per client, 5 failed unlocks per minute and 20 per hour. Per
tree, 100 per minute from everybody. In memory. Unknown slugs count too, together as one tree. An attempt counts
while it is being checked, and a right passphrase gives it back. A limited
client gets 429 even with the right passphrase. The client is the address of
the connection, or `CF-Connecting-IP` when `TRUSTED_PROXY=cloudflare`; an IPv6
/64 is one client. `X-Forwarded-For` is never read.

**The snapshot** is `TreeSnapshot` JSON (below) with living persons redacted by
the tree's policy. `Content-Encoding: br` for clients that accept it, plain JSON
for the rest. `Cache-Control: private, no-cache`, `Vary: Cookie,
Accept-Encoding`, and a strong `ETag` made of tree, version and hash, one per
encoding. Send it back in `If-None-Match`.

## Tree pack (`*.tree.json.gz`)

What `node ace tree:pack` writes: gzip of `encodeSnapshot(tree, exportedAt)`,
**not redacted** and with its cycles. It is the same wire format as the served
snapshot, so `tree:import` reads it like the export document and gives the same
result. The same export always gives the same bytes. Treat it like the export.

## Database snapshot (`monki-roots-<time>.sqlite.gz`)

What `node ace db:snapshot` writes: gzip of a whole SQLite database, **not
redacted**. `<time>` is UTC, `20261223T040506Z`. A file has this name only when it
is complete and passed `integrity_check`. Tools that copy backups may rely on
`backups/monki-roots-*.sqlite.gz`; every other name in the folder is private to the
command.

## Errors

`{ "code": "E_ROUTE_NOT_FOUND", "message": "…" }` with the matching status. In
production a 5xx always says `E_INTERNAL_SERVER_ERROR` and nothing else.

Requests refused before any route have the same body: 400 `E_BAD_REQUEST` (an
address that does not decode, no `Host`, not HTTP), 408 `E_REQUEST_TIMEOUT`, 413
`E_PAYLOAD_TOO_LARGE`, 417 `E_EXPECTATION_FAILED`, 431 `E_HEADERS_TOO_LARGE`.

## Everything else

- `GET /robots.txt` disallows everything.
- Any other GET outside `/api` that matches no file returns the web app shell.
- Every response carries `X-Robots-Tag: noindex, nofollow`, those refusals
  included. A reverse proxy must add it to the errors it answers itself.

## Genealogy domain (`@monkiroots/shared`)

Pure functions in `packages/shared/src/domain/genealogy`, one concept per file.
The API and the web app import them and never write them again.

- `TreeData` is a tree as plain lists. `buildTreeGraph(tree)` indexes it once;
  every calculation takes that `TreeGraph` and the id of the person to look from.
- Ancestry follows **preferred** parent links, at most one father and one
  mother. The rest are in `graph.alternateParentLinks`. Links that close a
  cycle are left out and listed in `graph.cycleWarnings`.
- Years are signed: 50 BCE is `-50`. There is no year 0 and no `Date`.
- Path counts and pedigree positions are `bigint`. JSON cannot carry them.
- An unknown person id throws `UnknownPersonError`.

| Function                                              | Answers                                                                                                       |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `parseGedcomxDate`, `yearFromText`, `resolveYear`     | formal date, year in a typed date, formal first and typed as fallback                                         |
| `cutCycles`                                           | links without cycles and one warning per cut link: reason, cycle length and up to 8 ids                       |
| `ancestorGenerations`                                 | nearest and farthest generation of each ancestor (root 0)                                                     |
| `countAncestorPaths`, `exampleAncestorPaths`          | number of paths to each ancestor; some of them, shortest first                                                |
| `ancestorBranches`                                    | grandparents each ancestor descends through, as `GRANDPARENT_BRANCH` bits (0 for the root and a plain parent) |
| `ahnentafel…`, `fatherNumber`, `ancestorAtAhnentafel` | number ↔ path, generation, side, person in a position                                                         |
| `longestLines`                                        | top lines overall and per grandparent; ranking `total` or `documented` (stops before the first legendary)     |
| `estimatedYear`, `estimatedYears`                     | known year, or an estimate flagged `isEstimate` ("c. 1650")                                                   |
| `classifyReliability`                                 | `documented`, `unsourced` or `legendary`                                                                      |
| `pedigreeCollapse`, `completeness`                    | repeated ancestors, positions against persons per generation, where the tree ends                             |
| `kinshipBetween`, `kinshipFrom`                       | the relationship as a value; `kinshipFrom(graph, root)` prepares the root once for many persons               |
| `kinshipLabel`                                        | that value in `es` or `en` with the person's gender                                                           |
| `ageAtDeath`, `parentAgesAtBirth`, `isAliveInYear`    | `null` when the years cannot tell                                                                             |
| `treeStats`                                           | cover numbers: ancestors, depth and birth countries from the root, everything else over the whole tree        |

### Rules

**Cycles.** `cutCycles(links, { rootId, persons })` climbs the preferred links
depth first: from the root, then from every person not visited yet in id order;
father, mother, unknown role, then by id. A link back to somebody on the
current path closes a cycle, and one link of that cycle is cut:

- `impossible_dates`: the parent's best known year is not earlier than the
  child's. The largest difference goes, then the smallest child id.
- `back_edge`: no link of the cycle is impossible, so the closing one goes.

Pass `persons`, or no link can be found impossible. The order of the links does
not matter. An import never fails because of cycles: it reports the cuts.

**Estimated years.** A person's year is the birth, else the death. Without
either it is the earliest year, known or estimated, among their children minus
`generationYears` (30). Without dated descendants there is none.

**Reliability.** `legendary` when the known or estimated year is before the
cutoff (1500). Otherwise `documented` with sources, `unsourced` without or when
nobody counted them. Living persons, and persons with no year and no estimate,
are never legendary.

**Spanish ordinals.** Before a masculine noun, numbers that end in 1 or 3 take
`.er` (`3.er abuelo`, `21.er abuelo`), except those that end in 11 (`11.º`).
Every other masculine is `.º`, every feminine `.ª`.

**Birth countries.** `treeStats` counts those of the root's ancestors, the root
not included. `distinctBirthCountries` has the certain ones only;
`approximateBirthCountries` counts the further ones that only `approximate`
places name, so the two add up to all of them.

### Places (`domain/places`)

`placeCountry(text, coordinates?)` gives
`{ countryCode, precision, approximate, matched }`: the country of today for a
typed place. The tables are in the repository and the country names come from
`Intl`; nothing is downloaded.

- The text is read by its commas. The first part from the right that a table
  knows decides: a country, a first-level subdivision, then a historic polity.
  Case, accents, punctuation, articles and designations (`Reino de`,
  `State of`) do not matter. England, Scotland, Wales and Northern Ireland are
  subdivisions of `GB`.
- `precision`: `point` with coordinates. Otherwise `locality` when something
  comes before the part that decided, `country` or `region` when nothing does,
  and `unknown` when nothing matched. Before a country, known subdivisions of it
  make a `region`: `Jalisco, México`. The same one twice is a town and its state,
  so `Puebla, Puebla, México` is a `locality`, and so is a name that may be a
  town (`Durango, México`).
- `approximate`: the text has a doubt anywhere (`of`, `near`, `cerca de`,
  `prob.`, `?`, brackets, `unknown`), the polity covered several countries of
  today, an unknown name follows the part that decided, or an ambiguous name
  took its default. A capital `De` belongs to the name (`De Soto`).
- A polity that no single country can stand for (Roman Empire, Gaul, Hispania,
  Austria-Hungary, Soviet Union…) matches nothing. A province before it decides.
- Coordinates never give a country: without a known name `countryCode` is
  `null` and `matched` is `coordinates`.

**Ambiguous names** (`ambiguous_names.ts`) take the country of another part
when it is one of their candidates. Without one:

| Name                                                                                                                             | Alone                                              |
| -------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| León, Córdoba, Guadalajara, Santiago, Toledo, Valencia, Cartagena, Mérida, Durango, Granada, Santander, Limburg, Brabant, Ulster | unknown                                            |
| Georgia                                                                                                                          | `GE`, approximate; `US` next to a county or a city |
| Galicia, La Rioja                                                                                                                | `ES`, approximate                                  |
| Guadalupe, San Bartolomé, San Martín, Santa Elena, Santa Lucía                                                                   | the island, approximate                            |

### Snapshot, version 1

`encodeSnapshot(tree, generatedAt)` gives a `TreeSnapshot`, plain JSON;
`decodeSnapshot` gives the same tree back and throws
`UnsupportedSnapshotVersionError` for any other `v`.

- One array per field; the same position is the same person, link, couple or place.
- `strings` holds repeated texts once. A reference of `-1` is `null`.
- Links and couples name a person by row; `-1 - n` is an id without a row, in `strings[n]`.
- Events list only those that exist; `row` says whose they are.
- Codes for gender, role, lineage and precision are positions in lists that only grow.
- A new column is allowed within a version when older readers can ignore it and newer ones have a default without it. Any other change is a new `v`.
- `places.precision`, `places.approximate` and `places.standardName` were added that way. Without them a place reads as `unknown`, not approximate and `null`.

**`encodeSnapshot` never redacts.** Callers must run `redactLiving(tree, policy)` first:

| Policy      | A living person keeps                                                                             |
| ----------- | ------------------------------------------------------------------------------------------------- |
| `full`      | everything                                                                                        |
| `name_only` | id, names, gender, links without their lineage                                                    |
| `hidden`    | id, gender, links without their lineage; the names are empty and the UI shows its own placeholder |

Under the last two the lineage of every link whose child is living, or not in
the tree, is `unknown`: an adoption is personal data. They also remove the
marriage event when a partner is living or not in
the tree, and every place that no remaining event names.

### Import document

`TreeImportDocument` types the export file the API reads. An export without
the details pass has only `persons` and `preferredParents`. `parent1` is the
father, `parent2` the mother; either may be missing.

How the API reads it:

- `format` and `version` must match and `rootPersonId`, `persons` and
  `preferredParents` must be there. Any other malformed entry is skipped and
  counted.
- A person is living unless `living` is exactly `false`. Of a repeated id the
  first record stays, and it is living if any of them is.
- The name marked `preferred` and the fact marked `primary` win, then the first.
  Without name parts only the display name is known. Prefixes and suffixes are
  in neither the given name nor the surname.
- `preferredParents` gives the links ancestry follows. A child without any there
  takes the set of `childAndParentsRelationships` with the lowest id, compared as
  text. Every other set gives alternates.
- Lineages (`BiologicalParent`, `AdoptiveParent`, `StepParent`) come from
  `parent1Facts` and `parent2Facts`, or `fatherFacts` and `motherFacts`. Source
  counts are the length of a person's `sources`, unknown without it.
- A listed place is named by its own `names` only. A fact that points at a
  nameless one and has a text gets a place of its own, with that text and the
  same coordinates. A place that a fact only typed has no coordinates.
- A fact's place has the text somebody typed (`original`) and often a
  standardised one (`normalized`, of which the first counts). A place that is not
  listed, or listed without a name, keeps the first as `name` and the second as
  `standardName`; without the first the second is both. Facts share it only when
  both texts are equal. A listed place with a name ignores both: they may be a
  living person's.
- Every place gets its country, precision and doubt from `standardName`, else
  from `name`, and from its coordinates (`placeCountry`). A pack brings them; one made before they
  existed gets them at import.
- The report of an import counts its places: total, with a country, by precision
  and by match. It also lists up to 20 endings (the last of several parts) that
  no table knows. An ending is listed when at least 2 places have it, it has
  letters only, and those places belong to events of the deceased and to none of
  somebody who is or may be living. It is printed, never stored.
- A change in any of these rules, or in the tables of `domain/places`, adds one to `PARSER_VERSION`, so importing the
  same file again is not answered `unchanged`. `imports.parser_version` keeps
  the one that read each file, 1 for those from before the column;
  `tree:policy` and `tree:rollback` publish nothing that an older one read.
- `imports.warnings_json` is `{ counts, warnings }`: every problem counted, at
  most 1,000 of each kind kept.
- The root is the one given to `tree:create`, whatever the document says.

### Test data

`@monkiroots/shared/testing` is for tests only: `smallTree` (a tree by hand),
`syntheticTree` (seeded, any size, with every difficulty) and
`syntheticImportDocument` (the same tree as an import document).
