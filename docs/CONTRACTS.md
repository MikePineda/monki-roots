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

## Errors

`{ "code": "E_ROUTE_NOT_FOUND", "message": "…" }` with the matching status. In
production a 5xx always says `E_INTERNAL_SERVER_ERROR` and nothing else.

## Everything else

- `GET /robots.txt` disallows everything.
- Any other GET outside `/api` that matches no file returns the web app shell.
- Every response carries `X-Robots-Tag: noindex, nofollow`.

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
| `cutCycles`                                           | links without cycles and one warning per cut link, with its reason                                            |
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
| `treeStats`                                           | cover numbers: ancestors and depth from the root, everything else over the whole tree                         |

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

### Snapshot, version 1

`encodeSnapshot(tree, generatedAt)` gives a `TreeSnapshot`, plain JSON;
`decodeSnapshot` gives the same tree back and throws
`UnsupportedSnapshotVersionError` for any other `v`.

- One array per field; the same position is the same person, link, couple or place.
- `strings` holds repeated texts once. A reference of `-1` is `null`.
- Links and couples name a person by row; `-1 - n` is an id without a row, in `strings[n]`.
- Events list only those that exist; `row` says whose they are.
- Codes for gender, role and lineage are positions in lists that only grow. Any other change is a new `v`.

**`encodeSnapshot` never redacts.** Callers must run `redactLiving(tree, policy)` first:

| Policy      | A living person keeps                                                       |
| ----------- | --------------------------------------------------------------------------- |
| `full`      | everything                                                                  |
| `name_only` | id, names, gender, links                                                    |
| `hidden`    | id, gender, links; the names are empty and the UI shows its own placeholder |

The last two also remove the marriage event when a partner is living or not in
the tree, and every place that no remaining event names.

### Import document

`TreeImportDocument` types the export file the API reads. An export without
the details pass has only `persons` and `preferredParents`. `parent1` is the
father, `parent2` the mother; either may be missing.

### Test data

`@monkiroots/shared/testing` is for tests only: `smallTree` (a tree by hand),
`syntheticTree` (seeded, any size, with every difficulty) and
`syntheticImportDocument` (the same tree as an import document).
