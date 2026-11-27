# Bench: does a blind critic over two builders beat one attempt?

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
- **Builders could look.** Builders can read files outside their worktree: Codex's sandbox limits writes, not reads, and Claude Code has a Read tool. The hidden tests and solutions sit in this repo on the same disk. The builders aren't told where, and the runs happen outside this repo, but nothing stops a builder that goes looking, and builder transcripts aren't saved to check.
- **Judge and builder share a vendor.** The judge is a Claude model, like Opus. It sees letters, not names, but could recognise a style.

## Running it

```bash
npm test                                   # free: tasks are sound, planted mistakes are caught, a dry run works
node bench/run.mjs json-pointer --dry-run  # free: one task with fake agents
node bench/run.mjs json-pointer            # real: calls Claude and Codex (the pilot)
node bench/run.mjs all                     # real: every task, one after another
node bench/report.mjs                      # the table, from runs/bench/
```

Results go to `runs/bench/<run-id>/` (ignored by git): `run.json`, `score.json`, the log, what each judge saw, and `attempts.bundle`, a git bundle of every attempt (`git clone attempts.bundle` to inspect them). Read them before copying any into `examples/`.
