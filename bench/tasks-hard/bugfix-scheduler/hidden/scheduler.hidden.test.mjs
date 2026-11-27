// Hidden tests: the builders and the judge never see these. The library's full documented
// behaviour (README.md), plus the two reported bugs.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createScheduler } from '../src/scheduler.mjs';

const noop = () => {};
const fail = () => {
	throw new Error('boom');
};
const tick = () => new Promise((resolve) => setTimeout(resolve, 2));

// A small seeded generator, so the order tests are the same every run.
function lcg(seed) {
	let x = seed >>> 0;
	return () => {
		x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
		return x / 2 ** 32;
	};
}

test('priority order', async () => {
	const s = createScheduler();
	s.add('a', noop, { priority: 1 });
	s.add('b', noop, { priority: 5 });
	s.add('c', noop, { priority: 3 });
	assert.deepEqual((await s.runAll()).started, ['b', 'c', 'a']);
});

test('ties keep the order added', async () => {
	const s = createScheduler();
	s.add('a', noop, { priority: 1 });
	s.add('b', noop, { priority: 3 });
	s.add('c', noop, { priority: 3 });
	s.add('d', noop, { priority: 1 });
	assert.deepEqual((await s.runAll()).started, ['b', 'c', 'a', 'd']);
});

test('a waiting job does not block others', async () => {
	const s = createScheduler();
	const a = s.add('a', noop);
	s.add('c', noop, { priority: 10, after: [a] });
	s.add('b', noop, { priority: 5 });
	assert.deepEqual((await s.runAll()).started, ['b', 'a', 'c']);
});

test('a job that becomes ready competes by priority', async () => {
	const s = createScheduler();
	const a = s.add('a', noop, { priority: 5 });
	s.add('b', noop, { priority: 1 });
	s.add('c', noop, { priority: 3, after: [a] });
	assert.deepEqual((await s.runAll()).started, ['a', 'c', 'b']);
});

test('async jobs are awaited before the next one starts', async () => {
	const log = [];
	const s = createScheduler();
	s.add('a', async () => {
		log.push('a start');
		await tick();
		log.push('a end');
	}, { priority: 2 });
	s.add('b', () => log.push('b start'));
	await s.runAll();
	assert.deepEqual(log, ['a start', 'a end', 'b start']);
});

test('the concurrency limit is reached and never exceeded', async () => {
	let now = 0;
	let most = 0;
	const job = async () => {
		now += 1;
		most = Math.max(most, now);
		await tick();
		now -= 1;
	};
	const s = createScheduler({ concurrency: 3 });
	for (let i = 0; i < 8; i += 1) s.add(`j${i}`, job);
	const r = await s.runAll();
	assert.equal(most, 3);
	assert.equal(r.started.length, 8);
});

test('a rejected promise is a failure', async () => {
	const s = createScheduler();
	s.add('a', async () => {
		throw new Error('nope');
	});
	assert.deepEqual((await s.runAll()).failed, ['a']);
});

test('retries that succeed', async () => {
	let calls = 0;
	const s = createScheduler();
	s.add('flaky', () => {
		calls += 1;
		if (calls < 3) throw new Error('not yet');
	}, { retries: 2 });
	const r = await s.runAll();
	assert.equal(calls, 3);
	assert.deepEqual(r, { started: ['flaky'], failed: [], skipped: [], cancelled: [] });
});

test('retries that run out', async () => {
	let calls = 0;
	const s = createScheduler();
	s.add('bad', () => {
		calls += 1;
		throw new Error('never');
	}, { retries: 1 });
	const r = await s.runAll();
	assert.equal(calls, 2);
	assert.deepEqual(r.failed, ['bad']);
});

test('cancel before running: dependents are skipped', async () => {
	const s = createScheduler();
	const a = s.add('a', noop);
	s.add('b', noop, { after: [a] });
	s.add('c', noop);
	assert.equal(s.cancel(a), true);
	assert.deepEqual(await s.runAll(), { started: ['c'], failed: [], skipped: ['b'], cancelled: ['a'] });
});

test('cancel returns false for unknown, repeated and finished jobs', async () => {
	const s = createScheduler();
	const a = s.add('a', noop);
	const b = s.add('b', noop);
	assert.equal(s.cancel(999), false);
	assert.equal(s.cancel(b), true);
	assert.equal(s.cancel(b), false);
	await s.runAll();
	assert.equal(s.cancel(a), false);
});

test('cancel from inside a running job', async () => {
	const s = createScheduler();
	let b;
	s.add('a', () => {
		assert.equal(s.cancel(b), true);
	}, { priority: 9 });
	b = s.add('b', noop);
	s.add('c', noop);
	assert.deepEqual(await s.runAll(), { started: ['a', 'c'], failed: [], skipped: [], cancelled: ['b'] });
});

test('bad arguments', () => {
	assert.throws(() => createScheduler({ concurrency: 0 }), RangeError);
	assert.throws(() => createScheduler({ concurrency: 1.5 }), RangeError);
	const s = createScheduler();
	assert.throws(() => s.add('a', 'not a function'), TypeError);
	assert.throws(() => s.add('a', noop, { after: [42] }), Error);
});

// Bug report 2: "A job whose dependency failed still ran."
test('a failure skips indirect dependents too', async () => {
	const ran = [];
	const s = createScheduler();
	const a = s.add('a', fail);
	const b = s.add('b', () => ran.push('b'), { after: [a] });
	const c = s.add('c', () => ran.push('c'), { after: [b] });
	s.add('d', () => ran.push('d'), { after: [c] });
	const r = await s.runAll();
	assert.deepEqual(ran, []);
	assert.deepEqual(r.skipped, ['b', 'c', 'd']);
});

test('a cancellation skips indirect dependents too', async () => {
	const ran = [];
	const s = createScheduler();
	const a = s.add('a', noop);
	const b = s.add('b', () => ran.push('b'), { after: [a] });
	s.add('c', () => ran.push('c'), { after: [b] });
	s.cancel(a);
	const r = await s.runAll();
	assert.deepEqual(ran, []);
	assert.deepEqual(r, { started: [], failed: [], skipped: ['b', 'c'], cancelled: ['a'] });
});

test('a job with a failed ancestor and a finished dependency is skipped', async () => {
	const ran = [];
	const s = createScheduler();
	const a = s.add('a', fail);
	const b = s.add('b', noop, { after: [a] });
	const e = s.add('e', () => ran.push('e'));
	s.add('d', () => ran.push('d'), { after: [b, e] });
	const r = await s.runAll();
	assert.deepEqual(ran, ['e']);
	assert.deepEqual(r.skipped, ['b', 'd']);
});

// Bug report 1: "After I cancel a job that's waiting in the queue, other jobs sometimes start out of
// priority order." First, queues built so that a cancellation moves a job above a lower-priority one.
const ordered = (priorities, cancelAt, { fromInside = false } = {}) => async () => {
	const s = createScheduler();
	const jobs = [];
	let first = null;
	if (fromInside) first = s.add('first', () => s.cancel(jobs[cancelAt].id), { priority: 1000 });
	priorities.forEach((priority, i) => jobs.push({ name: `p${priority}-${i}`, priority, id: s.add(`p${priority}-${i}`, noop, { priority }) }));
	if (!fromInside) s.cancel(jobs[cancelAt].id);
	const want = jobs.filter((_, i) => i !== cancelAt).sort((x, y) => y.priority - x.priority || x.id - y.id).map((j) => j.name);
	assert.deepEqual((await s.runAll()).started, first ? ['first', ...want] : want);
};
test('priority order after a cancellation moves a job up the queue', ordered([100, 50, 90, 40, 45, 80, 85], 3));
test('priority order after a cancellation, with ties', ordered([5, 2, 4, 0, 1, 2, 5], 3));
test('priority order after a cancellation from inside a running job', ordered([3, 3, 2, 1, 0, 3, 3], 2, { fromInside: true }));

// Then many jobs with random priorities, some cancelled: they must still start in order.
for (const seed of [1, 7, 42, 2026]) {
	test(`priority order holds after cancellations (seed ${seed})`, async () => {
		const rand = lcg(seed);
		const s = createScheduler();
		const jobs = [];
		for (let i = 0; i < 40; i += 1) {
			const priority = Math.floor(rand() * 10);
			jobs.push({ name: `j${i}`, priority, id: s.add(`j${i}`, noop, { priority }) });
		}
		const cancelled = new Set();
		while (cancelled.size < 12) {
			const j = jobs[Math.floor(rand() * jobs.length)];
			if (!cancelled.has(j)) {
				cancelled.add(j);
				s.cancel(j.id);
			}
		}
		const want = jobs.filter((j) => !cancelled.has(j)).sort((x, y) => y.priority - x.priority || x.id - y.id).map((j) => j.name);
		assert.deepEqual((await s.runAll()).started, want);
	});
}

test('priority order holds after a cancellation from inside a job', async () => {
	const rand = lcg(99);
	const s = createScheduler();
	const jobs = [];
	const victims = [];
	s.add('first', () => {
		for (const v of victims) s.cancel(v.id);
	}, { priority: 100 });
	for (let i = 0; i < 30; i += 1) {
		const priority = Math.floor(rand() * 10);
		jobs.push({ name: `j${i}`, priority, id: s.add(`j${i}`, noop, { priority }) });
	}
	for (const i of [3, 8, 11, 17, 20, 26]) victims.push(jobs[i]);
	const want = ['first', ...jobs.filter((j) => !victims.includes(j)).sort((x, y) => y.priority - x.priority || x.id - y.id).map((j) => j.name)];
	assert.deepEqual((await s.runAll()).started, want);
});
