# monki-roots

A private, password-gated family-tree explorer. Import your tree once and look
at it in many ways, on your phone or your computer, on a server you control.

**Status:** early scaffold. The app starts, reports its version and installs as
a PWA. Importing and drawing a tree come next ([backlog](docs/BACKLOG.md)).

## Bring your own tree

monki-roots has no genealogy data and connects to no genealogy service. You
import an export file of your own tree: GEDCOM X JSON first, GEDCOM later. It
stays in one SQLite file on your server.

## Run it

With Docker, see [self-hosting](docs/SELF_HOSTING.md). For development, with
the Node version in `.nvmrc`:

```bash
npm install
cp apps/api/.env.example apps/api/.env && (cd apps/api && node ace generate:key)
npm run build -w @monkiroots/shared
(cd apps/api && node ace migration:run)
npm run dev        # http://localhost:4200
npm run verify     # every check, including E2E
```

## What is inside

AdonisJS 7 and Lucid on SQLite, an Angular 22 PWA in Spanish and English, and
one Docker image that runs both. [Architecture](docs/ARCHITECTURE.md),
[contracts](docs/CONTRACTS.md), [runbook](docs/RUNBOOK.md),
[security](SECURITY.md). Contributors and agents start at
[CLAUDE.md](CLAUDE.md).

## License

[AGPL-3.0-only](LICENSE). Icons from [Lucide](https://lucide.dev) (ISC). The
map of the world is made from [Natural Earth](https://www.naturalearthdata.com) (public domain).
