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

| Method | Route                  | Answer                                                                                                                                                                                                                                                                                                                                     |
| ------ | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| GET    | `/`                    | 200 `{ slug, name, unlocked, snapshotVersion, legendCutoffYear }`. The last two are `null` while locked, `snapshotVersion` also before the first import. `connectorUrl` too, only for whoever typed the passphrase and when the tree takes assistants, and `keeper: true` only for whoever keeps the tree (below). 404 `E_TREE_NOT_FOUND`. |
| POST   | `/unlock`              | `{ passphrase }` → 200 with the same summary and the cookie. 401 `E_INVALID_PASSPHRASE`, 404 `E_TREE_NOT_FOUND`, 429 `E_TOO_MANY_REQUESTS` with `Retry-After`.                                                                                                                                                                             |
| POST   | `/lock`                | 204 with `Clear-Site-Data: "cache"`. Takes the tree out of the cookie. Also 204 for an unknown slug.                                                                                                                                                                                                                                       |
| GET    | `/snapshot`            | 200 with the snapshot, 304, or 404 `E_TREE_NOT_FOUND`.                                                                                                                                                                                                                                                                                     |
| GET    | `/portraits`           | 200 with the index of the portraits, 304, or 404 `E_TREE_NOT_FOUND`.                                                                                                                                                                                                                                                                       |
| GET    | `/portraits/:personId` | 200 with one image, 304, or 404 `E_TREE_NOT_FOUND`.                                                                                                                                                                                                                                                                                        |

**The 404 rule.** A snapshot that is locked, of an unknown tree, or not
imported yet gives the same 404, body and headers. That a tree exists is not a
secret: `GET /` tells its name to anybody who knows the slug.

**A tree may change its address** (`tree:rename`), with the server running. Cookies, links,
assistants and portraits belong to its id, never to its slug, so they go with it: a session
is inside at the new address, a secret of a link opens it, and the tools give it in `path`.
The old address is that of an unknown tree on every route, without a redirect or a hint. A
tree that takes it later is another one, which nothing of the first opens. A new name
changes the bytes of every stored snapshot of the tree and so its `ETag`, not its version.

**The POST routes** want `Content-Type: application/json` (else 415
`E_UNSUPPORTED_MEDIA_TYPE`; `lock` takes `{}`) and refuse other sites with 403
`E_CROSS_SITE_REQUEST`. `Sec-Fetch-Site` decides when the browser sends it, a
sibling subdomain counting as another site; otherwise `Origin` must name the
`Host`. A body without a passphrase is 422 `E_VALIDATION_ERROR`, malformed JSON
400 `E_INVALID_JSON`; neither counts as an attempt.

**The cookie** `monkiroots_unlocked` is encrypted, `HttpOnly`, `SameSite=Lax`,
`Secure` in production, `Path=/api`, 180 days. It holds a list with two shapes of
entry: `{ treeId, generation, issuedAt, sid }` for whoever typed the passphrase,
and `{ invitedTo, invitationId, generation, issuedAt, sid }` for whoever came in
with a link, where `invitedTo` is the tree. A version from before links reads an
entry by its `treeId`, so after a rollback it takes the second shape for nobody's
key and never for the passphrase; an entry with both a `treeId` and an
`invitationId` is nobody's key in any version (`unlocked_trees.ts` reads and
writes both shapes, and nothing else does). `generation` is a random token that every
new passphrase replaces. A tree is unlocked when its entry has the tree's
current token and is younger than 180 days, so changing the passphrase locks
every device, and restoring an older database does not bring back a cookie
issued for a later passphrase. An entry of a link opens the tree
only while nobody withdrew that link, which is asked to the database on every
request. `sid` is random and new with every way in: it tells two sessions
apart, and nothing else reads it. A cookie that does not decrypt counts as
empty, and so does an entry with anything in it that cannot be read.

**Rate limit.** Per client, 5 failed unlocks per minute and 20 per hour. Per
tree, 100 per minute from everybody. In memory. Unknown slugs count too, together as one tree. An attempt counts
while it is being checked, and a right passphrase gives it back. A limited
client gets 429 even with the right passphrase. The client is the address of
the connection, or `CF-Connecting-IP` when `TRUSTED_PROXY=cloudflare`; an IPv6
/64 is one client. `X-Forwarded-For` is never read.

**The snapshot** is `CompactSnapshot` JSON (version 2, below), or `TreeSnapshot`
(version 1) when an import before it is still served, with living persons redacted by
the tree's policy. `Content-Encoding: br` for clients that accept it, plain JSON
for the rest. `Cache-Control: private, no-cache`, `Vary: Cookie,
Accept-Encoding`, and a strong `ETag` made of tree, version and hash, one per
encoding. Send it back in `If-None-Match`.

**The portraits.** The index is a `PortraitIndex`: for each person who has a portrait
that may be shown, `personId` as the snapshot spells it, `version` (the first 16
digits of the hash of the image), `width` and `height`, ordered by id. It is `private,
no-cache` with an `ETag`. An image is `image/webp` with an `ETag`; with its current
version as `?v=` it is `private, max-age=31536000, immutable`, otherwise `private,
no-cache`. Both say `Vary: Cookie`, and both answer `HEAD`. There are no ranges.
`/lock` empties the HTTP cache of the browser, images included, and leaves alone the app
that the service worker saved. `SECURITY.md` says what can stay and for how long.

- **Who may be shown** is decided on each request, from the policy of the tree and
  the snapshot being served. Somebody who is not in that snapshot has no portrait.
  Somebody living has one in two cases: the tree's policy is `full` and the snapshot was
  made under `full` too, or the owner turned on **the portraits of the living** for the
  tree (`tree:policy --living-portraits=shown`, off by default). That setting never
  applies when the policy, or the snapshot after a rollback, is `hidden`. It is read on
  each request and changes nothing else: neither the snapshot nor the summary of the tree
  mentions it, and no card to share uses a portrait.
- Everything else is the 404 of an unknown tree, same body and headers: a locked or
  empty tree, an unknown person, one who may not be shown, one without a portrait, a
  malformed id. Nothing tells "hidden" from "does not exist".
- `:personId` is percent-encoded once (`encodeURIComponent`) and decoded once. It
  follows the id rule of the portrait pack, below, and is checked before anything is
  looked up. A sequence that does not decode is a 404 here with the same body; in any
  other address it is a 400.

### Invitations (`/api/v1/trees/:slug/invitations`)

A link that lets somebody into one tree without its passphrase. Types in
`invitation_api.ts`, rules in `domain/visitor/invitation_*.ts`. Every link is the same:
**50 entries, 30 days**. Anybody inside may make one, also who came in with a link.

| Method | Route     | Answer                                                                                                                                                                                         |
| ------ | --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| POST   | `/redeem` | `{ secret }`, from anybody → 200 with the summary of the tree and the cookie. 404 `E_INVITATION_NOT_FOUND` for everything that opens nothing. 429 `E_TOO_MANY_REQUESTS` with `Retry-After`.    |
| POST   | `/`       | `{}` → 201 `{ invitation, secret }`. 429 `E_TOO_MANY_INVITATIONS` or `E_TOO_MANY_GUEST_INVITATIONS` with `Retry-After`, 409 `E_TREE_INVITATIONS_FULL` or `E_GUEST_INVITATIONS_FULL`: "Limits". |
| GET    | `/`       | 200 `{ invitations }`: those this device made, newest first.                                                                                                                                   |
| DELETE | `/:id`    | 204, also the second time. 404 `E_INVITATION_NOT_FOUND` for a link this device did not make, as for one that does not exist.                                                                   |

Every answer is `Cache-Control: no-store`. The three last ones need the tree unlocked
(else the 404 `E_TREE_NOT_FOUND` of a locked tree, before anything else is looked at)
and the key of the device in `X-Device-Key`: 22 to 128 characters of base64url that
the web app made and keeps (400 `E_DEVICE_KEY_REQUIRED` without it; it is never read
from the address). `POST` and `DELETE` follow the rules of the POST routes above.

- **The secret** is `mr_in_` and 32 random bytes in base64url. It is in the answer that
  made the link and nowhere else: the table has its SHA-256, and the key of the device
  as its SHA-256 too. The web puts it after the `#` of an address, so the server only
  ever receives it in the body of `/redeem`. No log line, error or validation message
  repeats it, and the logger masks anything with that prefix.
- **One answer for whatever opens nothing**: an unknown tree, an unknown secret, the
  link of another tree or of an older passphrase, an expired, used up or withdrawn one,
  and anything that is not a secret at all get the same status, body and headers, after
  the same work. A body that is no JSON is the 400 of any route.
- **A use** is counted in one statement that asks again whether the link is open, so of
  many who come at once no more pass than it has uses left. A browser that is inside
  with this very link is answered 200 and not counted again, whatever became of the link.
  One that has the passphrase keeps its session and costs no use. One that came with
  another link moves to this one.
- **Rate limit**: the rules of `/unlock`, counted apart from it. A link that opens gives
  its attempt back.
- **`invitation`** is `{ id, createdAt, expiresAt, usedCount, maxUses, lastUsedAt,
withdrawnAt, state }`; `state` is `open`, `expired`, `used_up` or `withdrawn`. It
  says nothing about who opened it.
- **Limits**. A session makes 20 links in an hour, withdrawn ones included (429
  `E_TOO_MANY_INVITATIONS`, in memory). The rest is counted in the table, in pools
  that never mix, because one link gives fifty sessions:
  - links made with the **passphrase**: 100 of a tree that are neither withdrawn nor
    expired (409 `E_TREE_INVITATIONS_FULL`);
  - links made by whoever **came in with a link** are counted for their **line**: the
    link made with the passphrase that theirs descends from, through any number of
    links. A line makes 20 in 24 hours, withdrawn ones included, and holds 50 that are
    neither withdrawn nor expired: with one link for everybody, a line is the whole
    family. Above the lines, the guests of a tree make 30 in 24
    hours and hold 100 open. A day that is spent is 429 `E_TOO_MANY_GUEST_INVITATIONS`,
    with `Retry-After` until the oldest link that counts is a day old; too many open
    ones are 409 `E_GUEST_INVITATIONS_FULL`. Neither answer says which of the two
    counts it was.

  The guests of a line spend its share between them, and that of no other. When the root of a line is
  withdrawn, what its guests made no longer counts in the day of the tree; a guest
  cannot withdraw a root. Nothing done with a link ever makes the passphrase meet
  "full".

- **Withdrawing** a link withdraws every link made by whoever came in through it, to any
  depth, in one statement, and locks every session that came in with any of them on its
  next request. A link that expires or is used up lets nobody else in and locks nobody
  out, so both can still be withdrawn, and that does. A new passphrase
  (`tree:passphrase`) withdraws every link of the tree. A device that asks with another
  key than the one that made the link gets 404 `E_INVITATION_NOT_FOUND`, and the link
  stays open.
- A session from a link reads the tree like any other. It is not told `connectorUrl`
  and cannot approve an assistant without typing the passphrase: a connection would
  outlive the link.

### Visitors (`/api/v1/trees/:slug/visitor`)

What whoever uses a session says about themselves: one record for each session, changed
in place. Types in `visitor_api.ts`, the reader in `domain/visitor/visitor_answer.ts`.

| Method | Route      | Answer                                                                                                                                             |
| ------ | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/visitor` | 200 `{ visitor }`, `null` when this session said nothing.                                                                                          |
| PUT    | `/visitor` | A `VisitorAnswer` → 200 with the record. 422 `E_INVALID_VISITOR`, 429 `E_TOO_MANY_VISITOR_CHANGES` with `Retry-After`, 409 `E_TREE_VISITORS_FULL`. |

Both need the tree unlocked, by a link or by the passphrase, and are `no-store`.

```jsonc
// PUT body. `name` and `side` may be left out or null.
{
  "name": "…", // plain text, 120 characters at most
  "side": "paternal", // or maternal, both, unknown: of whoever the tree starts from
  "identity": { "kind": "person", "personId": "…" },
  // or { "kind": "descendant", "ancestor": "…", "through": "mf", "partner": "…" | null }
  // or { "kind": "other", "personId": "…" | null, "note": "…" | null }  (280 characters)
}
// The record: the same, with every field present, and
// { "id": 7, "invitationId": 3 | null, "createdAt": "…", "updatedAt": "…" }
```

- `identity` is exactly one of the three, and has no key besides those of its kind.
  `through` is a letter `m` or `f` for each of one to three steps up, the ancestor last,
  as the web writes it (`descendant_line.ts`); `partner` is never the ancestor. The letters
  are what the person said, and the ancestor's own follows their gender: no recorded role
  is read for them.
- Every person named has to be in the snapshot that the tree serves now.
- Text is kept as plain text (`plain_text.ts`): no `<` or `>`; no character that nobody
  sees (control and format characters, among them the zero width ones, the marks of a
  direction and the tag characters, private use, the fillers); one ordinary space for
  spaces of any kind; eight marks on a character at most. Two kinds of unseen character
  stay where a word is written with them and nowhere else: a zero width joiner or
  non-joiner between a letter or a mark and a letter of a script that writes with one
  (Arabic, the scripts of India, Sinhala, Burmese, Khmer and a few more), and a
  selector of a variation right after an ideograph. Format characters that are seen,
  like the Arabic end of a verse, stay. A text with nothing to see in it is an empty
  one: such a name is no name, and such a note is refused.
- Whatever cannot be kept is one 422 that repeats nothing of it. A session changes its
  answer 30 times in an hour; a refused one does not count.
- A tree keeps what 5,000 visitors said. One more is 409 `E_TREE_VISITORS_FULL` until
  whoever keeps the tree erases some; whoever already has a record still changes it,
  and whoever keeps the tree is never refused.
- The record outlives the link its visitor came in with and a new passphrase. It holds
  what was typed and chosen, the link, and two moments: no address, no browser. The
  session is kept as a hash of its cookie entry, which no answer tells.

### Feedback (`/api/v1/trees/:slug/feedback`)

"Something is not right": a note for whoever keeps the tree. Types in `feedback_api.ts`,
the reader in `domain/visitor/feedback_note.ts`.

`POST /feedback` with `{ text, personId?, page? }`, tree unlocked → 201
`{ id, createdAt }`, `no-store`. `text` is plain text with its lines, 1 to 1000
characters. `personId` has to be in the served snapshot. `page` is the kind of page it
was sent from, one of `cover`, `thread`, `person`, `fan`, `search`, `facts`, `lineEnds`,
`timeline`, `map`, `surnames`, `sky`, `journey`, `who`, `familyTree`: never an address.
422 `E_INVALID_FEEDBACK` for anything else, 429 `E_TOO_MANY_FEEDBACK` with
`Retry-After` after 10 in an hour from one session, 409 `E_TREE_FEEDBACK_FULL` when 500
notes of the tree wait (`new` or `seen`). A note is tied to what its session said about
itself, whenever that was said.

### Who keeps a tree

Whoever came in with the **passphrase** keeps the tree and reads what its visitors said
and sent: one rule, `domain/tree_keeper.ts`, asked by `TreeDoor.keeper` for each of
these routes and by the summary for `keeper: true`.

| Method | Route           | Answer                                                                                                               |
| ------ | --------------- | -------------------------------------------------------------------------------------------------------------------- |
| GET    | `/visitors`     | 200 `{ visitors, page, perPage, total }`: whoever answered last comes first.                                         |
| DELETE | `/visitors/:id` | 204, erased for good. 404 `E_VISITOR_NOT_FOUND`. The notes of that session stay, from nobody.                        |
| GET    | `/feedback`     | 200 `{ feedback, page, perPage, total }`, newest first. Each note has its `state` and `visitor`, or `null`.          |
| PATCH  | `/feedback/:id` | `{ state }`, one of `new`, `seen`, `done` → 200 with the note. 422 `E_INVALID_FEEDBACK`, 404 `E_FEEDBACK_NOT_FOUND`. |
| DELETE | `/feedback/:id` | 204, erased for good. 404 `E_FEEDBACK_NOT_FOUND`.                                                                    |

All are `no-store`. A session from a link gets 403 `E_KEEPER_ONLY` on each of them, and
a browser that is not inside the 404 of a locked tree. Pages have 50 rows and are asked
with `?page=2`; anything that is no page number is the first. A row of another tree is
a 404 like one that does not exist.

## Assistants (`/mcp`)

A remote MCP server: the owner's AI chat app asks questions about **one** tree and can
change nothing. Off unless `MCP_ENABLED=true`: every address below then answers the 404 of
a route that does not exist. A tree takes part only after `tree:policy --assistants=allowed`.
Every address is made from `APP_URL`, never from the request.

### Routes

`authorize` gives each question an encrypted cookie of its own, `__Host-monkiroots_asking_<half of
the hash of its id>` (15 minutes, `Secure`, `HttpOnly`, `SameSite=Lax`, path `/`; without the prefix
and `Secure` when `APP_URL` is plain http, on a laptop). So two that are asked at once can both be
answered. A browser holds 10; one more takes the oldest away. The consent routes read them, with
that of the unlocked trees, and an answer takes its own away. No other one reads or sets a cookie. All say `no-store`. A
pinned test lists those that write without the same-site check of the POST routes above.

| Method      | Route                                         | Answer                                                                                               |
| ----------- | --------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| POST        | `/mcp`                                        | One JSON-RPC message in, one JSON answer out: no stream, no session. The bearer token opens it.      |
| GET, DELETE | `/mcp`                                        | 401 without a token, else 405.                                                                       |
| GET         | `/.well-known/oauth-protected-resource[/mcp]` | RFC 9728. The resource is `APP_URL/mcp`.                                                             |
| GET         | `/.well-known/oauth-authorization-server`     | RFC 8414. S256 only, scope `read` only, public clients only, `iss` in the answers.                   |
| POST        | `/api/oauth/register`                         | RFC 7591, without a secret. 201 with the `client_id`.                                                |
| GET         | `/api/oauth/authorize`                        | Keeps the question and sends the browser to `/connect?request=<id>`.                                 |
| POST        | `/api/oauth/token`                            | `authorization_code` and `refresh_token`.                                                            |
| POST        | `/api/oauth/revoke`                           | RFC 7009. 200 whatever the token is; either token ends the whole connection.                         |
| GET         | `/api/v1/oauth/requests/:id`                  | `AssistantRequest`: who asks and the unlocked trees that take assistants. 404 `E_REQUEST_NOT_FOUND`. |
| POST        | `/api/v1/oauth/requests/:id/approve`          | `{ tree, passphrase? }` → 200 `{ redirectUrl }`. Same-site JSON, like every POST of a tree.          |
| POST        | `/api/v1/oauth/requests/:id/deny`             | `{}` → 200 `{ redirectUrl }`, with `error=access_denied`.                                            |

**The door of `/mcp`**, in this order: an `Origin` other than the app's is 403; no valid
access token is 401 with the `WWW-Authenticate` that names the metadata; a batch is 400;
over 120 calls a minute from one connection is 429 with `Retry-After`; GET and DELETE are 405. Only `initialize`, `ping`, `server/discover`, `tools/list` and `tools/call` are served:
any other request gets the JSON-RPC error -32601, and an unknown notification 202 and nothing
else. After 30 s any answer is given up with 504: a call that still waits for its turn is then
dropped, and so is that of whoever hung up. One that runs keeps its slot until it ends, 60 s at most. A body over 64 KB
is 413, here and on the OAuth routes.

**Consent.** Only the browser that was sent to `authorize` may see, approve or deny its question:
in any other one it is `E_REQUEST_NOT_FOUND`, as if it did not exist. A tree that does not exist, one that refuses assistants, a wrong passphrase
and a tree that is not unlocked in that browser all give the same 404 `E_TREE_NOT_FOUND`.
Attempts count in the limit of `/unlock`, together with it. An answered or expired
question is `E_REQUEST_NOT_FOUND`.

**Who asks** is judged by the redirect address, never by the name that the client gives
itself: `known` (the two exact callbacks of one chat vendor, which are written in
`redirect_uri.ts`: the one exception to "no domains in source code", because an address that
could be configured would prove nothing), `local` (loopback) or `unknown`.
Addresses must match exactly what was registered; only the port of a loopback one may
change. Until the address is known to be registered, nothing is redirected: the browser
gets a plain page. A mistake from an `unknown` client gets that page too.

### Lifetimes and limits

`app/domain/oauth/limits.ts`.

| What                     | How long                                                                         |
| ------------------------ | -------------------------------------------------------------------------------- |
| A question               | 15 minutes, 20 waiting per client                                                |
| A code                   | 5 minutes, once. A second use ends the connection                                |
| An access token          | 1 hour                                                                           |
| A connection             | a year from the consent, however much it is used; then the person is asked again |
| A refresh token          | 60 days, replaced at every use                                                   |
| A repeated refresh       | 10 seconds, see below                                                            |
| A client nobody approved | 24 hours, 5,000 at most (the oldest goes, never one with a question waiting)     |
| Refreshes                | 60 in an hour and 20,000 in all; one more ends the connection                    |
| Connections of a tree    | 10; one more ends the one that was used longest ago                              |

**Refreshing.** `client_id` is required, here and to revoke, and has to be that of the token. A
refresh token works once and gives one pair. The same token again within 10 s, while the
refresh token of that pair is still unused, gets **the same pair** and nothing new is made: a
lost answer, or two refreshes at once. Later, or once that pair has refreshed, it is a theft and
ends the connection, however long after. A refresh token that nobody used in 60 days is
only invalid. So a connection has one chain of tokens.

What the 10 s allow: somebody with a copied refresh token who repeats it within 10 s of its owner,
every time, gets the owner's own tokens and is not noticed until the year ends. They get
no chain of their own, and the first time that they come later, the connection ends. A retry is
also accepted when the new access token was already used, because two refreshes of an honest
client at once look like that.

**What is kept.** A used refresh token is never forgotten while its connection lives: its hash, the
connection, when, and for a moment its salt. When a connection is ended, its tokens and
these rows go in the same step, and the connection itself stays 30 days for the list of the owner. One
that is past its year, or that nobody used for 60 days, opens nothing from that moment, and the next
cleaning ends it in the same way. Instead of forgetting, a connection that
refreshes too much ends. An access token lasts an hour, so a client that is used day and night
makes 8,760 rows in a year, about 1.6 MB with the indexes; 20,000 take 3.6 MB.

**How the pair is made.** Only hashes are stored. The pair is worked out from the used token,
`APP_KEY` and a random salt in the row of that token, which is erased once the pair refreshes, or
after the 10 s, with the next cleaning or a call of that connection, which looks at most once a
minute. So the key and an old token do not give the later ones. With another `APP_KEY` the tokens go on
working, and only a retry that falls across the change ends its connection.

Per address and minute: register 300, authorize 120, token 600, consent 120, `/mcp` 1,200.
Codes, tokens and questions are kept as SHA-256 only. There is no scheduler. The cleaning runs
when a client registers, is approved, asks or gets a token, and when the owner runs
`tree:connections`.

**A connection belongs to one tree** and is checked again on every call: not revoked, the
same passphrase as when it was made, less than a year old, and a tree that still takes
assistants. A call that waits for its turn is checked, and its tree read, when the turn comes. So
`tree:passphrase`, `tree:policy --assistants=refused`, `tree:connections --revoke` and the
revoke endpoint end it at once, and for good.

### What the tools read

The snapshot that the app serves right now, decoded and annotated by the same code as the
worker of the web app, and nothing else: living persons, doubtful places and estimated
years follow the rules of the app because the answers are made after them. No tool reads
the import. One in-memory copy per snapshot, two at most.

- A person is `{ id, name, living, gender, born, died, estimated_year, birthplace,
reliability, generation?, relation?, path }`. `born` and `died` are `{ year, about }`,
  signed, and `null` for a year that is not credible (below): `get_person` has it as written,
  and filters, orders and groups by year leave it out as well. `birthplace` is `{ name, country, approximate, doubtful, corrected? }`: a doubtful one has no
  country, and a corrected one has the country that whoever keeps the tree gave. `relation` is `{ es, en }`. `path` is the address in the app, without the host.
- `viewer` is optional everywhere and means the root of the tree.
- Pages have 25 rows, 100 at most, with `total` and `next_cursor`. A cursor only goes on
  with the same question on the same snapshot.
- An answer is the structured content and the same JSON as text. Above 150,000 bytes of it
  the tool refuses in one sentence, as it does with everything that makes no sense
  (`isError`). Arguments that do not fit the schema and unknown tools are answered by the SDK,
  whose sentence names the argument or the tool that was sent: it tells the caller what the
  caller wrote, and it is not logged. It is the size that reaches a single line of some 400 generations or more.
- Counts of paths are text, because they can have more digits than a number holds.

| Tool                                 | Takes, besides `viewer`                                                                                                                       | Gives                                                                                                                                       |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `get_tree_overview`                  |                                                                                                                                               | persons, ancestors per generation, deepest generation, earliest person, countries, surnames, reliability, living policy, snapshot           |
| `search_people`                      | `name`, `born_from`, `born_to`, `birth_country`, page                                                                                         | persons, best match first; `capped`                                                                                                         |
| `get_person`                         | `person`                                                                                                                                      | the whole sheet: events, titles, occupations, other names, parents, partners, children, siblings, relation, `path_count`                    |
| `get_relationship`                   | `person`, `other` (no `viewer`)                                                                                                               | what each is to the other, the nearest common ancestors and a way to each                                                                   |
| `list_ancestors`, `list_descendants` | `person` (no `viewer`), `generation_from`, `generation_to`, `born_from`, `born_to`, `birth_country`, `surname`, `gender`, `reliability`, page | persons by generation and the count of each generation                                                                                      |
| `get_line`                           | `ancestor`, `lines` (1 to 5)                                                                                                                  | the shortest chain of persons, and others when asked; `path_count`, `left_out`                                                              |
| `get_longest_lines`                  | `documented_only`, `grandparent`                                                                                                              | the longest line through each grandparent, its end and who makes it legendary; every person when one grandparent is given                   |
| `list_line_ends`                     | `missing`, `generation_from`, `generation_to`, `birth_country`, `through`, `reliability`, page                                                | the persons where lines stop, counted by generation, country and grandparent                                                                |
| `query_people`                       | see below                                                                                                                                     | persons with their measures, or groups                                                                                                      |
| `get_journey`                        | `through` (a grandparent), `generation_from`, `generation_to`                                                                                 | for each generation: known ancestors, countries of birth with counts, the typical year, and which countries appear, lead or are left behind |
| `list_facts`                         |                                                                                                                                               | the curious facts of the app: `kind`, `details`, persons                                                                                    |
| `get_coincidences`                   | `limit` (50 at most)                                                                                                                          | ancestors born on the viewer's day, namesakes, ancestors reached by several lines                                                           |

**`query_people`** looks through a `scope`: `ancestors` (default), `descendants` of the
viewer, or `all`. Filters add up: years of birth and death, countries, `surname` and
`given_name` (whole words), `gender`, `reliability`, portrait, doubtful or corrected birthplace, generation,
and the least and most `lifespan`, `children` and age at a child's birth. Then either
`sort_by` and `direction` with pages, or `group_by` (century, decade, country, surname, given name,
generation, gender) with a `measure` whose known count, least, median and greatest come
back for each group. With `given_name`, `sort_groups_by=handed_down` gives the longest run
of parents and children who share it. Filters of generation need a scope that has them.
Measures come from recorded years only, never from an
estimate, and a group leaves out who has none.

**Work.** 3 calls of one connection run at once and 10 wait; 4 and 50 for the whole server.
Neither SQLite nor its pool is what runs out: a call reads two or three rows and works on
the one thread that also serves the app, so what is bounded is that thread and the memory of
trees being decoded.

**Log.** Tool, id of the connection, outcome and milliseconds. Never an argument, an answer
or a name. Every secret has a prefix (`mr_at_`, `mr_rt_`, `mr_ac_`, `mr_rq_`) that the
logger masks wherever it shows up.

## Portrait pack (`*.tar`)

What `node ace tree:portraits` reads: a plain, uncompressed tar in the **ustar**
format, whose entries are `<personId>.webp`, at the top level.

- **The id rule.** `<personId>` is the id of the person exactly as the tree file has it.
  The import takes any text without spaces around it as an id. For a portrait it must
  also fit in a file name: no `/`, `\`, `..`, control character or leading dot, and at
  most 95 bytes of UTF-8 (what fits in a ustar name next to `.webp`). Case, accents and
  Unicode form count. Somebody whose id does not follow the rule simply cannot have a
  portrait: the import takes them as always, and the command says how many there are.
- **Only regular files.** Folders, links, extended headers, long names and names in two
  parts are refused, and so are two entries for one person, a pack without entries, a
  damaged header, an archive that is cut short and anything after its end.
- **Only still WebP without metadata**, checked by the bytes and never by the name: a
  `RIFF`/`WEBP` container with one `VP8 `, `VP8L` or `VP8X` picture. An animation, EXIF,
  XMP and a colour profile are refused, the chunk as well as the flag that announces it.
  An `ALPH` chunk may stand before a `VP8 ` picture when its flag is set. Any other
  chunk, order or repetition is refused, and so are reserved bits in `VP8X`, a pad byte
  that is not zero, bytes after the end and a canvas that is not the size of its picture.
  The pixels are not decoded.
- **Limits.** 1,024 pixels on each side, 300,000 bytes an image, 20,000 entries and
  1,000,000,000 bytes the whole pack.
- **All or nothing.** One bad entry refuses the pack with `E_INVALID_PORTRAIT_PACK`, the
  number of the entry and the rule, and nothing changes. The message never says the id.
- Entries of people who are not in the served import are counted and skipped.

## Tree pack (`*.tree.json.gz`)

What `node ace tree:pack` writes: gzip of `encodeSnapshot(tree, exportedAt)` plus
`parserVersion`, the `PARSER_VERSION` that read the export, **not redacted** and
with its cycles. The rest is the wire format of version 1, with the ids of the places, so `tree:import` reads it like the export document and gives the same
result. The same export always gives the same bytes. Treat it like the export.

A pack without `parserVersion`, or with an older one, is refused with
`E_OUTDATED_PACK` by `tree:import` and `tree:pack`, and nothing is stored: pack
the export again. The titles, occupations and other names of a pack go through
the same limits as those of an export. One whose columns do not fit together, in
which a person has an id that an export could not give (empty, or with white
space around it: the web app keeps ids that begin with a space for whoever
exists on a device only), or
with a year outside -9999 to 9999 (or 0) or more than 1,000,000 sources for one
person, is refused with `E_INVALID_TREE_PACK`. No export gives such a year: its
dates have four digits.

**Depth.** An export or a pack in which somebody has more than 1,000 generations
above them, counted after the cycles are cut, is refused as a whole with
`E_TREE_TOO_DEEP` by `tree:import` and `tree:pack`, and nothing is stored.

**Cycles.** A link that makes somebody their own ancestor is cut and counted as
`cycle_cut`. A tree that needs more than 20,000 cuts, or more than 10 rounds of
them (a cut can promote another preferred parent, who closes the next cycle), is
refused as a whole with `E_TOO_MANY_CYCLES` by both commands, and nothing is
stored. The cycles are counted first: a tree with both problems gets this error.

## Place corrections (`*.json`)

What `node ace tree:places` reads, plain or gzipped. It is typed by the owner and private.

```json
{
  "version": 1,
  "corrections": [
    { "place": "Zandrobar", "standard": null, "centuries": [5, 6], "country": "GE" },
    { "place": "Fizz", "standard": "Fizz, Quarzel", "centuries": "all", "country": null }
  ]
}
```

- `place` and `standard` are `Place.name` and `Place.standardName`, compared exactly: another
  capital or space is another place. `standard` is `null` when the place has none. They are
  texts and not ids, so the list outlives a new export.
- `centuries` is `"all"`, or a list of different whole numbers from -99 to 100. A century is
  `floor(year / 100) + 1` of the signed `year` of the event, the one the app shows, also for
  a range or an "about". It is not the century that the app writes, where 500 is still the 5th:

  | Century | Years        |
  | ------- | ------------ |
  | 5       | 400 to 499   |
  | 1       | 0 to 99      |
  | 0       | -100 to -1   |
  | -1      | -200 to -101 |

- An event without a year is reached by `"all"` only.
- `country` is a code of ISO 3166-1 in capitals, from `COUNTRY_CODES`: the event was in that
  country of today. `null`: the placement cannot be believed.
- At most 20,000 corrections and 8 MB, in UTF-8. The file is refused whole for an unknown or
  missing key, a key written twice at any level, a text that is empty or has a control
  character or half of a surrogate pair, or two corrections of the same pair of texts that
  share a century (`"all"` shares every one). The error is `E_INVALID_PLACE_CORRECTIONS`,
  with the position of the correction, from 1, and the rule: never its text.
- The list is in the table `place_corrections` and no route serves it. It travels as the
  country of each event it reaches, after the redaction of the living.

## Database snapshot (`monki-roots-<time>.sqlite.gz`)

What `node ace db:snapshot` writes: gzip of a whole SQLite database, **not
redacted**. `<time>` is UTC, `20261223T040506Z`. A file has this name only when it
is complete and passed `integrity_check`. Tools that copy backups may rely on
`backups/monki-roots-*.sqlite.gz`; every other name in the folder is private to the
command.

## Errors

`{ "code": "E_ROUTE_NOT_FOUND", "message": "…" }` with the matching status. In
production a 5xx always says `E_INTERNAL_SERVER_ERROR` and nothing else. A route that
does not exist always says "There is no such route": no 404 repeats the address, which
may have the id of a person, and none is logged.

Requests refused before any route have the same body: 400 `E_BAD_REQUEST` (an
address that does not decode, unless it is of a portrait, no `Host`, not HTTP), 408 `E_REQUEST_TIMEOUT`, 413
`E_PAYLOAD_TOO_LARGE`, 417 `E_EXPECTATION_FAILED`, 431 `E_HEADERS_TOO_LARGE`.

## Everything else

- `GET /robots.txt` disallows everything.
- Any other GET outside `/api`, `/mcp` and `/.well-known` that matches no file returns the web app shell.
- Static text files from 1 kB up are sent with `Content-Encoding: br` or `gzip` when the
  request accepts it, with `Vary: Accept-Encoding` and an `ETag` for each encoding. The
  cache policy does not depend on the encoding. A range is always of the plain file.
- Every response carries `X-Robots-Tag: noindex, nofollow`, those refusals
  included. A reverse proxy must add it to the errors it answers itself.
- So does every response carry `Content-Security-Policy`, `X-Content-Type-Options:
nosniff`, `Referrer-Policy: no-referrer`, `Cross-Origin-Opener-Policy:
same-origin` and `Cross-Origin-Resource-Policy: same-origin`
  (`app/domain/protective_headers.ts`). No domain is in the policy.

## Genealogy domain (`@monkiroots/shared`)

Pure functions in `packages/shared/src/domain/genealogy`, one concept per file.
The API and the web app import them and never write them again.

- `TreeData` is a tree as plain lists. `buildTreeGraph(tree)` indexes it once;
  every calculation takes that `TreeGraph` and the id of the person to look from.
- Ancestry follows **preferred** parent links, at most one father and one
  mother. The rest are in `graph.alternateParentLinks`. Links that close a
  cycle are left out and listed in `graph.cycleWarnings`.
- Who is the father and who the mother is told by `graph.fatherOf` and `graph.motherOf`,
  never by `ParentLink.role`, which is what the file says (**Father and mother**).
- Years are signed: 50 BCE is `-50`. There is no year 0 and no `Date`.
- Path counts and pedigree positions are `bigint`. `JSON.stringify` throws on
  them; `structuredClone` and `postMessage` carry them. In a `FeedFact` there is
  one: `pathCount` of `ancestors_reached_by_several_paths`.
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
| `ageAtDeath`, `parentAgesAtBirth`, `isAliveInYear`    | `null` when the years cannot tell; an age also from a limit or above 110                                      |
| `lifeSpans`, `aliveInYear`                            | a row per ancestor for a timeline; those alive in a year                                                      |
| `originsByCountry`, `originsByCentury`, `migrations`  | birth countries of the ancestors, the same by century, children born in another country than a parent         |
| `lineEnds`                                            | ancestors without recorded parents, those with only one, and totals per grandparent                           |
| `treeFacts`, `feedFacts`                              | true sentences as values: those of the cover, and those plus the ones for a feed                              |
| `treeStats`                                           | cover numbers: ancestors, depth and birth countries from the root, everything else over the whole tree        |
| `paternalSurname`                                     | the surname a person passes on, and the mother's part when a relative's field tells them apart                |
| `surnamesInOrder`                                     | the 2^g surnames of one generation in the traditional order, and their counts                                 |
| `surnameThread`, `surnameThreadsOfGrandparents`       | how far back a surname goes from father to father, and why it stops                                           |
| `ancestorSurnames`, `findSurname`                     | the surnames of the ancestors, ranked and in pages; those that contain a text                                 |
| `matchingSurnames`, `surnameCarriers`                 | the ranking for those that contain a text; the ancestors with one surname, nearest first and in pages         |
| `surnamesByGeneration`                                | known ancestors, different surnames and the most frequent ones of each generation                             |
| `unsharedSurnames`                                    | for each generation, how many ancestors carry a surname that nobody else in it does                           |

### Rules

**Father and mother.** The recorded role chooses which links are followed: one preferred
father and one preferred mother for each child, the first of each. The place of each is
decided after that, and after the cycles are cut, so it never changes who is followed:

- A parent whose known gender contradicts the role takes the place of their gender, when it
  is free or belongs to somebody who has to leave it too. A swapped couple is put right, and
  a woman alone in the place of the father is the mother.
- Otherwise everybody keeps the recorded place: two parents of one gender, and a parent of
  unknown gender. With neither a role nor a gender, a parent takes the place that is left.

Branches, sides, pedigree numbers, lines and surnames follow these places, in the web app,
the API and for assistants alike. A branch such as `mothersFather` names a place: in a
couple of one gender whoever is in it may be a woman. So the texts take the side from the
branch and the word from the gender of the person (`grandparentWord` in the web app).

**Cycles.** `cutCycles(links, { rootId, persons })` climbs the preferred links
depth first: from the root, then from every person not visited yet in id order;
father, mother, unknown role as recorded, then by id. A link back to somebody on the
current path closes a cycle, and one link of that cycle is cut:

- `impossible_dates`: the parent's best known year is not earlier than the
  child's. The largest difference goes, then the smallest child id.
- `back_edge`: no link of the cycle is impossible, so the closing one goes.

Pass `persons`, or no link can be found impossible. The order of the links does
not matter. An import never fails because of cycles: it reports the cuts.

**Credible years** (`credible_years.ts`). What places somebody in time, never what their
own page shows as written:

- A year before 5000 BCE (`EARLIEST_CREDIBLE_YEAR`) is no date: "9999 BC" means "unknown".
- "Before 1700" (`/+1700`) and "after 1700" (`+1700/`) are only limits. With dated descendants
  their estimate places the person, kept on the right side of the limit. With nothing else the
  limit does, flagged as an estimate.
- A birth and a death more than 110 years apart (`LONGEST_PLAUSIBLE_LIFE`) contradict each
  other. The one nearer to what the children say stays, else to what the parents say, else the
  death. A mere limit never wins over a date. The other is worked out, 60 years away, and whoever
  has a birth that is not used is dated by the one worked out, never by the death.
- Without a birth, a death more than 110 years after somebody was born to them is not used.
- A year of somebody living decides none of this. It only dates parents without any date.

`recordedYearOf` and `credibleYearOf` give a recorded year only when it can be true. A limit
is told, as an estimate, only when nothing else places the person. Lists, cards, facts, the map,
the fan and the assistants' tools take years from them (`PersonBrief`). A birth recorded after
that of a child, or long before every child, stays as it is: nothing says which one is wrong.

**Estimated years.** A person's year is the credible birth, else the death. Without
either it is the earliest year, known or estimated, among their children minus
`generationYears` (30). Without dated descendants there is none.

**Reliability.** `legendary` when the known or estimated year is before the
cutoff (1500). Otherwise `documented` with sources, `unsourced` without or when
nobody counted them. Living persons, and persons with no year and no estimate,
are never legendary.

**Spanish ordinals.** Before a masculine noun, numbers that end in 1 or 3 take
`.er` (`3.er abuelo`, `21.er abuelo`), except those that end in 11 (`11.º`).
Every other masculine is `.º`, every feminine `.ª`.

**Life spans.** The years are the credible ones. A recorded year is exact, also when its date says "about". With
one of the two, the other is 60 years away and flagged; so is a death recorded
before the birth. With neither, the life starts in the estimated year. A living
ancestor needs a recorded birth, `to` is `null`, and nothing is estimated about
them. `lifeYearsOf` is the same for one person. `untilYear` is required, usually the present year: an estimated death is
never later, and whoever would begin after it is left out. `lineEnds` does not estimate a year for the living either.

**Origins** look at the ancestors, the viewer not included, and count what the
snapshot tells, so living ancestors count only under `full`. Approximate
countries have a count of their own. All three can be limited to some years; for a
migration they are the years in which the child was born. A migration needs two certain countries;
a child whose parents come from one country counts once.

**Facts.** `feedFacts` gives those of `treeFacts` first, then the others, always
in the same order. Living persons are never named, and nothing recorded about them
changes a fact. They are not counted either, except in three facts that count
positions of the tree, whoever fills them: `known_ancestors_by_generation`,
`ancestors_reached_by_several_paths` (`count`) and `deepest_line_by_grandparent`
(`generations`). The viewer's own birthday may be told to the viewer. Among equals the smallest id or the first in
alphabetical order wins; each generator says which.

- Ages of parents come from formal dates without "about"; those outside 14 to 80
  are taken for errors, and so is a life of more than 110 years. They can be one too many when a date has no month or day.
- `longest_lived_ancestor`, `youngest_parent` and `oldest_parent` have
  `documented`. The record is taken among persons with a source (for the ages of
  parents, parent and child both), and only without any among everybody: then
  `documented` is `false`, and the sentence hedges ("según un registro sin fuentes"). A `sourceCount` of `null` is
  no source. The field is always there; the type of the first one has it optional,
  for readers written before it.
- A text shared by fewer than two ancestors is never "the most common".
- "Known N of 2^g" counts positions of the pedigree: somebody reached by two
  paths fills two. It looks at 50 generations at most, so its numbers are exact.

**Surnames** (`surnames/`). A field may hold two surnames, and only the fields of
relatives tell where the first one ends. `basis` says whose, in this order:

- `father`: the field begins with his paternal surname. When nothing tells
  where his ends either, his children do (below), so both have the same key and
  a thread never has more persons than its surname has carriers. A father with
  another surname tells nothing, and his son is asked as at the top of a line.
- `mother`: without a father or a surname of his, the field ends with the
  mother's paternal surname, and the words before it are the father's.
- `children`: neither parent tells. For a father, the fewest words that begin his
  field and that of a child; one who shares no surname with him says nothing. For a mother, the first words of
  her field with which her children's end, after words that begin their
  father's; a child with nothing after the father's part, or without a father's
  part, says nothing, and the others must agree.
- `whole`: nobody tells. The field counts as one surname, although it may be two.
- No surname ends in a particle or a conjunction because of these rules: "Glim
  Tarn" and "Glim Fizz" share "Glim", "de la Tarn" and "de la Fizz" nothing.
- `recorded` is the whole field, to show "Glim (recorded as Glim Tarn)".
- Spellings that differ in case, accents or spaces are one surname (`foldText`);
  a doubled letter makes another. The `key` is folded and never shown.
- Texts are cut and cleaned like the titles of an import, and lose their zero-width
  and direction characters; the `key` loses the two joiners too. A field without a
  letter is no surname.
- A thread counts its first person: `generations` is 1 for a surname that the
  father does not carry. `earliest` is its last person, `earliestDated` the
  farthest one with an exact year (`exactDate`, birth before death).
- An ancestor counts once, in the nearest generation, however many paths lead
  to them. `surnamesInOrder` counts positions instead, as `bigint`, and lists
  them up to level 10; `surnames` is `null` when nobody is known there.
- `surnameCarriers` takes the `key` of another answer and is `null` when no
  ancestor of this viewer carries it.
- The living count like everybody else: call `redactLiving` first. `ExactYear` and
  `centuries` date them too when the snapshot does; the web app takes no year from here.

**Centuries** are signed and there is no century 0: 1801 to 1900 is 19, 100 to 1
BCE is -1.

**Birth countries.** `treeStats` counts those of the root's ancestors, the root
not included. `distinctBirthCountries` has the certain ones only;
`approximateBirthCountries` counts the further ones that only `approximate`
places name, so the two add up to all of them.

**The journey** (`domain/journey` of the web app) counts generation by generation:

- An ancestor reached by several paths counts once, in the generation of the **shortest**
  one, the father's side first, as on the star chart. A filter never moves them.
- A birth has a country only when `certainCountry` gives one. An approximate country is
  "place unknown", and so is a birth without a place. Nothing tells why a place is missing.
- A birth that the owner corrected counts in the corrected country, in the rows, the river and
  the news. It has no dot: the page counts it among those whose point is not known.
- The typical year is the one in the middle of the recorded births, the earlier of two. With
  none recorded it is the middle of the recorded deaths, 60 years earlier as on the timeline,
  with "c.". Neither the living nor the dead without a date give a year: one worked out from
  their children would tell a dead one from a living one.
- A step counts **different people**, and the sentence says so ("4 antepasados distintos").
  "Known N of 2^g" of the facts counts positions, so with somebody repeated it is larger.
  Next to it goes how many there could be if nobody repeats, `2^g` up to generation 10, then
  nothing. Through one grandparent or from a followed country on there is no such number:
  whoever is nearer by another line stays at that step, so it could be exceeded.
- **News.** A country _appears_ at the first step with somebody born there; the country of the
  viewer, or without it the largest one of the first step with a known place, never does. It
  _becomes the largest_ when it has more than each of the others and another one did before: in
  a tie the one before stays. It _is left behind_ at its last step, if it was seen before that
  one and places are known farther back. The _legend_ begins at the first step where
  more than half of those with a recorded year were born before the cutoff of the tree: a
  death before it counts, a later death without a birth counts against. Choosing whom to follow is never news,
  and a country of the steps before does not appear again.
- Following a country from a step keeps those born there at that step and their own
  ancestors; the steps before stay whole. A filter that leaves nobody is dropped, from the
  address too.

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
- A historic polity gives way to a country of today to its left, which is then
  certain: `Košice, Slovakia, Czechoslovakia` is `SK`, and so it is before
  something too broad (`Croatia, Yugoslavia`). An unknown name after the country
  makes it approximate. With a subdivision between the two the polity stays: the
  first part of `Lebanon, Pennsylvania, British America` is a town.
- `precision`: `point` with coordinates. Otherwise `locality` when something
  comes before the part that decided, `country` or `region` when nothing does,
  and `unknown` when nothing matched. One exception: a single part before the
  country that is a known subdivision of it is a `region` (`Jalisco, México`),
  unless the name is also a town's (`Puebla, México`, `Madrid, España`). Those
  have a `*` in `subdivision_names.ts`, or are in the table below. Two parts or
  more are always a `locality`: `Puebla, Pue., México`.
- `approximate`: the text has a doubt anywhere (`of`, `near`, `cerca de`,
  `prob.`, `?`, brackets, `unknown`), the polity covered several countries of
  today, an unknown name follows the part that decided, or an ambiguous name
  took its default. A capital `De` belongs to the name (`De Soto`).
- A polity that no single country can stand for (Roman Empire, Gaul, Hispania,
  Austria-Hungary, Soviet Union…) matches nothing, and neither does land that
  today's borders divide (Silesia, Pomerania, East Prussia). A province before it
  decides. `isTooBroadPlace(text)` says whether a text ends in one of them, or in
  a continent or another part of the world.
- Coordinates never give a country: without a known name `countryCode` is
  `null` and `matched` is `coordinates`.

**Out of its time** (`genealogy/out_of_its_time.ts`). An event in a land before the records
of the old world could reach it has a doubtful place. Most are a standardised place with the
same name on another continent, and a few are true: the rule cannot tell, so nothing says why.

| Land of today                                                                               | First year |
| ------------------------------------------------------------------------------------------- | ---------- |
| North, Central and South America and the Caribbean (region 019 of UN M49), except Greenland | 1492       |
| Australia                                                                                   | 1606       |
| New Zealand                                                                                 | 1642       |

- Every other land is right at any year.
- A birth or a death without a year is judged by the family (`latest_undated_year.ts`). A
  person is born before their children, so the last year of the birth is the smallest, over
  the children, of the last year of the child's birth minus `EARLIEST_PARENTHOOD` (12). A
  recorded birth counts by its own last year, read as below, whatever the children say; one
  without a year passes on what its own children, or a death with a year, tell. The birth
  comes before that death as well, and an undated death within 120 years after the birth.
  The facts about the ages of parents keep their own 14: they leave out ages that are most
  likely errors, and this limit takes a place away, so in doubt it keeps it.
- Without a year in the person nor below, the place is kept, and so is that of a marriage
  without a year.
- The links that bound are those of a **biological** or **unknown** lineage, whether ancestry
  follows them or not: two fathers on record were both born before the child, whoever is the
  right one. An **adoptive** or a **step** link does not bound, also when ancestry follows
  it, because such a parent can be younger than the child. Links cut for closing a cycle do
  not count, and when an alternate link closes one, it gives way and never a followed one.
- So an undated ancestor can still be shown in such a land: above a step or an adoptive
  link, or above somebody whose recorded birth is later than their own descendants allow.
- That is worked out once for each `TreeGraph`, in one pass, when the first event without a
  year in such a land is asked for. It reads the years the graph holds and nothing else:
  under `name_only` a living child has none and bounds nobody.
- The country decides. A place with coordinates and no country is judged by its point, with
  coarse boxes around the same lands (`land_of_a_point.ts`).
- An event with a year is judged by the last one in which it may have happened
  (`latest_year.ts`), read from its formal date, else from its text: the end of a range, 10
  years more for "about", and 120 more, the longest assumed life, for a date with no end
  ("after 1480").
- It is judged for each event when it is read, never stored: one place can be right for a
  person of 1700 and wrong for one of 500. So a tree imported before the rule needs no new
  import, and `countryCode` of a `Place` in a snapshot is still what the import read.
- `eventPlace(graph, event)` is the only way from an event to its place. Out of its time it
  gives the written `name` alone: no country, coordinates nor `standardName`. `eventCountry`,
  `certainCountry` and every fact, count, map, colour and card read it from there.
  `isPlacedOutOfItsTime` says whether it did. A test in each package fails when another file
  reads the places of a tree (`readsPlaces`).
- The app shows the written text in full, also when it names the wrong country, with the
  mark right after it: "… · lugar dudoso" (`writtenPlacePhrase`).

**Corrected by the owner.** `LifeEvent.correctedCountry` is what whoever keeps the tree says
of the place of one birth, death or marriage (see "Place corrections"). Absent, they said
nothing. `eventPlace` weighs it, before the rule above, and nothing else reads it
(`readsCorrections`, in the same tests). `placeStanding` says which one holds:

| `correctedCountry`                | `placeStanding`                 | `eventPlace` gives                                       |
| --------------------------------- | ------------------------------- | -------------------------------------------------------- |
| absent                            | `recorded` or `out_of_its_time` | the place, or the written name alone                     |
| the country the place already has | `vouched`                       | the place, for certain, also out of its time             |
| another country                   | `corrected`                     | the written name and that country, for certain, no point |
| another one, before its time      | `doubted`                       | the written name alone                                   |
| `null`                            | `doubted`                       | the written name alone                                   |

- The app never says that the record names the corrected country: "… · ubicado en Georgia por
  quien cuida este árbol". The page of a person adds a note with the reason (`placeNote`).
  The note of a doubtful place without a year speaks of the person and their descendants, not
  of the year.
- An event without a year that the owner corrected is never judged by the family: it is in
  the country they say.
- A distance needs a point, so none is measured to a corrected place.

**Ambiguous names** (`ambiguous_names.ts`) take the country of another part
when it is one of their candidates. Without one:

| Name                                                                                                                             | Alone                                              |
| -------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| León, Córdoba, Guadalajara, Santiago, Toledo, Valencia, Cartagena, Mérida, Durango, Granada, Santander, Limburg, Brabant, Ulster | unknown                                            |
| Friburgo, Neuenburg, Tessin, Tesino, Wallis (Swiss cantons in other languages)                                                   | unknown                                            |
| Georgia                                                                                                                          | `GE`, approximate; `US` next to a county or a city |
| Galicia, La Rioja                                                                                                                | `ES`, approximate                                  |
| Guadalupe, San Bartolomé, San Martín, Santa Elena, Santa Lucía                                                                   | the island, approximate                            |

### Snapshot, version 1

The format of tree packs, of the stored source of an import, and of what was
served before version 2. `encodeSnapshot(tree, generatedAt)` gives a
`TreeSnapshot`, plain JSON; `decodeSnapshot` reads both versions and throws
`UnsupportedSnapshotVersionError` for any other `v`, and for a version 1 that it
cannot read. It does not check version 1 value by value: `tree:import` does that
for packs.
Two things it does check: a column of `persons` with fewer values than there are
persons is refused, and only an exact `0` in `persons.living` is a dead person.
Any other value is read as living.

- One array per field; the same position is the same person, link, couple or place.
- `strings` holds repeated texts once. A reference of `-1` is `null`.
- Links and couples name a person by row; `-1 - n` is an id without a row, in `strings[n]`.
- Events list only those that exist; `row` says whose they are.
- Codes for gender, role, lineage and precision are positions in lists that only grow.
- A new column is allowed within a version when older readers can ignore it and newer ones have a default without it. Any other change is a new `v`.
- `places.precision`, `places.approximate` and `places.standardName` were added that way. Without them a place reads as `unknown`, not approximate and `null`.

- `persons.titles`, `persons.occupations` and `persons.otherNames` were too. Each
  has one entry per text, and `row` says whose it is. Without them everybody's
  lists are empty.

### Snapshot, version 2

What an import serves: `encodeCompactSnapshot(tree, generatedAt)` gives a
`CompactSnapshot`, plain JSON, about half of version 1 once compressed. The tree
that `decodeSnapshot` gives back is the same one, except that the id of a place
is its position, as text (the ids of an import are made of what somebody typed,
and stay on the server), and that an event naming a place the tree does not have
names none.

- **Compatibility.** A stored snapshot of version 1 is served as it is until the
  next import or change of policy. Nothing is rewritten in place.
- **A web app installed before version 2** cannot open it: its engine rejects the
  snapshot with `E_UNSUPPORTED_SNAPSHOT_VERSION`. With a copy saved on the
  device it keeps showing that tree and says that it could not look for changes.
  Without one it shows that the tree could not be opened, and trying again does
  not help. Nothing tells the person to update. The service worker fetches the
  new build in the background, and the next time the app is opened or reloaded
  after that it reads both versions. `RUNBOOK.md` has the order that avoids this.
- **From then on**, an app that meets a version newer than its own looks for an
  update through the service worker and reloads into it, once for each tab. When
  there is none it says that this copy of the app is older than the tree. A
  saved copy it can read stays on screen. Builds from before this do none of it.
- **Deterministic.** The same tree and `generatedAt` give the same bytes: no
  column depends on anything but the order of the lists.
- **Checked.** The columns of a table have one length and no holes, every number
  is in range, every text and event is used, and no table has a key named like a
  prototype one. A year, once the differences are added, is from -9999 to 9999
  and never 0; a person has at most 1,000,000 sources; `generatedAt` is a UTC time
  as `toISOString` writes it (`2001-01-01T00:00:00.000Z`, the fraction optional).
  Otherwise it is `UnsupportedSnapshotVersionError` with `version: 2`. Keys
  it does not know are ignored; a new code or style is a new `v`.
- **Not checked**, because the tree can be read all the same: that ids are unique,
  that `rootPersonId` is one of them, that a day exists in its month, that degrees
  are on the map and that a country code is a real one.
- **Read back before it is stored.** `buildServedSnapshot` decodes what it made.
  An import or a change of policy whose snapshot does not decode fails with
  `E_UNREADABLE_SNAPSHOT` and stores nothing.
- **Text reference.** 0 is the next text of `strings` that nobody named yet, `n`
  is `strings[n - 1]`, named before. "Next" follows this order: given names,
  surnames, display names, titles, occupations, other names, texts of dates, name
  and standard name of each place, country codes.

| Column                                             | Holds                                                                                                                                                                                                                                                                                                                                     |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `v`, `treeName`, `rootPersonId`, `generatedAt`     | as in version 1                                                                                                                                                                                                                                                                                                                           |
| `strings`                                          | every text once                                                                                                                                                                                                                                                                                                                           |
| `persons.id`                                       | the ids                                                                                                                                                                                                                                                                                                                                   |
| `persons.givenName`, `.surname`                    | text references                                                                                                                                                                                                                                                                                                                           |
| `persons.displayName`                              | only names that are not the usual one: given name, space, surname, or the one of them that is not empty. `gap`: persons skipped since the last one. `around` 1: `before` and `after` go around the usual name; 0: `before` is the whole name                                                                                              |
| `persons.gender`, `.living`, `.sourceCount`        | as in version 1                                                                                                                                                                                                                                                                                                                           |
| `persons.titles`, `.occupations`, `.otherNames`    | one entry per text. `gap`: rows since the owner of the entry before, 0 for the same person. `text`: text reference                                                                                                                                                                                                                        |
| `persons.events`                                   | 1 with a birth, plus 2 with a death                                                                                                                                                                                                                                                                                                       |
| `outsiders`                                        | ids that links or couples name and `persons` lacks. They count as the rows after the last person                                                                                                                                                                                                                                          |
| `links.child`, `.parent`                           | row, as the difference from the link before                                                                                                                                                                                                                                                                                               |
| `links.kind`                                       | `(lineage × 3 + role) × 2`, plus 1 when it is not preferred                                                                                                                                                                                                                                                                               |
| `couples.person1`, `.person2`, `.married`          | rows, and 1 with a marriage event                                                                                                                                                                                                                                                                                                         |
| `events`                                           | birth and death of each person in turn, then the marriages                                                                                                                                                                                                                                                                                |
| `events.year`                                      | signed year or `null`. A death: difference from the birth of that person. Anything else, or without that birth: from the last birth or marriage with a year (0 at the start)                                                                                                                                                              |
| `events.month`, `.day`                             | 0 for none                                                                                                                                                                                                                                                                                                                                |
| `events.formal`                                    | 0 none, 1 the formal date of these numbers, 2 the same with "about", 3 a text                                                                                                                                                                                                                                                             |
| `events.original`                                  | 0 none, 1 a text, from 2 on a style of `written_date.ts` that gives exactly what was written                                                                                                                                                                                                                                              |
| `events.text`                                      | text references of those dates, in order, the formal one first                                                                                                                                                                                                                                                                            |
| `events.place`                                     | 0 none. Else counted from the row after the last place named so far: 1 that one, `n + 1` the one `n` rows before, `-n` the one `n` rows after                                                                                                                                                                                             |
| `corrections`                                      | absent without any. The events that the owner corrected, in order: `gap`, how many events, with a place or without, were passed since the last one; `country`, a position in `countries`, or -1 for a doubt; `countries`, codes in the order of their first use. Not in `strings`, where an older reader refuses a text that nothing uses |
| `places.name`, `.standardName`, `.countryCode`     | text references; -1 is `null`, and -2 a standard name equal to the name                                                                                                                                                                                                                                                                   |
| `places.lat`, `.lng`, `.precision`, `.approximate` | as in version 1                                                                                                                                                                                                                                                                                                                           |

### Redaction

**No encoder redacts.** Callers must run `redactLiving(tree, policy)` first:

| Policy      | A living person keeps                                                                             |
| ----------- | ------------------------------------------------------------------------------------------------- |
| `full`      | everything                                                                                        |
| `name_only` | id, names, gender, links without their lineage                                                    |
| `hidden`    | id, gender, links without their lineage; the names are empty and the UI shows its own placeholder |

Under the last two a living person has no titles, occupations or other names,
and `name_only` keeps the display name alone. The lineage of every link whose child is living, or not in
the tree, is `unknown`: an adoption is personal data. They also remove the
marriage event when a partner is living or not in
the tree, and every place that no remaining event names.

### Questions for the cards to share

**A card never names, dates or places a living person, and never lets a stranger tell a
living person from a dead or an unrecorded one.** So each card equals the card of a
reference tree in which no living person can be told apart:

- **By places**: whatever counts recorded ancestors or generations equals the same tree
  with every living ancestor turned dead, under every policy. A gap would tell on them,
  because a place can only have filled ones beyond it when its person is recorded, and so
  would the difference between two cards.
- **By the dead**: whatever names, dates or places somebody equals the same tree with the
  living unrecorded.
- **Both cards of surnames, together**: they equal those of the same tree with each living
  person replaced by a dead one with no surname, no dates and no places.
- **The timeline** equals that same tree: a living person counts exactly like a dead one
  without dates, by years worked out from their relatives and never by their own. So its
  count can differ from the page's under `full`: privacy outranks it.
- Where another card mixes both, each part is compared against its own reference.
- **One exception, the largest family**, is the only card with a count made as if the
  living were unrecorded: it leaves out living children and couples with a living parent. A couple with a living parent could not be
  named without telling them apart, and the sentence is about recorded people who died. It says "sin contar a los que viven", and no other card counts children or
  couples, so there is nothing to compare it with.

`living_anywhere_on_cards.spec.ts` compares them all, and counts the largest family by itself.

| Number, name or drawing                                              | Rule                |
| -------------------------------------------------------------------- | ------------------- |
| Numbers: known ancestors and generations                             | places              |
| Numbers: countries, surnames, oldest year                            | the dead            |
| Fan: filled places, "N de mis M", rings                              | places              |
| Sky: position and size of every star, ancestors and generations      | places              |
| Generations: "N de M" of each one                                    | places              |
| Longest line: how many generations                                   | places              |
| Longest line: name and year of its end, legend                       | the dead            |
| Facts: known by generation, deepest line, ancestors of several paths | places              |
| Every other fact but the largest family, and every name in a fact    | the dead            |
| Ancestor (always somebody dead): kinship degree and number of paths  | places              |
| Ancestor: name, years, country                                       | the dead            |
| One surname, and the list of surnames                                | both cards together |
| Map                                                                  | the dead            |
| Timeline: count of the year and bars                                 | that same tree      |
| Fact: largest family                                                 | exception           |

- **No kinship word stands for a living person.** A name for the dead and "mi padre" for
  the living would tell them apart. The branch of a line or of the deepest line is always
  the kinship alone ("Por mi abuelo paterno"), dead or alive, and a fact that needs
  somebody living has no card: a family with a living parent gives way to the next one.
- **A count needs somebody dead.** Without an ancestor who died there is no card of the
  numbers, the fan, the sky, the generations, a line or a fact, because a count alone would say
  that all are alive. Nor is there one of the numbers with nothing but its counts, or of
  a line whose end has neither name, year nor legend.
- The documented line stops where the legend begins, so its length also follows the years
  of the dead.
- A filled place of the fan next to "no aparece aquí" on the card of the surnames is meant
  to stay ambiguous: alive, or without a recorded surname.

The worker answers from a copy of the tree in which the living keep only their place, their
links and their gender (`ViewerCards`), so an answer is the same under the three policies.
Each field is checked in `tree_query_reader.ts`.

| Question          | Input               | Answer                                                                |
| ----------------- | ------------------- | --------------------------------------------------------------------- |
| `cardFan`         |                     | 5 to 7 rings and the recorded positions in them, or `null`            |
| `cardSky`         |                     | Each star: position, line and size; and the counts, or `null`         |
| `cardGenerations` |                     | Known and expected for each generation with somebody recorded         |
| `cardTimeline`    | `year`, `untilYear` | How many were alive that year and in the periods around it, or `null` |
| `cardSurnames`    | `level`, 1 to 4     | 2, 4, 8 or 16 surnames in the traditional order, or `null`            |
| `cardSurname`     | `key`               | The longest line of one surname through fathers, or `null`            |
| `cardAncestor`    | `personId`          | Name, kinship, years, country and number of paths, or `null`          |

- **A surname is on a card only when the dead tell it.** A place of `cardSurnames` has the
  surname of the person in it, or is `null` and the card says "no aparece aquí": nobody is
  recorded, they have no surname, or they are alive. Nothing the living have on record is
  used, not even to split a field with two surnames, so there the card can say both where
  the page says one, and a surname that only such a split tells has no card.
- `cardSky` has positions alone, in thousandths of the radius. A star is drawn the same for
  the living, the dead and the legendary, and a card with it has no hollow star, no mark of
  several paths, and no name of anybody nor of a constellation. Its counts are those of
  `cardNumbers`.
- `cardSurname` goes from father to father. Whoever has no surname a card may show, alive or
  dead, is a step and never ends the line; a dead person with a different one does, as on
  the page. The line ends at its farthest carrier who died, and the spelling is theirs. The
  year is the farthest one recorded for a carrier. The card says "a line of N generations"
  and not "from father to child", because the line can begin with a mother and have steps
  whose surname nobody knows. It says "at least" for a year of death and marks the legend.
- `cardTimeline` works out missing years as the page does. When any of them is worked out
  (`hasEstimates`) the card says so, in the same words whoever is alive.
- `cardAncestor` is `null` for the living, the viewer, other relatives, and whoever has
  no name. A year worked out from relatives comes from the dead ones and is an estimate.
- Names are cleaned as in the pages of the surnames (`shownText`).

### The family tree (`familyTree`)

The question of `/t/:slug/arbol`. Each field is checked in `tree_query_reader.ts`.

| Input         | Rule                                                                 |
| ------------- | -------------------------------------------------------------------- |
| `focusId`     | A person of the tree, or `E_UNKNOWN_PERSON`                          |
| `generations` | 3 to 12 above the focus                                              |
| `open`        | Up to 12 places, as Ahnentafel numbers in base 16 (`1` is the focus) |

- **An ancestor is drawn in full once.** Of all the places somebody has, theirs is the one of
  the nearest generation and, in that generation, the one farthest left (the father goes
  before the mother): `AncestorHomes`. It has the card and the ancestors. Every other place
  is a `reference`, with that place in `home` and nobody above it. So a drawing is as large as
  the persons and the links to parents there are, and never as the paths to them.
- **A place says what is known of it**: a `person`; a `reference`; `unknown`, the parent nobody recorded
  beside one who is known; `end`, when nobody recorded either; `more`, when the parents are
  known and not drawn. An `end` is never a person, and no name is made up for it.
- An opened place shows its parents and those of everybody on the way to it, and nothing
  beside the way. A place that nobody fills opens nothing.
- `climb` of a person is the way up their longest line, nine steps at most, and stops before
  a place where the next one is only a reference. From a `more` it leads to the place to open
  for ten generations more of that line (`placeAlong`).
- `above` counts the generations known above somebody by their longest line, so the mark on
  an edge can say more than the shortest way up has.
- **Parents are the preferred ones.** `otherParents` counts those of another record, and the
  page lists them.
- **Partners** are whoever has a child with the focus, and then whom the tree calls a
  partner. Nobody is called a wife or a husband. Children come with the partner who is their
  other parent, eldest first; the living have no year to be ordered by and keep the order of
  the source.
- "También en otra rama" or "En 3 ramas más" is said of the full card, by the references that
  are in the drawing now. It goes to one after another. A reference says "Ya está en el
  árbol; ir a su lugar" and leads to the full card, whose way opens first if it is not drawn.
- What a card shows depends on the zoom alone, also for the focus and on any screen: from afar
  the focus is a small card with its name, and then a frame with initials and an accent edge. The view on opening always has its name.
- The address has ids, numbers and modes: `?focus=<personId>&gen=<n>&open=<place>.<place>&look=table`.
  What it leaves out is the viewer, 6 generations, nothing opened, and the drawing. What it
  cannot read is the default. The title of the tab names nobody.
- **The whole screen** is not in the address, and a page that is loaded again starts outside
  it. It keeps the focus, the zoom and the place. The table stays in the page: leaving the
  mode is the way to it.

### What grows on the family tree (`familyTreeBranches`)

| Input         | Rule                                                              |
| ------------- | ----------------------------------------------------------------- |
| `focusId`     | As in `familyTree`                                                |
| `from`        | Up to 24 places, in base 16, whose next generations are asked for |
| `generations` | 1 to 10 above each                                                |
| `to`          | A place whose way from the focus is wanted, or `null`             |

- The answer has families, each with the place of the child and its parents, and whoever is
  in them. A reference, a gap and the end of a line have nothing to open.
- **Nothing opens before somebody moves the drawing.** "All of it", "back to the focus",
  another focus and a line that is followed are views of what there is, and nothing opens in
  them until the next move.
- **What opens** are the notes of what is not drawn (`more`) that are on the stage or up to
  half a stage away from it, the nearest to the middle first: 24 branches of two generations
  in a step, one step at a time, once the drawing has been still for 160 ms and no finger is
  on it. Dots so small that they have no lines (2.5 px a room) open nothing: one comes nearer
  first. A note with the focus of the keyboard waits for whoever is on it.
- **"Abrir más arriba"** is the same step by a button, with the nearest notes however far away
  they are. From a note, up opens that one alone and goes to the father.
- **Nobody moves under the eyes.** Whoever is under the finger, else has the focus of the
  keyboard, else is nearest to the middle, has the same place and the same size in the next
  drawing (`anchorOf`, `anchoredWindow`).
- **The ceiling is 4,000 places** on top of the first drawing, persons and references
  (`MOST_GROWN_PLACES`). Over it whole branches fold back to their note until 3,000 are left:
  those unseen for the longest first, and of those alike the farthest up. What is on the stage
  or within one stage of it never folds, nor the way down from it. If everything open is that
  near, nothing more opens and a line says so.
- What grew is in memory for the last five drawings, so going back finds it. It is not in the
  address: a page that is loaded again starts at its depth. "Cerrar las líneas" closes it too.
- **The names beside the drawing** are of the generations above the focus, and their century is
  the one of whoever of that generation has any part of their card or dot in view at that
  moment: "Gen. 12 · s. XVI", or from the first to the last of several, "Gen. 12 ·
  s. XVI–XVII" ("Gen. 12 · 16th–17th c."). Only births that somebody recorded count, never a
  year worked out and nothing of the living, and a reference is no second birth. Without any
  such birth in view the generation is alone.
- **The table has every place of the drawing**, what grew and the references too, in parts of
  300 rows.

### Import document

`TreeImportDocument` types the export file the API reads. An export without
the details pass has only `persons` and `preferredParents`. `parent1` is the
father, `parent2` the mother; either may be missing. Some couples come the other way
round, or with two parents of one gender: the role is stored as it comes, and the core puts
it right when it reads the tree (**Father and mother**).

How the API reads it:

- `format` and `version` must match and `rootPersonId`, `persons` and
  `preferredParents` must be there. Any other malformed entry is skipped and
  counted.
- A person is living unless `living` is exactly `false`. Of a repeated id the
  first record stays, and it is living if any of them is.
- The name marked `preferred` and the fact marked `primary` win, then the first.
  Without name parts only the display name is known. Prefixes and suffixes are
  in neither the given name nor the surname.
- `titles` come from the facts of kind `TitleOfNobility`, `occupations` from
  `Occupation`, and `otherNames` are the full texts of the names that are not the
  preferred one and differ from the display name. The kind is the last segment of
  the type, whatever vocabulary it is from. A text is composed (NFC), loses its
  extra spaces, control characters and bidi overrides, and is cut at 120 code
  points, never inside a character; case and accents do not make two of them
  different (`foldText`). A person keeps the first five titles, five occupations
  and three other names.
- `LifeSketch`, `Burial`, `Christening`, `Residence`, `MilitaryService`, `Caste`,
  `Religion`, `Nationality`, custom types (`data:,…`) and every other kind are
  not stored.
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
  and by match, and those without a country that are too broad for one
  (`isTooBroadPlace`); and its events out of the time of their country, which `tree:pack`
  prints as well. It also lists up to 20 endings (the last of several parts) that
  no table knows, without the too broad ones. An ending is listed when at least 2 places have it, it has
  letters only, and those places belong to events of the deceased and to none of
  somebody who is or may be living. It is printed, never stored.
- The report also counts the persons with a title, with an occupation and with
  other names, and the facts of each kind that is not stored. A kind it does not
  know is `other` and a custom one is `custom`, because their text may say
  anything. It warns when the document says `complete: false`. `tree:pack` prints
  the same: a pack carries neither. Printed, never stored.
- A change in any of these rules, or in the tables of `domain/places`, adds one to `PARSER_VERSION`, so importing the
  same file again is not answered `unchanged`. `imports.parser_version` keeps
  the one that read each file, 1 for those from before the column;
  `tree:policy` and `tree:rollback` publish nothing that an older one read.
- `imports.warnings_json` is `{ counts, warnings }`: every problem counted, at
  most 1,000 of each kind kept.
- The root is the one given to `tree:create`, whatever the document says.

### Test data

`@monkiroots/shared/testing` is for tests only: `smallTree` (a tree by hand),
`syntheticTree` (seeded, any size, with every difficulty; `twoSurnames: true` for
surnames in the Hispanic tradition; `placeOutOfItsTime: true` for an ancestor of the year
500 in a place of Brazil; `realShape: true` for
the counts, the ids and the variety of texts of a large import),
`syntheticImportDocument` (the same tree as an import document; `sources: true` to
list the sources each person has) and `placesByPosition` (a tree as version 2
gives it back).
