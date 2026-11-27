import assert from 'node:assert/strict';
import { test } from 'node:test';
import { allocate } from '../src/money.mjs';

test('one third and two thirds', () => {
	assert.deepEqual(allocate('100.00', [1, 2], 'USD'), ['33.33', '66.67']);
});

test('by weight', () => {
	assert.deepEqual(allocate('10', [1, 3], 'USD'), ['2.50', '7.50']);
});
