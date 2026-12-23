# Smoke collection

Read-only checks of a running server.

```bash
cd bruno
npx -y @usebruno/cli run --env local
SMOKE_BASE_URL=https://roots.example.com npx -y @usebruno/cli run --env env
```

A production URL never goes into a versioned environment: use `env`, or a
personal `environments/<name>.local.bru` (gitignored).
