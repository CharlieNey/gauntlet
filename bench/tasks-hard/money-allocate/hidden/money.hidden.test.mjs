// Hidden tests: the builders and the judge never see these. One test per case.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { allocate } from '../src/money.mjs';

const CASES = [
	['rule 5: three ways', '100.00', [1, 1, 1], 'USD', ['33.34', '33.33', '33.33']],
	['rule 5: more shares than cents', '0.05', [1, 1, 1, 1, 1, 1], 'USD', ['0.01', '0.01', '0.01', '0.01', '0.01', '0.00']],
	['rule 5: the largest remainder, not the first share', '1000', [1, 2], 'JPY', ['333', '667']],
	['rule 5: a tie goes to the earlier share', '0.02', [1, 1, 1], 'USD', ['0.01', '0.01', '0.00']],
	['rule 5: an exact tie hidden by floating point (0.1 : 0.7)', '1.00', [0.1, 0.7], 'USD', ['0.13', '0.87']],
	['rule 5: an exact tie hidden by floating point (0.3 : 0.1)', '0.02', [0.3, 0.1], 'USD', ['0.02', '0.00']],
	['rule 5: an exact tie hidden by floating point (three weights)', '1.00', [0.1, 0.1, 1.3], 'USD', ['0.07', '0.07', '0.86']],
	['rule 5: a zero weight gets nothing', '1.00', [0, 1, 1], 'USD', ['0.00', '0.50', '0.50']],
	['rule 5: a negative amount', '-100.00', [1, 1, 1], 'USD', ['-33.34', '-33.33', '-33.33']],
	['rule 4: no negative zero', '-0.01', [1, 1], 'USD', ['-0.01', '0.00']],
	['rule 4: three minor digits', '1.000', [1, 1, 1], 'BHD', ['0.334', '0.333', '0.333']],
	['rule 4: no minor digits', '7', [1, 1], 'KRW', ['4', '3']],
	['rule 4: a whole amount gets its minor digits', '5', [1], 'EUR', ['5.00']],
	['rule 2: fewer digits than the currency has', '0.5', [1, 1], 'TND', ['0.250', '0.250']],
	['rule 3: weights in exponent notation, small', '4.00', [1e-7, 3e-7], 'USD', ['1.00', '3.00']],
	['rule 3: weights in exponent notation, large', '3.00', [1e21, 2e21], 'USD', ['1.00', '2.00']],
	['rule 6: beyond 2^53 minor units', '90071992547409.93', [1, 1], 'USD', ['45035996273704.97', '45035996273704.96']],
];
for (const [name, amount, weights, currency, want] of CASES) test(name, () => assert.deepEqual(allocate(amount, weights, currency), want));

test('rule 6: shares add up exactly for a large amount', () => {
	const shares = allocate('123456789012345.67', [3, 7, 11], 'USD');
	const cents = shares.reduce((sum, s) => sum + BigInt(s.replace('.', '')), 0n);
	assert.equal(cents, 12345678901234567n);
});

const BAD = [
	['rule 1: unknown currency', '1.00', [1], 'XYZ'],
	['rule 1: lower-case currency', '1.00', [1], 'usd'],
	['rule 2: too many minor digits', '1.001', [1], 'USD'],
	['rule 2: too many minor digits, even zeros', '1.000', [1], 'USD'],
	['rule 2: no minor digits allowed', '1.5', [1], 'JPY'],
	['rule 2: not a number', 'abc', [1], 'USD'],
	['rule 2: a comma', '1,00', [1], 'USD'],
	['rule 2: a point with no digits after it', '100.', [1], 'USD'],
	['rule 2: a number, not a string', 1, [1], 'USD'],
	['rule 3: no weights', '1.00', [], 'USD'],
	['rule 3: all zero', '1.00', [0, 0], 'USD'],
	['rule 3: a negative weight', '1.00', [-1, 2], 'USD'],
	['rule 3: NaN', '1.00', [Number.NaN], 'USD'],
	['rule 3: Infinity', '1.00', [Number.POSITIVE_INFINITY], 'USD'],
];
for (const [name, amount, weights, currency] of BAD) test(`${name} throws RangeError`, () => assert.throws(() => allocate(amount, weights, currency), RangeError));
