# Lessons

One dated line per thing that did not work as written.

- 2026-12-23 `better-sqlite3` 13 ships prebuilt binaries for every platform, but npm still sees its `binding.gyp` and can ask for a decision on `node-gyp rebuild`. `allowScripts` denies it, so nothing compiles and the slim image needs no toolchain.
- 2026-12-23 With no tables, Lucid's schema generation writes a file that fails the typecheck. It is off in `config/database.ts`; turn it on with the first model.
- 2026-12-23 `Env.rules().validate()` prefers `process.env` over the values it is given. `validateEnv` checks exactly what a test passes.
- 2026-12-23 `redirectTo: ''` is falsy: compare with `undefined` when filtering Angular routes.
- 2026-12-23 The macOS `node_modules` cannot run in a Linux container. `scripts/test-offline.sh` uses the Dockerfile's `deps` stage there.
