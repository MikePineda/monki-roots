# Lessons

One dated line per thing that did not work as written.

- 2026-12-23 `better-sqlite3` 13 ships prebuilt binaries for every platform, but npm still sees its `binding.gyp` and can ask for a decision on `node-gyp rebuild`. `allowScripts` denies it, so nothing compiles and the slim image needs no toolchain.
- 2026-12-23 With no tables, Lucid's schema generation writes a file that fails the typecheck. It is off in `config/database.ts`; turn it on with the first model.
- 2026-12-23 `Env.rules().validate()` prefers `process.env` over the values it is given. `validateEnv` checks exactly what a test passes.
- 2026-12-23 `redirectTo: ''` is falsy: compare with `undefined` when filtering Angular routes.
- 2026-12-23 The macOS `node_modules` cannot run in a Linux container. `scripts/test-offline.sh` uses the Dockerfile's `deps` stage there.
- 2026-12-23 Cutting every cycle at its smallest child id is deterministic but not minimal. A short loop costs one link; one wrong link that spans many generations of a collapsed tree closed thousands of cycles and cost up to 2,655 links in a synthetic tree of 20,000 persons. Treat a large number of cycle warnings as a bad import.
- 2026-12-23 Removing a living person's events is not enough: the list of places still named their home town. `redactLiving` drops every place that no remaining event uses.
