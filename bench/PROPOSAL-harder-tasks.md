# Proposal: harder tasks, and a second judge

**Status: the free parts are built and tested; nothing has been run or spent.** Both experiments below need Charlie's OK before any model call. Each spend is a separate decision.

## Status (2026-11-27): what's built, and what changed from the plan below

**Built, with no model calls**, and checked by `npm test` (`test/bench-hard.test.mjs`):

| Task (`bench/tasks-hard/`) | Kind | Hidden tests | Starting code fails | Planted mistakes | All mistakes together fail |
|---|---|---|---|---|---|
| `bugfix-scheduler` | bug fix | 24 | 6 of 24 | 4 | 8/24 (33%) |
| `cron-next` | implement | 38 | all | 4 | 8/38 (21%) |
| `http-router` | implement | 29 | all | 5 | 10/29 (34%) |
| `money-allocate` | implement | 32 | all | 4 | 12/32 (38%) |
| `toml-parse` | implement | 89 | all | 13 | 19/89 (21%) |
| `wrap-graphemes` | implement | 32 | all | 4 | 10/32 (31%) |

- **Every task:** the reference solution passes all its hidden and visible tests. Each planted mistake is caught by the hidden tests and missed by the visible ones (the check). For the five "implement" tasks, the stub fails every test. The bug-fix task starts from working, buggy code that passes its own suite and fails 6 hidden tests.
- **`bench/calibrate.mjs`:** the calibration harness, one goal-only Opus attempt per task.
- **`bench/rejudge.mjs`:** the second judge, with the A/B swap.
- **`bench/run.mjs`:** now takes `--set hard`, makes the goal-only baseline with `--baseline`, and runs agents without this machine's settings (`cleanAgents`).
- **Spend guard:** all three scripts refuse to make a model call without `--confirm-spend`. A test checks that, with no `claude` or `codex` on the `PATH`.

**The hidden tests, reference solutions and planted mistakes are frozen as committed now, before any calibration or run.** Any later change will be listed here with its reason.

**Changes from the plan below, and why:**
- **`commonmark-emphasis` dropped** before it was built. Its authoritative examples are CC-BY-SA, and I couldn't check them offline. That leaves exactly six tasks, so there is no choice of 6 of 7 left to make.
- **The headroom check uses the planted mistakes, all together, as the careless attempt,** instead of a separately written "literal" implementation. It is just as weak a proxy, and is measured the same way for every task.
  - `toml-parse` needed 13 small mistakes to reach 20%, because its 89 tests each cover a narrow rule.
  - `cron-next` and `toml-parse` only just clear 20%.
- **`bugfix-scheduler` is about 250 lines of library**, not 1,500. Writing a convincing 1,500-line codebase wasn't worth it for one task.
  - Its heap bug turned out to be rare: in a random search, about 0.5% of small queues with one cancellation showed it. My seeded random tests didn't catch it at all, which the planted-mistake check revealed.
  - The hidden tests now include three constructed cases that do show it, found by that search.
- **No `toml-test` or CommonMark data is used.** Every hidden test is my own, written from the specification, so the licence question no longer arises.
- **The outside-evidence check (#4 below) has not been done.** It needs web lookups, and it bears only on the tasks built from standards (TOML, cron).

**How each spend would be run, once approved:**

```bash
node bench/calibrate.mjs all --confirm-spend                            # calibration: 6 Opus calls
node bench/run.mjs <one task> --set hard --baseline --confirm-spend     # pilot: at most 12 calls
node bench/run.mjs <the rest> --set hard --baseline --confirm-spend     # the rest: at most 12 calls each
node bench/rejudge.mjs --swap --confirm-spend                           # second judge: 12 Codex calls
node bench/report.mjs                                                   # the table, with goal-only columns
```

Each has a `--dry-run` that runs the same code with fake agents.

**Approved 2026-11-27:** calibration, the Codex second judge (with the A/B swap), and a one-task pilot. The pilot task is chosen by a rule fixed here, before calibration runs: **the first task, in alphabetical order, that calibration keeps.** The other five tasks still wait for the pilot's result and cost to be reported.

## Results (2026-11-27)

### Calibration: Opus alone passed every hidden test on every task

Opus (`claude-opus-5-5`) made one attempt per task, given only the goal (no planner, no judge), with the clean agent environment. The record is in [`examples/calibration/calibration-20261127-230558/`](../examples/calibration/calibration-20261127-230558/): `calibration.json` and a git bundle per task. `npm test` re-scores every attempt from its bundle.

| Task | Hidden tests passed | Check | Time | Claude $ (API-equiv.) |
|---|---|---|---|---|
| `bugfix-scheduler` | 24/24 | passed | 99 s | $0.46 |
| `cron-next` | 38/38 | passed | 192 s | $0.67 |
| `http-router` | 29/29 | passed | 93 s | $0.41 |
| `money-allocate` | 32/32 | passed | 59 s | $0.29 |
| `toml-parse` | 89/89 | passed | 233 s | $0.89 |
| `wrap-graphemes` | 32/32 | passed | 65 s | $0.31 |

**Cost:** 6 calls, $3.02 API-equivalent (the estimate was $5–14).

- **The keep rule kept no task, so the pilot was not run.** Under the rule fixed beforehand, the pilot task is the first task calibration keeps, and there is none. On these tasks a single attempt doesn't fall short, so the loop would have nothing to improve. The pilot was approved but not spent.
- **Opus made none of the planted mistakes.** Given only the goal, it avoided every trap the free checks confirmed the hidden tests would catch: crontab's either-day rule, daylight-saving overlaps, floating-point ties, TOML's table rules, and the rare heap bug.
  - In the bug-fix task it found both causes (the heap's removal and the skip chain) and added regression tests. Its own note says it didn't test cancelling from inside a running job.
- **No sign of peeking.**
  - A read of every diff and note found no reference to anything outside the task's repo.
  - Three helper names match my reference solutions (`compareRank`, `arraysOfTables`, `clusterWidth`), but the code around them is shaped differently.
  - One made-up time zone in Opus's tests, `Mars/Olympus_Mons`, is close to the one in my hidden tests, `Mars/Olympus`. I read that as coincidence, but without transcripts it can't be ruled out.

### Second judge: Codex favoured Sol's attempts where Fable favoured Opus's

Codex (`gpt-6.1-sol`, the same model as the Sol builder) re-judged the first bench's six pairs, using the exact prompts Fable 5.2 saw: once as recorded, and once with A and B swapped. The record is in [`examples/rejudge/rejudge-codex-20261127-230559/`](../examples/rejudge/rejudge-codex-20261127-230559/).

| Run | Fable 5.2's pick (recorded) | Codex, as recorded | Codex, A and B swapped |
|---|---|---|---|
| `bench-csv-parse-20261127-212850` | opus | sol | sol |
| `bench-glob-match-20261127-213121` | opus | opus | sol |
| `bench-json-pointer-20261127-212248` | opus | sol | sol |
| `bench-semver-range-20261127-213637` | opus | sol | sol |
| `bench-slugify-translit-20261127-214428` | opus | opus | opus |
| `bench-token-bucket-20261127-214744` | opus | sol | sol |

- **The two judges mostly disagreed.** As recorded, Codex picked Sol's attempt in 4 of 6 pairs and Opus's in 2. With A and B swapped, it picked Sol's in 5 of 6. Fable had picked Opus's in all six. The hidden tests scored all six pairs as ties.
- **Codex mostly followed the attempt, not the position.** Its pick stayed the same after the swap in 5 of 6 pairs. In glob-match it picked position B both times, so that one pick followed the position.
- **The judges agreed only on `slugify-translit`.** That's the pair with a confirmed behaviour difference in Opus's favour (`bench/posthoc-probes.mjs`). On `token-bucket`, the confirmed difference is Sol's literal reading of a rule that conflicts with another; there Codex picked Sol, scoring the attempts 10 to 7.
- **What it suggests:** each judge leaned towards the builder from its own vendor, and for Codex that was its own model. Six pairs is a pattern, not proof. But it's the clearest evidence here that the judge's identity matters, and that blind labels don't prevent it: a style is enough.
- **Cost:** 12 Codex calls, 353,526 input and 4,300 output tokens (the estimate was 0.25–0.7M).

### What this means for the plan

- **Twelve tasks over two task sets, and single attempts reached the ceiling every time.** That includes the six "harder" ones, built to be less specified, larger, or trapped. These models solve small and medium tasks with a precise, testable spec on the first try. That's not where this loop can show anything.
- **Where the loop might help is work hidden tests can't score:**
  - visual design, the purpose gauntlet was built for;
  - larger changes in a real codebase;
  - tasks where quality is a matter of judgement.

  Each of these needs a different oracle, such as a human rater. That proposal isn't written yet.
- **Two judges should vote.** Given the second-judge result, run a judge from each vendor (`"secondCritic": "sol"` makes both have to agree), or use a third vendor's judge.

## Why

The first bench ([README.md](README.md), results 2026-11-27) hit a ceiling. On all six tasks, both builders' first attempts passed every hidden test. So it couldn't tell whether the loop helps, and the loop's core (a second round driven by the judge's gap) has still never run with real agents. Two questions are open:

1. **Does the loop help when a single attempt falls short?** That needs tasks where single attempts actually fail some hidden tests.
2. **Is the judge's 6-of-6 preference for Opus about the work, or about the vendor?** A Claude judge picked the Claude builder every time.

## 1. Harder tasks

### What "hard enough" means

A task qualifies when a single strong attempt is likely to fail some hidden tests, while the scoring stays objective. There are three ways to get there; each candidate uses at least one:
- **Less specified.** The goal names a standard or behaviour instead of listing every rule ("follow crontab(5)"), so the edge cases are the builder's job. The first bench spelled every rule out, and the planner turned them into a checklist.
- **Larger.** Several interacting pieces, across files, so there are more ways to be partly right.
- **A trap.** An obvious approach that passes the visible tests and the happy path, and fails real cases.

Hidden tests come from an authoritative outside source where one exists (a standard's own conformance suite), plus cases I write. Visual tasks stay out of scope here; they need their own proposal and scoring.

### Candidates (choose 6 of 7 after the free checks; see Status: `commonmark-emphasis` was dropped)

| Task | Kind | Where the hidden tests come from | The trap |
|---|---|---|---|
| `toml-parse` | less specified, larger | a pinned subset of the `toml-test` suite (valid and invalid documents), plus my own cases | rejecting invalid documents: redefined tables, dotted keys that clash with tables, bad escapes. An attempt that only parses valid input fails many cases. |
| `commonmark-emphasis` | less specified | the CommonMark spec's own examples for emphasis and strong emphasis | the delimiter-run rules: left- and right-flanking, the rule of 3, `_` inside words |
| `cron-next` | trap | my own cases, checked against my reference solution | when both day-of-month and day-of-week are restricted, either one matching counts (Vixie cron); DST gaps and overlaps in a named time zone; 29 February |
| `wrap-graphemes` | trap | my own cases | counting UTF-16 units or code points instead of grapheme clusters (`Intl.Segmenter`); never splitting a ZWJ emoji or a combining mark; wide CJK characters count as two columns (the wide ranges are listed in the goal) |
| `http-router` | larger, trap | my own cases | static beats `:param` beats `*wildcard` whatever the registration order; 404 against 405 with an `Allow` header; HEAD falls back to GET; percent-decoding params only after matching (`%2F` stays inside a param) |
| `money-allocate` | trap | my own cases | splitting an amount so the parts sum exactly (largest remainder, ties to the earlier share), negative amounts, currencies with 0, 2 and 3 minor digits, no floating point |
| `bugfix-in-codebase` | larger | tests that reproduce a bug report, plus regression tests | finding the real cause in a small library (about 1,500 lines, written for this, so no model has seen its fix) without breaking anything else |

Licences need checking before any outside test data goes in this repo. The CommonMark spec examples are under CC-BY-SA as far as I know, so they would stay in their own file, with attribution and their own licence, or be fetched at a pinned commit at test time. I believe `toml-test` is MIT; to be confirmed.

### Knowing they're hard enough before spending

The first bench passed every free check and still hit the ceiling. The free checks prove the hidden tests *can* catch mistakes, not that the models *will* make them. So there are two kinds of evidence.

**Free (all automated, as in the first bench):**
1. **Sound:** each reference solution passes every hidden and visible test, and each stub passes none.
2. **Planted mistakes:** at least three typical mistakes per task (the first bench had one), each caught by the hidden tests and missed by the visible ones.
3. **Headroom:** a literal implementation, the most direct reading of the goal that passes every visible test, should fail at least 20% of the hidden tests. I would write it myself, so it is a weak proxy, and I'd report it as one.
4. **Outside evidence:** for the two tasks with official suites, check whether maintained, widely used implementations fail any of the chosen cases. Real implementations failing them is evidence the cases are hard. I'd cite what I find, and claim nothing I haven't checked.

**One cheap calibration spend (optional; needs OK):** one Opus attempt per candidate, given only the goal (no planner), scored with the hidden tests. Keep the tasks where it fails at least one hidden test, a rule fixed in advance.
- These calibration attempts are never reused in the measurement, which makes fresh attempts.
- Choosing tasks where one attempt failed may make tasks look harder than they are, since a fresh attempt may do better. That pushes against the loop, not for it.
- **Cost:** one Opus call per task: 6 calls now that six tasks are built (7 were planned). The bench's Opus builds cost $0.60–1.58 each; allowing 1.5× for larger tasks, that's roughly **$5–14 API-equivalent** for six. No Codex.

### The measurement

The design is the same as the first bench: pre-registered, hidden tests frozen before any run, every row reported, the same report script. Changes:
- **Up to 3 rounds**, as before. This time rounds 2 and 3 should actually happen.
- **A cleaner baseline:** one attempt per builder **given only the goal**, without the planner's plan. This separates what the planner contributes from what the builders do. That's 2 extra calls per task (1 Claude, 1 Codex).
- **A clean environment for the agents:** run the `claude` CLI with a separate, empty configuration, so this machine's hooks and global instructions don't reach the builders or the judge. In the first bench, one did. *(Free to set up; I'd verify the right CLI option before relying on it.)*

**Calls:** per task, at most 1 plan + 3 rounds × (2 builds + 1 judgement) + 2 baseline attempts = 12 (8 Claude, 4 Codex). For six tasks, **at most 72 calls (48 Claude, 24 Codex).**

**Cost** is extrapolated from the first bench's real per-call costs, with a 1.5× allowance for bigger tasks. It's a guess, and a one-task pilot would correct it before the rest:

| | Claude API-equivalent | Codex input tokens |
|---|---|---|
| Every task uses all 3 rounds (the cap) | about $40–90 | about 4–7M |
| Most tasks need 2 rounds | about $30–65 | about 3–5M |

The first bench came in well under its estimate ($13.12 against $25–50), because every run stopped after round 1. These tasks are meant not to.

**Order:** free preparation first, then the calibration spend if approved, then a one-task pilot (at most 12 calls), and the rest only after its result and real cost are reported.

## 2. A second judge for the six existing pairs

**Question:** Fable 5.2 kept Opus's attempt in all six bench runs. On the hidden tests, every pick was a tie. In two tasks there's a confirmed behaviour difference in Opus's favour. Is the rest about the work, or about a Claude judge favouring a Claude builder?

**Method (no rebuilding):**
- Give Codex (`gpt-6.1-sol`), sandboxed read-only, the exact prompt each Fable judge saw, with the same A/B labels and the same answer schema. Each run saved this prompt as `judge/*/prompt.md`, so it costs no builds.
- Then a second pass with A and B swapped, to separate a preference for one attempt from a preference for a position.
- Optionally, Fable re-judges the swapped prompts too.

**What the answers would mean:**
- **Codex also prefers Opus's attempts:** the preference is probably about the work, at least on these pairs.
- **Codex prefers Sol's:** each judge may favour its own vendor. That is not proof: Codex isn't neutral either, since it is the other builder's vendor.
- **Picks follow the label rather than the attempt:** position bias.
- **Six pairs is a very small sample.** This would be a first look, not a verdict. A judge from a third vendor would be more neutral, but no third CLI is set up.

**Cost:**
- **6 Codex calls**, or **12 with the label swap**. The six judge prompts are 548–1,284 lines (218 KB in all). Judging reads no files, so I'd guess 20–60k input tokens per call: about **0.1–0.4M tokens for 6 calls, 0.25–0.7M for 12**.
- The optional Fable swap is 6 Claude calls. The bench's judge calls cost $0.63–1.02 each, so about **$4–6 API-equivalent**.

**Free preparation:** a `bench/rejudge.mjs` that builds the swapped prompts and calls the existing Codex judge path (the one `secondCritic` uses), tested with fake agents.

## What needs Charlie

1. **Harder tasks:** the free parts are built (see Status).
2. **Then the spends**, each separately:
   - calibration: about $5–14 (6 Opus calls);
   - a one-task pilot: at most 12 calls;
   - the other five tasks: at most 60 calls.
3. **The second judge:** 6 Codex calls (`node bench/rejudge.mjs --confirm-spend`), or 12 with the label swap (`--swap`). The optional Fable swap is 6 Claude calls (`--judge fable --swapped-only`).
