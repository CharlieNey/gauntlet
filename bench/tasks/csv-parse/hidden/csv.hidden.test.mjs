// Hidden tests: the builders and the judge never see these. One test per case.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseCsv } from '../src/csv.mjs';

const CASES = [
	['rule 1: commas', 'a,b,c', [['a', 'b', 'c']]],
	['rule 2: LF', 'a\nb', [['a'], ['b']]],
	['rule 2: CRLF', 'a,b\r\nc,d', [['a', 'b'], ['c', 'd']]],
	['rule 2: lone CR is data', 'a\rb,c', [['a\rb', 'c']]],
	['rule 3: trailing LF', 'a,b\n', [['a', 'b']]],
	['rule 3: trailing CRLF', 'a\r\n', [['a']]],
	['rule 3: empty input', '', []],
	['rule 4: empty line in the middle', 'a\n\nb', [['a'], [''], ['b']]],
	['trailing comma is an empty field', 'a,\nb', [['a', ''], ['b']]],
	['rule 5: doubled quote', '"say ""hi"""', [['say "hi"']]],
	['rule 5: line break inside quotes', '"a\nb",c\nd', [['a\nb', 'c'], ['d']]],
	['rule 5: CRLF inside quotes', '"a\r\nb"', [['a\r\nb']]],
	['rule 5: empty quoted field', '"",x', [['', 'x']]],
	['rule 8: quote inside an unquoted field', 'a"b,c', [['a"b', 'c']]],
	['rule 9: whitespace kept', ' a , b ', [[' a ', ' b ']]],
	['rule 9: space before a quote makes it unquoted', ' "a",b', [[' "a"', 'b']]],
	['rule 10: ragged records', 'a,b,c\nd\ne,f', [['a', 'b', 'c'], ['d'], ['e', 'f']]],
];
for (const [name, input, want] of CASES) test(name, () => assert.deepEqual(parseCsv(input), want));

test('rule 6: junk after a closing quote, line 1', () => assert.throws(() => parseCsv('a,"b"x'), /line 1\b/));
test('rule 6: junk after a closing quote, line 3', () => assert.throws(() => parseCsv('x\ny\n"z"z'), /line 3\b/));
test('rule 6: line counts LFs inside quotes', () => assert.throws(() => parseCsv('"a\nb"c'), /line 2\b/));
test('rule 7: unterminated', () => assert.throws(() => parseCsv('a,"bc'), /unterminated/));
test('rule 7: unterminated after a doubled quote', () => assert.throws(() => parseCsv('"a""'), /unterminated/));
