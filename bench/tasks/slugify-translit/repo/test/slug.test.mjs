import assert from 'node:assert/strict';
import { test } from 'node:test';
import { slugify } from '../src/slug.mjs';

test('basic', () => {
	assert.equal(slugify('Hello, World!'), 'hello-world');
});

test('accents', () => {
	assert.equal(slugify('Café au Lait'), 'cafe-au-lait');
});
