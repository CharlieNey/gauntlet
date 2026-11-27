#!/usr/bin/env node
// Two checks added AFTER the bench runs, so not part of the pre-registered score. In two tasks the
// judge's reasons named a behaviour difference between the attempts that the hidden tests don't
// cover. This runs each builder's round-1 attempt (from the committed git bundle) and the reference
// solution on that input, so anyone can see who was right.
//
//   node bench/posthoc-probes.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { run } from '../lib/sh.mjs';
import { BENCH, TASKS } from './lib.mjs';

const EXAMPLES = path.join(BENCH, '..', 'examples', 'runs');

export const PROBES = [
	{
		task: 'token-bucket',
		input: 'createLimiter({ capacity: 0.3, refillPerSecond: 0 }).tryTake(0.1 + 0.2)',
		claim: 'the judge: Sol\'s hard reject of n > capacity breaks rule 8\'s tolerance for a full bucket',
		code: "const { createLimiter } = await import('./src/limiter.mjs'); console.log(JSON.stringify(createLimiter({ capacity: 0.3, refillPerSecond: 0, now: () => 0 }).tryTake(0.1 + 0.2)));",
	},
	{
		task: 'slugify-translit',
		input: 'slugify("Ǿre ǽsir")',
		claim: 'the judge: transliterating before decomposition drops accented forms of the mapped letters (ǿ, ǽ)',
		code: "const { slugify } = await import('./src/slug.mjs'); console.log(JSON.stringify(slugify('Ǿre ǽsir')));",
	},
];

const node = (cwd, code) => {
	const res = run(process.execPath, ['--input-type=module', '-e', code], { cwd, env: { NODE_TEST_CONTEXT: undefined }, allowFail: true, timeoutMs: 30_000 });
	return res.code === 0 ? res.stdout.trim() : `error: ${res.out.trim().split('\n').pop()}`;
};

export function runProbes() {
	return PROBES.map((probe) => {
		const id = fs.readdirSync(EXAMPLES).find((d) => d.startsWith(`bench-${probe.task}-`));
		const score = JSON.parse(fs.readFileSync(path.join(EXAMPLES, id, 'score.json'), 'utf8'));
		const dir = fs.mkdtempSync(path.join(os.tmpdir(), `gauntlet-probe-${probe.task}-`));
		try {
			const repo = path.join(dir, 'repo');
			run('git', ['clone', '-q', path.join(EXAMPLES, id, 'attempts.bundle'), repo]);
			const outputs = {};
			for (const a of score.attempts.filter((x) => x.round === 1 && x.commit)) {
				const wt = path.join(dir, a.builder);
				run('git', ['-C', repo, 'worktree', 'add', '-q', '--detach', wt, a.commit]);
				outputs[a.builder] = node(wt, probe.code);
			}
			const ref = path.join(dir, 'reference');
			fs.cpSync(path.join(TASKS, probe.task, 'repo'), ref, { recursive: true });
			fs.cpSync(path.join(TASKS, probe.task, 'solution'), ref, { recursive: true });
			outputs.reference = node(ref, probe.code);
			return { task: probe.task, runId: id, input: probe.input, claim: probe.claim, outputs };
		} finally {
			fs.rmSync(dir, { recursive: true, force: true });
		}
	});
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.join(BENCH, 'posthoc-probes.mjs')) {
	for (const r of runProbes()) {
		console.log(`${r.task} (${r.runId})\n  input: ${r.input}\n  claim: ${r.claim}`);
		for (const [who, out] of Object.entries(r.outputs)) console.log(`  ${who.padEnd(9)} ${out}`);
	}
}
