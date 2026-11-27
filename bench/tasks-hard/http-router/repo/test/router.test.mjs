import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRouter } from '../src/router.mjs';

test('a literal route', () => {
	const r = createRouter();
	r.add('GET', '/health', 'health');
	assert.deepEqual(r.match('GET', '/health'), { status: 200, handler: 'health', params: {} });
});

test('a param, and a miss', () => {
	const r = createRouter();
	r.add('GET', '/users/:id', 'user');
	assert.deepEqual(r.match('GET', '/users/42'), { status: 200, handler: 'user', params: { id: '42' } });
	assert.deepEqual(r.match('GET', '/nowhere'), { status: 404 });
});
