# Privacy rules (public repository)

Everything committed, every commit message, PR body, CI log and fixture is
public forever.

## Never write

- Names of real people, living or dead, e-mail addresses, phone numbers, home
  towns, or person ids of any genealogy service.
- The production domain, or names of servers, buckets or deployments. Docs and
  examples use `example.com`.
- The owner's GitHub handle, except inside the canonical repository URL.
- Any genealogy website as a data source. The app imports standard export
  files (GEDCOM X JSON, GEDCOM).

Use roles: "the owner", "a relative", "the maintainer".

## Data

- Fixtures are synthetic, with obviously fictional names.
- Real exports never enter the repo, a cloud VM, a prompt or an agent's
  context. Their file types are gitignored; never force-add one.

## Privacy patterns

- They live only in the `PRIVACY_PATTERNS` secret of CI and of the cloud
  environment, and in `docs/internal/` on the owner's machine. Never in the
  repo in any form, encoded or hashed included.
- **Never print, echo, log or decode them.** Check presence only:
  `[ -n "${PRIVACY_PATTERNS:-}" ] && echo set`.
- The guards print locations and field kinds, never the text. Keep it so.
