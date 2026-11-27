// The bench, without model calls: every task is sound, scoring counts hidden tests correctly,
// a dry run goes end to end, and the report adds things up the way bench/README.md says.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { checkTask, listTasks, makeTaskRepo, scoreCommit, TASKS } from '../bench/lib.mjs';
import { runProbes } from '../bench/posthoc-probes.mjs';
import { analyse, load, render } from '../bench/report.mjs';
import { BENCH_ORCHESTRATOR, main } from '../bench/run.mjs';
import { run } from '../lib/sh.mjs';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gauntlet-bench-test-'));
after(() => fs.rmSync(tmp, { recursive: true, force: true }));

test('there are six tasks', () => assert.equal(listTasks().length, 6));

for (const name of listTasks()) {
	test(`task ${name}: the solution passes every test, the stub none`, () => {
		const r = checkTask(name);
		assert.ok(r.ok, JSON.stringify(r));
		assert.ok(r.hiddenTotal >= 20, `${name} has ${r.hiddenTotal} hidden tests`);
	});
}

// One typical mistake per task, planted in a copy of the reference solution: the hidden tests must
// catch each one (the visible tests, on purpose, don't).
const MISTAKES = [
	['csv-parse', 'csv.mjs', "text[at] === '\\r' && text[at + 1] === '\\n'", 'false', 'no CRLF'],
	['semver-range', 'semver.mjs', 'if (!ver.pre.length) return true;', 'return true;', 'ignores the prerelease rule'],
	['token-bucket', 'limiter.mjs', 'const EPSILON = 1e-9;', 'const EPSILON = 0;', 'no floating-point tolerance'],
	['slugify-translit', 'slug.mjs', '.replace(/[ßæÆœŒøØłŁđĐðÐþÞ]/g, (c) => MAP[c])', '', 'decomposition only, like the toy run'],
	['glob-match', 'glob.mjs', "if (xs[j].startsWith('.') && !literalDot(ps[i])) return false;", '', 'no dotfile rule'],
	['json-pointer', 'pointer.mjs', 'if (!Object.hasOwn(cur, token)) return undefined;', 'if (!(token in cur)) return undefined;', 'counts inherited keys'],
];
for (const [name, file, from, to, what] of MISTAKES) {
	test(`task ${name}: the hidden tests catch a planted mistake (${what})`, () => {
		const repo = path.join(tmp, `mistake-${name}`);
		makeTaskRepo(name, repo);
		fs.cpSync(path.join(TASKS, name, 'solution'), repo, { recursive: true });
		const f = path.join(repo, 'src', file);
		const src = fs.readFileSync(f, 'utf8');
		assert.ok(src.includes(from), 'the mistake still applies to the solution');
		fs.writeFileSync(f, src.replace(from, to));
		run('git', ['-C', repo, 'commit', '-qam', what]);
		const s = scoreCommit(name, repo, 'HEAD');
		assert.ok(s.failed > 0 && s.passed > 0, JSON.stringify(s));
		const visible = run('npm', ['test', '--silent'], { cwd: repo, env: { NODE_TEST_CONTEXT: undefined }, allowFail: true });
		assert.equal(visible.code, 0, `the visible tests (the check) pass, so only the hidden tests see the mistake: ${visible.out.slice(-400)}`);
	});
}

test('scoreCommit: the stub scores 0 and a commit of the solution scores every hidden test', () => {
	const repo = path.join(tmp, 'score-repo');
	const base = makeTaskRepo('json-pointer', repo);
	fs.cpSync(path.join(TASKS, 'json-pointer', 'solution'), repo, { recursive: true });
	run('git', ['-C', repo, 'commit', '-qam', 'solution']);
	const solved = run('git', ['-C', repo, 'rev-parse', 'HEAD']).stdout.trim();
	const total = checkTask('json-pointer').hiddenTotal;
	assert.equal(scoreCommit('json-pointer', repo, base).passed, 0);
	assert.deepEqual(scoreCommit('json-pointer', repo, solved), { passed: total, failed: 0, timedOut: false });
	assert.equal(run('git', ['-C', repo, 'worktree', 'list']).stdout.trim().split('\n').length, 1, 'scoring worktrees removed');
});

test('dry run: bench/run.mjs runs gauntlet, scores every attempt and saves the results', async () => {
	const results = path.join(tmp, 'results');
	const { outs: [out] } = await main(['json-pointer', '--dry-run', '--rounds', '2', '--results', results], { quiet: true });
	const score = JSON.parse(fs.readFileSync(path.join(out, 'score.json'), 'utf8'));
	assert.equal(score.format, 'gauntlet-bench-score/1');
	assert.equal(score.dryRun, true);
	assert.equal(score.base.passed, 0);
	assert.equal(score.attempts.length, 4, '2 rounds × 2 builders');
	for (const a of score.attempts) assert.equal(a.passed, 0, 'fake builders leave the stub in place');
	for (const f of ['run.json', 'report.md', 'log.md', 'attempts.bundle']) assert.ok(fs.existsSync(path.join(out, f)), f);
	const record = JSON.parse(fs.readFileSync(path.join(out, 'run.json'), 'utf8'));
	assert.equal(BENCH_ORCHESTRATOR, 'claude-fable-5-2');
	assert.equal(record.models.orchestrator, 'claude-fable-5-2', 'the bench plans and judges with Fable 5.2');
	assert.ok(record.parts[0].rounds.every((r) => r.judge.model === 'claude-fable-5-2'));
	const table = render(load(results, { includeDry: true }));
	assert.match(table, /^Planned and judged by `claude-fable-5-2`\./);
	assert.match(table, /\| json-pointer \(dry run\) \| 0\/\d+ \| 0\/\d+ \|/);
	assert.equal(render(load(results)), 'No bench results yet.\n', 'dry runs are left out by default');
});

test('report: a hand-made two-round record (test data, not a result) is counted as bench/README.md defines', () => {
	const record = {
		id: 'example', dryRun: false, models: { builders: { opus: 'x', sol: 'y' } }, totals: { calls: 7, claudeUsd: 1, codexTokens: null },
		parts: [{ status: 'passed', kept: { builder: 'opus', commit: 'o2' }, rounds: [
			{ round: 1, judge: { kept: 'sol' } },
			{ round: 2, judge: { kept: 'opus' } },
		] }],
	};
	const score = { task: 'example', hiddenTotal: 20, base: { passed: 0 }, attempts: [
		{ round: 1, builder: 'opus', commit: 'o1', passed: 12 },
		{ round: 1, builder: 'sol', commit: 's1', passed: 15 },
		{ round: 2, builder: 'opus', commit: 'o2', passed: 17 },
		{ round: 2, builder: 'sol', commit: 's2', passed: 18 },
	] };
	const r = analyse(record, score);
	assert.deepEqual(r.single, { opus: 12, sol: 15 });
	assert.equal(r.pick, 15);
	assert.equal(r.final, 17);
	assert.deepEqual(r.judged, { right: 1, wrong: 1, tie: 0, none: 0 });
	const text = render([r]);
	assert.match(text, /\| example \| 12\/20 \| 15\/20 \| 15\/20 \(sol\) \| 17\/20 \(opus\) \| 2 \| 1 right, 1 wrong \|/);
	assert.match(text, /Final vs the better of the round-1 attempts .*: better in 1, the same in 0, worse in 0/);
});

// The recorded bench runs in examples/runs: their scores must be reproducible from the committed
// attempts, so nobody has to take score.json on trust.
const EXAMPLES = path.join(TASKS, '..', '..', 'examples', 'runs');
const benchRuns = fs.readdirSync(EXAMPLES).filter((d) => fs.existsSync(path.join(EXAMPLES, d, 'attempts.bundle')));

test('there are six recorded bench runs, all real, all judged by Fable 5.2', () => {
	assert.equal(benchRuns.length, 6);
	for (const id of benchRuns) {
		const record = JSON.parse(fs.readFileSync(path.join(EXAMPLES, id, 'run.json'), 'utf8'));
		assert.equal(record.dryRun, false);
		assert.equal(record.models.orchestrator, 'claude-fable-5-2');
	}
});

for (const id of benchRuns) {
	test(`${id}: re-scoring the committed attempts gives score.json`, () => {
		const score = JSON.parse(fs.readFileSync(path.join(EXAMPLES, id, 'score.json'), 'utf8'));
		const repo = path.join(tmp, `rescore-${id}`);
		run('git', ['clone', '-q', path.join(EXAMPLES, id, 'attempts.bundle'), repo]);
		assert.equal(scoreCommit(score.task, repo, score.base.commit).passed, score.base.passed);
		for (const a of score.attempts) assert.equal(scoreCommit(score.task, repo, a.commit).passed, a.passed, `${a.builder} round ${a.round}`);
	});
}

test('bench/README.md quotes the report of the committed runs unchanged', () => {
	const readme = fs.readFileSync(path.join(TASKS, '..', 'README.md'), 'utf8');
	assert.ok(readme.includes(render(load(EXAMPLES))), 'paste the output of: node bench/report.mjs examples/runs');
});

test('post-hoc probes (added after the runs): the two behaviour differences the judge named', () => {
	const results = Object.fromEntries(runProbes().map((r) => [r.task, r.outputs]));
	assert.deepEqual(results['token-bucket'], { opus: 'true', sol: 'false', reference: 'true' });
	assert.deepEqual(results['slugify-translit'], { opus: '"ore-aesir"', sol: '"re-sir"', reference: '"re-sir"' });
});
