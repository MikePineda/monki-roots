# Backlog

One line per idea, dated. Work packages are cut from here.

## Done

- 2026-12-23 Scaffold: monorepo, health check, web shell, image, CI, docs.

## Next

- 2026-12-23 Pure domain modules (dates, relationships, lineages) and a synthetic tree generator.
- 2026-12-23 Tree tables and the import pipeline: GEDCOM X JSON first, GEDCOM later.
- 2026-12-23 Passphrase gate per tree, with rate limiting (`TRUSTED_PROXY`) and the `ADMIN_TOKEN` endpoints.
- 2026-12-23 Snapshot backup command, scheduled, with a tested restore.
- 2026-12-23 Design round: replace the placeholder tokens and icons.

## Later

- 2026-12-23 Content-Security-Policy, report-only first. `theme-boot.js` is already an external file.
- 2026-12-23 Make the `e2e` job a required check once the first journeys are stable.
- 2026-12-23 Keep the ui-kit page chunk out of the production bundle (it is unreachable, about 1 kB).
- 2026-12-23 Bump Node by hand (`.nvmrc` and both image tags in one commit) when a 24.x patch lands; Dependabot ignores the `node` image.
- 2026-12-23 Tell the other open tabs when a tree is locked (`BroadcastChannel`); today each one finds out at its next request.
- 2026-12-23 Refresh the tree when the network comes back or the app returns to the foreground (`TreeStore.refresh`).
