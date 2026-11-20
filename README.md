# gauntlet

A small builder/critic loop:
- **Fable** (`claude-fable-5-1`) plans the work and judges every round.
- **Opus** (`claude-opus-5-5`) and **Sol** (`gpt-6.1-sol`, via the Codex CLI) build competing attempts.

An attempt finishes a part only when the judge, who never knows which model built what, says it beats the reference you gave it.

```bash
node gauntlet.mjs my-spec.json                                # a real run (calls Claude and Codex)
node gauntlet.mjs my-spec.json --dry-run                      # fake agents, no usage: tests the plumbing
node gauntlet.mjs my-spec.json --parts 1 --rounds 2           # override the caps
node test/smoke.mjs                                           # end-to-end dry run on a throwaway repo
```

`examples/stand-clear-replay.json` is a template, not a runnable spec: it needs a screenshot script and reference images that are not in this repo.

Needs Node 18+, `git`, the `claude` CLI (logged in to your Claude plan) and the `codex` CLI (logged in to ChatGPT). No npm dependencies.

## What a run does

1. **Plan.** Fable reads the repo (read-only) and your spec, and splits the goal into at most `maxParts` parts, each with a concrete "done when".
2. **Build.** For each part, Opus and Sol each get their own **git worktree** (under `runs/<id>/wt/`, outside your repo), starting from the current best code. They work in parallel. Then:
   - the harness commits whatever each one changed;
   - it runs your `check` command in each worktree, which saves screenshots to `$GAUNTLET_OUT`.
3. **Judge.** Fable, in a fresh session each round, sees what each attempt actually produced: check results, screenshots and diffs. The attempts are labelled A/B in random order, so the judge doesn't know which model built which. A failed check can't win. The judge picks a winner, says whether it beats the bar, and names the single biggest gap.
   - With `"secondCritic": "sol"`, Sol judges too, and a part passes only if both agree.
4. **Repeat** from the winner's commit, with the gap as the next instruction, until it beats the bar or hits `maxRounds`.
5. **Result.** Each part's best commit lands on branch `gauntlet/<run-id>` in your repo. Nothing is merged or pushed. Losing branches and all worktrees are deleted (`--keep` keeps the branches). `runs/<id>/report.md` says who won each round and what it cost.

## Spec

```json
{
  "name": "stand-clear-replay",
  "repo": "~/stand-clear",
  "base": "main",
  "goal": "…",                         // or "goalFile": "goal.md"
  "context": ["DESIGN.md", "apps/web/src/replay/"],
  "bar": ["refs/jetlag-nyc-1.png"],    // reference images (relative to this spec)
  "barNotes": "what to take from the references, and what not to copy",
  "setup": "pnpm install --frozen-lockfile --offline",   // once per fresh worktree
  "check": "pnpm -s test && node scripts/shoot.mjs --out \"$GAUNTLET_OUT\"",
  "maxParts": 3, "maxRounds": 4, "agentTimeoutMin": 25, "wallClockMin": 180,
  "builders": ["opus", "sol"],
  "secondCritic": null,
  "models": { "orchestrator": "claude-fable-5-1", "opus": "claude-opus-5-5", "sol": "gpt-6.1-sol" },
  "builderTools": ["Read", "Edit", "Write", "Glob", "Grep", "Bash(pnpm:*)", "Bash(node:*)"]
}
```

- **`check` is your real bar.** Make it render the screens the judge should compare (screenshots into `$GAUNTLET_OUT`) and fail on broken builds. Without screenshots, the judge only sees diffs and check output.
- **Put the reference and the game in the same state** (same screen, same zoom, the same moment in a round), or the comparison is meaningless.
- **Builders' permissions:**
  - **Opus** runs `claude -p --permission-mode acceptEdits`, limited to `builderTools`, in its worktree.
  - **Sol** runs `codex exec -s workspace-write -C <worktree>`, so it can only write inside its worktree.
  - Network access follows each CLI's defaults.
- **Other builders:** any name in `builders` that maps to a model in `models` works. A `gpt…`/`o…` model runs through Codex, everything else through Claude, e.g. `"builders": ["opus", "sol", "sonnet"]` with `"models": {"sonnet": "claude-sonnet-5"}`.

## A real run

One toy run with real agents (2026-10-08; its output stays local and is not in this repo): a single part (`slugify` with accent transliteration), 4 agent calls, one round, passed. Claude's API-equivalent cost was $1.77 and Codex used about 85k input tokens. The judge still named a gap (letters with no Unicode decomposition, such as the German sharp s, were dropped instead of transliterated), which is the kind of feedback the loop is built to pass to the next round.

## Cost

- **Claude side:** every call reports Claude's API-equivalent cost. On a Max plan that's usage against your 5-hour and weekly limits, not a bill, so check `/usage` before and after.
- **Sol side:** runs count against your ChatGPT plan.
- **Calls per run:** 1 plan + per part per round (2 builders + 1 judge, + 1 with a second critic). 3 parts × 4 rounds is up to 37 calls.
- **To spend less:** start with `--parts 1 --rounds 2`, and use fewer, bigger parts.

## Rules of thumb

- **The bar is the important part.** Use real screenshots of the best thing in the category, not "make it good".
- **Run it on a branch you can throw away,** and review the result like any PR.
- **Never put client or confidential data in a spec, reference or repo you run this on.** Sol sends it to OpenAI and Fable/Opus to Anthropic.
