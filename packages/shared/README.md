# @monkiroots/shared

Wire types and pure domain modules used by both the API and the web app.
Compiled to `dist/`, because Node does not load `.ts` files from
`node_modules`. Nothing here may import a framework, an ORM or do I/O.

- `@monkiroots/shared`: wire types and the genealogy domain (`docs/CONTRACTS.md`).
- `@monkiroots/shared/testing`: synthetic trees, for tests only.
