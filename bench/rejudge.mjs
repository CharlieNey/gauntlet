#!/usr/bin/env node
// A second judge for recorded bench runs (bench/PROPOSAL-harder-tasks.md, part 2). It gives another
// model the exact prompt the recorded judge saw (judge/*/prompt.md, same A/B labels, same answer
// schema), and with --swap also the prompt with A and B swapped, to tell a preference for an
// attempt from a preference for a position. Nothing is rebuilt.
//
//   node bench/rejudge.mjs [--judge codex|fable] [--swap | --swapped-only] [--dry-run | --confirm-spend] [--runs DIR] [--results DIR]
//
// Without --dry-run it calls a model, so it refuses to start unless --confirm-spend is given.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runClaude, runCodex } from '../lib/agents.mjs';
import { JUDGE_SCHEMA } from '../lib/prompts.mjs';
import { BENCH } from './lib.mjs';

const USAGE = 'usage: node bench/rejudge.mjs [--judge codex|fable] [--swap | --swapped-only] [--dry-run | --confirm-spend] [--runs DIR] [--results DIR]';
const JUDGES = { codex: 'gpt-6.1-sol', fable: 'claude-fable-5-2' };
const stamp = () => new Date().toISOString().replace(/[-:]/g, '').replace(/\..*/, '').replace('T', '-');

/** The judge prompt with candidates A and B swapped (their blocks, not their contents). */
export function swapCandidates(prompt) {
	const headA = '### Candidate A\n';
	const headB = '\n\n### Candidate B\n';
	const a = prompt.indexOf(headA);
	const b = prompt.indexOf(headB, a);
	const end = prompt.lastIndexOf('\n\nDecide:');
	if (a < 0 || b < 0 || end < b || prompt.indexOf('### Candidate C') >= 0) throw new Error('unexpected judge prompt layout');
	if (prompt.includes('Screenshots (open each one)')) throw new Error('prompts with screenshots name files after their label; swapping them is not supported');
	const bodyA = prompt.slice(a + headA.length, b);
	const bodyB = prompt.slice(b + headB.length, end);
	return `${prompt.slice(0, a)}${headA}${bodyB}${headB}${bodyA}${prompt.slice(end)}`;
}

/** Every recorded judgement under `dir`: one per examples/runs/<id>/judge/<round>/ with a prompt. */
export function recordedJudgements(dir) {
	const out = [];
	for (const id of fs.readdirSync(dir).sort()) {
		const judgeDir = path.join(dir, id, 'judge');
		if (!fs.existsSync(judgeDir)) continue;
		for (const round of fs.readdirSync(judgeDir).sort()) {
			const promptFile = path.join(judgeDir, round, 'prompt.md');
			const verdictFile = path.join(judgeDir, round, 'verdict.json');
			if (!fs.existsSync(promptFile) || !fs.existsSync(verdictFile)) continue;
			const verdict = JSON.parse(fs.readFileSync(verdictFile, 'utf8'));
			out.push({
				runId: id,
				round,
				prompt: fs.readFileSync(promptFile, 'utf8'),
				labels: Object.fromEntries(verdict.labels.map((l) => [l.label, l.builder])),
				recorded: { winner: verdict.verdict?.winner ?? null, builder: verdict.labels.find((l) => l.label === verdict.verdict?.winner)?.builder ?? null },
			});
		}
	}
	return out;
}

function parseArgs(argv) {
	const args = { judge: 'codex', swap: false, dryRun: false, confirm: false, runs: path.join(BENCH, '..', 'examples', 'runs'), results: path.join(BENCH, '..', 'runs', 'bench-rejudge') };
	for (let i = 0; i < argv.length; i += 1) {
		const a = argv[i];
		if (a === '--judge') args.judge = argv[++i];
		else if (a === '--swap') args.swap = true;
		else if (a === '--swapped-only') {
			args.swap = true;
			args.swappedOnly = true;
		}
		else if (a === '--dry-run') args.dryRun = true;
		else if (a === '--confirm-spend') args.confirm = true;
		else if (a === '--runs') args.runs = path.resolve(argv[++i]);
		else if (a === '--results') args.results = path.resolve(argv[++i]);
		else throw new Error(`unknown argument ${a}\n${USAGE}`);
	}
	if (!JUDGES[args.judge]) throw new Error(`--judge must be codex or fable\n${USAGE}`);
	return args;
}

export async function main(argv) {
	const args = parseArgs(argv);
	const judgements = recordedJudgements(args.runs).filter((j) => j.runId.startsWith('bench-'));
	const calls = judgements.length * (args.swap && !args.swappedOnly ? 2 : 1);
	if (!args.dryRun && !args.confirm) {
		console.error(`This would make ${calls} real ${JUDGES[args.judge]} call(s): ${judgements.length} recorded judgement(s)${args.swappedOnly ? ', each with A and B swapped' : args.swap ? ', each as recorded and with A and B swapped' : ''}.\nAdd --confirm-spend to run it, or --dry-run to use fake agents.`);
		return { refused: true, code: 2 };
	}
	const wasFake = process.env.GAUNTLET_FAKE;
	if (args.dryRun) process.env.GAUNTLET_FAKE = '1';
	try {
		return await rejudge(args, judgements);
	} finally {
		if (wasFake === undefined) delete process.env.GAUNTLET_FAKE;
		else process.env.GAUNTLET_FAKE = wasFake;
	}
}

async function rejudge(args, judgements) {
	const model = JUDGES[args.judge];
	const out = path.join(args.results, `rejudge-${args.judge}-${stamp()}${args.dryRun ? '-dry' : ''}`);
	fs.mkdirSync(out, { recursive: true });
	const rows = [];
	for (const j of judgements) {
		const variants = args.swappedOnly ? [] : [{ variant: 'as recorded', prompt: j.prompt, labels: j.labels }];
		if (args.swap) variants.push({ variant: 'A and B swapped', prompt: swapCandidates(j.prompt), labels: { A: j.labels.B, B: j.labels.A } });
		for (const v of variants) {
			const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'gauntlet-rejudge-'));
			try {
				const fake = { labels: ['A', 'B'], round: 1 };
				const res = args.judge === 'codex'
					? await runCodex({ kind: 'judge', model, cwd, prompt: v.prompt, sandbox: 'read-only', schema: JUDGE_SCHEMA, scratchDir: path.join(out, 'codex'), timeoutMs: 15 * 60_000, fake, isolate: true })
					: await runClaude({ kind: 'judge', model, cwd, prompt: v.prompt, tools: ['Read', 'Glob'], schema: JUDGE_SCHEMA, timeoutMs: 15 * 60_000, fake, isolate: true });
				const d = res.data;
				rows.push({
					runId: j.runId, round: j.round, variant: v.variant, judge: model, recorded: j.recorded.builder,
					winnerLabel: d?.winner ?? null, winner: d?.winner ? v.labels[d.winner] ?? null : null, beatsBar: d?.beatsBar ?? null,
					scores: (d?.candidates ?? []).map((c) => ({ builder: v.labels[c.label] ?? null, score: c.score, reason: c.reason })),
					costUsd: res.costUsd ?? null, tokens: res.tokens ?? null, error: res.ok && d ? null : (res.error ?? 'no JSON').slice(0, 300),
				});
			} finally {
				fs.rmSync(cwd, { recursive: true, force: true });
			}
		}
	}
	const record = { format: 'gauntlet-rejudge/1', dryRun: args.dryRun, judge: model, swap: args.swap, swappedOnly: Boolean(args.swappedOnly), rows };
	fs.writeFileSync(path.join(out, 'rejudge.json'), `${JSON.stringify(record, null, 2)}\n`);
	const md = render(record);
	fs.writeFileSync(path.join(out, 'rejudge.md'), md);
	process.stdout.write(md);
	return { out, record, code: 0 };
}

export function render(record) {
	const byRun = new Map();
	for (const r of record.rows) {
		if (!byRun.has(r.runId)) byRun.set(r.runId, { recorded: r.recorded });
		byRun.get(r.runId)[r.variant] = r.winner ?? (r.error ? 'error' : 'neither');
	}
	const variants = record.swappedOnly ? ['A and B swapped'] : record.swap ? ['as recorded', 'A and B swapped'] : ['as recorded'];
	const lines = [
		`Second judge: \`${record.judge}\`${record.dryRun ? ' (dry run: fake judge, placeholder picks)' : ''}. Each cell is the builder whose attempt it picked.`,
		'',
		`| Run | Recorded judge's pick | ${variants.map((v) => `Second judge, ${v}`).join(' | ')} |`,
		`|---|---|${variants.map(() => '---|').join('')}`,
		...[...byRun].map(([id, r]) => `| \`${id}\` | ${r.recorded ?? '—'} | ${variants.map((v) => r[v] ?? '—').join(' | ')} |`),
		'',
	];
	for (const v of variants) {
		const picks = record.rows.filter((r) => r.variant === v && r.winner);
		lines.push(`${v === 'as recorded' ? 'As recorded' : 'With A and B swapped'}, the second judge picked the same builder as the recorded judge in ${picks.filter((r) => r.winner === r.recorded).length} of ${picks.length}.`);
	}
	if (record.swap && !record.swappedOnly) {
		const pairs = [...byRun.values()].filter((r) => r['as recorded'] && r['A and B swapped']);
		lines.push(`With A and B swapped, it picked the same builder in ${pairs.filter((r) => r['as recorded'] === r['A and B swapped']).length} of ${pairs.length} (a different pick means it followed the position, not the attempt).`);
	}
	lines.push('');
	return lines.join('\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.join(BENCH, 'rejudge.mjs')) {
	main(process.argv.slice(2)).then((r) => process.exit(r.code), (error) => {
		console.error(error.message);
		process.exit(1);
	});
}
