import assert from 'node:assert/strict';
import { test } from 'node:test';
import { wrap } from '../src/wrap.mjs';

test('greedy filling', () => {
	assert.deepEqual(wrap('the quick brown fox jumps', 10), ['the quick', 'brown fox', 'jumps']);
});

test('a long word is cut', () => {
	assert.deepEqual(wrap('abcdefghij', 4), ['abcd', 'efgh', 'ij']);
});
