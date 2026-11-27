// The harder tasks (bench/tasks-hard, bench/PROPOSAL-harder-tasks.md) and the tools around them,
// with no model calls: the tasks are sound and leave headroom, the dry runs go end to end, and
// nothing that could spend starts without --confirm-spend.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { claudeArgs, codexArgs } from '../lib/agents.mjs';
import { run } from '../lib/sh.mjs';
import { main as calibrate } from '../bench/calibrate.mjs';
import { checkMistakes, checkTask, listTasks, readMistakes } from '../bench/lib.mjs';
import { main as rejudge, recordedJudgements, swapCandidates } from '../bench/rejudge.mjs';
import { load, render } from '../bench/report.mjs';
import { main as bench } from '../bench/run.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gauntlet-hard-test-'));
after(() => fs.rmSync(tmp, { recursive: true, force: true }));

test('the harder set has six tasks', () => {
	assert.deepEqual(listTasks('hard'), ['bugfix-scheduler', 'cron-next', 'http-router', 'money-allocate', 'toml-parse', 'wrap-graphemes']);
});

for (const name of listTasks('hard')) {
	test(`hard task ${name}: sound, and its planted mistakes leave headroom`, () => {
		const t = checkTask(name);
		assert.ok(t.ok, JSON.stringify(t));
		assert.ok(t.hiddenTotal >= 20, `${t.hiddenTotal} hidden tests`);
		const m = checkMistakes(name);
		assert.ok(readMistakes(name).length >= 3, 'at least three planted mistakes');
		for (const e of m.each) {
			assert.ok(e.hidden.failed > 0, `hidden tests miss "${e.what}"`);
			assert.equal(e.visible.failed, 0, `visible tests catch "${e.what}"`);
		}
		assert.ok(m.careless >= 0.2, `all mistakes together fail only ${(m.careless * 100).toFixed(0)}% of hidden tests`);
	});
}

test('clean agents: the CLI flags that leave out user settings', () => {
	const c = claudeArgs({ model: 'm', isolate: true });
	assert.ok(c.includes('--strict-mcp-config'));
	assert.equal(c[c.indexOf('--setting-sources') + 1], 'project,local');
	assert.ok(!claudeArgs({ model: 'm' }).includes('--setting-sources'));
	assert.ok(codexArgs({ model: 'm', cwd: '.', outFile: 'o', isolate: true }).includes('--ignore-user-config'));
	assert.ok(!codexArgs({ model: 'm', cwd: '.', outFile: 'o' }).includes('--ignore-user-config'));
});

test('dry run of a harder task with the goal-only baseline', async () => {
	const results = path.join(tmp, 'bench');
	const { outs: [out] } = await bench(['cron-next', '--set', 'hard', '--baseline', '--dry-run', '--rounds', '1', '--results', results], { quiet: true });
	const record = JSON.parse(fs.readFileSync(path.join(out, 'run.json'), 'utf8'));
	assert.equal(record.cleanAgents, true);
	assert.equal(record.models.orchestrator, 'claude-fable-5-2');
	const score = JSON.parse(fs.readFileSync(path.join(out, 'score.json'), 'utf8'));
	assert.deepEqual(score.baseline.map((b) => b.builder), ['opus', 'sol']);
	for (const b of score.baseline) {
		assert.equal(b.passed, 0, 'a fake builder leaves the stub');
		assert.match(b.commit, /^[0-9a-f]{40}$/);
	}
	const bundle = path.join(tmp, 'clone');
	run('git', ['clone', '-q', path.join(out, 'attempts.bundle'), bundle]);
	assert.match(run('git', ['-C', bundle, 'branch', '-a']).stdout, /goal-only\/opus/, 'the goal-only attempts are in the bundle');
	const text = render(load(results, { includeDry: true }));
	assert.match(text, /\| Opus goal-only \| Sol goal-only \|/);
	assert.match(text, /Final vs Opus goal-only/);
});

test('calibration dry run: one goal-only attempt per task, and the keep rule', async () => {
	const { record } = await calibrate(['cron-next', 'money-allocate', '--dry-run', '--results', path.join(tmp, 'calibration')]);
	assert.equal(record.dryRun, true);
	assert.deepEqual(record.rows.map((r) => [r.task, r.passed, r.keep]), [['cron-next', 0, true], ['money-allocate', 0, true]]);
	assert.equal(record.totals.calls, 2);
	assert.equal(process.env.GAUNTLET_FAKE, undefined, 'the dry run leaves the environment as it was');
});

test('swapping candidates in the recorded judge prompts', () => {
	const judgements = recordedJudgements(path.join(root, 'examples', 'runs')).filter((j) => j.runId.startsWith('bench-'));
	assert.equal(judgements.length, 6);
	for (const j of judgements) {
		const swapped = swapCandidates(j.prompt);
		assert.notEqual(swapped, j.prompt);
		assert.equal(swapCandidates(swapped), j.prompt, 'swapping twice gives the original');
		const bodies = (p) => {
			const a = p.indexOf('### Candidate A\n') + '### Candidate A\n'.length;
			const b = p.indexOf('\n\n### Candidate B\n');
			return [p.slice(a, b), p.slice(b + '\n\n### Candidate B\n'.length, p.lastIndexOf('\n\nDecide:'))];
		};
		const [origA, origB] = bodies(j.prompt);
		assert.deepEqual(bodies(swapped), [origB, origA]);
		assert.match(origA, /^Check: /);
		assert.match(origB, /^Check: /);
		assert.ok(swapped.endsWith(j.prompt.slice(j.prompt.lastIndexOf('\n\nDecide:'))));
	}
});

test('re-judge dry run with the swap maps picks back to builders', async () => {
	const { record } = await rejudge(['--swap', '--dry-run', '--results', path.join(tmp, 'rejudge')]);
	assert.equal(record.rows.length, 12);
	const judgements = recordedJudgements(path.join(root, 'examples', 'runs'));
	for (const r of record.rows) {
		const labels = judgements.find((j) => j.runId === r.runId).labels;
		// The fake judge always picks "A": as recorded that is labels.A; swapped, it is labels.B.
		assert.equal(r.winner, r.variant === 'as recorded' ? labels.A : labels.B);
	}
	assert.equal(process.env.GAUNTLET_FAKE, undefined);
});

test('re-judge dry run, Fable on the swapped prompts only', async () => {
	const { record } = await rejudge(['--judge', 'fable', '--swapped-only', '--dry-run', '--results', path.join(tmp, 'rejudge-fable')]);
	assert.equal(record.judge, 'claude-fable-5-2');
	assert.equal(record.rows.length, 6);
	assert.ok(record.rows.every((r) => r.variant === 'A and B swapped'));
	const judgements = recordedJudgements(path.join(root, 'examples', 'runs'));
	for (const r of record.rows) assert.equal(r.winner, judgements.find((j) => j.runId === r.runId).labels.B);
});

for (const [script, args] of [['bench/calibrate.mjs', ['all']], ['bench/rejudge.mjs', ['--swap']], ['bench/run.mjs', ['all', '--set', 'hard']]]) {
	test(`${script} refuses to spend without --confirm-spend`, () => {
		// No claude or codex on this PATH: even if the guard failed, nothing could be called.
		const res = run(process.execPath, [path.join(root, script), ...args], { cwd: root, env: { PATH: '/usr/bin:/bin', GAUNTLET_FAKE: undefined, NODE_TEST_CONTEXT: undefined }, allowFail: true, timeoutMs: 60_000 });
		assert.equal(res.code, 2, res.out);
		assert.match(res.out, /--confirm-spend/);
		assert.match(res.out, /would (make|run)/);
	});
}

// The recorded calibration and second judge (2026-11-27): reproducible from what's committed.
const CALIBRATION = path.join(root, 'examples', 'calibration', 'calibration-20261127-230558');
const REJUDGE = path.join(root, 'examples', 'rejudge', 'rejudge-codex-20261127-230559');

test('recorded calibration: re-scoring each committed attempt gives calibration.json', async () => {
	const { scoreCommit } = await import('../bench/lib.mjs');
	const record = JSON.parse(fs.readFileSync(path.join(CALIBRATION, 'calibration.json'), 'utf8'));
	assert.equal(record.dryRun, false);
	assert.equal(record.rows.length, 6);
	for (const row of record.rows) {
		const repo = path.join(tmp, `calibration-${row.task}`);
		run('git', ['clone', '-q', path.join(CALIBRATION, `${row.task}.bundle`), repo]);
		assert.equal(scoreCommit(row.task, repo, row.commit).passed, row.passed, row.task);
		assert.equal(row.keep, row.passed < row.total);
	}
});

test('recorded second judge: rejudge.md is rendered from rejudge.json', async () => {
	const { render: renderRejudge } = await import('../bench/rejudge.mjs');
	const record = JSON.parse(fs.readFileSync(path.join(REJUDGE, 'rejudge.json'), 'utf8'));
	assert.equal(record.dryRun, false);
	assert.equal(record.rows.length, 12);
	assert.equal(fs.readFileSync(path.join(REJUDGE, 'rejudge.md'), 'utf8'), renderRejudge(record));
});
