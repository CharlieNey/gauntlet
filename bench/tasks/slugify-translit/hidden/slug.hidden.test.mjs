// Hidden tests: the builders and the judge never see these. One test per case.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { slugify } from '../src/slug.mjs';

const CASES = [
	['rule 1: straight apostrophe', "Don't Stop", {}, 'dont-stop'],
	['rule 1: curly apostrophe', 'Rock ’n’ Roll', {}, 'rock-n-roll'],
	['rule 2: sharp s', 'Straße', {}, 'strasse'],
	['rule 2: ae and oe', 'Æsir œuvre', {}, 'aesir-oeuvre'],
	['rule 2: o-slash', 'Øre and smørrebrød', {}, 'ore-and-smorrebrod'],
	['rule 2: l-stroke', 'Łódź', {}, 'lodz'],
	['rule 2: d-stroke and eth', 'Đakovo Ðiða', {}, 'dakovo-dida'],
	['rule 2: thorn', 'Þór', {}, 'thor'],
	['rule 3: decomposition', 'Crème Brûlée à la Señora', {}, 'creme-brulee-a-la-senora'],
	['rule 3: compatibility forms', 'ﬁnal Ⅻ', {}, 'final-xii'],
	['rule 4: lowercase', 'ÜBER CAPS', {}, 'uber-caps'],
	['rule 5: runs of separators', 'a  --  b___c...d', {}, 'a-b-c-d'],
	['rule 5: trim', '  --hello--  ', {}, 'hello'],
	['rule 5: digits kept', 'Top 10 of 2026', {}, 'top-10-of-2026'],
	['rule 5: empty', '', {}, ''],
	['rule 5: no letters', '!!! ??? ’', {}, ''],
	['rule 5: non-Latin letters drop out', 'Hello 世界 мир', {}, 'hello'],
	['rule 6: under the limit', 'short title', { maxLength: 50 }, 'short-title'],
	['rule 6: drop whole words', 'the quick brown fox', { maxLength: 12 }, 'the-quick'],
	['rule 6: exact fit keeps the word', 'the quick brown fox', { maxLength: 15 }, 'the-quick-brown'],
	['rule 6: limit lands on a hyphen', 'the quick brown fox', { maxLength: 10 }, 'the-quick'],
	['rule 6: first word too long', 'supercalifragilistic word', { maxLength: 5 }, 'super'],
	['rule 6: length counts after transliteration', 'Straße Nord', { maxLength: 7 }, 'strasse'],
];
for (const [name, input, opts, want] of CASES) test(name, () => assert.equal(slugify(input, opts), want));
