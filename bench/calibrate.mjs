#!/usr/bin/env node
// Calibration for the harder tasks (bench/PROPOSAL-harder-tasks.md): one goal-only attempt per task
// by a single builder (no planner, no judge, no second round), scored with the hidden tests. The
// rule, fixed before any run: keep a task if this attempt fails at least one hidden test.
// Calibration attempts are never reused in the measurement.
//
//   node bench/calibrate.mjs <task ...|all> [--dry-run | --confirm-spend] [--model claude-opus-5-5] [--results DIR]
//
// Without --dry-run it calls a model, so it refuses to start unless --confirm-spend is given.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { run } from '../lib/sh.mjs';
import { BENCH, checkTask, listTasks, makeTaskRepo, singleAttempt } from './lib.mjs';

const USAGE = 'usage: node bench/calibrate.mjs <task ...|all> [--dry-run | --confirm-spend] [--model MODEL] [--results DIR]';
const stamp = () => new Date().toISOString().replace(/[-:]/g, '').replace(/\..*/, '').replace('T', '-');

function parseArgs(argv) {
	const args = { tasks: [], dryRun: false, confirm: false, model: 'claude-opus-5-5', results: path.join(BENCH, '..', 'runs', 'bench-calibration') };
	for (let i = 0; i < argv.length; i += 1) {
		const a = argv[i];
		if (a === '--dry-run') args.dryRun = true;
		else if (a === '--confirm-spend') args.confirm = true;
		else if (a === '--model') args.model = argv[++i];
		else if (a === '--results') args.results = path.resolve(argv[++i]);
		else if (a.startsWith('--')) throw new Error(`unknown option ${a}\n${USAGE}`);
		else args.tasks.push(a);
	}
	if (args.tasks.includes('all')) args.tasks = listTasks('hard');
	if (!args.tasks.length) throw new Error(USAGE);
	return args;
}

export async function main(argv) {
	const args = parseArgs(argv);
	if (!args.dryRun && !args.confirm) {
		console.error(`This would make ${args.tasks.length} real ${args.model} call(s), one per task: ${args.tasks.join(', ')}.\nAdd --confirm-spend to run it, or --dry-run to use fake agents.`);
		return { refused: true, code: 2 };
	}
	const wasFake = process.env.GAUNTLET_FAKE;
	if (args.dryRun) process.env.GAUNTLET_FAKE = '1';
	try {
		return await calibrate(args);
	} finally {
		if (wasFake === undefined) delete process.env.GAUNTLET_FAKE;
		else process.env.GAUNTLET_FAKE = wasFake;
	}
}

async function calibrate(args) {
	const out = path.join(args.results, `calibration-${stamp()}${args.dryRun ? '-dry' : ''}`);
	fs.mkdirSync(out, { recursive: true });
	const rows = [];
	for (const name of args.tasks) {
		const sound = checkTask(name);
		if (!sound.ok) throw new Error(`task ${name} is not sound: ${JSON.stringify(sound)}`);
		const work = fs.mkdtempSync(path.join(os.tmpdir(), `gauntlet-calibrate-${name}-`));
		try {
			const repo = path.join(work, 'repo');
			const base = makeTaskRepo(name, repo);
			const builder = /^(gpt|o\d)/.test(args.model) ? 'sol' : 'opus';
			const attempt = await singleAttempt({ name, repo, base, builder, model: args.model, scratchDir: path.join(out, 'codex') });
			const total = sound.hiddenTotal;
			const passed = attempt.passed ?? 0;
			rows.push({ task: name, total, keep: passed < total, ...attempt, passed });
			run('git', ['-C', repo, 'bundle', 'create', path.join(out, `${name}.bundle`), '--all'], { allowFail: true });
			console.log(`${name}: ${passed}/${total} hidden tests -> ${passed < total ? 'keep' : 'drop'}`);
		} finally {
			fs.rmSync(work, { recursive: true, force: true });
		}
	}
	const record = {
		format: 'gauntlet-calibration/1',
		dryRun: args.dryRun,
		model: args.model,
		rule: 'keep a task if the goal-only attempt fails at least one hidden test',
		rows,
		totals: { calls: rows.length, claudeUsd: rows.reduce((n, r) => n + (r.costUsd ?? 0), 0) },
	};
	fs.writeFileSync(path.join(out, 'calibration.json'), `${JSON.stringify(record, null, 2)}\n`);
	console.log(`\nKeep: ${rows.filter((r) => r.keep).map((r) => r.task).join(', ') || 'none'}. Record: ${out}`);
	return { out, record, code: 0 };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.join(BENCH, 'calibrate.mjs')) {
	main(process.argv.slice(2)).then((r) => process.exit(r.code), (error) => {
		console.error(error.message);
		process.exit(1);
	});
}
