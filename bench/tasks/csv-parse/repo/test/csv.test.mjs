import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseCsv } from '../src/csv.mjs';

test('basic records', () => {
	assert.deepEqual(parseCsv('a,b\nc,d'), [['a', 'b'], ['c', 'd']]);
});

test('a quoted comma', () => {
	assert.deepEqual(parseCsv('"a,b",c'), [['a,b', 'c']]);
});
