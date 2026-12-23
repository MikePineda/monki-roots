# Backlog

One line per idea, dated. Work packages are cut from here.

## Done

- 2026-12-23 Scaffold: monorepo, health check, web shell, image, CI, docs.
- 2026-12-23 Tree tables, import of the GEDCOM X JSON export, `node ace tree:*` commands.
- 2026-12-23 Passphrase gate per tree with rate limiting.
- 2026-12-23 Database snapshots: `db:snapshot`, `db:verify-snapshot`, and the steps to restore one.
- 2026-12-23 Unlock screen, cover with the fact of the day, bottom bar and "Más" sheet.

## Next

- 2026-12-23 Pure domain modules (dates, relationships, lineages) and a synthetic tree generator.
- 2026-12-23 A GEDCOM parser as a third `TreeSourceParser`.
- 2026-12-23 Design round: replace the placeholder tokens and icons.

## Later

- 2026-12-23 Warn in `tree:import` when the document says it is not `complete`.
- 2026-12-23 Trust the client address of proxies other than Cloudflare.
- 2026-12-23 Content-Security-Policy, report-only first. `theme-boot.js` is already an external file.
- 2026-12-23 Make the `e2e` job a required check once the first journeys are stable.
- 2026-12-23 Keep the ui-kit page chunk out of the production bundle (it is unreachable, about 1 kB).
- 2026-12-23 Bump Node by hand (`.nvmrc` and both image tags in one commit) when a 24.x patch lands; Dependabot ignores the `node` image.
- 2026-12-23 Tell the other open tabs when a tree is locked (`BroadcastChannel`); today each one finds out at its next request.
- 2026-12-23 Refresh the tree when the network comes back or the app returns to the foreground (`TreeStore.refresh`).
- 2026-12-23 Let `tree:policy` tighten a tree whose import is outdated without publishing it (stop serving it instead); today the owner imports the export again first.
- 2026-12-23 Refuse `tree:rollback` and `tree:policy` on an import that an older `PARSER_VERSION` read; today the owner imports it again.
- 2026-12-23 Language and theme on the unlock screen; today they are on `/` and in "Más".
- 2026-12-23 "Cambiar" in "Más": choose who looks at the tree (`TreeStore.chooseViewer`).
- 2026-12-23 Work out the country of each place at import (`PlaceCatalog` always stores `null`); until then the cover has no countries for an imported export document.
- 2026-12-23 Move the server status from `/` to a page about the app.
