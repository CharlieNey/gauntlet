# gauntlet

A builder/critic loop for coding agents. Two models build competing attempts at the same task, each in its own git worktree. A third model judges them **blind**, against a **reference** you choose. The next round starts from the winner, with the judge's biggest remaining gap as its instruction. A part is done only when the judge says the winner beats the reference.

- **Fable** (`claude-fable-5-1` by default) plans the work and judges every round. The bench in [`bench/`](bench/) sets Fable 5.2 (`claude-fable-5-2`) instead.
- **Opus** (`claude-opus-5-5`, through Claude Code) and **Sol** (`gpt-6.1-sol`, through the Codex CLI) build.

About 650 lines of Node, no dependencies. It drives the `claude` and `codex` CLIs, so a run is paid for by your Claude and ChatGPT plans, not an API key.

## How a run works

1. **Plan.** Fable reads your repo (read-only) and your spec, and splits the goal into at most `maxParts` parts, each with a concrete "done when".
2. **Build.** For each part, both builders start from the current best commit, each in a fresh worktree, in parallel. The harness commits whatever each one changed, then runs your `check` command in each worktree (tests, a build, a script that saves screenshots to `$GAUNTLET_OUT`).
3. **Judge.** A fresh Fable session sees what each attempt actually produced: check output, screenshots and diffs, labelled A and B in random order. An attempt whose check failed can't win. The judge picks a winner, scores both from 1 to 10 with a reason, says whether the winner beats the reference, and names the single biggest gap.
4. **Repeat** from the winner's commit, with that gap as the next instruction, until a winner beats the reference or the part hits `maxRounds`.
5. **Result.** Each part's best commit lands on branch `gauntlet/<run-id>` in your repo. Nothing is merged or pushed. Worktrees and losing branches are deleted (`--keep` keeps the branches).

## Why a blind critic and a reference

- **Builders grade their own work generously.** In the first real run below, Sol finished with "Still missing: nothing." The judge then named letters that both attempts drop. The critic is a separate session that built nothing and sees results, not the builders' claims.
- **Blind, because one builder and the judge are both Claude models.** Model judges can favour work that reads like their own. The judge sees letters, not names: the order is shuffled every round, worktree and screenshot folders get random names, local paths are removed from the check output, and the judge works in a scratch folder outside the run. That stops it from favouring a *name*. It can still recognise a *style*, and on the bench each judge leaned towards its own vendor's builder (see the second judge, below). For a second opinion from the other vendor, set `"secondCritic": "sol"`: Codex judges too, and a part passes only if both agree.
- **A reference, because "is this good?" never stops.** "Would a demanding reviewer take this over the reference?" has an answer. The reference can be screenshots of the best thing in the category (for UI work) or a written bar. The `check` command is the hard floor under it.

## The first real run: `toy-slugify-20261008-151900`

A toy task on a throwaway repo (2026-10-08): implement `slugify` with accent transliteration, plus tests. Capped at 1 part, 1 round and 8 minutes per agent. Fable 5.1 (`claude-fable-5-1`) planned and judged. There were no reference images: the plan names the output of the `slugify` npm package as the reference.

| Builder | Time | `npm test` | Judge (blind label) | Judge's reason, shortened |
|---|---|---|---|---|
| Opus | 275 s | passed | **9** / 10 (A) | Correct implementation; tests cover accents, repeated separators, trimming and three empty cases. "Unrequested package.json edit is the only ding." |
| Sol | 36 s | passed | 8.5 / 10 (B) | "Functionally identical implementation"; only one repeated-separator test, dropped the module comment, "same unrequested package.json edit." |

**Outcome:** the judge picked A (Opus) and said it beat the bar, so the part passed in round 1 and Opus's commit was kept. It still named a gap, beyond what the plan required and true of both attempts: letters with no Unicode decomposition (ß, ø, æ, œ, ł, đ) are dropped instead of transliterated (Øre should become ore). In a longer run, that would have been round 2's instruction.

**Cost:** 4 agent calls. Claude's API-equivalent cost was $1.77 (usage against a Max plan, not a bill). Codex reported 84,960 input and 985 output tokens.

**What it does and doesn't show:** the loop runs end to end with real agents, and the judge names a real gap that neither builder reported. It does **not** show that two builders plus a critic beat one attempt. The two attempts were close to identical, half a point apart, on a trivial task, in one round.

The record is in [`examples/runs/toy-slugify-20261008-151900/`](examples/runs/toy-slugify-20261008-151900/): the run's own `log.md`, `plan.json`, `report.md` and `verdict.json`, copied unchanged, and a `run.json` derived from them by `scripts/convert-legacy-run.mjs` (`npm test` checks that the derivation still matches). The toy repo itself was in `/tmp` and is gone, so the code from that run isn't here.

## The bench: six tasks scored with hidden tests (2026-11-27)

To test whether the loop is worth it, [`bench/`](bench/) gives six small coding tasks (a CSV parser, a glob matcher, JSON Pointer, semver ranges, slugify with transliteration, a token-bucket rate limiter). Each task's rules are stated in words. Each also has 22 to 55 **hidden tests** that neither the builders nor the judge ever see, run afterwards on every attempt. The design, the reporting rules and the cost estimate were committed before any run. One run per task: Opus and Sol build, Fable 5.2 plans and judges, up to 3 rounds.

**Result: both builders passed every hidden test in round 1, on all six tasks. On these tasks the loop added nothing measurable over a single attempt.** Every run passed in round 1, so no second round was ever needed.

| Task | Opus alone | Sol alone | Final (kept) | Judge's scores, Opus / Sol | Claude $ (API-equiv.) | Codex tokens in |
|---|---|---|---|---|---|---|
| csv-parse | 22/22 | 22/22 | 22/22 (Opus) | 9 / 7 | $1.65 | 112,011 |
| glob-match | 45/45 | 45/45 | 45/45 (Opus) | 9 / 9 | $2.15 | 189,241 |
| json-pointer | 39/39 | 39/39 | 39/39 (Opus) | 9 / 8 | $2.31 | 172,465 |
| semver-range | 55/55 | 55/55 | 55/55 (Opus) | 9 / 8 | $3.08 | 158,120 |
| slugify-translit | 23/23 | 23/23 | 23/23 (Opus) | 9 / 8 | $1.85 | 112,269 |
| token-bucket | 23/23 | 23/23 | 23/23 (Opus) | 9 / 7 | $2.08 | 113,064 |

"Alone" is that builder's round-1 attempt, made before any judging. All numbers are from `node bench/report.mjs examples/runs`.

**Real cost:** 24 agent calls (18 Claude, 6 Codex). Claude's API-equivalent cost was $13.12, as usage against a Max plan, not a bill. Codex used 857,170 input and 35,896 output tokens. The estimate made beforehand was up to 60 calls and $25–50; every run stopped after round 1.

**What it shows:**
- **On small tasks with precise rules, one attempt was enough.** Either model alone, working from Fable's plan, already passed everything. The second builder and the judge cost 4 calls per task instead of 2, for no measurable gain. That's the clearest answer so far to "when doesn't it help".
- **The judge kept Opus's attempt all six times**, with Opus labelled A twice and B four times. On the hidden tests, every one of those picks was a tie.
- **The judge saw things the hidden tests didn't.** In two tasks, its reasons named a behaviour difference between the attempts. Running the attempts' code afterwards confirmed both (`node bench/posthoc-probes.mjs`). These checks were added after the runs, so they are not part of the pre-registered score.
  - **token-bucket:** with capacity 0.3, `tryTake(0.1 + 0.2)` returns true for Opus's attempt and false for Sol's. The reference solution returns true. The judge itself noted that rules 4 and 8 conflict at that boundary, so Sol's answer is a literal reading of rule 4 rather than plainly wrong.
  - **slugify:** `"Ǿre ǽsir"` becomes `"ore-aesir"` with Opus's attempt and `"re-sir"` with Sol's. My own reference solution also gives `"re-sir"`, so the hidden tests share that blind spot.
- **Whether the judge's preference is quality or self-preference, this data can't tell.** Its 6-of-6 preference for Opus may reflect real quality: in two cases there's a confirmed difference, and Opus generally wrote more thorough tests. It may also be a Claude judge favouring a Claude builder.

**What it doesn't show:** whether the loop helps on harder, larger or less specified work, which is where it should; anything about visual tasks; or run-to-run variance (one run per task). The follow-ups below tried harder tasks and a second judge.

The records are in `examples/runs/bench-*/`: each has `run.json`, `score.json`, the plan, exactly what the judge was shown and its verdict, and `attempts.bundle`, a git bundle of every attempt. `npm test` re-scores every attempt from those bundles and checks the results match `score.json`.

### Harder tasks, and a second judge (2026-11-27)

Two follow-ups, both written up in full in [`bench/PROPOSAL-harder-tasks.md`](bench/PROPOSAL-harder-tasks.md#results-2026-11-27).

**Harder tasks: a single attempt still passed everything.** Six new tasks were built to defeat single attempts: TOML parsing including what it rejects, cron with daylight saving, an HTTP router, exact money splits, Unicode-aware wrapping, and a bug fix in a small library.
- Before anything was spent, free checks confirmed the hidden tests catch typical mistakes on each task.
- Then Opus, given only the goal (no planner, no judge), passed every hidden test on all six: 24/24, 38/38, 29/29, 32/32, 89/89 and 32/32. That took 6 calls and $3.02 API-equivalent.
- The rule fixed beforehand keeps only tasks where that attempt falls short, so it kept none, and the approved pilot of the full loop was not run.

**A second judge: Codex favoured Sol where Fable favoured Opus.** Codex (`gpt-6.1-sol`, the same model as the Sol builder) re-judged the first bench's six pairs, with the exact prompts Fable saw.
- Codex picked Sol's attempt in 4 of 6 pairs, and in 5 of 6 with A and B swapped. Fable had picked Opus's in 6 of 6.
- The hidden tests scored every pair as a tie.
- The two judges agreed only on the one pair with a clear confirmed difference.
- It took 12 Codex calls, 353,526 input tokens.
- Each judge leaned towards its own vendor's builder. That's six pairs, so a pattern rather than proof.

## Run it

Needs Node 22+ (tested on 22 and 24) and `git`. For real runs you also need the `claude` CLI (Claude Code) logged in to a Claude plan, and the [`codex`](https://github.com/openai/codex) CLI logged in to ChatGPT.

```bash
npm test                                         # full dry run on a throwaway repo with fake agents: free
node gauntlet.mjs my-spec.json --dry-run         # your spec, fake agents: tests your setup and check commands
node gauntlet.mjs my-spec.json --parts 1 --rounds 2   # a real run, small
node gauntlet.mjs my-spec.json                   # a real run with the spec's caps
```

Run it on a repo you can throw a branch away in, and review the result like any PR: `git log` and `git diff` the `gauntlet/<run-id>` branch.

Each run writes to `runs/<run-id>/` (ignored by git; `--runs DIR` puts it elsewhere):
- `run.json`: the whole run in one machine-readable file: plan, every build (who, how long, commit, check result, the builder's last words), every verdict (label → builder, scores, reasons, gap) and totals. The harness adds no local paths to it, only the repo's folder name; your goal and check text are copied as written. [`viz/`](viz/) replays it.
- `report.md` (who won each part and round, the cost), `log.md` (the running log), `plan.json`.
- `judge/<part>-r<round>/`: exactly what each judge was shown (`prompt.md`, the relabelled screenshots) and its `verdict.json`.

### Replay a run

Open [`viz/index.html`](viz/index.html) in a browser; it needs no server. It replays a recorded run step by step: the task, both builders working at once (bars drawn to scale with their real durations), each attempt's check result, the judge's blind scores and reasons, the unblinding, and then the result or the loop back to the next round. A whole one-round run plays in about 15 seconds.

It bundles the runs in `examples/runs/`: the six bench runs (shown with their hidden-test results), the real `toy-slugify` run, and `dry-run-demo`, a dry run with fake agents that shows the loop going through several rounds (the page labels it as such; its scores and reasons are placeholders). "Open a run.json" replays any run from your own `runs/` folder. To bundle another run, read its `run.json`, copy it to `examples/runs/<run-id>/`, and run `node scripts/build-viz-data.mjs`. To embed the page in a site, see [`viz/EMBED.md`](viz/EMBED.md).

### Spec

A minimal spec:

```json
{
  "name": "slugify",
  "repo": "~/code/my-toy-repo",
  "goal": "Implement slugify(text) in src/slug.mjs with accent transliteration, and test it.",
  "check": "npm test --silent",
  "maxParts": 1,
  "maxRounds": 2
}
```

Every field:

```jsonc
{
  "name": "my-task",
  "repo": "~/code/my-app",
  "base": "main",                       // the commit to start from (default HEAD)
  "goal": "…",                          // or "goalFile": "goal.md"
  "context": ["DESIGN.md", "src/ui/"],  // what the planner and builders should read first
  "bar": ["refs/best-in-class-1.png"],  // reference images, relative to the spec
  "barNotes": "what to take from the references, and what not to copy",
  "setup": "pnpm install --frozen-lockfile --offline",   // once per fresh worktree
  "check": "pnpm -s test && node scripts/shoot.mjs --out \"$GAUNTLET_OUT\"",
  "maxParts": 3, "maxRounds": 4, "agentTimeoutMin": 25, "wallClockMin": 180,
  "builders": ["opus", "sol"],
  "secondCritic": null,                 // "sol" adds Codex as a second blind judge
  "cleanAgents": false,                 // true: agents run without this machine's user settings (see below)
  "models": { "orchestrator": "claude-fable-5-1", "opus": "claude-opus-5-5", "sol": "gpt-6.1-sol" },
  "builderTools": ["Read", "Edit", "Write", "Glob", "Grep", "Bash(pnpm:*)", "Bash(node:*)"]
}
```

- **`check` is your real bar.** The judge can't run anything (it has read-only file tools), so whatever must be executed has to happen in `check`. Make it fail on broken builds, and for UI work make it save the screens the judge should compare into `$GAUNTLET_OUT`.
- **Put the reference and your app in the same state** (same screen, same size, same moment), or the comparison means nothing.
- **Builders' permissions:** Opus runs `claude -p --permission-mode acceptEdits`, limited to `builderTools`, in its worktree. Sol runs `codex exec -s workspace-write -C <worktree>`, so it can only write inside its worktree. Network access follows each CLI's defaults.
- **Other builders:** any name in `builders` that maps to a model in `models` works. A `gpt…`/`o…` model runs through Codex, anything else through Claude, e.g. `"builders": ["opus", "sol", "sonnet"]` with `"models": {"sonnet": "claude-sonnet-5-5"}`.
- [`examples/stand-clear-replay.json`](examples/stand-clear-replay.json) is a spec for a visual task in another project of mine (a game's end-of-round replay, judged against reference frames). It's a template: it needs that repo's screenshot script and reference images, which aren't here, and it has not been run.

### Cost

- **Calls per run:** 1 plan, then per part per round 2 builds and 1 judgement (plus 1 with a second critic). 3 parts × 4 rounds is at most 37 calls.
- **Claude side:** every call reports an API-equivalent cost. On a Max plan that is usage against your 5-hour and weekly limits, not a bill; check `/usage` before and after.
- **Codex side:** counts against your ChatGPT plan. Token counts are logged when the CLI reports them.
- **To spend less:** start with `--parts 1 --rounds 2`, and use fewer, bigger parts.
- **What real runs have cost so far:** the six bench runs each took 4 calls and one round. Each cost $1.65–$3.08 of Claude API-equivalent usage, and 112k–189k Codex input tokens for its one Codex call.

## Limits, and what has gone wrong

- **No evidence yet that the loop helps.** Seven real runs: the toy run and the six bench tasks. All seven passed in round 1, so **the core of the loop (a gap fed back into a second round) has never run with real agents.** On the bench, a single attempt already passed every hidden test, and so did a single goal-only Opus attempt on all six harder tasks. So the pilot of the full loop on those tasks was not run. Precisely specified coding tasks, even large or trapped ones, are at these models' ceiling. The loop's claim to add something has to be tested on work hidden tests can't score, like visual design, which needs a different oracle.
- **The judge reads; it doesn't run.** In the toy run, the planner wrote a "done when" that told the judge to run the npm `slugify` package. The judge can't, and its reasons still say "verified on all required inputs": that verification was reading the code and the test output. The planner is now told the judge can't execute anything, and that executable checks belong in `check`. In the six bench runs since, a search of the plans found none that asked the judge to run anything.
- **Screenshots haven't been judged for real.** No real run has had reference images or screenshots, so the visual path (the main reason the loop exists) has only run with fake agents.
- **Blindness had leaks, now fixed.** Worktree, branch and screenshot folder names used to contain the builder's name, and check output reached the judge raw, so a stack trace could name the builder. The judge also ran inside the run folder, next to a log that maps labels to builders. `test/dry-run.test.mjs` checks that nothing the judge is shown names a builder or points at the run folder, and it fails if either leak comes back. None of the six bench runs' judge prompts names a builder. A builder can still give itself away by style, or by signing its code.
- **Each judge leaned towards its own side.** On the first bench's six pairs, which the hidden tests score as ties, a Claude judge picked the Claude builder 6 times out of 6. A Codex judge, the same model as the other builder, picked that builder 4 times out of 6, and 5 out of 6 with the labels swapped. Blind labels don't stop a judge recognising a style. Use a judge from each vendor (`"secondCritic": "sol"`, so both must agree), or a third vendor's.
- **Builders and the judge run with your own Claude Code setup, unless you set `cleanAgents`.** By default, `claude -p` loads the user's settings, so hooks and global instructions on the machine reach the builders and the judge. In one bench run, a local hook's instruction surfaced in Opus's closing note (redacted in the committed record).
  - With `"cleanAgents": true`, Claude Code runs with `--setting-sources project,local --strict-mcp-config`, which leaves out user settings, hooks, plugins and MCP servers. Codex runs with `--ignore-user-config`.
  - Codex may still read a global `AGENTS.md`. `--bare` would skip more, but it needs an API key instead of a plan.
  - The bench sets `cleanAgents` from now on; the six recorded bench runs didn't have it.
  - It has since been used in 18 real calls without errors: 6 Claude calls for calibration and 12 Codex calls for the second judge. The full loop hasn't run with it yet.
- **Builders drift.** Both builders in the toy run edited `package.json` without being asked; the judge caught it.
- **Old runs are partial.** Runs before `run.json` didn't save the spec, timings to the millisecond, or diffs; the converter leaves those fields null.
- **Your code goes to two vendors.** Sol sends what it reads to OpenAI, Fable and Opus send it to Anthropic. Don't run this on client or confidential code.
- Codex is given only the first 4 reference images.

## Licence

MIT. See [LICENSE](LICENSE).
