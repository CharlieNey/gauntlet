// Hidden tests: the builders and the judge never see these. One test per case.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { matches } from '../src/glob.mjs';

const CASES = [
	// rule 1
	['a', 'ab', false],
	['a/b', 'a/b/c', false],
	['*.JS', 'a.js', false],
	// rule 2
	['?.md', 'a.md', true],
	['?.md', 'ab.md', false],
	['a?b', 'a/b', false],
	// rule 3
	['*.js', 'src/index.js', false],
	['src/*.js', 'src/index.js', true],
	['src/*.js', 'src/lib/a.js', false],
	['a*', 'a', true],
	['a**b', 'axyb', true],
	['a**b', 'ax/yb', false],
	// rule 4
	['a/**/b', 'a/b', true],
	['a/**/b', 'a/x/b', true],
	['a/**/b', 'a/x/y/b', true],
	['a/**/b', 'a/x/y/c', false],
	['a/**', 'a/x', true],
	['a/**', 'a/x/y', true],
	['a/**', 'a', false],
	['**/b', 'b', true],
	['**/b', 'x/y/b', true],
	['**/b', 'x/y/bb', false],
	['**', 'a/b/c', true],
	['src/**/*.test.js', 'src/test.js', false],
	['src/**/*.test.js', 'src/a.test.js', true],
	// rule 5
	['[abc].txt', 'b.txt', true],
	['[abc].txt', 'd.txt', false],
	['[a-c]x', 'bx', true],
	['[!a-c]x', 'dx', true],
	['[!a-c]x', 'bx', false],
	['a[!b]c', 'a/c', false],
	// rule 6
	['\\*.js', '*.js', true],
	['\\*.js', 'a.js', false],
	['a\\?', 'a?', true],
	['a\\?', 'ab', false],
	// rule 7
	['*.js', '.eslintrc.js', false],
	['.*.js', '.eslintrc.js', true],
	['src/*', 'src/.env', false],
	['src/.*', 'src/.env', true],
	['?env', '.env', false],
	['[.]env', '.env', false],
	['**/x', '.git/x', false],
	['**', 'a/.b/c', false],
	['a/**/c', 'a/.b/c', false],
	['a/.b/*', 'a/.b/c', true],
];
for (const [pattern, path, want] of CASES) test(`"${pattern}" ${want ? 'matches' : 'does not match'} "${path}"`, () => assert.equal(matches(pattern, path), want));
