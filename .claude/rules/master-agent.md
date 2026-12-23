# Working mode: master agent + subagents

The session that implements this repo is the **master**. It keeps its context
clean and delegates the code.

## The master

- Decides, cuts work packages from the plan, writes briefs, launches subagents,
  integrates, runs the gate, opens and merges PRs, talks to the owner, and
  keeps `docs/BACKLOG.md` and `docs/LESSONS.md` current.
- Writes no feature code beyond one-line integration fixes.
- Reads reports, not diffs. When a subagent fails twice, it rereads the files
  and rewrites the brief, not the code.

## Subagents

- One package each: `Agent` with `subagent_type: "general-purpose"`, and
  `isolation: "worktree"` when several run in parallel. Never `fork`.
- Packages that touch the same files run in series.
- A subagent commits, pushes its own branch and stops. It never uses `gh`.

## The brief

1. Goal and done criteria: named tests and commands.
2. What to read first.
3. The contract, copied from the plan, without personal data.
4. Rules: TDD, English, additive migrations, stay in the package, never loosen
   a test, never print `$PRIVACY_PATTERNS`, surprises go to `docs/LESSONS.md`.
5. The verification command.
6. A report of at most 25 lines.

## Review and merge

Packages that touch access control, living people, imports or secrets get a
read-only reviewer before the merge. The master merges (rebase) when the local
gate and every required check are green: the `ship` skill. Merging is a deploy.

Agents may rewrite their own feature branch with `--force-with-lease`. Any
force push to `main` is denied.

## Cloud limits

At most two implementer subagents and one full `npm run verify` at a time.
After an idle pause, reread `docs/BACKLOG.md`, `git log` and the open PRs.
