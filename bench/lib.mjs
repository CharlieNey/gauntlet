// Bench plumbing: build a task's starting repo, check a task is sound, and score every attempt
// of a gauntlet run with the task's hidden tests. Nothing here calls a model.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { run } from '../lib/sh.mjs';

export const BENCH = path.dirname(fileURLToPath(import.meta.url));
export const TASKS = path.join(BENCH, 'tasks');

export const listTasks = () => fs.readdirSync(TASKS).filter((d) => fs.existsSync(path.join(TASKS, d, 'task.json'))).sort();
export const readTask = (name) => JSON.parse(fs.readFileSync(path.join(TASKS, name, 'task.json'), 'utf8'));

const git = (dir, ...args) => run('git', ['-C', dir, ...args]);
const tmp = (prefix) => fs.mkdtempSync(path.join(os.tmpdir(), prefix));

/** A fresh git repo holding the task's starting code (the stub and the visible tests). */
export function makeTaskRepo(name, dest) {
	fs.cpSync(path.join(TASKS, name, 'repo'), dest, { recursive: true });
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
	const src = path.join(TASKS, name, 'hidden');
	const dest = path.join(dir, '.hidden');
	fs.mkdirSync(dest, { recursive: true });
	const files = fs.readdirSync(src).filter((f) => f.endsWith('.test.mjs')).sort();
	for (const f of files) fs.copyFileSync(path.join(src, f), path.join(dest, f));
	return nodeTests(dir, files.map((f) => path.join('.hidden', f)));
}

const visibleTests = (dir) => nodeTests(dir, fs.readdirSync(path.join(dir, 'test')).filter((f) => f.endsWith('.test.mjs')).sort().map((f) => path.join('test', f)));

/**
 * A task is sound when its reference solution passes every visible and hidden test, and its stub
 * fails them (so the check means something). Returns the number of hidden tests.
 */
export function checkTask(name) {
	const dir = tmp(`gauntlet-task-${name}-`);
	try {
		const stubDir = path.join(dir, 'stub');
		const solDir = path.join(dir, 'solution');
		fs.cpSync(path.join(TASKS, name, 'repo'), stubDir, { recursive: true });
		fs.cpSync(path.join(TASKS, name, 'repo'), solDir, { recursive: true });
		fs.cpSync(path.join(TASKS, name, 'solution'), solDir, { recursive: true });
		const result = {
			name,
			stubVisible: visibleTests(stubDir),
			stubHidden: hiddenTests(name, stubDir),
			solutionVisible: visibleTests(solDir),
			solutionHidden: hiddenTests(name, solDir),
		};
		result.hiddenTotal = result.solutionHidden.passed;
		result.ok = result.solutionHidden.failed === 0 && result.solutionVisible.failed === 0 && result.hiddenTotal > 0
			&& result.stubVisible.passed === 0 && result.stubHidden.passed === 0;
		return result;
	} finally {
		fs.rmSync(dir, { recursive: true, force: true });
	}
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
export function scoreRun({ name, repo, runDir, hiddenTotal }) {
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
	fs.writeFileSync(path.join(runDir, 'score.json'), `${JSON.stringify(result, null, 2)}\n`);
	return result;
}
