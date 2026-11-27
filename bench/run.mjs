#!/usr/bin/env node
// Runs bench tasks through gauntlet and scores every attempt with the task's hidden tests.
// A real run calls Claude and Codex, so it refuses to start unless --confirm-spend is given;
// --dry-run uses fake agents and costs nothing.
//
//   node bench/run.mjs <task ...|all> [--set v1|hard] [--dry-run | --confirm-spend] [--baseline]
//                      [--rounds N] [--results DIR] [--keep-work]
//
// Each task runs in a fresh repo under the system temp folder, outside this repo, so builders
// can't stumble on the hidden tests or the reference solutions. The agents run without this
// machine's user settings, hooks, plugins and MCP servers (cleanAgents; the six recorded runs of
// the first bench ran without this). --baseline also makes one goal-only attempt per builder (no
// planner, no judge) in the same repo. Results (run.json, score.json, the log, what each judge
// saw, and a git bundle of every attempt) go to runs/bench/<run-id>/.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { run } from '../lib/sh.mjs';
import { BENCH, SETS, checkTask, listTasks, makeTaskRepo, readTask, scoreRun, singleAttempt } from './lib.mjs';

const ROOT = path.join(BENCH, '..');
// The model that plans and judges every bench run (Charlie's choice, 2026-11-27). The harness
// default, and the one recorded toy run, use claude-fable-5-1. See bench/README.md.
export const BENCH_ORCHESTRATOR = 'claude-fable-5-2';
export const BENCH_BUILDERS = { opus: 'claude-opus-5-5', sol: 'gpt-6.1-sol' };
const USAGE = 'usage: node bench/run.mjs <task ...|all> [--set v1|hard] [--dry-run | --confirm-spend] [--baseline] [--rounds N] [--results DIR] [--keep-work]';

function parseArgs(argv) {
	const args = { tasks: [], set: 'v1', dryRun: false, confirm: false, baseline: false, rounds: 3, results: path.join(ROOT, 'runs', 'bench'), keepWork: false };
	for (let i = 0; i < argv.length; i += 1) {
		const a = argv[i];
		if (a === '--dry-run') args.dryRun = true;
		else if (a === '--confirm-spend') args.confirm = true;
		else if (a === '--baseline') args.baseline = true;
		else if (a === '--keep-work') args.keepWork = true;
		else if (a === '--set') args.set = argv[++i];
		else if (a === '--rounds') args.rounds = Number(argv[++i]);
		else if (a === '--results') args.results = path.resolve(argv[++i]);
		else if (a.startsWith('--')) throw new Error(`unknown option ${a}\n${USAGE}`);
		else args.tasks.push(a);
	}
	if (!SETS[args.set]) throw new Error(`--set must be one of ${Object.keys(SETS).join(', ')}`);
	const all = listTasks(args.set);
	if (args.tasks.includes('all')) args.tasks = all;
	if (!args.tasks.length) throw new Error(USAGE);
	for (const t of args.tasks) if (!all.includes(t)) throw new Error(`no such task in set ${args.set}: ${t} (have: ${all.join(', ')})`);
	return args;
}

/** The most calls a run of these tasks can make: 1 plan + rounds × (2 builds + 1 judge) per task, plus 2 baseline attempts. */
export const maxCalls = (args) => args.tasks.length * (1 + 3 * args.rounds + (args.baseline ? 2 : 0));

async function benchOne(name, args) {
	const sound = checkTask(name);
	if (!sound.ok) throw new Error(`task ${name} is not sound (its solution must pass every test and its starting code fail): ${JSON.stringify(sound)}`);
	const task = readTask(name);
	const work = fs.mkdtempSync(path.join(os.tmpdir(), `gauntlet-bench-${name}-`));
	const repo = path.join(work, 'repo');
	const base = makeTaskRepo(name, repo);
	const specFile = path.join(work, 'spec.json');
	fs.writeFileSync(specFile, JSON.stringify({
		name: `bench-${name}`,
		repo,
		goal: task.goal,
		barNotes: task.barNotes,
		check: task.check,
		models: { orchestrator: BENCH_ORCHESTRATOR, ...BENCH_BUILDERS },
		builders: Object.keys(BENCH_BUILDERS),
		cleanAgents: true,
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

	// The goal-only baseline: one attempt per builder, with no planner or judge, from the same start.
	let baseline = null;
	if (args.baseline) {
		baseline = [];
		for (const [builder, model] of Object.entries(BENCH_BUILDERS)) {
			baseline.push(await singleAttempt({ name, repo, base, builder, model, scratchDir: path.join(runDir, 'codex') }));
		}
	}
	const score = scoreRun({ name, repo, runDir, hiddenTotal: sound.hiddenTotal, baseline });

	const out = path.join(args.results, id);
	fs.mkdirSync(out, { recursive: true });
	for (const f of ['run.json', 'score.json', 'report.md', 'log.md', 'plan.json']) if (fs.existsSync(path.join(runDir, f))) fs.copyFileSync(path.join(runDir, f), path.join(out, f));
	if (fs.existsSync(path.join(runDir, 'judge'))) fs.cpSync(path.join(runDir, 'judge'), path.join(out, 'judge'), { recursive: true });
	run('git', ['-C', repo, 'bundle', 'create', path.join(out, 'attempts.bundle'), '--all'], { allowFail: true });
	if (!args.keepWork) fs.rmSync(work, { recursive: true, force: true });

	const line = score.attempts.map((a) => `r${a.round} ${a.builder} ${a.passed ?? '—'}/${score.hiddenTotal}`).join(', ');
	const goalOnly = baseline ? `; goal-only ${baseline.map((b) => `${b.builder} ${b.passed ?? '—'}/${score.hiddenTotal}`).join(', ')}` : '';
	if (!args.quiet) console.log(`\n${name}: hidden tests ${line}${goalOnly}. Results: ${out}${args.keepWork ? `; work folder ${work}` : ''}`);
	return out;
}

export async function main(argv, extra = {}) {
	const args = { ...parseArgs(argv), ...extra };
	if (!args.dryRun && !args.confirm) {
		console.error(`This would run ${args.tasks.length} task(s) with real agents (${args.tasks.join(', ')}): up to ${maxCalls(args)} calls.\nAdd --confirm-spend to run it, or --dry-run to use fake agents.`);
		return { refused: true, code: 2, outs: [] };
	}
	// The baseline's attempts run in this process: fake agents for a dry run.
	const wasFake = process.env.GAUNTLET_FAKE;
	if (args.dryRun) process.env.GAUNTLET_FAKE = '1';
	try {
		const outs = [];
		for (const t of args.tasks) outs.push(await benchOne(t, args));
		return { code: 0, outs };
	} finally {
		if (wasFake === undefined) delete process.env.GAUNTLET_FAKE;
		else process.env.GAUNTLET_FAKE = wasFake;
	}
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.join(BENCH, 'run.mjs')) {
	main(process.argv.slice(2)).then((r) => process.exit(r.code), (error) => {
		console.error(error.message);
		process.exit(1);
	});
}
