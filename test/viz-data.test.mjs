// viz/runs.js must hold exactly the recorded runs in examples/runs, so every number the replay
// shows comes from a run.json. Regenerate with: node scripts/build-viz-data.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

test('viz/runs.js matches examples/runs/*/run.json (and score.json for bench runs)', () => {
	const sandbox = { window: {} };
	vm.runInNewContext(fs.readFileSync(path.join(root, 'viz', 'runs.js'), 'utf8'), sandbox);
	const bundled = JSON.parse(JSON.stringify(sandbox.window.GAUNTLET_RUNS));
	const dir = path.join(root, 'examples', 'runs');
	const read = (...p) => JSON.parse(fs.readFileSync(path.join(dir, ...p), 'utf8'));
	const recorded = fs.readdirSync(dir)
		.filter((d) => fs.existsSync(path.join(dir, d, 'run.json')))
		.map((d) => {
			const record = read(d, 'run.json');
			if (!fs.existsSync(path.join(dir, d, 'score.json'))) return record;
			const score = read(d, 'score.json');
			return { ...record, bench: { hiddenTotal: score.hiddenTotal, base: score.base.passed, attempts: score.attempts.map((a) => ({ round: a.round, builder: a.builder, passed: a.passed })) } };
		});
	const byId = (xs) => Object.fromEntries(xs.map((r) => [r.id, r]));
	assert.deepEqual(byId(bundled), byId(recorded), 'run: node scripts/build-viz-data.mjs');
	assert.equal(bundled[0].dryRun, false, 'a real run is listed first, so the replay opens on it');
});
