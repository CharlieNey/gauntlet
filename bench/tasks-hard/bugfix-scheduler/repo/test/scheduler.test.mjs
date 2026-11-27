import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createScheduler } from '../src/scheduler.mjs';

const noop = () => {};
const fail = () => {
	throw new Error('boom');
};

test('higher priority starts first', async () => {
	const s = createScheduler();
	s.add('a', noop, { priority: 1 });
	s.add('b', noop, { priority: 5 });
	s.add('c', noop, { priority: 3 });
	assert.deepEqual((await s.runAll()).started, ['b', 'c', 'a']);
});

test('equal priorities keep the order they were added in', async () => {
	const s = createScheduler();
	for (const name of ['a', 'b', 'c']) s.add(name, noop, { priority: 2 });
	assert.deepEqual((await s.runAll()).started, ['a', 'b', 'c']);
});

test('a dependency runs first, whatever the priorities', async () => {
	const s = createScheduler();
	const a = s.add('a', noop);
	s.add('b', noop, { priority: 10, after: [a] });
	assert.deepEqual((await s.runAll()).started, ['a', 'b']);
});

test('a failed job skips the jobs that depend on it', async () => {
	const s = createScheduler();
	const a = s.add('a', fail);
	s.add('b', noop, { after: [a] });
	s.add('c', noop);
	const r = await s.runAll();
	assert.deepEqual(r.failed, ['a']);
	assert.deepEqual(r.skipped, ['b']);
	assert.deepEqual(r.started, ['a', 'c']);
});

test('retries', async () => {
	let calls = 0;
	const s = createScheduler();
	s.add('flaky', () => {
		calls += 1;
		if (calls < 3) throw new Error('not yet');
	}, { retries: 2 });
	const r = await s.runAll();
	assert.equal(calls, 3);
	assert.deepEqual(r.failed, []);
	assert.deepEqual(r.started, ['flaky']);
});

test('cancel before running', async () => {
	const s = createScheduler();
	s.add('a', noop);
	const b = s.add('b', noop);
	assert.equal(s.cancel(b), true);
	const r = await s.runAll();
	assert.deepEqual(r.started, ['a']);
	assert.deepEqual(r.cancelled, ['b']);
});

test('concurrency limit', async () => {
	let now = 0;
	let most = 0;
	const job = async () => {
		now += 1;
		most = Math.max(most, now);
		await new Promise((resolve) => setTimeout(resolve, 5));
		now -= 1;
	};
	const s = createScheduler({ concurrency: 2 });
	for (const name of ['a', 'b', 'c', 'd', 'e']) s.add(name, job);
	await s.runAll();
	assert.equal(most, 2);
});
