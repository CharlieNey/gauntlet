// Hidden tests: the builders and the judge never see these. One test per case.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { satisfies } from '../src/semver.mjs';

const CASES = [
	// rule 1: versions
	['1.2.3', '*', true],
	['v1.2.3', '*', false],
	['1.2', '*', false],
	['1.2.3+build.5', '*', false],
	// rule 4: comparators
	['1.2.3', '1.2.3', true],
	['1.2.4', '1.2.3', false],
	['1.2.3', '=1.2.3', true],
	['1.2.3', '>1.2.2', true],
	['1.2.2', '>1.2.2', false],
	['1.2.2', '<=1.2.2', true],
	['1.2.3', '>= 1.2.3', true],
	['1.2.3', '< 1.2.3', false],
	// rule 3: sets and ||
	['1.9.9', '>=1.2.3 <2.0.0', true],
	['2.0.0', '>=1.2.3 <2.0.0', false],
	['3.0.0', '1.x || >=2.5.0', true],
	['2.4.0', '1.x || >=2.5.0', false],
	['1.9.0', '1.x || >=2.5.0', true],
	// rule 5: x-ranges
	['1.3.0', '1.2.x', false],
	['1.2.9', '1.2', true],
	['1.0.0', '1', true],
	['2.0.0', '1', false],
	['5.0.0', '', true],
	['5.0.0', 'X', true],
	// rule 6: tilde
	['1.2.9', '~1.2.3', true],
	['1.2.2', '~1.2.3', false],
	['1.3.0', '~1.2.3', false],
	['1.9.0', '~1', true],
	['2.0.0', '~1', false],
	// rule 7: caret
	['1.9.9', '^1.2.3', true],
	['1.2.2', '^1.2.3', false],
	['0.2.9', '^0.2.3', true],
	['0.3.0', '^0.2.3', false],
	['0.0.3', '^0.0.3', true],
	['0.0.4', '^0.0.3', false],
	['0.2.0', '^0.2', true],
	['1.5.0', '^1.2', true],
	// rule 8: hyphen ranges
	['2.3.4', '1.2.3 - 2.3.4', true],
	['2.3.5', '1.2.3 - 2.3.4', false],
	['1.2.0', '1.2 - 2.3.4', true],
	['2.3.9', '1.2.3 - 2.3', true],
	['2.4.0', '1.2.3 - 2.3', false],
	['2.9.9', '1.2.3 - 2', true],
	['3.0.0', '1.2.3 - 2', false],
	// rule 2: precedence
	['1.0.0-beta.11', '>1.0.0-beta.2', true],
	['1.0.0-alpha.beta', '>1.0.0-alpha.1', true],
	['1.0.0-alpha', '<1.0.0-alpha.1', true],
	['1.0.0-rc.1', '>1.0.0-beta', true],
	// rule 9: prereleases
	['1.2.4-beta', '^1.2.3', false],
	['1.0.0-beta', '*', false],
	['1.2.3-beta.2', '>=1.2.3-beta.1', true],
	['1.2.3-rc.1', '<1.2.3', false],
	['1.2.3-rc.1', '>=1.2.3-alpha <1.2.3', true],
	['2.0.0-alpha', '1.x', false],
	['1.2.3-beta.4', '^1.2.3-beta.2', true],
	['1.2.4-beta.1', '^1.2.3-beta.2', false],
];
for (const [version, range, want] of CASES) test(`${version} ${want ? 'satisfies' : 'does not satisfy'} "${range}"`, () => assert.equal(satisfies(version, range), want));
