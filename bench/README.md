# Bench: does a blind critic over two builders beat one attempt?

*The results are at the end, under [Results (2026-11-27)](#results-2026-11-27). Everything before that section was written before the runs, except the three additions to the limits that are marked as added afterwards.*

The one real gauntlet run so far shows the loop works. It doesn't show the loop is worth it. This folder is the smallest experiment I think can say something honest about that. **It was written, and its tests and reference solutions committed, before any real run**, so the results can't shape the grader.

## The question

On small coding tasks with precise rules:
1. Is the commit gauntlet keeps better than what one builder produces alone?
2. When the blind judge picks between two attempts, does it pick the one that is actually better?
3. When does the loop not help, and what does it cost?

"Better" can't be the gauntlet judge's opinion, since that is what's being tested. So each task has **hidden tests**: the builders and the judge never see them, and they're run only afterwards, on every attempt.

## The tasks

Each task states its rules in words (the goal), and starts from a stub with two visible tests, which are the check command. The hidden tests cover every rule. A reference solution shows the rules can all be met, and the rules are the whole spec: no hidden test checks anything the goal doesn't say.

| Task | What to build | Hidden tests |
|---|---|---|
| `csv-parse` | CSV parser: quoting, doubled quotes, CRLF, line numbers in errors | 22 |
| `glob-match` | Glob matcher: `*`, `?`, `**`, classes, escapes, dotfiles | 45 |
| `json-pointer` | RFC 6901 lookup: escapes, array indexes, own properties only | 39 |
| `semver-range` | `satisfies(version, range)`: caret, tilde, hyphen, x-ranges, prerelease rules | 55 |
| `slugify-translit` | Slugs with transliteration (ß, æ, ø…) and word-boundary truncation | 23 |
| `token-bucket` | Rate limiter: continuous refill, injected clock, floating-point tolerance | 23 |

`slugify-translit` is the gap the judge named in the one real run (`toy-slugify-20261008-151900`), turned into a task.

`npm test` checks, with no model calls:
- every reference solution passes all its visible and hidden tests, and every stub passes none;
- one typical mistake per task, planted in a copy of the reference solution, is caught by the hidden tests and not by the visible ones. When I first ran this, the token-bucket tests missed their mistake (no floating-point tolerance), so I added a case that catches it before freezing the tests;
- a dry run goes end to end and the report adds up correctly.

## The runs

One gauntlet run per task: Opus (`claude-opus-5-5`) and Sol (`gpt-6.1-sol`) build, and **Fable 5.2 (`claude-fable-5-2`) plans and judges**, 1 part, up to **3 rounds**, `--keep` so every attempt's commit survives. In gauntlet one model does both the planning and the judging, so 5.2 does both here. That is set in `bench/run.mjs`, and each run's `run.json` records it. The harness default is Fable 5.1 (`claude-fable-5-1`), and the one recorded run so far (`toy-slugify-20261008-151900`) was planned and judged by 5.1. Each task runs in a fresh git repo in the system temp folder, outside this repo.

Everything compared comes from that same run:

| Measure | What it is |
|---|---|
| **Opus alone**, **Sol alone** | That builder's round-1 attempt, made before any judging. This is "one attempt". |
| **Judge's round-1 pick** | The round-1 attempt the blind judge kept: what choosing between two attempts adds. |
| **Final** | The commit the run kept after up to 3 rounds: what the loop adds. |
| **Judge picked the better attempt** | For every judged round: did the kept attempt pass more hidden tests than the other? Ties are counted as ties. |
| **Cost** | Agent calls, Claude API-equivalent dollars, Codex tokens, from `run.json`. |

An attempt with no commit counts as the starting code. A part where nothing was kept also counts as the starting code.

## How the results will be reported

Decided now, before any run:
- Every task's row is reported, including the ones where gauntlet does no better or worse.
- No task is rerun to get a better result. If a run dies for reasons outside the loop (a CLI crash, an outage), it is rerun once, and the failed run is listed too.
- The hidden tests and solutions are frozen as committed with this README. Any later change gets listed here, with its reason.
- Every number quoted anywhere comes from `node bench/report.mjs`, with its run ids.

## Cost

- Per task, at most 10 calls: 1 plan, then up to 3 rounds of 2 builds and 1 judgement. That's 7 Claude calls and 3 Codex calls; a task that passes in round 1 uses 4.
- All six tasks: at most 60 calls (42 Claude, 18 Codex).
- The only real data point (the toy run) cost $0.59 of Claude API-equivalent usage per Claude call and about 85k Codex input tokens per Codex call. These tasks are larger, so my rough estimate is $25–50 API-equivalent (usage against a Max plan, not a bill) and about 1.5M Codex input tokens. That run's planner and judge were Fable 5.1; 5.2 may cost differently per call, which the pilot will show.
- Plan: one task first, as a pilot, to check the plumbing with real agents and the cost, then the other five.

## Limits, known before running

- **Small.** Six tasks, one run each: no measure of run-to-run variance. The table will show what happened, not a rate.
- **Compute isn't matched.** "Alone" is one call; the loop gets up to ten. A fairer control is the same loop with Opus as its only builder (another ≤42 Claude calls), which separates the value of competition from the value of critique. That's an optional second phase.
- **"Alone" includes the plan.** *(Seen in the json-pointer pilot and added afterwards; the design is unchanged.)* Builders start from the planner's description of the part, not only from the goal. In the pilot, Fable 5.2 turned the seven rules into a detailed checklist (validate every token first, decode ~1 before ~0, own properties only), and both builders worked from it. So "Opus alone" means one Opus attempt with Fable's plan, and the planner's share of the work isn't separated out. A cleaner baseline, a builder given only the goal, would cost one more call per builder per task.
- **Rule-following, not design.** The rules are spelled out, so this measures careful work to a precise spec. It says nothing about the visual tasks gauntlet was built for.
- **Familiar specs.** semver, glob and JSON Pointer are well known; models may recall them, and so may have an easier time than on novel work.
- **Same author.** I wrote the tasks, tests and solutions, and the harness.
- **Builders could look.** Builders can read files outside their worktree: Codex's sandbox limits writes, not reads, and Claude Code has a Read tool. The hidden tests and solutions sit in this repo on the same disk. The builders aren't told where, and the runs happen outside this repo, but nothing stops a builder that goes looking, and builder transcripts aren't saved to check. *(Added after the runs:)* A full read of every committed diff, judge prompt and closing note found no sign that any builder looked outside its repo. Without transcripts, that still can't be ruled out.
- **Judge and builder share a vendor.** The judge is a Claude model, like Opus. It sees letters, not names, but could recognise a style.
- **The machine's own Claude Code setup reaches builders and the judge.** *(Seen in the runs and added afterwards.)* `claude -p` loads the user's settings, so hooks and global instructions on this machine were in the builders' and the judge's context. In `csv-parse`, Opus's closing note mentioned an instruction from a local hook; that sentence is redacted in the committed record. It didn't touch the code or the judging, as far as the record shows, but the runs weren't in a clean environment.

## Results (2026-11-27)

The pilot (`json-pointer`) ran first. After its result and real cost were reported, the other five ran one after another. No run failed, and none was rerun. This is the output of `node bench/report.mjs examples/runs`, pasted unchanged (`npm test` checks it still matches):

Planned and judged by `claude-fable-5-2`.

Hidden tests passed (out of each task's total). "Alone" is that builder's round-1 attempt, made before any judging. "Judge's pick" is the round-1 attempt the blind judge kept. "Final" is the commit the run kept after up to its round cap.

| Task | Opus alone | Sol alone | Judge's round-1 pick | Final | Rounds | Judge picked the better attempt | Calls | Claude $ (API-equiv.) | Run |
|---|---|---|---|---|---|---|---|---|---|
| csv-parse | 22/22 | 22/22 | 22/22 (opus) | 22/22 (opus) | 1 | 1 tied | 4 | $1.65 | `bench-csv-parse-20261127-212850` |
| glob-match | 45/45 | 45/45 | 45/45 (opus) | 45/45 (opus) | 1 | 1 tied | 4 | $2.15 | `bench-glob-match-20261127-213121` |
| json-pointer | 39/39 | 39/39 | 39/39 (opus) | 39/39 (opus) | 1 | 1 tied | 4 | $2.31 | `bench-json-pointer-20261127-212248` |
| semver-range | 55/55 | 55/55 | 55/55 (opus) | 55/55 (opus) | 1 | 1 tied | 4 | $3.08 | `bench-semver-range-20261127-213637` |
| slugify-translit | 23/23 | 23/23 | 23/23 (opus) | 23/23 (opus) | 1 | 1 tied | 4 | $1.85 | `bench-slugify-translit-20261127-214428` |
| token-bucket | 23/23 | 23/23 | 23/23 (opus) | 23/23 (opus) | 1 | 1 tied | 4 | $2.08 | `bench-token-bucket-20261127-214744` |

Over 6 tasks:
- Final vs Opus alone: better in 0, the same in 6, worse in 0.
- Final vs Sol alone: better in 0, the same in 6, worse in 0.
- Final vs the better of the round-1 attempts (chosen with hindsight from the hidden tests): better in 0, the same in 6, worse in 0.
- The judge's picks, in every judged round: 0 kept the attempt that did better on the hidden tests, 0 kept the one that did worse, 6 were ties, 0 had no winner.
- Mean final score: 100% of hidden tests.
- Cost: 24 agent calls; Claude API-equivalent $13.12; Codex 857,170 in / 35,896 out tokens.

Round 1 in detail: each builder's blind label, the judge's score for it, and how long it took to build.

| Task | Opus | Sol | Codex tokens (in / out) |
|---|---|---|---|
| csv-parse | A · 9/10 · 115 s | B · 7/10 · 68 s | 112,011 / 2,935 |
| glob-match | B · 9/10 · 207 s | A · 9/10 · 263 s | 189,241 / 12,555 |
| json-pointer | A · 9/10 · 188 s | B · 8/10 · 168 s | 172,465 / 6,707 |
| semver-range | B · 9/10 · 393 s | A · 8/10 · 179 s | 158,120 / 8,409 |
| slugify-translit | B · 9/10 · 147 s | A · 8/10 · 55 s | 112,269 / 2,254 |
| token-bucket | B · 9/10 · 214 s | A · 7/10 · 71 s | 113,064 / 3,036 |

### What it shows

- **Both builders' round-1 attempts passed every hidden test, on all six tasks.** Every run passed in round 1, so no second round ran. On these tasks, **the loop added nothing measurable over a single attempt**. It used 4 calls per task where one attempt with the plan would have used 2.
- **Question 2 gets no answer from this data.** The judge kept Opus's attempt every time, with Opus labelled A in 2 runs and B in 4. On the hidden tests all six picks were ties.
- **The ceiling the pilot hinted at held for every task,** including the ones with known traps: semver prereleases, glob dotfiles, floating-point tolerance. For these models, rules this precise, plus the planner's checklist, are not hard enough to separate attempts.

### Checks added after the runs

These are not part of the pre-registered score. In two tasks, the judge's reasons named a behaviour difference between the attempts that the hidden tests don't cover. `node bench/posthoc-probes.mjs` runs each round-1 attempt (from its committed bundle) and the reference solution on that input, and `npm test` pins the results:

| Task | Input | Opus | Sol | Reference |
|---|---|---|---|---|
| token-bucket | `createLimiter({ capacity: 0.3, refillPerSecond: 0 }).tryTake(0.1 + 0.2)` | `true` | `false` | `true` |
| slugify-translit | `slugify("Ǿre ǽsir")` | `"ore-aesir"` | `"re-sir"` | `"re-sir"` |

- **token-bucket:** the judge said Sol's hard reject of n > capacity breaks rule 8's tolerance. It also said rules 4 and 8 conflict at that boundary, and Sol's answer follows rule 4 literally.
- **slugify-translit:** the judge said that transliterating before decomposition drops accented forms of the mapped letters. My reference solution behaves like Sol's attempt here, so the hidden tests, written against it, can't see the difference.

So in two of six tasks, the judge's preference rests on a real difference that the hidden tests miss. In the other four, it rests on what its reasons give: more thorough tests and clearer code. Whether a Claude judge also favours a Claude builder, this data can't tell.

### Cost, real against estimated

- **Real:** 24 calls (18 Claude, 6 Codex); $13.12 Claude API-equivalent (usage against a Max plan, not a bill); Codex 857,170 input and 35,896 output tokens.
- **Estimated beforehand:** up to 60 calls, $25–50, and about 1.5M Codex input tokens. The real cost came in lower because every run stopped after round 1.

### Changes after the runs

- The hidden tests and reference solutions are unchanged.
- One sentence was redacted from Opus's closing note in `examples/runs/bench-csv-parse-20261127-212850/run.json` before publishing: a remark about the host machine's terminal app, prompted by a local Claude Code hook (see Limits). The redaction is marked in the file.
- `bench/report.mjs` gained the "Round 1 in detail" table. It describes; it doesn't change any pre-registered measure.
- `bench/posthoc-probes.mjs` was added, for the checks above.
- Three additions to the limits, each marked: "alone" includes the plan (after the pilot), the result of the read for signs of builders looking outside their repo, and the machine's Claude Code setup reaching the agents.
- For future runs, `bench/run.mjs` now refuses to call a model without `--confirm-spend`, and runs the agents with `cleanAgents`. The six recorded runs had neither.

Next: [`PROPOSAL-harder-tasks.md`](PROPOSAL-harder-tasks.md).

## Running it

```bash
npm test                                   # free: tasks are sound, planted mistakes are caught, a dry run works,
                                           # and the recorded runs re-score from their bundles
node bench/run.mjs json-pointer --dry-run  # free: one task with fake agents
node bench/run.mjs json-pointer --confirm-spend   # real: calls Claude and Codex (the pilot)
node bench/run.mjs all --confirm-spend            # real: every task, one after another
node bench/report.mjs                      # the table, from runs/bench/
node bench/report.mjs examples/runs        # the table, from the committed runs
node bench/posthoc-probes.mjs              # the after-the-fact checks, from the committed bundles
```

Results go to `runs/bench/<run-id>/` (ignored by git): `run.json`, `score.json`, the log, what each judge saw, and `attempts.bundle`, a git bundle of every attempt (`git clone attempts.bundle` to inspect them). Read them before copying any into `examples/`.
