import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLimiter } from '../src/limiter.mjs';

test('starts full and empties', () => {
	let t = 0;
	const limiter = createLimiter({ capacity: 2, refillPerSecond: 1, now: () => t });
	assert.equal(limiter.tryTake(), true);
	assert.equal(limiter.tryTake(), true);
	assert.equal(limiter.tryTake(), false);
});

test('refills over time', () => {
	let t = 0;
	const limiter = createLimiter({ capacity: 1, refillPerSecond: 1, now: () => t });
	limiter.tryTake();
	t = 1000;
	assert.equal(limiter.tryTake(), true);
});
