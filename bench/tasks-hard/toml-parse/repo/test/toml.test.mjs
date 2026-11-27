import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parse } from '../src/toml.mjs';

test('keys, values and a table', () => {
	assert.deepStrictEqual(parse('title = "TOML Example"\n\n[owner]\nname = "Tom"\nage = 42\n'), { title: 'TOML Example', owner: { name: 'Tom', age: 42 } });
});

test('an array', () => {
	assert.deepStrictEqual(parse('ports = [ 8000, 8001 ]'), { ports: [8000, 8001] });
});
