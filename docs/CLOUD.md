# Cloud sessions

The repo works the same from a laptop and from a Claude Code cloud session.

## Order of events

1. The **environment setup script** (configured in the environment dialog, not
   in the repo) installs the `.nvmrc` Node into `/opt/node24` and pre-pulls the
   `node:<.nvmrc>-slim` image.
2. The **SessionStart hook** (`.claude/settings.json`) runs
   `scripts/cloud-setup.sh`.
3. Claude starts with the hook's status lines in its context.

## What `scripts/cloud-setup.sh` does

It exits at once unless `CLAUDE_CODE_REMOTE` is `true`, never fails the
session, and writes details to `.claude/cloud-setup.log` (gitignored).

| Step | What                                                                                         | Status line      |
| ---- | -------------------------------------------------------------------------------------------- | ---------------- |
| 1    | Node on `PATH`, `CHROME_PATH`, `E2E_WORKERS`, no Playwright download                         | `node`, `chrome` |
| 2    | Commit identity: the GitHub no-reply address of the account behind `gh`, at repository scope | `git identity`   |
| 3    | `npm ci` the CI way when an input changed, git hooks, lockfile guard                         | `deps`           |
| 4    | `apps/api/.env` on a fresh clone                                                             | `.env`           |
| 5    | Docker daemon, needed only by the offline suite and image builds                             | `docker`         |
| 6    | Whether `PRIVACY_PATTERNS` is set, never its value                                           | `privacy`        |

A line starting with `WARN` needs fixing first. CI's `cloud-parity` job runs
the same script and fails on any `WARN`.

## Tests never touch the internet

- `scripts/test/no-network.mjs` is imported first by every runner. Anything but
  loopback fails with `no-network: blocked <host>`.
- `scripts/test-offline.sh` runs the suite in a container on a Docker network
  created with `--internal`, without any `.env`.
- E2E uses the browser at `CHROME_PATH`. Never run `playwright install` in the
  VM. WebKit runs in CI only.

## GitHub

`gh api` (REST) works; `gh pr`, `gh issue` and GraphQL answer 403. The `ship`
skill scripts use REST only. `attribution.sessionUrl` is `false`, so commits
and pull requests carry no link to a private transcript.

## Environment variables (names only)

| Name                                             | Purpose                                                    |
| ------------------------------------------------ | ---------------------------------------------------------- |
| `BASH_DEFAULT_TIMEOUT_MS`, `BASH_MAX_TIMEOUT_MS` | longer timeouts for builds and E2E                         |
| `SMOKE_BASE_URL`                                 | production URL for post-deploy checks; personal, only here |
| `PRIVACY_PATTERNS`                               | full pre-push privacy check; sensitive, **never print it** |

The suite needs none of them.

## First session

Check that the hook printed no `WARN`, then run `npm run verify` and
`bash scripts/test-offline.sh`. Make an empty commit on a scratch branch and
run `bash scripts/ci/check-commits.sh HEAD~1 HEAD` to check the identity.

The check wants no-reply addresses and no personal pattern in names or
messages. One exemption: a rebase merge on the GitHub website makes the merging
account the committer, under its public profile name, so the committer name is
not matched when the committer address is the repository owner's GitHub no-reply
address. The owner comes from `GITHUB_REPOSITORY` or the `origin` remote; the
script prints how many names were exempt, never a name.
