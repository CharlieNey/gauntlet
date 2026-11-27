// The committed example run.json must be exactly what the converter makes from the committed raw
// files of that run, so every number in it can be traced to the run's own log and verdict.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { convertLegacyRun } from '../scripts/convert-legacy-run.mjs';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'examples', 'runs', 'toy-slugify-20261008-151900');

test('examples/runs/toy-slugify run.json is derived from its raw files', () => {
	const committed = JSON.parse(fs.readFileSync(path.join(dir, 'run.json'), 'utf8'));
	assert.deepEqual(convertLegacyRun(dir), committed);
});

test('toy-slugify: the numbers the README quotes', () => {
	const r = convertLegacyRun(dir);
	assert.equal(r.dryRun, false);
	assert.deepEqual(r.totals, { calls: 4, claudeUsd: 1.77, codexTokens: { input: 84960, output: 985 } });
	const [part] = r.parts;
	assert.equal(part.status, 'passed');
	assert.equal(part.kept.builder, 'opus');
	const [round] = part.rounds;
	assert.deepEqual(Object.fromEntries(round.builds.map((b) => [b.builder, b.ms])), { sol: 36000, opus: 275000 });
	assert.ok(round.builds.every((b) => b.check === 'passed'));
	assert.deepEqual(round.judge.labels, { A: 'opus', B: 'sol' });
	assert.deepEqual(round.judge.scores.map((s) => s.score), [9, 8.5]);
	assert.equal(round.judge.beatsBar, true);
});
