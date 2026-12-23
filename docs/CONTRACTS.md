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
