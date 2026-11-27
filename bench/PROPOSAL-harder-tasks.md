# Proposal: harder tasks, and a second judge

**Status: a proposal. Nothing here has been run or spent.** Both experiments below need Charlie's OK before any model call. Everything marked *free* can be built and tested first, with no model calls.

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

### Candidates (choose 6 of 7 after the free checks)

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
- **Cost:** 7 Opus calls. The bench's Opus builds cost $0.60–1.58 each; allowing 1.5× for larger tasks, that's roughly **$6–17 API-equivalent**. No Codex.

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

1. **Harder tasks:** OK to build the free parts?
2. **Then the spends**, each separately:
   - calibration: about $6–17;
   - a one-task pilot: at most 12 calls;
   - the other five tasks: at most 60 calls.
3. **The second judge:** 6 or 12 Codex calls, with or without the optional Fable swap (6 Claude calls).
