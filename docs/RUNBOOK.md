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

It asks for the family passphrase twice (12 characters or more). A script passes
it for that one command instead: `docker exec -e TREE_PASSPHRASE <container> …`.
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
Importing the same file again changes nothing (`unchanged`).

### Other commands

| Command                                                                        | Does                                                              |
| ------------------------------------------------------------------------------ | ----------------------------------------------------------------- |
| `tree:list`                                                                    | slug, name, persons, version, date                                |
| `tree:passphrase <slug>`                                                       | changes the passphrase and locks every device                     |
| `tree:policy <slug> --living=name_only\|hidden\|full [--legend-cutoff=<year>]` | what is told about living persons; serves a new version           |
| `tree:rollback <slug>`                                                         | serves the previous version, never one the current policy forbids |

## Backup and restore (placeholder)

There is no backup command yet (`docs/BACKLOG.md`). Until then:

1. Stop the container.
2. Copy the whole `/data` volume.
3. Start it again.

To restore, stop the container, put the copy back, start it, check
`/api/health`. Record the first real restore test here.

## When something is wrong

| Symptom                       | Look at                                                                  |
| ----------------------------- | ------------------------------------------------------------------------ |
| Container exits at once       | the log names each invalid variable, or says "migrations failed"         |
| `/api/health` says `degraded` | the volume: mounted, writable by uid 1000, disk not full                 |
| `SQLITE_BUSY` in the log      | another process writes: a second container (never), or a long `tree:*`   |
| `E_TREE_CHANGED`              | two `tree:*` commands ran at once: run it again                          |
| Everybody gets 429            | behind a proxy all visitors share one address; see `TRUSTED_PROXY`       |
| Old web app after a deploy    | a CDN caching `ngsw.json` or `index.html`; both are sent with `no-cache` |
