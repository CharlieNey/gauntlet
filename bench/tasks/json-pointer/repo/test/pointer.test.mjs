import assert from 'node:assert/strict';
import { test } from 'node:test';
import { get } from '../src/pointer.mjs';

const doc = { foo: ['bar', 'baz'] };

test('whole document', () => {
	assert.equal(get(doc, ''), doc);
});

test('array element', () => {
	assert.equal(get(doc, '/foo/0'), 'bar');
});
