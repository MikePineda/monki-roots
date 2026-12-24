# monki-roots: agent rules

monki-roots is a private, password-gated family-tree explorer: it imports a
standard genealogy export and shows the tree in many visual ways. One owner
runs one instance for their family; the code is public and self-hostable.
Read this file first, then `docs/ARCHITECTURE.md` and `docs/CONTRACTS.md`.

**Owner notes and the approved plan live in `docs/internal/` (gitignored).**
Read the plan sections your work package names. Never copy anything from there
into a versioned file: it holds personal data.

New ideas mid-session go to `docs/BACKLOG.md` as a dated one-liner, then you
continue with the work in progress.

## Repo map

| Path                    | What                                                                                         |
| ----------------------- | -------------------------------------------------------------------------------------------- |
| `apps/api`              | AdonisJS 7 API (`@monkiroots/api`), Lucid on SQLite, Japa. Serves the web app in production. |
| `apps/web`              | Angular 22 zoneless PWA (`@monkiroots/web`), Tailwind 4, Transloco, Vitest.                  |
| `packages/shared`       | `@monkiroots/shared`: wire types and pure domain modules, compiled to `dist/`.               |
| `e2e`                   | Playwright suite against the real built stack.                                               |
| `bruno`                 | Read-only smoke collection for a running server.                                             |
| `docker/`, `Dockerfile` | Production image and entrypoint. `compose.yaml` is for self-hosting only.                    |
| `scripts/`              | E2E runner, offline suite, cloud setup, CI guards, asset generators.                         |
| `docs/`                 | Architecture, contracts, runbook, backlog, cloud, lessons, self-hosting.                     |

## Non-negotiables

- **English** for code, comments, docs, commit messages and skills. The UI is
  bilingual, `es` (default) and `en`, through `apps/web/public/i18n`. A parity
  test fails on any missing key and the architecture spec on hardcoded copy.
- **TDD.** The test comes first and its name reads like a spec
  (`test_health_reports_version_and_sha`). Every rule is born with its test.
  From Laravel to Japa and Vitest:

  | Laravel                           | Here                                                                                             |
  | --------------------------------- | ------------------------------------------------------------------------------------------------ |
  | `RefreshDatabase`                 | functional suite: fresh SQLite file per run + global transaction per test (`tests/bootstrap.ts`) |
  | `getJson()->assertStatus()`       | `client.get(...)`, then `response.assertStatus()`                                                |
  | `assertDatabaseHas`               | `db.assertHas('table', {...})`                                                                   |
  | factories                         | Lucid factories with states (from the first model on)                                            |
  | `$this->swap()` / `Http::fake`    | `app.container.swap(Service, () => fake)`; the network is blocked in every test process          |
  | Pest data sets                    | `test('…{$self}').with([...]).run(...)`; Vitest `it.each`                                        |
  | component tests (Livewire, Blade) | Vitest + `TestBed` with the real catalogs (`i18nTesting()`)                                      |
  | Dusk                              | Playwright in `e2e/`                                                                             |

- **Pure domain modules.** `packages/shared`, `apps/api/app/domain` and
  `apps/web/src/app/domain` hold rules without ORM, HTTP, framework, I/O or an
  implicit "now". ESLint and the architecture spec enforce it.
- **One concept per file**, named after the concept. No `utils` files.
- **Nothing personal in the repo**: `.claude/rules/privacy.md`. Real exports
  live only on the instance's `/data` volume. Fixtures are synthetic.
- **SQLite on a `/data` volume is a deliberate exception to "stateless".** One
  container owns the file, so: updates are **stop-first** (seconds of
  downtime), the service is never scaled above one replica, preview
  deployments stay off (they would mount the production volume), migrations
  are **additive** (a rollback runs the previous version on the migrated
  file), and backups copy a snapshot, never the live file. Everything else
  stays stateless: logs go to stdout and no other local file is written.
- **Secrets only in the environment.** `apps/api/start/env_schema.ts` validates
  every variable at boot. Secrets are typed as secrets. A new variable is
  documented in `apps/api/.env.example` (a test checks it).
- **No domains in source code**; docs and examples use `example.com`. One
  exception: the two callback addresses of the chat vendor in
  `apps/api/app/domain/oauth/redirect_uri.ts`, which prove who asks to connect.
- **Tokens only.** `apps/web/src/tokens.css` is the only file with raw colours.
  Its values come from `docs/design/DESIGN.md`, which wins over any mock.
- **Features never style.** Features and layouts use `rt-*` components, the
  layout primitives and tokens (`architecture.spec.ts`).
- **Never indexed.** Every response says `X-Robots-Tag: noindex, nofollow`.
- **Conventional Commits** (commitlint in the hook and in CI), subject in
  lower case. release-please owns versions and `CHANGELOG.md`. Extra type:
  `security`. No `Claude-Session:` trailer (`check-commits.sh` rejects it).
- **No PR without `npm run verify` green** (the `verify` skill). Never skip,
  delete or loosen a test to get there.
- **Deploy = merge to `main`** (the `ship` skill).

## Working mode

Master agent plus subagents: `.claude/rules/master-agent.md`. Cloud sessions
work the same as a laptop: `docs/CLOUD.md`. Never print `$PRIVACY_PATTERNS`.

## How to run

Node from `.nvmrc`. No database service; Docker only for the image and the
offline suite.

```bash
npm install                                # also installs the git hooks
cp apps/api/.env.example apps/api/.env && (cd apps/api && node ace generate:key)
npm run build -w @monkiroots/shared
(cd apps/api && node ace migration:run)
npm run dev                                # api :3333, web :4200 (proxies /api); ui-kit at /__kit
npm run test                               # unit + functional + component
npm run verify:quick                       # format, lint, typecheck, test, build, guards
npm run verify                             # verify:quick + E2E (the PR gate)
bash scripts/test-offline.sh               # the suite with no route to the internet
docker build --target runtime -t monki-roots:local .
bash scripts/ci/image-smoke.sh monki-roots:local
```

E2E needs Chrome: set `CHROME_PATH`, or run `npx playwright install chromium`
in `e2e/` once.

## Known traps

- **The final Docker stage must stay named `runtime`**: deployments pass
  `--target`.
- **PWA files are never cached**: `index.html`, the service worker and its
  manifest, `manifest.webmanifest`, `/i18n/*` and `/content/**` get
  `no-cache` (`static_cache_policy.ts`), or installed apps stay on an old
  build or old content.
- **`better-sqlite3` ships its binaries**: its install script is denied in
  `allowScripts` on purpose (it would compile from source).
- **Turbo drops unknown variables**: a new flag for a task goes into its
  `passThroughEnv` in `turbo.json`.
- **Production installs need `--omit=optional`** as well as `--omit=dev`.
- **A wait is not an assertion.** Time limits only end a test that hangs, and
  live in one place per suite (`time-limits.ts`, `playwright.config.ts`). What
  has to be fast asserts a CPU budget on the cheapest round (`cpuMsInTurns`).
- More, with dates: `docs/LESSONS.md`.
