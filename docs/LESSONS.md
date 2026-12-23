# Lessons

One dated line per thing that did not work as written.

- 2026-12-23 `better-sqlite3` 13 ships prebuilt binaries for every platform, but npm still sees its `binding.gyp` and can ask for a decision on `node-gyp rebuild`. `allowScripts` denies it, so nothing compiles and the slim image needs no toolchain.
- 2026-12-23 With no tables, Lucid's schema generation writes a file that fails the typecheck. It is off in `config/database.ts`; turn it on with the first model.
- 2026-12-23 `Env.rules().validate()` prefers `process.env` over the values it is given. `validateEnv` checks exactly what a test passes.
- 2026-12-23 `redirectTo: ''` is falsy: compare with `undefined` when filtering Angular routes.
- 2026-12-23 The macOS `node_modules` cannot run in a Linux container. `scripts/test-offline.sh` uses the Dockerfile's `deps` stage there.
- 2026-12-23 Cutting every cycle at its smallest child id is deterministic but not minimal: one false link across a collapsed tree of 20,000 synthetic persons cost 2,655 good ones. `cutCycles` now climbs depth first from the root and cuts one link per cycle it meets, the one with impossible dates when there is one. A false link between two dated persons costs one cut. When either of them has no date, nothing marks the false link and it can still cost dozens (up to 74 in 40 synthetic trees).
- 2026-12-23 Removing a living person's events is not enough: the list of places still named their home town. `redactLiving` drops every place that no remaining event uses.
- 2026-12-23 Offline, a page controlled by Angular's service worker does not see `fetch` fail: the worker answers 504 to every request it does not cache, `/api` included. `SnapshotClient` reads 504 as offline.
- 2026-12-23 The Angular builder bundles a web worker without checking its types. `tsconfig.worker.json` is part of `npm run typecheck` for that reason.
- 2026-12-23 `docker cp` keeps the owner of a file: a pack with mode 600 arrives unreadable for the image's `node` user. Pipe it through `docker exec -i … cat` instead.
- 2026-12-23 The error of `JSON.parse` quotes the text it failed on, the body parser attaches the whole body to it, and knex writes the bound values into the message of a failed query. All three could print a name or a passphrase: the import has its own error, the handler answers `E_INVALID_JSON`, and `compileSqlOnError` is off.
- 2026-12-23 ace imports every file of `commands/` to list them, even to run another one. A command module must not import `#start/env` at the top, or no command runs without a full environment.
- 2026-12-23 `env.set(name, undefined)` writes the text "undefined" into `process.env`; tests also `delete` it (`tests/support/unset_env.ts`).
- 2026-12-23 Checking a limit before a slow password hash and counting after it lets a burst through: `UnlockLimiter` counts first and gives the attempt back on success.
- 2026-12-23 Lucid turns `fileSha256` into `file_sha_256`; columns with digits need `columnName`.
- 2026-12-23 V8 strings end at about 512 MB, below the import limit, so `parseJsonBytes` parses longer files in parts.
- 2026-12-23 A nameless place took its name from the first fact that pointed at it, so a living person's typed text was served through somebody else's event. Text of a fact stays in what belongs to that fact.
- 2026-12-23 An hourly limit per tree let one client lock the family out for good. A limit shared by everybody is short and far above what one client may use.
- 2026-12-23 Revoking cookies with a counter fails after a restore: it counts up to the revoked value again. `passphrase_generation` is random.
- 2026-12-23 A `umask 077` for every ace command would also cover `node ace build`, and the image runs that build as another user. `bin/console.ts` skips it there.
- 2026-12-23 Node answers a missing `Host`, an unknown `Expect` and bytes it cannot parse before any middleware. `createNodeHttpServer` answers them instead.
- 2026-12-23 A time budget on the clock fails when the other workspaces' tests share the cores. `CpuBudget` measures CPU time, which waiting does not spend.
- 2026-12-23 `VACUUM` copies only the schema entries whose text starts with `CREATE` in capitals. SQLite writes them so; a test that edits `sqlite_schema` by hand in lower case loses the table without an error.
- 2026-12-23 `integrity_check` answered `ok` for a row that breaks a `CHECK` constraint, and reported one that breaks `NOT NULL`. Tests that need a broken row use the second.
- 2026-12-23 `VACUUM INTO` refuses to run inside a transaction, and each functional test is one: the tests of `db:snapshot` use a database file of their own (`tests/support/database_folder.ts`).
- 2026-12-23 jsdom has `<dialog>` without `showModal` and `close`. `src/testing/fake-dialog.ts` adds what a spec can see; the real focus trap is checked end to end.
- 2026-12-23 Safari does not stop at buttons with Tab, nor focus one that was pressed. `rt-sheet` moves the focus itself, and the navigation focuses its button before it opens anything.
- 2026-12-23 `page.route` does not see a request the service worker makes. After a second navigation an end to end test met the real server: block service workers where answers are made up.
- 2026-12-23 `navigator.serviceWorker.controller` is set before Angular's worker has saved the app. Going offline at that moment answers 504; wait until `caches` has the files.
- 2026-12-23 WebKit drops a `Secure` cookie over plain http, even from 127.0.0.1; Chrome keeps it. `e2e/fixtures.ts` takes the attribute off for WebKit.
- 2026-12-23 `tabular-nums` also widens the points and spaces of "50 a. C." in the display face. Only plain numbers get it.
- 2026-12-23 A pattern that looks for tags is wrong for some spelling (`<STYLE>`, `</style >`, `title=">"`), and CodeQL blocks it even in a test. The architecture rules ask Angular's parser, `DOMParser` and the TypeScript compiler (`src/testing/template-markup.ts`, `typescript-source.ts`).
- 2026-12-23 `Intl.DisplayNames` calls Grenada "Granada" in Spanish, and Guadeloupe, Saint Martin, Saint Helena and Saint Lucia by the names of countless towns. Those names are in `ambiguous_names.ts`, which goes before the country table.
- 2026-12-23 `Intl.DisplayNames` answers in the default language for one it does not know. `country_names.ts` asks `supportedLocalesOf` first.
- 2026-12-23 A `resource` empties its value when its params change, so a page that reads it directly blinks at every choice. `ThreadPage` keeps the last answer with a `linkedSignal`.
- 2026-12-23 Pull-request checks never see the commits GitHub writes on a rebase merge (the merging account becomes the committer, under its profile name). Look at the run on `main` after the first merge.
