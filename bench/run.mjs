#!/usr/bin/env node
// Runs bench tasks through gauntlet and scores every attempt with the task's hidden tests.
// A real run calls Claude and Codex; --dry-run uses fake agents and costs nothing.
//
//   node bench/run.mjs <task ...|all> [--dry-run] [--rounds N] [--results DIR] [--keep-work]
//
// Each task runs in a fresh repo under the system temp folder, outside this repo, so builders
// can't stumble on the hidden tests or the reference solutions. Results (run.json, score.json,
// the log, what each judge saw, and a git bundle of every attempt) go to runs/bench/<run-id>/.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { run } from '../lib/sh.mjs';
import { BENCH, checkTask, listTasks, makeTaskRepo, readTask, scoreRun } from './lib.mjs';

const ROOT = path.join(BENCH, '..');
// The model that plans and judges every bench run (Charlie's choice, 2026-11-27). The harness
// default, and the one recorded toy run, use claude-fable-5-1. See bench/README.md.
export const BENCH_ORCHESTRATOR = 'claude-fable-5-2';
const USAGE = 'usage: node bench/run.mjs <task ...|all> [--dry-run] [--rounds N] [--results DIR] [--keep-work]';

function parseArgs(argv) {
	const args = { tasks: [], dryRun: false, rounds: 3, results: path.join(ROOT, 'runs', 'bench'), keepWork: false };
	for (let i = 0; i < argv.length; i += 1) {
		const a = argv[i];
		if (a === '--dry-run') args.dryRun = true;
		else if (a === '--keep-work') args.keepWork = true;
		else if (a === '--rounds') args.rounds = Number(argv[++i]);
		else if (a === '--results') args.results = path.resolve(argv[++i]);
		else if (a.startsWith('--')) throw new Error(`unknown option ${a}\n${USAGE}`);
		else args.tasks.push(a);
	}
	const all = listTasks();
	if (args.tasks.includes('all')) args.tasks = all;
	if (!args.tasks.length) throw new Error(USAGE);
	for (const t of args.tasks) if (!all.includes(t)) throw new Error(`no such task: ${t} (have: ${all.join(', ')})`);
	return args;
}

function benchOne(name, args) {
	const sound = checkTask(name);
	if (!sound.ok) throw new Error(`task ${name} is not sound (its solution must pass every test and its stub fail them): ${JSON.stringify(sound)}`);
	const task = readTask(name);
	const work = fs.mkdtempSync(path.join(os.tmpdir(), `gauntlet-bench-${name}-`));
	const repo = path.join(work, 'repo');
	makeTaskRepo(name, repo);
	const specFile = path.join(work, 'spec.json');
	fs.writeFileSync(specFile, JSON.stringify({
		name: `bench-${name}`,
		repo,
		goal: task.goal,
		barNotes: task.barNotes,
		check: task.check,
		models: { orchestrator: BENCH_ORCHESTRATOR },
		maxParts: 1,
		maxRounds: args.rounds,
		agentTimeoutMin: 15,
		wallClockMin: 20 + 25 * args.rounds,
	}, null, 2));

	const runsDir = path.join(work, 'runs');
	const res = spawnSync(process.execPath, [path.join(ROOT, 'gauntlet.mjs'), specFile, '--keep', '--runs', runsDir, ...(args.dryRun ? ['--dry-run'] : [])], { stdio: args.quiet ? 'ignore' : 'inherit', env: { ...process.env, NODE_TEST_CONTEXT: undefined } });
	if (res.status !== 0) throw new Error(`gauntlet failed on ${name} (exit ${res.status}); its files are in ${work}`);
	const [id] = fs.readdirSync(runsDir);
	const runDir = path.join(runsDir, id);
	const score = scoreRun({ name, repo, runDir, hiddenTotal: sound.hiddenTotal });

	const out = path.join(args.results, id);
	fs.mkdirSync(out, { recursive: true });
	for (const f of ['run.json', 'score.json', 'report.md', 'log.md', 'plan.json']) if (fs.existsSync(path.join(runDir, f))) fs.copyFileSync(path.join(runDir, f), path.join(out, f));
	if (fs.existsSync(path.join(runDir, 'judge'))) fs.cpSync(path.join(runDir, 'judge'), path.join(out, 'judge'), { recursive: true });
	run('git', ['-C', repo, 'bundle', 'create', path.join(out, 'attempts.bundle'), '--all'], { allowFail: true });
	if (!args.keepWork) fs.rmSync(work, { recursive: true, force: true });

	const line = score.attempts.map((a) => `r${a.round} ${a.builder} ${a.passed ?? '—'}/${score.hiddenTotal}`).join(', ');
	console.log(`\n${name}: hidden tests ${line}. Results: ${out}${args.keepWork ? `; work folder ${work}` : ''}`);
	return out;
}

export function main(argv, extra = {}) {
	const args = { ...parseArgs(argv), ...extra };
	return args.tasks.map((t) => benchOne(t, args));
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.join(BENCH, 'run.mjs')) {
	try {
		main(process.argv.slice(2));
	} catch (error) {
		console.error(error.message);
		process.exit(1);
	}
}
