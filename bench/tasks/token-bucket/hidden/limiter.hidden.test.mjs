// Hidden tests: the builders and the judge never see these.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLimiter } from '../src/limiter.mjs';

const clock = (start = 0) => {
	const c = { t: start, now: () => c.t };
	return c;
};
const near = (actual, want) => assert.ok(Math.abs(actual - want) < 1e-6, `${actual} is not ${want}`);

test('rule 1: starts full', () => {
	const c = clock();
	near(createLimiter({ capacity: 5, refillPerSecond: 1, now: c.now }).available(), 5);
});

test('rule 2: refills continuously, by fractions of a second', () => {
	const c = clock();
	const l = createLimiter({ capacity: 10, refillPerSecond: 4, now: c.now });
	assert.equal(l.tryTake(10), true);
	c.t = 250;
	near(l.available(), 1);
	c.t = 1000;
	near(l.available(), 4);
});

test('rule 2: never above capacity', () => {
	const c = clock();
	const l = createLimiter({ capacity: 3, refillPerSecond: 100, now: c.now });
	l.tryTake(1);
	c.t = 60_000;
	near(l.available(), 3);
	assert.equal(l.tryTake(3), true);
	assert.equal(l.tryTake(0.5), false);
});

test('rule 2: refill counts from the last reading, not from creation', () => {
	const c = clock();
	const l = createLimiter({ capacity: 2, refillPerSecond: 1, now: c.now });
	l.tryTake(2);
	c.t = 500;
	near(l.available(), 0.5);
	c.t = 1000;
	near(l.available(), 1);
});

test('rule 2: now defaults to Date.now', () => {
	const l = createLimiter({ capacity: 2, refillPerSecond: 0 });
	assert.equal(l.tryTake(2), true);
	assert.equal(l.tryTake(), false);
});

test('rule 3: a failed take removes nothing', () => {
	const c = clock();
	const l = createLimiter({ capacity: 3, refillPerSecond: 0, now: c.now });
	assert.equal(l.tryTake(2), true);
	assert.equal(l.tryTake(2), false);
	near(l.available(), 1);
	assert.equal(l.tryTake(1), true);
});

test('rule 4: fractional takes', () => {
	const c = clock();
	const l = createLimiter({ capacity: 1, refillPerSecond: 0, now: c.now });
	assert.equal(l.tryTake(0.25), true);
	near(l.available(), 0.75);
});

test('rule 4: more than capacity is false, not an error', () => {
	const c = clock();
	const l = createLimiter({ capacity: 2, refillPerSecond: 1, now: c.now });
	assert.equal(l.tryTake(3), false);
	near(l.available(), 2);
});

for (const bad of [0, -1, Number.NaN, Number.POSITIVE_INFINITY, '1']) {
	test(`rule 4: tryTake(${String(bad)}) throws RangeError`, () => {
		const l = createLimiter({ capacity: 2, refillPerSecond: 1, now: clock().now });
		assert.throws(() => l.tryTake(bad), RangeError);
	});
}

test('rule 5: available() takes nothing', () => {
	const c = clock();
	const l = createLimiter({ capacity: 2, refillPerSecond: 0, now: c.now });
	l.available();
	l.available();
	assert.equal(l.tryTake(2), true);
});

for (const [name, opts] of [
	['capacity 0', { capacity: 0, refillPerSecond: 1 }],
	['negative capacity', { capacity: -1, refillPerSecond: 1 }],
	['infinite capacity', { capacity: Number.POSITIVE_INFINITY, refillPerSecond: 1 }],
	['negative refill', { capacity: 1, refillPerSecond: -1 }],
	['NaN refill', { capacity: 1, refillPerSecond: Number.NaN }],
]) {
	test(`rule 6: ${name} throws RangeError`, () => assert.throws(() => createLimiter({ ...opts, now: clock().now }), RangeError));
}

test('rule 6: refill 0 is allowed', () => {
	assert.doesNotThrow(() => createLimiter({ capacity: 1, refillPerSecond: 0, now: clock().now }));
});

test('rule 7: the clock going backwards adds nothing', () => {
	const c = clock(10_000);
	const l = createLimiter({ capacity: 4, refillPerSecond: 1, now: c.now });
	l.tryTake(4);
	c.t = 5_000;
	near(l.available(), 0);
	c.t = 6_000;
	near(l.available(), 1);
});

test('rule 8: three takes of 0.1 from 0.3 tokens all succeed', () => {
	// 0.3 - 0.1 - 0.1 is 0.09999999999999998 in floating point.
	const l = createLimiter({ capacity: 0.3, refillPerSecond: 0, now: clock().now });
	for (let i = 0; i < 3; i += 1) assert.equal(l.tryTake(0.1), true, `take ${i + 1}`);
	assert.ok(l.available() >= 0);
});

test('rule 8: ten takes of 0.1 from one token all succeed', () => {
	const l = createLimiter({ capacity: 1, refillPerSecond: 0, now: clock().now });
	for (let i = 0; i < 10; i += 1) assert.equal(l.tryTake(0.1), true, `take ${i + 1}`);
	assert.equal(l.tryTake(0.1), false);
	assert.ok(l.available() >= 0);
});
