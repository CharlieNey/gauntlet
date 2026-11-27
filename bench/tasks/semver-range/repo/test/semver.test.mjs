import assert from 'node:assert/strict';
import { test } from 'node:test';
import { satisfies } from '../src/semver.mjs';

test('caret', () => {
	assert.equal(satisfies('1.2.3', '^1.0.0'), true);
	assert.equal(satisfies('2.0.0', '^1.0.0'), false);
});

test('a comparator set', () => {
	assert.equal(satisfies('1.2.3', '>=1.0.0 <2.0.0'), true);
});
