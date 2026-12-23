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

## Who can read a tree

- Each tree has one family passphrase. There are no accounts: whoever knows it
  reads the tree. Only its scrypt hash is stored.
- A right passphrase puts an encrypted, `HttpOnly` cookie in the browser for 180
  days. Changing the passphrase locks every device.
- Failed attempts are limited per client and per tree.
- Living persons are redacted before anything is stored to be served. By default
  they keep their name, gender and links; dates, places, marriages and whether
  they were adopted are left out. The owner can hide the names too, or show
  everything.
- Without the passphrase, whoever knows a tree's address sees its name, and
  nothing that is in it.
- Nothing is administered over HTTP. Trees are created, imported and changed with
  commands on the server.

The database holds the **unredacted** import. Its files are readable by their
owner only, but not encrypted: protect the server, the volume and the backups.

## Known gaps

- A passphrase that leaves the family opens the tree until the owner changes it.
- A device keeps a copy of the tree to work offline. Changing the passphrase does
  not reach a device that stays offline.
- There is no Content-Security-Policy yet ([docs/BACKLOG.md](docs/BACKLOG.md)).
