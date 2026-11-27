#!/usr/bin/env node
// Turns bench results (runs/bench/<run-id>/run.json + score.json) into the comparison table that
// bench/README.md sets out. Dry runs are left out unless --include-dry.
//
//   node bench/report.mjs [results-dir] [--include-dry]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const cap = (s) => s[0].toUpperCase() + s.slice(1);

/** The numbers for one task's run: every hidden-test count comes from score.json. */
export function analyse(record, score) {
	const builders = Object.keys(record.models.builders);
	const part = record.parts[0];
	const base = score.base.passed;
	const attempt = (round, builder) => score.attempts.find((a) => a.round === round && a.builder === builder);
	const value = (a) => (a && a.passed != null ? a.passed : base); // no commit = the starting code
	const r1 = part?.rounds[0];
	const single = Object.fromEntries(builders.map((b) => [b, value(attempt(1, b))]));
	const pickBuilder = r1?.judge?.kept ?? null;
	const pick = pickBuilder ? value(attempt(1, pickBuilder)) : base;
	// Round 1 as the judge saw it: each builder's blind label, its score, and how long it took.
	const detail = Object.fromEntries(builders.map((b) => {
		const labels = r1?.judge?.labels ?? {};
		const label = Object.keys(labels).find((l) => labels[l] === b) ?? null;
		const judgeScore = label ? r1.judge.scores?.find((x) => x.label === label)?.score ?? null : null;
		return [b, { label, score: judgeScore, ms: r1?.builds?.find((x) => x.builder === b)?.ms ?? null }];
	}));
	const keptAttempt = part?.kept ? score.attempts.find((a) => a.commit === part.kept.commit) : null;
	const final = keptAttempt ? value(keptAttempt) : base;

	// Did the judge keep the attempt that does better on the hidden tests?
	const judged = { right: 0, wrong: 0, tie: 0, none: 0 };
	for (const round of part?.rounds ?? []) {
		if (!round.judge) continue;
		const scored = score.attempts.filter((a) => a.round === round.round && a.passed != null);
		if (scored.length < 2) continue;
		if (!round.judge.kept) { judged.none += 1; continue; }
		const kept = scored.find((a) => a.builder === round.judge.kept).passed;
		const best = Math.max(...scored.filter((a) => a.builder !== round.judge.kept).map((a) => a.passed));
		judged[kept > best ? 'right' : kept < best ? 'wrong' : 'tie'] += 1;
	}
	// The goal-only baseline (bench/run.mjs --baseline): one attempt per builder with no planner or judge.
	const goalOnly = score.baseline ? Object.fromEntries(score.baseline.map((b) => [b.builder, b.passed ?? base])) : null;
	const baselineCost = score.baseline ? { calls: score.baseline.length, claudeUsd: score.baseline.reduce((n, b) => n + (b.costUsd ?? 0), 0) } : null;
	return {
		goalOnly, baselineCost,
		task: score.task, runId: record.id, dryRun: record.dryRun, judge: record.models.orchestrator ?? null, total: score.hiddenTotal, base, builders, single,
		pickBuilder, pick, finalBuilder: part?.kept?.builder ?? null, final, status: part?.status ?? null,
		rounds: part?.rounds.length ?? 0, judged, detail, totals: record.totals,
	};
}

export function load(dir, { includeDry = false } = {}) {
	if (!fs.existsSync(dir)) return [];
	return fs.readdirSync(dir).sort()
		.filter((id) => fs.existsSync(path.join(dir, id, 'score.json')) && fs.existsSync(path.join(dir, id, 'run.json')))
		.map((id) => analyse(JSON.parse(fs.readFileSync(path.join(dir, id, 'run.json'), 'utf8')), JSON.parse(fs.readFileSync(path.join(dir, id, 'score.json'), 'utf8'))))
		.filter((r) => includeDry || !r.dryRun)
		.sort((a, b) => a.task.localeCompare(b.task) || a.runId.localeCompare(b.runId));
}

export function render(rows) {
	if (!rows.length) return 'No bench results yet.\n';
	const builders = [...new Set(rows.flatMap((r) => r.builders))];
	const frac = (n, total) => `${n}/${total}`;
	const judgedText = (j) => [j.right && `${j.right} right`, j.wrong && `${j.wrong} wrong`, j.tie && `${j.tie} tied`, j.none && `${j.none} no winner`].filter(Boolean).join(', ') || '—';
	const judges = [...new Set(rows.map((r) => r.judge).filter(Boolean))];
	const withGoal = rows.some((r) => r.goalOnly);
	const goalCols = (cells) => (withGoal ? ` | ${cells.join(' | ')}` : '');
	const lines = [
		...(judges.length ? [`Planned and judged by ${judges.map((j) => `\`${j}\``).join(', ')}.`, ''] : []),
		'Hidden tests passed (out of each task\'s total). "Alone" is that builder\'s round-1 attempt, made before any judging. "Judge\'s pick" is the round-1 attempt the blind judge kept. "Final" is the commit the run kept after up to its round cap.',
		'',
		...(withGoal ? ['"Goal-only" is one attempt by that builder given only the goal: no planner, no judge.', ''] : []),
		`| Task | ${builders.map((b) => `${cap(b)} alone`).join(' | ')}${goalCols(builders.map((b) => `${cap(b)} goal-only`))} | Judge's round-1 pick | Final | Rounds | Judge picked the better attempt | Calls | Claude $ (API-equiv.) | Run |`,
		`|---|${builders.map(() => '---|').join('')}${withGoal ? builders.map(() => '---|').join('') : ''}---|---|---|---|---|---|---|`,
		...rows.map((r) => `| ${r.task}${r.dryRun ? ' (dry run)' : ''} | ${builders.map((b) => (b in r.single ? frac(r.single[b], r.total) : '—')).join(' | ')}${goalCols(builders.map((b) => (r.goalOnly?.[b] != null ? frac(r.goalOnly[b], r.total) : '—')))} | ${r.pickBuilder ? `${frac(r.pick, r.total)} (${r.pickBuilder})` : `none: ${frac(r.pick, r.total)}`} | ${frac(r.final, r.total)}${r.finalBuilder ? ` (${r.finalBuilder})` : ''} | ${r.rounds} | ${judgedText(r.judged)} | ${r.totals?.calls ?? '—'} | ${r.totals?.claudeUsd != null ? `$${r.totals.claudeUsd.toFixed(2)}` : '—'} | \`${r.runId}\` |`),
		'',
	];
	const share = (r) => r.final / r.total;
	const vs = (other) => {
		const c = { better: 0, same: 0, worse: 0 };
		for (const r of rows) {
			const o = other(r);
			c[r.final > o ? 'better' : r.final < o ? 'worse' : 'same'] += 1;
		}
		return `better in ${c.better}, the same in ${c.same}, worse in ${c.worse}`;
	};
	const j = rows.reduce((a, r) => ({ right: a.right + r.judged.right, wrong: a.wrong + r.judged.wrong, tie: a.tie + r.judged.tie, none: a.none + r.judged.none }), { right: 0, wrong: 0, tie: 0, none: 0 });
	const calls = rows.reduce((n, r) => n + (r.totals?.calls ?? 0), 0);
	const usd = rows.reduce((n, r) => n + (r.totals?.claudeUsd ?? 0), 0);
	const codexIn = rows.reduce((n, r) => n + (r.totals?.codexTokens?.input ?? 0), 0);
	const codexOut = rows.reduce((n, r) => n + (r.totals?.codexTokens?.output ?? 0), 0);
	lines.push(`Over ${rows.length} task${rows.length === 1 ? '' : 's'}:`);
	for (const b of builders) lines.push(`- Final vs ${cap(b)} alone: ${vs((r) => r.single[b] ?? r.base)}.`);
	if (withGoal) for (const b of builders) lines.push(`- Final vs ${cap(b)} goal-only: ${vs((r) => r.goalOnly?.[b] ?? r.base)}.`);
	lines.push(`- Final vs the better of the round-1 attempts (chosen with hindsight from the hidden tests): ${vs((r) => Math.max(...r.builders.map((b) => r.single[b])))}.`);
	lines.push(`- The judge's picks, in every judged round: ${j.right} kept the attempt that did better on the hidden tests, ${j.wrong} kept the one that did worse, ${j.tie} were ties, ${j.none} had no winner.`);
	lines.push(`- Mean final score: ${((rows.reduce((n, r) => n + share(r), 0) / rows.length) * 100).toFixed(0)}% of hidden tests.`);
	lines.push(`- Cost: ${calls} agent calls; Claude API-equivalent $${usd.toFixed(2)}; Codex ${codexIn ? `${codexIn.toLocaleString('en-US')} in / ${codexOut.toLocaleString('en-US')} out tokens` : 'tokens not reported'}.`);
	if (withGoal) {
		const extra = rows.reduce((a, r) => ({ calls: a.calls + (r.baselineCost?.calls ?? 0), usd: a.usd + (r.baselineCost?.claudeUsd ?? 0) }), { calls: 0, usd: 0 });
		lines.push(`- Goal-only attempts, on top: ${extra.calls} calls; Claude API-equivalent $${extra.usd.toFixed(2)} (their Codex tokens are in score.json).`);
	}
	lines.push('');
	const secs = (ms) => (ms == null ? '—' : `${Math.round(ms / 1000)} s`);
	const cell = (d) => (d ? `${d.label ?? '—'} · ${d.score != null ? `${d.score}/10` : '—'} · ${secs(d.ms)}` : '—');
	lines.push("Round 1 in detail: each builder's blind label, the judge's score for it, and how long it took to build.", '');
	lines.push(`| Task | ${builders.map((b) => cap(b)).join(' | ')} | Codex tokens (in / out) |`);
	lines.push(`|---|${builders.map(() => '---|').join('')}---|`);
	for (const r of rows) {
		const t = r.totals?.codexTokens;
		lines.push(`| ${r.task} | ${builders.map((b) => cell(r.detail[b])).join(' | ')} | ${t ? `${t.input.toLocaleString('en-US')} / ${t.output.toLocaleString('en-US')}` : '—'} |`);
	}
	lines.push('');
	return lines.join('\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.join(HERE, 'report.mjs')) {
	const argv = process.argv.slice(2);
	const dir = argv.find((a) => !a.startsWith('--')) ?? path.join(HERE, '..', 'runs', 'bench');
	process.stdout.write(render(load(path.resolve(dir), { includeDry: argv.includes('--include-dry') })));
}
