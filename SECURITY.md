# Security

## Reporting a vulnerability

Please do not open a public issue. Use GitHub's private vulnerability
reporting ("Report a vulnerability" on the Security tab) with steps to
reproduce and the affected version (`GET /api/health` reports `version` and
`sha`).

## Rules the code follows

- Secrets only in environment variables, validated at boot and typed so they
  do not print. Cookies and authorization headers are redacted from the logs.
- No personal data in the repository: fixtures are synthetic, and CI scans
  files and commits.
- Every response asks search engines not to index it.
- Every response carries a `Content-Security-Policy` whose only origin is
  `'self'`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`,
  `Cross-Origin-Opener-Policy: same-origin` and
  `Cross-Origin-Resource-Policy: same-origin`. No page may be put in a frame, and no
  page of another origin may load an answer. A reverse proxy must keep them.
- An address that does not exist is never repeated in the answer nor logged: it may
  have the id of a person.
- What comes from a tree or from the keyboard is data: it never becomes a
  template, a pattern or markup.
- `GET /api/health` is public and exposes a status, a version and a commit,
  never paths or error details.
- The container runs as `node` and cannot change its own code. It writes to
  `/data` only.
- Dependencies come from the npm registry with integrity hashes, and only
  approved install scripts run.

## Who can read a tree

- Each tree has one family passphrase. There are no accounts: whoever knows it
  reads the tree. Only its scrypt hash is stored.
- A right passphrase puts an encrypted, `HttpOnly` cookie in the browser for 180
  days. Changing the passphrase locks every device.
- Failed attempts are limited per client and per tree.
- Anybody inside a tree can make a link that lets one more device in without the
  passphrase, 50 times and for 30 days. Its secret is shown once and stored as a hash,
  and the web keeps it after the `#` of the address, which no server receives. Withdrawing
  a link locks whoever came in with it and with every link made through it; a new
  passphrase withdraws them all. A wrong link, an expired one and one of another tree get
  the same answer, limited like wrong passphrases. Whoever came in with a link makes
  links from the share of their line (the link made with the passphrase that theirs
  descends from: 20 open, 10 in a day) under a ceiling for the tree (100 open, 30 in a
  day), counted in the database, so no number of sessions fills the tree, the pool of
  the passphrase or the share of another line.
  The session of a link is written so that a version from before links cannot read it.
- A visitor may say who they are, and send a note about something that is not right. Both
  are stored as the plain text they typed, without any character that nobody sees, with
  the link they came in with: no address, no browser. Only whoever typed the passphrase reads them, in the app or with a command, and
  erases them. No log line and no error repeats them.
- Living persons are redacted before anything is stored to be served. By default
  they keep their name, gender and links; dates, places, marriages and whether
  they were adopted are left out. The owner can hide the names too, or show
  everything.
- No page dates a living person from their family: years come from one module,
  which has none for them.
- Closing a tree erases it from the device and closes it in every open tab. The answer
  also tells the browser to empty its cache, where the portraits are; "Known gaps" says
  when one can stay.
- Without the passphrase, whoever knows a tree's address sees its name, and
  nothing that is in it.
- Nothing is administered over HTTP. Trees are created, imported and changed with
  commands on the server.

### Assistants

An AI chat app can be allowed to read one tree. It is off twice, for the server and for each
tree, and only a command on the server turns it on.

- **What leaves.** Names, dates, places, relationships, titles and occupations of whoever it
  asks about, as the app shows them: the living follow the policy of the tree, `full`
  included. It never gets a passphrase, an image, the import or another tree.
- **To whom.** To the client that was allowed and, through it, to the **provider of that
  assistant**, under its terms. This server cannot take back what was read. Most of the
  people in a tree cannot be asked; the living can, so ask them first.
- **Who can allow it.** Whoever knows the passphrase of a tree that takes assistants: a
  browser that came in with a link has to type it, because a connection lasts longer than
  a link. The owner sees every connection with `tree:connections`.
- **Who is asking** is judged by the address that gets the answer, which must have been
  registered exactly. Only the two callbacks of one chat vendor are called by their name (they
  are in the source, the one exception to its rule of no domains);
  loopback is "a program on this computer", and anything else is unknown, with a warning.
  A name that a client gives itself is never shown as true. The page is never in a frame.
- **Only the browser that was asked can answer.** The address of somebody else's question opens
  nothing, and no other subdomain can set the cookie that tells it. What is left: somebody can be sent to the very start of a connection that is not
  theirs, as with any OAuth server, and then the chat app has to notice that it did not
  start it. Allow only what you began yourself.
- **It ends at once** with a new passphrase, `--assistants=refused`, `tree:connections
--revoke`, or the revoke endpoint of the client: every call checks the tree again.
- Tokens are stored only as hashes, short-lived and replaced at each use. The first ones are
  random; the next are made from the used one, `APP_KEY` and a random salt that is erased when
  they are replaced. A used one that comes back later than 10 s ends its connection, however long
  after, and no connection lasts more than a year. Logs mask them, and never have a question or
  an answer.
- **A copied refresh token is noticed when its owner and the copy use it at different times.**
  Who repeats it within 10 s of the owner every time, or copies the tokens again each time, is not:
  whoever can do that reads what the owner reads until the connection ends.
- **Whoever has both the key and the database** gets no token that exists, because there are only
  hashes, but can forge the cookie of an unlocked tree, read every tree with it and allow new
  connections. With the last used refresh token too, they get the pair in use only while its salt is
  there. No retry is taken after 10 s, but nothing erases the salt at that moment: it goes with
  the next cleaning (somebody registers, asks, is approved or gets a token, or the owner runs
  `tree:connections`), or with a call of that connection, which looks at most once a minute. On a
  server that nobody asks, it stays.
- **A copy of the raw files can hold what was erased.** SQLite does not overwrite it: a salt, or the
  hash of a token, can be read in the `-wal` file or in free pages of the database until they are
  used again. The copies of `db:snapshot` have what was there when they were made.
- **A new `APP_KEY` ends no connection.** After a leak of the key, of the database or of tokens,
  end them too, with `tree:connections <slug> --revoke=all` on every tree.
- Names and places in a tree are text that somebody typed, and a model reads them. The
  server says so to the model and gives it nothing to change here, but it cannot vouch for
  what an assistant does with its **other** tools after reading a text made to fool it.

Portraits follow the same rules on every request: without the cookie, or of somebody
who may not be shown, the answer is the 404 of an unknown tree. A living person's is
shown only under the `full` policy, or when the owner turns on the portraits of the living
for that tree (`tree:policy --living-portraits=shown`). It is off by default. Turned on, it
puts **a face next to a name** for everybody who knows the passphrase, also under
`name_only`, where dates and places stay out: ask those people first. It shows nobody
living under `hidden`. Turned off, the server stops giving those images at once, but a
browser can keep the ones it has seen ("Known gaps"). Of each image the server checks the container and
the headers: that it is one still WebP of a limited size, without an EXIF, XMP, colour
profile or animation chunk or any other it does not know, so the metadata that cameras
and editors write, with the place of the photo, does not get in. It does **not** decode
the image, so it cannot promise that nothing is hidden inside the data of the picture
itself, and it does not check the pixels, who is in the picture or that it belongs to
that person. A damaged picture reaches the browser, which decodes
it like one of any site, always as `image/webp` and never sniffed.

The corrections of places are a file typed by the owner on the server. Its shape, its size,
the centuries and the country codes are checked, and a wrong file is refused whole. That a
correction is **true** is not: the app says that the country comes from whoever keeps the
tree. No route serves the list. What leaves the server is the country of each event that is
shown anyway, applied after the redaction, so under `name_only` and `hidden` nothing tells
that a correction reaches somebody living; under `full` theirs is shown like the rest. The
command and the errors print counts and positions, never a place.

The database holds the **unredacted** import, and those corrections. Its files are readable by their
owner only, but not encrypted: protect the server, the volume and the backups.

## Known gaps

- A link that leaves the family opens the tree until it is withdrawn, used 50 times or 30
  days old, and whoever comes in with it can make more: look at `tree:invitations` from
  time to time. Nothing proves who a visitor is: what they say about themselves is what
  they typed.
- Withdrawing a link does not reach a device that stays offline, like a new passphrase.
- What a visitor typed is in the database as text, and in its backups.
- A restore from a backup opens again the links that were withdrawn since the copy
  ([RUNBOOK.md](docs/RUNBOOK.md#restore) says what to run).
- A passphrase that leaves the family opens the tree until the owner changes it, and on a tree
  that takes assistants it can connect one: look at `tree:connections` from time to time.
- A device keeps a copy of the tree to work offline, with the list of who has a portrait
  but no image. Changing the passphrase does not reach a device that stays offline.
- A browser may reuse a portrait it has shown for up to a year, and its bytes stay on the
  disk until the browser evicts them, which has no date. The server stops giving the image
  and its place in the index at once, and the app shows only who is in the index it has.
  That one is as old as the last time the device read it:
  - **offline**, or when the tree itself could not be checked, the app goes on with the
    index it kept, and can show an image that is still in the browser's cache;
  - **when a tree is opened**, the kept index counts until the server answers about the
    index. An answer without one, an error as well, takes the kept one off the screen and
    off the device; no answer at all leaves it;
  - **a tab that stays open** does not ask again until the tree is opened, unlocked or
    brought back by the browser.

  And somebody with that device can still find the image in the cache:
  - after a **new address** (`tree:rename`), under the old one;
  - after a **stricter policy**, `--living-portraits=hidden`, a rollback, a new image or `tree:portraits --clear`;
  - after a **new passphrase**: nothing reaches that browser to empty its cache. While the
    old cookie is there, the browser can still open the image from its cache. A new unlock
    changes the cookie, and `Vary: Cookie` then stops that reuse, but the old bytes can
    stay on the disk until the browser evicts them;
  - after **closing the tree**, only in a browser that ignores `Clear-Site-Data: "cache"`:
    the cookie changes, so there is no reuse, but the bytes can stay in the same way.
    Chromium follows it since version 61 and Safari since 17; Firefox stopped in 94 and
    is bringing it back. It also needs HTTPS or `localhost`.

  Clearing the data of the site ends all of them, and so does closing the tree in a
  browser that follows the header.

- The files of the portraits are not encrypted either, and hold the images of the living
  under any policy and setting.
- Closing a tree does not revoke its cookie on the server: a copy of the cookie
  taken before works until the passphrase changes.
- A page can rewrite only the history entry it is on. After a tree is closed, a
  text typed on an earlier entry is never shown again, but the browser holds it
  until somebody goes back to that entry or the tab is closed.
- The policy allows inline styles, which Angular needs.

## Reviews

### 2026-12-23, ref `68a7bf9`

An independent review of the code and of the production build. Scope: the views of
the web app, its worker, the store on the device, how the server sends files, and CI.

| Severity | Found                                                                         | Now                                                                     |
| -------- | ----------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| high     | Text of a tree or of a search was read as a template and could freeze the app | Blanks are filled in one pass                                           |
| medium   | "El hilo" showed an estimated year for a living person                        | One module gives years, none for the living; a spec fails for any other |
| medium   | A tree closed in one tab stayed open in the others and could be saved again   | Every tab forgets it; nothing is saved after a lock                     |
| low      | No protective headers                                                         | On every answer, checked for each kind of answer and on every page      |
| low      | A made-up tree of extreme depth could exhaust the memory of a phone           | Refused at import above 1,000 generations                               |
| minor    | Some fields of a question to the worker were not checked                      | Type, length and range of every field                                   |
| minor    | Two writes of the saved tree could overwrite each other                       | One at a time per tree                                                  |

Not checked: real phones, WebKit, the headers that the deployed proxy sends, and an
audit of the dependencies for known vulnerabilities.

### 2026-12-23, re-verification at `2f47e36`

The same reviewer tried the five findings of high, medium and low severity again:
all are fixed. What was still loose, and is closed now:

| Found                                                                             | Now                                                                                      |
| --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Six ways of writing it slipped a year past the rule that keeps the living undated | The compiler follows every event; the check of the answers covers every kind of question |
| The home page of another tab still listed a tree that was closed                  | It forgets the tree at once                                                              |
| After closing a tree and unlocking it again, the "Más" sheet was open             | It closes with the tree                                                                  |
| The time to cut cycles at import grew with the square of their number             | It grows with the tree; above 20,000 cuts the import is refused                          |
| No test had a very deep tree full of cycles                                       | It is refused quickly                                                                    |

Still not checked: a page that a real browser restores from its back/forward cache,
WebKit, real phones, the deployed proxy, and an audit of the dependencies for known
vulnerabilities.
