# Backlog

One line per idea, dated. Work packages are cut from here.

## Done

- 2026-12-23 Scaffold: monorepo, health check, web shell, image, CI, docs.
- 2026-12-23 Tree tables, import of the GEDCOM X JSON export, `node ace tree:*` commands.
- 2026-12-23 Passphrase gate per tree with rate limiting.

## Next

- 2026-12-23 Pure domain modules (dates, relationships, lineages) and a synthetic tree generator.
- 2026-12-23 A GEDCOM parser as a third `TreeSourceParser`.
- 2026-12-23 Snapshot backup command, scheduled, with a tested restore.
- 2026-12-23 Design round: replace the placeholder tokens and icons.

## Later

- 2026-12-23 Give the web app a tree's `legend_cutoff_year`: neither the summary nor the snapshot carries it.
- 2026-12-23 Name the optional GEDCOM X fields the parser reads (`parent1Facts`, `sources`, `preferred`, `primary`) in `TreeImportDocument`.
- 2026-12-23 Warn in `tree:import` when the document says it is not `complete`.
- 2026-12-23 Trust the client address of proxies other than Cloudflare.
- 2026-12-23 Content-Security-Policy, report-only first. `theme-boot.js` is already an external file.
- 2026-12-23 Make the `e2e` job a required check once the first journeys are stable.
- 2026-12-23 Keep the ui-kit page chunk out of the production bundle (it is unreachable, about 1 kB).
- 2026-12-23 Bump Node by hand (`.nvmrc` and both image tags in one commit) when a 24.x patch lands; Dependabot ignores the `node` image.
- 2026-12-23 Tell the other open tabs when a tree is locked (`BroadcastChannel`); today each one finds out at its next request.
- 2026-12-23 Refresh the tree when the network comes back or the app returns to the foreground (`TreeStore.refresh`).
