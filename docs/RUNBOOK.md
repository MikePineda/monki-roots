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
They hold unredacted trees, so the app and its commands create every file
readable by its owner only (`umask 077`).

A new named volume takes its owner (`node`, uid 1000) from the image. A bind
mount does not: `chown 1000:1000` the host folder first.

## Trees

Everything runs in the container: `docker exec <container> node ace …`. The
commands print counts and kinds of problems, never names. They may run while the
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
it: a pack keeps what the old version read.

### Other commands

| Command                                                                        | Does                                                               |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------------ |
| `tree:list`                                                                    | slug, name, persons, version, date, `import again` when it must be |
| `tree:passphrase <slug>`                                                       | changes the passphrase and locks every device                      |
| `tree:policy <slug> --living=name_only\|hidden\|full [--legend-cutoff=<year>]` | what is told about living persons; serves a new version            |
| `tree:rollback <slug>`                                                         | serves the previous version, never one the current policy forbids  |

`tree:policy` and `tree:rollback` answer `E_OUTDATED_IMPORT` when an older
version of the app read the import they would publish: it may hold what a later
one learned to leave out. Nothing changes. Import the export again (from a fresh
pack), then run them. `tree:list` marks the trees that serve such an import.

## Backup and restore (placeholder)

There is no backup command yet (`docs/BACKLOG.md`). Until then:

1. Stop the container.
2. Copy the whole `/data` volume into a folder that only you can open:
   `mkdir -p <backups> && chmod 700 <backups>` first.
3. Start it again.

To restore, stop the container, put the copy back, start it, check
`/api/health`. A backup brings its old passphrase back, with the devices that
used it: if you have changed the passphrase since, run `tree:passphrase` again.
Record the first real restore test here.

## When something is wrong

| Symptom                       | Look at                                                                  |
| ----------------------------- | ------------------------------------------------------------------------ |
| Container exits at once       | the log names each invalid variable, or says "migrations failed"         |
| `/api/health` says `degraded` | the volume: mounted, writable by uid 1000, disk not full                 |
| `SQLITE_BUSY` in the log      | another process writes: a second container (never), or a long `tree:*`   |
| `E_TREE_CHANGED`              | two `tree:*` commands ran at once: run it again                          |
| Everybody gets 429            | behind a proxy all visitors share one address; see `TRUSTED_PROXY`       |
| Old web app after a deploy    | a CDN caching `ngsw.json` or `index.html`; both are sent with `no-cache` |
