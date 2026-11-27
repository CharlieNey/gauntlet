// Hidden tests: the builders and the judge never see these. One test per case.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { wrap } from '../src/wrap.mjs';

const FAMILY = '\u{1F468}‍\u{1F469}‍\u{1F467}'; // one cluster, 2 columns
const THUMBS = '\u{1F44D}\u{1F3FD}'; // thumbs up with a skin tone: one cluster, 2 columns
const E_ACUTE = 'é'; // e and a combining acute: one cluster, 1 column
const FR = '\u{1F1EB}\u{1F1F7}'; // a flag: one cluster, 2 columns
const DE = '\u{1F1E9}\u{1F1EA}';
const SCRIPT_A = '\u{1D49C}'; // outside the wide ranges: 1 column, though it is 2 UTF-16 units

const CASES = [
	['rule 4: greedy', 'the quick brown fox jumps', 10, ['the quick', 'brown fox', 'jumps']],
	['rule 4: an exact fit', 'aaaa bbbbb', 10, ['aaaa bbbbb']],
	['rule 3: runs of spaces collapse, ends trimmed', '  a   b  ', 10, ['a b']],
	['rule 2: empty text', '', 10, ['']],
	['rule 2: LF', 'a\nb', 10, ['a', 'b']],
	['rule 2: CRLF', 'a\r\nb', 10, ['a', 'b']],
	['rule 2: an empty line is kept', 'a\n\nb', 10, ['a', '', 'b']],
	['rule 2: a trailing newline', 'a\n', 10, ['a', '']],
	['rule 2: a line of spaces is empty', 'a\n   \nb', 10, ['a', '', 'b']],
	['rule 5: cut a long word', 'abcdefghij', 4, ['abcd', 'efgh', 'ij']],
	['rule 5: the last piece stays open', 'abcdefghij k', 4, ['abcd', 'efgh', 'ij k']],
	['rule 5: a long word starts a new line', 'xy abcdefgh', 4, ['xy', 'abcd', 'efgh']],
	['rule 1: CJK is 2 columns', '日本語のテキスト', 5, ['日本', '語の', 'テキ', 'スト']],
	['rule 1: CJK words', '日本 語', 4, ['日本', '語']],
	['rule 1: Hangul', '한국어 텍스트', 6, ['한국어', '텍스트']],
	['rule 1: half-width katakana is 1 column', 'ｶﾀｶﾅ', 4, ['ｶﾀｶﾅ']],
	['rule 1: full-width Latin is 2 columns', 'ＡＢＣ', 4, ['ＡＢ', 'Ｃ']],
	['rule 1: an emoji ZWJ sequence is one 2-column cluster', `${FAMILY} hi`, 5, [`${FAMILY} hi`]],
	['rule 5: never cut inside an emoji sequence', FAMILY.repeat(3), 5, [FAMILY.repeat(2), FAMILY]],
	['rule 1: a skin-tone emoji is one cluster', `${THUMBS}${THUMBS} ok`, 4, [`${THUMBS}${THUMBS}`, 'ok']],
	['rule 1: a combining mark joins its letter', `caf${E_ACUTE} au`, 7, [`caf${E_ACUTE} au`]],
	['rule 5: never cut between a letter and its mark', E_ACUTE.repeat(3), 2, [E_ACUTE.repeat(2), E_ACUTE]],
	['rule 1: flags are 2 columns', `${FR}${DE}`, 3, [FR, DE]],
	['rule 1: an astral character outside the ranges is 1 column', SCRIPT_A.repeat(3), 2, [SCRIPT_A.repeat(2), SCRIPT_A]],
	['rule 5: a cluster wider than the width gets its own line', '日本', 1, ['日', '本']],
	['rule 3: a tab is part of a word', 'a\tb c', 3, ['a\tb', 'c']],
	['rule 3: a no-break space is part of a word', 'a b c', 3, ['a b', 'c']],
];
for (const [name, text, width, want] of CASES) test(name, () => assert.deepEqual(wrap(text, width), want));

for (const bad of [0, -1, 1.5, Number.NaN, '4']) {
	test(`rule 6: width ${String(bad)} throws RangeError`, () => assert.throws(() => wrap('a b', bad), RangeError));
}
