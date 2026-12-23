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
| `TRUSTED_PROXY`          | no       | not read yet                |
| `ADMIN_TOKEN`            | no       | not read yet, secret        |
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
| `SQLITE_BUSY` in the log      | a second process has the file open; there must be one container          |
| Old web app after a deploy    | a CDN caching `ngsw.json` or `index.html`; both are sent with `no-cache` |
