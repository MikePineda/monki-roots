# Smoke collection

Checks of a running server. They change nothing on it; `trees` unlocks a tree
for the run and locks it again, and tries an invitation that nobody made, which
counts as one wrong attempt of the client that runs it. `collection.bru` checks the protective headers on
every answer, so a proxy that drops or changes one shows up here.

```bash
cd bruno
npx -y @usebruno/cli run --env local
SMOKE_BASE_URL=https://roots.example.com npx -y @usebruno/cli run --env env
```

`trees` needs a tree with a snapshot. Its slug comes from `SMOKE_TREE_SLUG` and
its passphrase from `SMOKE_TREE_PASSPHRASE`, in both environments. It passes with and
without portraits. Without them,
run `health` alone (`… run health --env local`). Never write a passphrase into a
file. The cookie is `Secure` in production, so unlocking needs HTTPS there.

A production URL never goes into a versioned environment: use `env`, or a
personal `environments/<name>.local.bru` (gitignored).
