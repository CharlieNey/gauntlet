import assert from 'node:assert/strict';
import { test } from 'node:test';
import { matches } from '../src/glob.mjs';

test('star', () => {
	assert.equal(matches('*.js', 'index.js'), true);
	assert.equal(matches('*.js', 'index.ts'), false);
});

test('globstar', () => {
	assert.equal(matches('src/**/*.js', 'src/a/b.js'), true);
});
