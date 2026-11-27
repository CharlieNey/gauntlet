// End-to-end dry run on a throwaway repo: plan → competing builds → blind judge → report, with
// fake agents (no model calls, no usage).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { run } from '../lib/sh.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gauntlet-test-'));
const repo = path.join(tmp, 'repo');
const runsDir = path.join(tmp, 'runs');
let res;
let runDir;
let record;

before(() => {
	fs.mkdirSync(repo);
	run('git', ['init', '-q', '-b', 'main', repo]);
	run('git', ['-C', repo, 'config', 'user.email', 'test@localhost']);
	run('git', ['-C', repo, 'config', 'user.name', 'test']);
	fs.writeFileSync(path.join(repo, 'README.md'), 'hello\n');
	run('git', ['-C', repo, 'add', '.']);
	run('git', ['-C', repo, 'commit', '-q', '-m', 'init']);
	fs.writeFileSync(path.join(repo, 'ref.png'), Buffer.from('89504e470d0a1a0a', 'hex'));
	const spec = path.join(repo, 'spec.json');
	fs.writeFileSync(spec, JSON.stringify({
		name: 'dry',
		repo,
		goal: 'Prove the loop works',
		bar: ['ref.png'],
		// Prints the worktree, the screenshot folder and the branch, so the test can check that none
		// of them reaches the judge in a form that names the builder.
		check: 'test -d gauntlet-fake && cp ../../bar/reference-1.png "$GAUNTLET_OUT/shot.png" && pwd && echo "out: $GAUNTLET_OUT" && git rev-parse --abbrev-ref HEAD',
		maxRounds: 3,
	}));
	res = run(process.execPath, [path.join(here, '..', 'gauntlet.mjs'), spec, '--dry-run', '--runs', runsDir], { allowFail: true });
	const ids = fs.existsSync(runsDir) ? fs.readdirSync(runsDir) : [];
	runDir = ids.length === 1 ? path.join(runsDir, ids[0]) : null;
	record = runDir ? JSON.parse(fs.readFileSync(path.join(runDir, 'run.json'), 'utf8')) : null;
});

after(() => fs.rmSync(tmp, { recursive: true, force: true }));

test('the harness exits 0 and writes one run into --runs', () => {
	assert.equal(res.code, 0, res.out.slice(-2000));
	assert.ok(runDir, 'one run folder under --runs');
});

test('git: only the result branch is left, with the winning commits, and the checkout is untouched', () => {
	const branches = run('git', ['-C', repo, 'branch', '--list', 'gauntlet*']).stdout.trim().split('\n').map((b) => b.replace(/^[*+ ]+/, ''));
	assert.equal(branches.length, 1, `only the result branch is left: ${branches}`);
	const commits = run('git', ['-C', repo, 'log', '--oneline', `main..${branches[0]}`]).stdout.trim().split('\n');
	assert.equal(commits.length, 4, 'two parts, each passed on round 2: four winning commits');
	assert.equal(run('git', ['-C', repo, 'worktree', 'list']).stdout.trim().split('\n').length, 1, 'worktrees removed');
	const status = run('git', ['-C', repo, 'status', '--porcelain']).stdout.trim().split('\n').sort();
	assert.deepEqual(status, ['?? ref.png', '?? spec.json']);
});

test('report.md has the result table', () => {
	const report = fs.readFileSync(path.join(runDir, 'report.md'), 'utf8');
	assert.match(report, /\| Part one \| passed \| 2 \|/);
	assert.match(report, /\| Part two \| passed \| 2 \|/);
});

test('run.json records every round, build and verdict', () => {
	assert.equal(record.format, 'gauntlet-run/1');
	assert.equal(record.dryRun, true);
	assert.ok(record.finishedAt);
	assert.equal(record.totals.calls, 13, '1 plan + 2 parts × 2 rounds × (2 builders + 1 judge)');
	assert.deepEqual(record.parts.map((p) => [p.id, p.status, p.rounds.length]), [['part-one', 'passed', 2], ['part-two', 'passed', 2]]);
	for (const part of record.parts) {
		assert.ok(['opus', 'sol'].includes(part.kept.builder));
		for (const r of part.rounds) {
			assert.deepEqual(r.builds.map((b) => b.builder).sort(), ['opus', 'sol']);
			for (const b of r.builds) {
				assert.equal(b.check, 'passed');
				assert.match(b.commit, /^[0-9a-f]{40}$/);
				assert.equal(typeof b.startMs, 'number');
				assert.equal(typeof b.ms, 'number');
			}
			assert.deepEqual(Object.values(r.judge.labels).sort(), ['opus', 'sol'], 'labels map back to both builders');
			assert.equal(r.judge.kept, r.judge.labels[r.judge.winner]);
			assert.equal(r.passed, r.round === 2);
			assert.equal(r.gap, r.round === 1 ? null : 'Fake gap: make it better.');
		}
	}
});

test('run.json holds no local paths', () => {
	const text = JSON.stringify(record);
	for (const p of [tmp, fs.realpathSync(tmp), os.homedir()]) assert.ok(!text.includes(p), `run.json contains ${p}`);
	assert.equal(record.repo, 'repo');
});

test('blind: nothing the judge is shown names a builder or points at the run folder', () => {
	const judgeDirs = fs.readdirSync(path.join(runDir, 'judge'));
	assert.equal(judgeDirs.length, 4);
	for (const d of judgeDirs) {
		const prompt = fs.readFileSync(path.join(runDir, 'judge', d, 'prompt.md'), 'utf8');
		assert.match(prompt, /<worktree>/, 'the check output reached the judge, with the worktree path replaced');
		assert.match(prompt, /out: \$GAUNTLET_OUT/);
		assert.doesNotMatch(prompt, /\b(opus|sol)\b/i);
		assert.doesNotMatch(prompt, /claude-opus|gpt-6/);
		for (const p of [runDir, fs.realpathSync(runDir)]) assert.ok(!prompt.includes(p), `prompt points at the run folder (${d})`);
		assert.deepEqual(fs.readdirSync(path.join(runDir, 'judge', d)).sort(), ['A-1.png', 'B-1.png', 'prompt.md', 'reference-1.png', 'verdict.json']);
	}
	for (const slot of fs.readdirSync(path.join(runDir, 'shots'))) assert.doesNotMatch(slot, /opus|sol/, `slot ${slot} names a builder`);
});
