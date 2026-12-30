# Runbook

## Environment variables

Documented one by one in `apps/api/.env.example`. The image sets every
required one except `APP_KEY`.

| Name                     | Required | In the image                |
| ------------------------ | -------- | --------------------------- |
| `NODE_ENV`               | yes      | `production`                |
| `HOST`, `PORT`           | yes      | `0.0.0.0`, `3333`           |
| `APP_KEY`                | yes      | **not set**, secret         |
| `LOG_LEVEL`              | yes      | `info`                      |
| `DB_PATH`                | yes      | `/data/monki-roots.sqlite`  |
| `MIGRATE_ON_START`       | yes      | `true`                      |
| `TRUSTED_PROXY`          | no       | not set                     |
| `MCP_ENABLED`            | no       | not set: `false`            |
| `APP_URL`                | no       | not set, see Assistants     |
| `BACKUP_DIR`             | no       | not set: `/data/backups`    |
| `BACKUP_KEEP_DAYS`       | no       | not set: 14                 |
| `TREE_PASSPHRASE`        | no       | never set it, see below     |
| `APP_VERSION`, `GIT_SHA` | no       | files written at build time |

## Deployment settings

- Dockerfile build, target stage `runtime`, ARM64.
- One named volume mounted at `/data`. **One replica, always.**
- Update order **stop-first**, rollback on failure. Expect a few seconds of
  downtime per deploy.
- Preview deployments **off**: they would mount the production volume.
- Health check: built into the image.

## The volume

`/data` holds `monki-roots.sqlite` plus `-wal` and `-shm` while the app runs.
Those three belong together: never copy the first one alone from a running app.
`portraits/monki-roots.sqlite/` holds the images, in a folder named after the database
file, and `backups/` the copies. Keep one database in each data folder: images never mix,
but the copies in `backups/` do. After renaming the database, load the packs again.
They hold unredacted trees, so the app and its commands create every file
readable by its owner only (`umask 077`).

A new named volume takes its owner (`node`, uid 1000) from the image. A bind
mount does not: `chown 1000:1000` the host folder first.

## Trees

Everything runs in the container: `docker exec <container> node ace …`. The
commands print counts and kinds of problems, never names of persons. They may run while the
app serves.

### Create a tree

```bash
docker exec -it <container> node ace tree:create <slug> --name="<name>" --root=<person id>
```

It asks for the family passphrase twice (12 characters or more), and so does
`tree:passphrase`. That prompt is the default: nothing keeps what you type. A
script without a terminal passes a variable instead. Read it, never write the
passphrase in a command: the shell keeps those in its history.

```bash
read -rs TREE_PASSPHRASE && export TREE_PASSPHRASE
docker exec -e TREE_PASSPHRASE <container> node ace tree:create <slug> --name="<name>" --root=<person id>
unset TREE_PASSPHRASE
```

`-e TREE_PASSPHRASE` has no value on purpose: Docker takes it from the shell.
Never set that variable in the deployment.

### Import a tree

On the machine that has the export, in a checkout of this repository. The raw
export never leaves it:

```bash
cd apps/api
node ace tree:pack <export>.json.gz --out=<file>.tree.json.gz
```

Then copy the pack into the container and import it:

```bash
docker exec -i <container> sh -c 'umask 077; cat > /tmp/family.tree.json.gz' < <file>.tree.json.gz
docker exec <container> node ace tree:import <slug> /tmp/family.tree.json.gz
docker exec <container> rm /tmp/family.tree.json.gz
```

Not `docker cp`: it keeps the owner of the file, and a pack is readable by its
owner only. The pack is **not redacted**; delete the copies you no longer need.
Importing the same file again changes nothing (`unchanged`), unless an upgrade
reads files differently. After such an upgrade pack the export again and import
it: a pack keeps what the old version read, so `tree:import` refuses it with
`E_OUTDATED_PACK` and stores nothing.

Parser version 5 is such an upgrade: it reads titles, occupations and other
names. **Pack the original export again and import that pack**; no pack made
before it is accepted. Until then the tree is served as before, without them.

Parser version 6 is another one: the snapshot it serves is about half the size, so
the tree opens sooner on a slow connection, and more historic places have a
country. Pack the original export again and import it to get both. Until then the
old snapshot is served as it is. The import prints the `served bytes`.

An app installed before that upgrade cannot open the new snapshot, and nothing
tells its owner to update. So keep this order:

1. Deploy, and import nothing yet. The new app reads the old snapshot too.
2. Let the devices load the new build: open the app with a connection, wait a
   moment, then close it and open it again. Ask the family to do the same, or
   give them a few days.
3. Import. A device that missed step 2 shows its saved copy, or that the tree
   could not be opened, until it is opened with a connection and then once more.

`tree:policy` rebuilds what is served as well, so it goes after step 2 too.

Both commands print how many persons have each, how many facts of other kinds
were left out, and a warning when the export says it is not complete. Read them
when you pack: a pack does not carry the last two.

### Load portraits

Small images of the people of a tree, from a **portrait pack**: an uncompressed tar of
`<person id>.webp`, without metadata (`docs/CONTRACTS.md` has the rules,
`docs/SELF_HOSTING.md` how to make one). Import the tree first. Then:

```bash
docker exec -i <container> sh -c 'umask 077; cat > /tmp/portraits.tar' < <file>.tar
docker exec <container> node ace tree:portraits <slug> /tmp/portraits.tar
docker exec <container> rm /tmp/portraits.tar
```

It prints how many were stored, replaced, unchanged, repaired (the same image, whose file
was missing or damaged), skipped because the served import does not have that person, and
removed, and how many bytes it stored. One bad entry
refuses the whole pack: the error says its number and the rule, never whose it is.
`tar -tf <file>.tar | sed -n '<number>p'` tells which file it was, on your machine.

- **Replace.** The same command with a newer pack. Who is in the pack gets the new image,
  everybody else keeps theirs.
- **Remove those who are not in the pack.** Add `--prune`. It also deletes what a load that
  was killed left behind, of any age; without it, only what is over a day old.
- **Remove all of them.** `node ace tree:portraits <slug> --clear`, without a file. It
  deletes every image in the folder of the tree, unfinished ones too, and says how many
  files there were.

The commands delete only the files they wrote. Anything else in that folder (a folder, a
link, a file with another name) stays, and they say how many: `not ours, left alone`.

One load at a time: a `--prune` or `--clear` during another load can make that one fail with
`E_TREE_CHANGED`, with nothing half done.

An import, a rollback and `tree:policy` need no new load: the portraits stay with the
tree, and only those of the people being served are shown. A living person's is shown
only under `--living=full`, or when you turn those portraits on for the tree:

```bash
docker exec <container> node ace tree:policy <slug> --living-portraits=shown   # or hidden
```

It is off by default and counts from the next request. Alone, it serves no new version and
works on an outdated import too. Under `name_only` the living then have a name and a face,
still without dates or places; under `hidden` it shows nobody, and under `full` they are
shown even with `hidden` here: the command warns when the setting has no effect. It
stays when `--living` changes, so going from `full` to `name_only` hides their portraits
only when it is off. The command ends by printing what holds now, for example
`living persons: name_only, portraits shown`, and `tree:list` shows the same.
A device that has it already may keep it in the cache of its browser for up to a year
(`SECURITY.md`, "Known gaps"). People who were
skipped need the pack again once an import has them.

`tree:list` shows how many portraits each tree has.

**Keep the pack**: it is the source of truth, and it is as private as the photos in it.

### Correct places

The source of a tree often picks a town with the same name in another country. Keep your own
list of corrections, a private JSON file (`docs/CONTRACTS.md`, "Place corrections"), and load it:

```bash
docker exec -i <container> sh -c 'umask 077; cat > /tmp/places.json' < <file>.json
docker exec <container> node ace tree:places <slug> /tmp/places.json
docker exec <container> rm /tmp/places.json
```

It replaces the list the tree had and serves a new version. It prints counts only:

```text
corrections: 5
places matched: 2
events corrected: country 3, doubtful 1, vouched 1
corrections that match no place: 1
corrections without an event in their centuries: 0
corrections to a land before its time: 1
```

- **Match no place**: the text is not exactly that of the import, or the place is gone.
- **To a land before its time**: for example an American country for the year 500. Those
  events are shown as doubtful.
- **Remove them all.** `node ace tree:places <slug> --clear`, without a file.
- A new import keeps the list and applies it, and prints the same counts. So does
  `tree:policy`. `tree:rollback` serves the older version as it was made; the list stays, and
  comes back with the next `tree:places`, `tree:policy` or import.
- `E_OUTDATED_IMPORT` and `E_STRICTER_SNAPSHOT_SERVED` mean the same as for `tree:policy`,
  below, and nothing is saved.
- The counts are of the whole import, the living too, whatever the policy shows.

Load them once the devices have the new app: an older one ignores the corrections.
**Keep the file.** `db:snapshot` has the list, but no command prints it.

### Other commands

| Command                                                                          | Does                                                                                                                                                         |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `tree:list`                                                                      | slug, name, persons, version, date, `import again` when it must be, what is told about the living, corrections, assistants, links that still open, portraits |
| `tree:portraits <slug> <file> [--prune]`, `tree:portraits <slug> --clear`        | loads or removes portraits, see above                                                                                                                        |
| `tree:places <slug> <file>`, `tree:places <slug> --clear`                        | loads or removes your corrections of places, see above                                                                                                       |
| `tree:passphrase <slug>`                                                         | changes the passphrase, locks every device, withdraws every link and ends every assistant                                                                    |
| `tree:rename <slug> [--slug=<new slug>] [--name="<new name>"]`                   | changes the address of a tree, its name or both, and nothing else, see below                                                                                 |
| `tree:policy <slug> [--living=name_only\|hidden\|full] [--legend-cutoff=<year>]` | what is told about living persons, who counts as legendary; serves a new version                                                                             |
| `tree:policy <slug> --living-portraits=shown\|hidden`                            | whether living persons show their portrait, alone or with the flags above                                                                                    |
| `tree:policy <slug> --assistants=allowed\|refused`                               | whether an AI assistant may be connected to the tree, see Assistants                                                                                         |
| `tree:connections <slug> [--revoke=<id>\|all]`                                   | lists the assistants connected to a tree, or ends them                                                                                                       |
| `tree:invitations <slug> [--revoke=<id>\|all]`                                   | lists the links into a tree, or withdraws them, see Links and visitors                                                                                       |
| `tree:visitors <slug> [--forget=<id>\|all]`                                      | prints what visitors said about themselves, or erases it for good                                                                                            |
| `tree:feedback <slug> [--forget=<id>\|all]`                                      | prints the notes that people sent about a tree, or erases them for good                                                                                      |
| `tree:rollback <slug>`                                                           | serves the previous version, never one the current policy forbids                                                                                            |

`tree:policy` (unless `--living-portraits` is its only flag) and `tree:rollback` answer `E_OUTDATED_IMPORT` when an older
version of the app read the import they would publish: it may hold what a later
one learned to leave out. Nothing changes. Import the export again (from a fresh
pack), then run them. `tree:list` marks the trees that serve such an import.

After a rollback to a snapshot that shows less about the living than the policy of the tree,
`tree:policy --legend-cutoff=<year>` answers `E_STRICTER_SNAPSHOT_SERVED` and changes
nothing, because the new version would show them again. Add `--living=<policy>` to say what
to serve. `--living-portraits` alone publishes nothing, so it always works.

### Give a tree another address or name

For example a neutral address before the family gets its link. In this order:

```bash
docker exec <container> node ace db:snapshot
docker exec <container> node ace tree:rename <slug> --slug=our-tree --name="Our tree"
docker exec -it <container> node ace tree:passphrase our-tree
```

Then open `/t/our-tree`, type the new passphrase and make a new link there.

- The app goes on running. The new address works at once, and the old one answers like a tree
  that never existed: nothing sends anybody on, because that would tell the old name.
- Everything of the tree stays: versions, portraits, corrections, policy, links, what visitors
  said and sent, assistants and passphrase. The new name is written into every stored version,
  so a rollback does not bring the old one back.
- **Devices that were inside stay inside**, at the new address, which nobody tells them. At
  the old one they find no tree, and the app erases what it kept of it: the copy, who looks,
  what was not sent yet. A device that stays offline keeps its copy until it is online.
- **Links that were sent are of no use**: they have the old address. Their secret still opens
  the new one for whoever knows it, until they expire or are withdrawn.
- **Assistants stay connected** and give the new address from their next answer on. What a
  chat already says does not change.
- `tree:passphrase` is what locks every device, withdraws every link and ends every
  assistant. Without it, whoever was inside and learns the new address is still inside.
- Another tree may take the old address. No cookie, link or assistant of the first opens it.
- A refusal changes nothing. `E_TREE_EXISTS`: the address is taken. `E_TREE_CHANGED`: another
  command ran at once, run it again. An import that was running stops with it too, when the
  name changed.
- Copies of the database from before have the old address and name, and a restore brings
  them back.

## Assistants

The owner's AI chat app can ask questions about a tree and read nothing else
(`docs/CONTRACTS.md`, Assistants). What it reads goes to the provider of that app: read
`SECURITY.md` first.

### Turn it on

1. In the settings of the deployment: `MCP_ENABLED=true` and `APP_URL=https://trees.example.com`,
   the address people type, without a path. Deploy. A wrong pair stops the container, and the log says why.
2. In front of the app, for `/mcp`, `/.well-known/oauth-*` and `/api/oauth/*`: **no cache
   and no bot challenge, no managed rule and no login page**. The calls come from the
   servers of the chat app, which cannot solve a challenge. Leave `Authorization`,
   `Origin` and `WWW-Authenticate` as they are.
3. `node ace tree:policy <slug> --assistants=allowed`. Every tree starts without it.
4. Check it from outside:

   ```bash
   curl -s https://trees.example.com/.well-known/oauth-protected-resource/mcp   # JSON
   curl -si -X POST https://trees.example.com/mcp -H 'content-type: application/json' -d '{}' | head -20   # 401, WWW-Authenticate: Bearer
   ```

### Connect the chat app

Open the tree, then "Más" → "Conectar un asistente", and copy the address
(`https://trees.example.com/mcp`). In the chat app add a custom connector with it and no
client id or secret. A page of the app opens: it has to name the chat app. Choose the tree
and allow it. To read two trees, add two connectors.

### See and end connections

```bash
node ace tree:connections <slug>                # when, last used, which kind of client
node ace tree:connections <slug> --revoke=3     # or all
node ace tree:policy <slug> --assistants=refused   # ends all, and lets no more in
```

A new passphrase ends them too. `MCP_ENABLED=false` turns everything off for every tree
and keeps the connections for later. A connection that ended has to be made again.

Memory: a tree that is being asked about stays decoded in the server, some 45 MB for 35,000
persons and 90 MB for 75,000, two trees at most. Decoding adds three times that for a moment.

## Links and visitors

Anybody inside a tree can make a link that lets somebody else in without the
passphrase: 50 entries, 30 days. Nothing turns this on or off.

```bash
node ace tree:invitations <slug>                # number, made, through which link, expires, uses, state
node ace tree:invitations <slug> --revoke=3     # with every link made by whoever came in through it
node ace tree:invitations <slug> --revoke=all
```

- Withdrawing a link locks whoever came in with it, and with any link made through it, on
  their next request. A link that expired or was used up locks nobody: it only lets nobody
  else in. `tree:passphrase` withdraws them all.
- The list never shows what opens a link: only its hash is stored. A link that was lost
  is withdrawn and made again.
- A device on which the tree was already read keeps its copy until it is opened online.
- **How many.** With the passphrase: 100 links of a tree that are neither withdrawn nor
  expired. Guests are counted for their line, the link you made that theirs descends
  from (the column `Line` of the list): 20 new links in 24 hours and 50 open ones for
  each line, and 30 new and 100 open ones for all the guests of a tree. These are counted
  apart from yours, so guests never use up yours, and one line never uses up another's
  share. A tree keeps what 5,000 visitors said and 500 notes that wait: erase some when
  it is full. Your own answer is kept also in a full book.
- **Somebody is abusing a link.** Three steps, with the number of the link you made for
  them, its line:
  1. Withdraw: `tree:invitations <slug> --revoke=<line>` locks everybody who came in with
     it or with a link made through it. Withdrawing the line itself also gives the day
     back to the other guests at once; withdrawing a link further down locks its people
     and leaves the share of the line spent until the day is over.
  2. Forget: `tree:visitors <slug> --forget-link=<line>` and
     `tree:feedback <slug> --forget-link=<line>` erase what they said and sent, and say
     how many rows that were. A note that was sent before the server kept the link of
     a note, by somebody who never said who they are, tells no link: erase it by its
     number.
  3. Look: `tree:invitations <slug>`, `tree:visitors <slug>` and `tree:feedback <slug>`
     show what is left.
- **Going back to an older version of the app.** A version from before links reads the
  session of a link as no session: whoever came in with a link is locked out while it
  runs and is inside again once the newer version is back; whoever typed the passphrase
  stays inside under both. `tree:passphrase <slug>` is the safe move whenever you go back
  and doubt who is inside: on any version it ends every session and every link of before,
  because a link belongs to the passphrase it was made under. The older version marks
  nothing, though: back on the newer one those links read `open` in the list and open
  nothing, until `tree:invitations <slug> --revoke=all` right then marks them.

**What is stored about a visitor.** The first screen of a tree asks who is looking, and
tells them that the answer is kept. One row for each session holds what they typed and
chose there: a name, the side of the family, who they say they are (a person of the tree,
a descendant of one, or another relation in their words), the link they came in with and
when. Nothing the server learned by itself is in it: no address, no browser. A note sent
with "something is not right" holds its text, the person and the kind of page it is
about. Whoever typed the passphrase reads and erases both in the app; a visitor who came
in with a link does not.

```bash
node ace tree:visitors <slug>                   # what each visitor said
node ace tree:visitors <slug> --forget=7        # or all: erased for good
node ace tree:visitors <slug> --forget-link=3   # whoever came in with link 3 or below it
node ace tree:feedback <slug>                   # the notes, newest first
node ace tree:feedback <slug> --forget=12       # or all
node ace tree:feedback <slug> --forget-link=3   # the notes of whoever came in with link 3 or below it
```

These two commands print what people typed, because you asked to read it. No log line and
no other command does. Each typed value is between quotes, with `\"` for a quote that was
typed and `\u{…}` for what nobody sees, on a line (`name:`, `text:`) or in a cell of its
own: whatever is outside quotes are the words of the command. Erasing a visitor keeps the
notes they sent, from nobody.

## Back up

```bash
docker exec <container> node ace db:snapshot
```

It writes `/data/backups/monki-roots-<UTC time>.sqlite.gz`, a checked and
consistent copy, and may run while the app serves or imports. Schedule it once a
day, then let another tool copy `backups/*.sqlite.gz` off the machine. Only those
files: never the live database, nor the `.partial-*` folder of a snapshot in
progress.

- Copies older than `BACKUP_KEEP_DAYS` (14) are deleted, except the newest three.
  Files with any other name are never touched.
- It needs free space of twice the size of the database.
- It prints one line without names, and exits with 1 when it kept no copy. Watch
  for that: a schedule that fails silently is no backup.
- **A copy holds the unredacted trees.** The folder has mode 700 and the files
  600; encrypt them before they leave the machine.
- **It also holds what visitors said and sent**: the tables `tree_visitors` and
  `tree_feedback`, with the names and texts they typed, and `tree_invitations`, which
  has no secret that opens a link. A restore brings back the table as it was: a visitor
  or a note erased since is there again, and **a link withdrawn since opens again**, with
  the sessions that came in through it. Step 6 of "Restore" says what to run.
- `APP_KEY` is not in it. Keep it somewhere else. With another key the devices have to
  unlock their trees again, but **the assistants stay connected**. When you change it because
  it leaked, also run `node ace tree:connections <slug> --revoke=all` on every tree.

- **The portraits are not in it.** The images are files under `/data/portraits`, outside the
  database. A backup of the volume carries them; without one, load the pack again.

## Restore

1. Check the copy. This changes nothing, and works in a checkout on another
   machine too (`cd apps/api`). It prints the last migration and how many trees,
   imports and snapshots there are:

   ```bash
   docker exec <container> node ace db:verify-snapshot /data/backups/<file>.sqlite.gz
   ```

   A copy that is not on the volume goes there first:

   ```bash
   docker exec -i <container> sh -c 'umask 077; cat > /data/backups/<file>.sqlite.gz' < <file>.sqlite.gz
   ```

2. Run `db:snapshot` once more if the current database still opens, to be able to
   come back.
3. **Stop the service.** Replacing the file under a running app damages it.
4. Replace the database and remove `-wal` and `-shm`, which belong to the old one:

   ```bash
   docker run --rm -v <volume>:/data <image> sh -ec '
     umask 077; cd /data
     gunzip -c backups/<file>.sqlite.gz > restored.sqlite
     rm -f monki-roots.sqlite-wal monki-roots.sqlite-shm
     mv restored.sqlite monki-roots.sqlite'
   ```

5. Start the service. It migrates an older copy. Check `/api/health` and
   `tree:list`.
6. **Go back over what changed since the copy.** It brings its old passphrases
   back, with the devices that used them ("The cookie" in
   [CONTRACTS.md](CONTRACTS.md#trees-apiv1treesslug)): unless you are sure that no
   passphrase changed since, run `tree:passphrase` on every tree. It brings back
   the old `tree:policy` too, `--living-portraits` included. **Assistants that were
   disconnected since the copy are connected again**: as soon as the service is up, run
   `node ace tree:connections <slug> --revoke=all` on every tree that takes assistants, or
   start it with `MCP_ENABLED=false` until that is done. Those you want connect again.
   **Links withdrawn since the copy open again**, and their sessions are inside again:
   `tree:passphrase` ends them all, links and sessions. If you keep the passphrases,
   run `node ace tree:invitations <slug>` and withdraw again each one (`--revoke=<number>`,
   or `--revoke=all`). Then erase again what was erased since:
   `tree:visitors <slug> --forget=…` and `tree:feedback <slug> --forget=…`.

7. **Load the portrait packs again** when the trees have portraits. The copy knows who has
   which image but not the images, and a file that is missing is a 404. Loading reads
   the file of every image in the pack, and writes again what is missing or damaged
   (`repaired`).

Repeat this drill on a spare volume now and then, and record it here.

- 2026-12-23 These steps on the production image, with a synthetic tree of 20,000
  persons imported five times: a copy of 6 MB, taken in under a second, came back
  whole.

## After a deploy: what a person sees

- **Opening or reloading the app:** the old one for a moment, then the new one by itself,
  as soon as it is downloaded.
- **An app that was left open:** it looks when somebody comes back to it after a minute or
  more, and every 5 minutes while it is in sight. A small popup at the foot of the window
  says "Hay una versión nueva de la app." with "Actualizar", which brings it at once and
  returns to the same place. With "Ahora no", or without touching it, the next screen they go
  to is the new version, or the one they find when they return to the tab. Put aside, the
  popup comes back only for a later version.
- **Longest wait:** 5 minutes for an app that stays open and in sight, plus the time until the next
  screen. A form or a sheet that stays open holds it back, and so does having no connection.
- **The first deploy with this rule** still arrives in the old way: open or reload twice.

## When something is wrong

| Symptom                                         | Look at                                                                                                                                                                                                                   |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Container exits at once                         | the log names each invalid variable, or says "migrations failed"                                                                                                                                                          |
| `/api/health` says `degraded`                   | the volume: mounted, writable by uid 1000, disk not full                                                                                                                                                                  |
| `SQLITE_BUSY` in the log                        | another process writes: a second container (never), or a long `tree:*`                                                                                                                                                    |
| `E_DAMAGED_DATABASE`                            | `db:snapshot` found broken pages: restore the newest copy that verifies                                                                                                                                                   |
| `E_UNREADABLE_SNAPSHOT`                         | a bug: the snapshot made cannot be read back. Nothing was stored                                                                                                                                                          |
| `E_TREE_TOO_DEEP`                               | one line has over 1,000 generations: a false link in the source, fix it                                                                                                                                                   |
| `E_TOO_MANY_CYCLES`                             | over 20,000 links make somebody their own ancestor: fix the source                                                                                                                                                        |
| `E_TREE_CHANGED`                                | two `tree:*` commands ran at once: run it again                                                                                                                                                                           |
| `E_INVALID_PORTRAIT_PACK`                       | the entry with that number: the message has the rule it breaks                                                                                                                                                            |
| `E_INVALID_PLACE_CORRECTIONS`                   | the correction with that number: the message has the rule it breaks                                                                                                                                                       |
| `E_INVALID_PORTRAIT_FOLDER`                     | `portraits/<database file>/<tree id>` must be a real folder, not a link                                                                                                                                                   |
| "The file of a portrait is missing"             | the database was restored without `portraits/`: load the pack again                                                                                                                                                       |
| Everybody gets 429                              | behind a proxy all visitors share one address; see `TRUSTED_PROXY`                                                                                                                                                        |
| The chat app "could not reach" the connector    | the proxy answers `/mcp` or `/.well-known/oauth-*` with a page: HTML instead of JSON, or a 403 or 503 the app never logged. Take the bot challenge off those addresses                                                    |
| `/mcp` is 404                                   | `MCP_ENABLED` is not `true` in that container                                                                                                                                                                             |
| "Esta solicitud ya no sirve" at once            | the consent page was opened in another browser than the one the chat app opened, or cookies are blocked                                                                                                                   |
| An assistant asks to connect again by itself    | its connection ended: a used token came back (two programs share it, or somebody copied it), it refreshed over 60 times in an hour, nobody used it for 60 days, or a year went by. `tree:connections` shows it as `ended` |
| The chat app asks to connect again after a year | a connection lasts that long and no more                                                                                                                                                                                  |
| The chat app asks to connect again and again    | `APP_URL` is not the address it was given, or a cache in front keeps an old answer                                                                                                                                        |
| The consent page refuses a right passphrase     | the tree does not take assistants: `tree:policy --assistants=allowed`                                                                                                                                                     |
| Scripts arrive uncompressed                     | the proxy: it must pass on `Accept-Encoding`; the image has the copies                                                                                                                                                    |
| Old web app after a deploy                      | the wait above; then a CDN caching `ngsw.json`, `ngsw-worker.js` or `index.html`, all sent with `no-cache`                                                                                                                |
