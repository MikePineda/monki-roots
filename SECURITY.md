# Security

## Reporting a vulnerability

Please do not open a public issue. Use GitHub's private vulnerability
reporting ("Report a vulnerability" on the Security tab) with steps to
reproduce and the affected version (`GET /api/health` reports `version` and
`sha`).

## Rules the code follows

- Secrets only in environment variables, validated at boot and typed so they
  do not print. Cookies and authorization headers are redacted from the logs.
- No personal data in the repository: fixtures are synthetic, and CI scans
  files and commits.
- Every response asks search engines not to index it.
- `GET /api/health` is public and exposes a status, a version and a commit,
  never paths or error details.
- The container runs as `node` and cannot change its own code. It writes to
  `/data` only.
- Dependencies come from the npm registry with integrity hashes, and only
  approved install scripts run.

## Known gaps

**This version has no access control.** It stores no tree yet. Do not put
family data behind it until the passphrase gate exists. That gate, rate
limiting and a Content-Security-Policy are in
[docs/BACKLOG.md](docs/BACKLOG.md).
