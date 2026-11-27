// Bench plumbing: build a task's starting repo, check a task is sound, score every attempt of a
// gauntlet run with the task's hidden tests, and make one goal-only attempt (for calibration and
// the baseline). Only singleAttempt can call a model, and only when it isn't a dry run.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runClaude, runCodex } from '../lib/agents.mjs';
import { buildPrompt } from '../lib/prompts.mjs';
import { run, shell } from '../lib/sh.mjs';

export const BENCH = path.dirname(fileURLToPath(import.meta.url));
/** The first bench's tasks (set "v1"). */
export const TASKS = path.join(BENCH, 'tasks');
/** Task sets: "v1" is the first bench, "hard" the harder tasks of PROPOSAL-harder-tasks.md. */
export const SETS = { v1: TASKS, hard: path.join(BENCH, 'tasks-hard') };

const isTask = (dir, d) => fs.existsSync(path.join(dir, d, 'task.json'));
export const listTasks = (set = 'v1') => fs.readdirSync(SETS[set]).filter((d) => isTask(SETS[set], d)).sort();
/** A task's folder, whichever set it's in (task names are unique across sets). */
export function taskDir(name) {
	for (const dir of Object.values(SETS)) if (isTask(dir, name)) return path.join(dir, name);
	throw new Error(`no such task: ${name}`);
}
export const readTask = (name) => JSON.parse(fs.readFileSync(path.join(taskDir(name), 'task.json'), 'utf8'));

const git = (dir, ...args) => run('git', ['-C', dir, ...args]);
const tmp = (prefix) => fs.mkdtempSync(path.join(os.tmpdir(), prefix));

/** A fresh git repo holding the task's starting code (the stub, or the buggy code, and the visible tests). */
export function makeTaskRepo(name, dest) {
	fs.cpSync(path.join(taskDir(name), 'repo'), dest, { recursive: true });
	run('git', ['init', '-q', '-b', 'main', dest]);
	git(dest, 'config', 'user.email', 'bench@localhost');
	git(dest, 'config', 'user.name', 'bench');
	git(dest, 'add', '-A');
	git(dest, 'commit', '-q', '-m', `${name}: starting point`);
	return git(dest, 'rev-parse', 'HEAD').stdout.trim();
}

/** Run node's test runner on some files in `cwd`; count passing and failing tests. */
function nodeTests(cwd, files) {
	// NODE_TEST_CONTEXT is set when this itself runs under node --test; it would change the child's output.
	const res = run(process.execPath, ['--test', '--test-reporter=tap', '--test-timeout=10000', ...files], { cwd, env: { NODE_TEST_CONTEXT: undefined }, allowFail: true, timeoutMs: 180_000 });
	const count = (word) => Number(new RegExp(`^# ${word} (\\d+)$`, 'm').exec(res.out)?.[1] ?? 0);
	return { passed: count('pass'), failed: count('fail'), timedOut: Boolean(res.timedOut) };
}

/** Copy the hidden tests into `dir`/.hidden and run them there. */
function hiddenTests(name, dir) {
	const src = path.join(taskDir(name), 'hidden');
	const dest = path.join(dir, '.hidden');
	fs.mkdirSync(dest, { recursive: true });
	const files = fs.readdirSync(src).filter((f) => f.endsWith('.test.mjs')).sort();
	for (const f of files) fs.copyFileSync(path.join(src, f), path.join(dest, f));
	return nodeTests(dir, files.map((f) => path.join('.hidden', f)));
}

const visibleTests = (dir) => nodeTests(dir, fs.readdirSync(path.join(dir, 'test')).filter((f) => f.endsWith('.test.mjs')).sort().map((f) => path.join('test', f)));

/** The task's starting code plus its reference solution, copied to `dest`. */
function solvedCopy(name, dest) {
	fs.cpSync(path.join(taskDir(name), 'repo'), dest, { recursive: true });
	fs.cpSync(path.join(taskDir(name), 'solution'), dest, { recursive: true });
}

/**
 * A task is sound when its reference solution passes every visible and hidden test, and its
 * starting code fails hidden tests. For an "implement" task the stub must fail every test; for a
 * "bugfix" task the buggy code passes its visible tests (that's how the bug slipped through) and
 * fails some hidden ones. Returns the counts and the number of hidden tests.
 */
export function checkTask(name) {
	const kind = readTask(name).kind ?? 'implement';
	const dir = tmp(`gauntlet-task-${name}-`);
	try {
		const stubDir = path.join(dir, 'stub');
		const solDir = path.join(dir, 'solution');
		fs.cpSync(path.join(taskDir(name), 'repo'), stubDir, { recursive: true });
		solvedCopy(name, solDir);
		const result = {
			name,
			kind,
			stubVisible: visibleTests(stubDir),
			stubHidden: hiddenTests(name, stubDir),
			solutionVisible: visibleTests(solDir),
			solutionHidden: hiddenTests(name, solDir),
		};
		result.hiddenTotal = result.solutionHidden.passed;
		const solved = result.solutionHidden.failed === 0 && result.solutionVisible.failed === 0 && result.hiddenTotal > 0;
		const startsBroken = kind === 'bugfix'
			? result.stubVisible.failed === 0 && result.stubVisible.passed > 0 && result.stubHidden.failed > 0
			: result.stubVisible.passed === 0 && result.stubHidden.passed === 0;
		result.ok = solved && startsBroken;
		return result;
	} finally {
		fs.rmSync(dir, { recursive: true, force: true });
	}
}

/** The task's planted mistakes (mistakes.json): edits to the reference solution. */
export const readMistakes = (name) => {
	const f = path.join(taskDir(name), 'mistakes.json');
	return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : [];
};

function plant(dir, mistakes) {
	for (const m of mistakes) {
		const f = path.join(dir, m.file);
		const src = fs.readFileSync(f, 'utf8');
		if (!src.includes(m.from)) throw new Error(`mistake "${m.what}" no longer applies to ${m.file}`);
		fs.writeFileSync(f, src.replace(m.from, m.to));
	}
}

/**
 * Plants each mistake in a copy of the reference solution, then all of them together. Each one
 * must be caught by the hidden tests and missed by the visible ones (the check). All together
 * they stand in for a careless attempt: the headroom check wants them to fail at least
 * `headroom` of the hidden tests.
 */
export function checkMistakes(name, { headroom = 0.2 } = {}) {
	const mistakes = readMistakes(name);
	const total = checkTask(name).hiddenTotal;
	const trial = (ms) => {
		const dir = tmp(`gauntlet-mistake-${name}-`);
		try {
			solvedCopy(name, dir);
			plant(dir, ms);
			return { hidden: hiddenTests(name, dir), visible: visibleTests(dir) };
		} finally {
			fs.rmSync(dir, { recursive: true, force: true });
		}
	};
	const each = mistakes.map((m) => ({ what: m.what, ...trial([m]) }));
	const all = mistakes.length ? trial(mistakes) : null;
	const careless = all ? all.hidden.failed / total : 0;
	return {
		name, total, each, all, careless,
		ok: mistakes.length >= 3
			&& each.every((e) => e.hidden.failed > 0 && e.visible.failed === 0)
			&& all.visible.failed === 0 && careless >= headroom,
	};
}

/** Run the hidden tests against one commit of `repo`, in a throwaway worktree. */
export function scoreCommit(name, repo, commit) {
	const dir = tmp(`gauntlet-score-${name}-`);
	const wt = path.join(dir, 'wt');
	git(repo, 'worktree', 'add', '-q', '--detach', wt, commit);
	try {
		return hiddenTests(name, wt);
	} finally {
		run('git', ['-C', repo, 'worktree', 'remove', '--force', wt], { allowFail: true });
		fs.rmSync(dir, { recursive: true, force: true });
	}
}

/** Score the starting point and every attempt recorded in runDir/run.json; writes score.json. */
export function scoreRun({ name, repo, runDir, hiddenTotal, baseline = null }) {
	const record = JSON.parse(fs.readFileSync(path.join(runDir, 'run.json'), 'utf8'));
	const cache = new Map();
	const score = (commit) => {
		if (!cache.has(commit)) cache.set(commit, scoreCommit(name, repo, commit));
		return cache.get(commit);
	};
	const baseCommit = git(repo, 'rev-parse', record.base).stdout.trim();
	const attempts = record.parts.flatMap((part) => part.rounds.flatMap((round) => round.builds.map((b) => {
		const s = b.commit ? score(b.commit) : null;
		return { part: part.id, round: round.round, builder: b.builder, commit: b.commit, check: b.check, passed: s ? s.passed : null, timedOut: s?.timedOut ?? false };
	})));
	const result = {
		format: 'gauntlet-bench-score/1',
		task: name,
		runId: record.id,
		dryRun: record.dryRun,
		hiddenTotal,
		base: { commit: baseCommit, passed: score(baseCommit).passed },
		attempts,
	};
	if (baseline) result.baseline = baseline;
	fs.writeFileSync(path.join(runDir, 'score.json'), `${JSON.stringify(result, null, 2)}\n`);
	return result;
}

/** The part a goal-only attempt gets: the whole goal, with no planner in between. */
export const GOAL_ONLY_PART = {
	id: 'whole-goal',
	title: 'The whole goal',
	goal: 'Do everything the overall goal asks.',
	doneWhen: 'Every rule in the overall goal holds and the check command passes.',
	files: [],
};

/**
 * One goal-only attempt: a single builder, given only the task's goal (no planner, no judge, no
 * second round), works on a branch `goal-only/<builder>` of `repo` from `base`. The harness commits
 * its work, runs the check, and scores it with the hidden tests. With GAUNTLET_FAKE=1 the agent is
 * fake and nothing is spent.
 */
export async function singleAttempt({ name, repo, base, builder, model, timeoutMs = 15 * 60_000, isolate = true, scratchDir }) {
	const task = readTask(name);
	const dir = tmp(`gauntlet-single-${name}-`);
	const wt = path.join(dir, 'wt');
	const branch = `goal-only/${builder}`;
	git(repo, 'worktree', 'add', '-q', '-b', branch, wt, base);
	try {
		const spec = { repo, goal: task.goal, barNotes: task.barNotes, context: [] };
		const prompt = buildPrompt({ spec, part: GOAL_ONLY_PART, gap: null, round: 1, barImages: [], check: task.check });
		const codex = /^(gpt|o\d)/.test(model);
		const fake = { builder, part: GOAL_ONLY_PART.id, round: 1 };
		const res = codex
			? await runCodex({ kind: 'build', model, cwd: wt, prompt, scratchDir: scratchDir ?? path.join(dir, 'codex'), timeoutMs, fake, isolate })
			: await runClaude({ kind: 'build', model, cwd: wt, prompt, tools: ['Read', 'Edit', 'Write', 'Glob', 'Grep', 'Bash(npm:*)', 'Bash(node:*)', 'Bash(git status:*)', 'Bash(git diff:*)'], permissionMode: 'acceptEdits', timeoutMs, fake, isolate });
		git(wt, 'add', '-A');
		const changed = run('git', ['-C', wt, 'diff', '--cached', '--quiet'], { allowFail: true }).code !== 0;
		if (changed) git(wt, 'commit', '-q', '--no-verify', '-m', `goal-only attempt (${builder})`);
		const commit = changed ? git(wt, 'rev-parse', 'HEAD').stdout.trim() : null;
		const check = commit ? (shell(task.check, { cwd: wt, env: { NODE_TEST_CONTEXT: undefined } }).code === 0 ? 'passed' : 'failed') : null;
		const hidden = commit ? hiddenTests(name, wt) : null;
		return {
			builder, model, ok: res.ok, error: res.ok ? null : (res.error ?? '').slice(0, 300), ms: res.ms,
			costUsd: res.costUsd ?? null, tokens: codex ? res.tokens : null,
			commit, check, passed: hidden ? hidden.passed : null, timedOut: hidden?.timedOut ?? false,
			summary: (res.text ?? '').trim().split('\n').slice(-3).join(' / '),
		};
	} finally {
		run('git', ['-C', repo, 'worktree', 'remove', '--force', wt], { allowFail: true });
		fs.rmSync(dir, { recursive: true, force: true });
	}
}
