You are the judge in a gauntlet loop. You did not build any of this, and you don't know who did. Judge only what is in front of you: the screenshots, the check results and the code, never claims.

Overall goal: Implement slugify(text, { maxLength } = {}) in src/slug.mjs. Rules:
1. Apostrophes (' and ’) are removed, not turned into separators: "Don't stop" becomes "dont-stop".
2. These letters are transliterated: ß→ss, æ/Æ→ae, œ/Œ→oe, ø/Ø→o, ł/Ł→l, đ/Đ→d, ð/Ð→d, þ/Þ→th.
3. Other accented letters are folded to ASCII by Unicode decomposition (NFKD) and dropping combining marks: "Café" becomes "cafe".
4. The result is lowercase.
5. Every run of characters that are not a-z or 0-9 becomes a single hyphen, and there are no leading or trailing hyphens. Input with no letters or digits gives "".
6. maxLength (a positive integer, optional): if the slug is longer, shorten it to at most maxLength characters by dropping whole words from the end. If even the first word is longer than maxLength, cut that word to maxLength characters. The result never ends with a hyphen.
Add tests in test/ for these rules. Use only Node built-ins.
Part: Implement slugify with transliteration, folding and maxLength, plus tests. Replace the stub in src/slug.mjs with a working `export function slugify(text, { maxLength } = {})` using only Node built-ins (no dependencies added to package.json), and add tests to test/slug.test.mjs using node:test and node:assert/strict (run by the existing `npm test` script, `node --test test/*.test.mjs`).

Required behaviour:
1. Apostrophes ' (U+0027) and ’ (U+2019) are deleted, not treated as separators: "Don't stop" -> "dont-stop", "Don’t stop" -> "dont-stop".
2. Explicit transliteration, both cases: ß->ss, æ/Æ->ae, œ/Œ->oe, ø/Ø->o, ł/Ł->l, đ/Đ->d, ð/Ð->d, þ/Þ->th. These do not decompose under NFKD, so they need an explicit map applied before non-alphanumerics are replaced.
3. Other accented letters are folded by NFKD normalisation and removal of combining marks (\p{M} / U+0300–U+036F): "Café" -> "cafe"; also works for input that is already decomposed (e + U+0301) and for compatibility forms such as the ligature "ﬁ" -> "fi".
4. Output is lowercase.
5. Every run of characters outside a-z0-9 becomes exactly one hyphen; no leading or trailing hyphens; input with no letters or digits ("", "   ", "!!!", "'", "---") returns "". Characters that do not fold to ASCII (e.g. CJK, emoji) act as separators.
6. maxLength (optional positive integer): if the slug is longer than maxLength, drop whole hyphen-separated words from the end until length <= maxLength; if the first word alone is longer than maxLength, cut that word to exactly maxLength characters. Result never ends with a hyphen and never exceeds maxLength. Truncation is applied to the final slug (after all the steps above), so length is counted in output characters (e.g. "straße" counts as 7: "strasse"). When maxLength is omitted/undefined the slug is returned whole. Slug exactly equal to maxLength is returned unchanged.

Tests must cover each numbered rule with exact-equality assertions on concrete inputs, including at minimum: both apostrophe kinds; every one of the 14 transliterated characters (each of ß æ Æ œ Œ ø Ø ł Ł đ Đ ð Ð þ Þ); precomposed and decomposed accents; uppercase input; mixed punctuation/whitespace runs collapsing to one hyphen; leading/trailing separators; empty and symbol-only input; digits preserved; maxLength cases — no truncation needed, length exactly equal, cut landing exactly on a word boundary (e.g. slugify("hello world foo", {maxLength: 11}) === "hello-world"), cut landing just after a hyphen (maxLength 6 -> "hello", not "hello-"), cut mid-word dropping the whole word (maxLength 8 -> "hello"), first word longer than maxLength (slugify("hello world", {maxLength: 3}) === "hel"), maxLength 1, and a combined case mixing transliteration with maxLength.
Done when: All of the following are visible from the `npm test --silent` output and the diff:
- The check output shows the node:test run with every test passing, 0 failures, and a non-zero number of tests (not 0 tests / not all skipped or todo).
- The diff changes src/slug.mjs so the stub `throw new Error('not implemented')` is gone, and the code reads correctly for each rule: removes both ' and ’ before separator replacement; has an explicit map covering all of ß, æ/Æ, œ/Œ, ø/Ø, ł/Ł, đ/Đ, ð/Ð, þ/Þ with the specified outputs; calls normalize('NFKD') and strips combining marks; lowercases; replaces runs of non-[a-z0-9] with a single hyphen and trims leading/trailing hyphens; maxLength logic drops whole trailing words, hard-cuts the first word only when it alone exceeds maxLength, and cannot return a trailing hyphen or a string longer than maxLength.
- The diff adds tests in test/ containing exact-equality assertions (not just type/truthiness checks) for every numbered rule: both apostrophe characters; each of the 14 transliterated characters; an accent-folding case including "Café" -> "cafe"; lowercase; separator collapsing, leading/trailing trimming and "" for symbol-only/empty input; and maxLength cases for no-truncation, exact-length, word-boundary drop, cut-just-after-hyphen (no trailing hyphen), and first-word-longer-than-maxLength hard cut.
- Expected values in the tests agree with the rules as written (a judge reading each assertion finds no expected value that contradicts a rule).
- No dependencies are added to package.json and only Node built-ins are imported.
Round: 1
Reference bar:
There is no reference implementation to compare with: the bar is the numbered rules in the goal. A demanding reviewer accepts an attempt only if every rule holds.

### Candidate A
Check: PASSED
Check output (tail):
```
✔ basic (3.118375ms)
✔ accents (0.844292ms)
✔ removes straight and curly apostrophes (0.077584ms)
✔ explicitly transliterates each letter in both cases (0.108042ms)
✔ lowercases uppercase input and preserves digits (0.063709ms)
✔ collapses punctuation and whitespace and trims separators (0.0815ms)
✔ returns an empty slug for empty or symbol-only input (0.288917ms)
✔ returns the whole slug when maxLength is omitted or undefined (0.217917ms)
✔ returns unchanged slugs below or exactly at maxLength (0.097ms)
✔ drops whole trailing words at a word boundary (0.095ms)
✔ drops a trailing hyphen when the limit falls just after it (0.056458ms)
✔ drops a whole word when the limit falls inside it (0.122833ms)
✔ cuts the first word only when it exceeds maxLength (0.182166ms)
✔ applies maxLength after transliteration and accent folding (0.046083ms)
ℹ tests 14
ℹ suites 0
ℹ pass 14
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 102.585625

```
Diff:
```
src/slug.mjs       | 28 +++++++++++++++++++-
 test/slug.test.mjs | 76 ++++++++++++++++++++++++++++++++++++++++++++++++++++++
 2 files changed, 103 insertions(+), 1 deletion(-)
```
```diff
diff --git a/src/slug.mjs b/src/slug.mjs
index 9432591..5aae432 100644
--- a/src/slug.mjs
+++ b/src/slug.mjs
@@ -1,4 +1,30 @@
+const transliterations = {
+	ß: 'ss', ẞ: 'ss',
+	æ: 'ae', Æ: 'ae',
+	œ: 'oe', Œ: 'oe',
+	ø: 'o', Ø: 'o',
+	ł: 'l', Ł: 'l',
+	đ: 'd', Đ: 'd',
+	ð: 'd', Ð: 'd',
+	þ: 'th', Þ: 'th',
+};
+
 /** Turn text into a URL slug. */
 export function slugify(text, { maxLength } = {}) {
-	throw new Error('not implemented');
+	const slug = text
+		.replace(/['’]/g, '')
+		.replace(/[ßẞæÆœŒøØłŁđĐðÐþÞ]/g, letter => transliterations[letter])
+		.normalize('NFKD')
+		.replace(/\p{M}/gu, '')
+		.toLowerCase()
+		.replace(/[^a-z0-9]+/g, '-')
+		.replace(/^-+|-+$/g, '');
+
+	if (Number.isInteger(maxLength) && maxLength > 0 && slug.length > maxLength) {
+		// Keep the longest whole-word prefix; cut only if the first word cannot fit.
+		const boundary = slug.lastIndexOf('-', maxLength);
+		return slug.slice(0, boundary === -1 ? maxLength : boundary);
+	}
+
+	return slug;
 }
diff --git a/test/slug.test.mjs b/test/slug.test.mjs
index 41e30ef..e12e646 100644
--- a/test/slug.test.mjs
+++ b/test/slug.test.mjs
@@ -7,5 +7,81 @@ test('basic', () => {
 });
 
 test('accents', () => {
+	assert.equal(slugify('Café'), 'cafe');
 	assert.equal(slugify('Café au Lait'), 'cafe-au-lait');
+	assert.equal(slugify('Cafe\u0301'), 'cafe');
+	assert.equal(slugify('ﬁne'), 'fine');
+	assert.equal(slugify('a\u1ab0b'), 'ab');
+});
+
+test('removes straight and curly apostrophes', () => {
+	assert.equal(slugify("Don't stop"), 'dont-stop');
+	assert.equal(slugify('Don’t stop'), 'dont-stop');
+});
+
+test('explicitly transliterates each letter in both cases', () => {
+	const cases = [
+		['ß', 'ss'], ['ẞ', 'ss'],
+		['æ', 'ae'], ['Æ', 'ae'],
+		['œ', 'oe'], ['Œ', 'oe'],
+		['ø', 'o'], ['Ø', 'o'],
+		['ł', 'l'], ['Ł', 'l'],
+		['đ', 'd'], ['Đ', 'd'],
+		['ð', 'd'], ['Ð', 'd'],
+		['þ', 'th'], ['Þ', 'th'],
+	];
+	for (const [input, expected] of cases) {
+		assert.equal(slugify(input), expected, input);
+	}
+});
+
+test('lowercases uppercase input and preserves digits', () => {
+	assert.equal(slugify('HELLO WORLD 123'), 'hello-world-123');
+	assert.equal(slugify('0123456789'), '0123456789');
+});
+
+test('collapses punctuation and whitespace and trims separators', () => {
+	assert.equal(slugify(' -- Hello, \t\n... WORLD!!! -- '), 'hello-world');
+	assert.equal(slugify('hello世界🌍world'), 'hello-world');
+});
+
+test('returns an empty slug for empty or symbol-only input', () => {
+	for (const input of ['', '   ', '!!!', "'", '’', '---', '世界🌍']) {
+		assert.equal(slugify(input), '', JSON.stringify(input));
+	}
+});
+
+test('returns the whole slug when maxLength is omitted or undefined', () => {
+	assert.equal(slugify('Hello world foo'), 'hello-world-foo');
+	assert.equal(slugify('Hello world foo', { maxLength: undefined }), 'hello-world-foo');
+});
+
+test('returns unchanged slugs below or exactly at maxLength', () => {
+	assert.equal(slugify('hello world', { maxLength: 20 }), 'hello-world');
+	assert.equal(slugify('hello world', { maxLength: 11 }), 'hello-world');
+});
+
+test('drops whole trailing words at a word boundary', () => {
+	assert.equal(slugify('hello world foo', { maxLength: 11 }), 'hello-world');
+});
+
+test('drops a trailing hyphen when the limit falls just after it', () => {
+	assert.equal(slugify('hello world foo', { maxLength: 6 }), 'hello');
+});
+
+test('drops a whole word when the limit falls inside it', () => {
+	assert.equal(slugify('hello world foo', { maxLength: 8 }), 'hello');
+});
+
+test('cuts the first word only when it exceeds maxLength', () => {
+	assert.equal(slugify('hello world', { maxLength: 3 }), 'hel');
+	assert.equal(slugify('hello world', { maxLength: 1 }), 'h');
+	assert.equal(slugify('a world', { maxLength: 1 }), 'a');
+	assert.equal(slugify('!!!', { maxLength: 1 }), '');
+});
+
+test('applies maxLength after transliteration and accent folding', () => {
+	assert.equal(slugify('straße Café', { maxLength: 7 }), 'strasse');
+	assert.equal(slugify('straße Café', { maxLength: 6 }), 'strass');
+	assert.equal(slugify('Æther Café', { maxLength: 5 }), 'aethe');
 });

```

### Candidate B
Check: PASSED
Check output (tail):
```
✔ basic (0.6015ms)
✔ accents (0.278625ms)
✔ rule 1: apostrophes are removed, not turned into separators (0.066708ms)
✔ rule 2: each special letter is transliterated (0.16775ms)
✔ rule 2: transliteration inside words (0.074459ms)
✔ rule 2: special letters carrying an accent are still transliterated (0.040833ms)
✔ rule 3: other accented letters are folded to ASCII (0.04725ms)
✔ rule 3: compatibility forms are folded (NFKD) (0.043ms)
✔ rule 4: the result is lowercase (0.049166ms)
✔ rule 5: runs of non-alphanumerics become a single hyphen (0.079792ms)
✔ rule 5: characters that do not fold to ASCII act as separators (0.058417ms)
✔ rule 5: no leading or trailing hyphens (0.042667ms)
✔ rule 5: input without letters or digits gives "" (0.043792ms)
✔ rule 5: digits are preserved (0.471667ms)
✔ rule 6: without maxLength the slug is returned whole (0.105584ms)
✔ rule 6: no truncation when the slug fits (0.063459ms)
✔ rule 6: slug exactly maxLength long is unchanged (0.026ms)
✔ rule 6: cut landing exactly on a word boundary (0.03475ms)
✔ rule 6: cut landing just after a hyphen leaves no trailing hyphen (0.023625ms)
✔ rule 6: cut mid-word drops the whole word (0.043167ms)
✔ rule 6: first word longer than maxLength is cut to maxLength (0.025917ms)
✔ rule 6: maxLength 1 (0.022709ms)
✔ rule 6: length is measured on the final slug (0.042375ms)
✔ rule 6: result never exceeds maxLength or ends with a hyphen (0.236292ms)
✔ rule 6: maxLength must be a positive integer (0.171375ms)
ℹ tests 25
ℹ suites 0
ℹ pass 25
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 67.287875

```
Diff:
```
src/slug.mjs       |  66 +++++++++++++++-
 test/slug.test.mjs | 220 +++++++++++++++++++++++++++++++++++++++++++++++++++++
 2 files changed, 285 insertions(+), 1 deletion(-)
```
```diff
diff --git a/src/slug.mjs b/src/slug.mjs
index 9432591..18858c5 100644
--- a/src/slug.mjs
+++ b/src/slug.mjs
@@ -1,4 +1,68 @@
+/**
+ * Letters that have no Unicode decomposition, so NFKD cannot fold them to
+ * ASCII. They are replaced explicitly.
+ */
+const TRANSLITERATIONS = {
+	'ß': 'ss',
+	'æ': 'ae',
+	'Æ': 'ae',
+	'œ': 'oe',
+	'Œ': 'oe',
+	'ø': 'o',
+	'Ø': 'o',
+	'ł': 'l',
+	'Ł': 'l',
+	'đ': 'd',
+	'Đ': 'd',
+	'ð': 'd',
+	'Ð': 'd',
+	'þ': 'th',
+	'Þ': 'th',
+};
+
+const APOSTROPHES = /['’]/g;
+const COMBINING_MARKS = /\p{M}/gu;
+const TRANSLITERABLE = new RegExp(`[${Object.keys(TRANSLITERATIONS).join('')}]`, 'g');
+const SEPARATORS = /[^a-z0-9]+/g;
+const EDGE_HYPHENS = /^-+|-+$/g;
+
 /** Turn text into a URL slug. */
 export function slugify(text, { maxLength } = {}) {
-	throw new Error('not implemented');
+	if (maxLength !== undefined && !(Number.isInteger(maxLength) && maxLength > 0)) {
+		throw new RangeError(`maxLength must be a positive integer, got ${String(maxLength)}`);
+	}
+
+	const slug = String(text)
+		// Apostrophes are deleted, so "Don't" becomes "dont", not "don-t".
+		.replace(APOSTROPHES, '')
+		// Split accented letters into base letter + combining marks (and expand
+		// compatibility forms such as "ﬁ"), then drop the marks.
+		.normalize('NFKD')
+		.replace(COMBINING_MARKS, '')
+		// Applied after stripping marks so accented forms such as "ǿ" (ø + acute)
+		// are also caught.
+		.replace(TRANSLITERABLE, (letter) => TRANSLITERATIONS[letter])
+		.toLowerCase()
+		.replace(SEPARATORS, '-')
+		.replace(EDGE_HYPHENS, '');
+
+	return maxLength === undefined ? slug : truncate(slug, maxLength);
+}
+
+/**
+ * Shorten a slug to at most maxLength characters by dropping whole words from
+ * the end. If the first word alone is too long, it is cut to maxLength.
+ */
+function truncate(slug, maxLength) {
+	if (slug.length <= maxLength) return slug;
+
+	const [first, ...rest] = slug.split('-');
+	if (first.length > maxLength) return first.slice(0, maxLength);
+
+	let result = first;
+	for (const word of rest) {
+		if (result.length + 1 + word.length > maxLength) break;
+		result += `-${word}`;
+	}
+	return result;
 }
diff --git a/test/slug.test.mjs b/test/slug.test.mjs
index 41e30ef..4a22821 100644
--- a/test/slug.test.mjs
+++ b/test/slug.test.mjs
@@ -9,3 +9,223 @@ test('basic', () => {
 test('accents', () => {
 	assert.equal(slugify('Café au Lait'), 'cafe-au-lait');
 });
+
+test('rule 1: apostrophes are removed, not turned into separators', () => {
+	assert.equal(slugify("Don't stop"), 'dont-stop');
+	assert.equal(slugify('Don’t stop'), 'dont-stop');
+	assert.equal(slugify("rock 'n' roll"), 'rock-n-roll');
+	assert.equal(slugify('it’s Sam’s'), 'its-sams');
+	assert.equal(slugify("'quoted'"), 'quoted');
+	assert.equal(slugify('l’été'), 'lete');
+	assert.equal(slugify("a ' b"), 'a-b');
+});
+
+test('rule 2: each special letter is transliterated', () => {
+	const cases = [
+		['ß', 'ss'],
+		['æ', 'ae'],
+		['Æ', 'ae'],
+		['œ', 'oe'],
+		['Œ', 'oe'],
+		['ø', 'o'],
+		['Ø', 'o'],
+		['ł', 'l'],
+		['Ł', 'l'],
+		['đ', 'd'],
+		['Đ', 'd'],
+		['ð', 'd'],
+		['Ð', 'd'],
+		['þ', 'th'],
+		['Þ', 'th'],
+	];
+	for (const [letter, expected] of cases) {
+		assert.equal(slugify(letter), expected, `${letter} -> ${expected}`);
+		assert.equal(slugify(`x${letter}x`), `x${expected}x`, `${letter} inside a word`);
+	}
+});
+
+test('rule 2: transliteration inside words', () => {
+	assert.equal(slugify('Straße'), 'strasse');
+	assert.equal(slugify('Großstraße'), 'grossstrasse');
+	assert.equal(slugify('Encyclopædia'), 'encyclopaedia');
+	assert.equal(slugify('Ærøskøbing'), 'aeroskobing');
+	assert.equal(slugify('Œuvre complète'), 'oeuvre-complete');
+	assert.equal(slugify('Smørrebrød'), 'smorrebrod');
+	assert.equal(slugify('Łódź'), 'lodz');
+	assert.equal(slugify('Đorđe'), 'dorde');
+	assert.equal(slugify('Ðe'), 'de');
+	assert.equal(slugify('Þór'), 'thor');
+	assert.equal(slugify('þorn'), 'thorn');
+});
+
+test('rule 2: special letters carrying an accent are still transliterated', () => {
+	assert.equal(slugify('ǿ'), 'o'); // ø + acute
+	assert.equal(slugify('Ǿ'), 'o');
+	assert.equal(slugify('ǽ'), 'ae'); // æ + acute
+	assert.equal(slugify('Ǣ'), 'ae'); // Æ + macron
+});
+
+test('rule 3: other accented letters are folded to ASCII', () => {
+	assert.equal(slugify('Café'), 'cafe');
+	assert.equal(slugify('Café'), 'cafe'); // already decomposed
+	assert.equal(slugify('Crème brûlée'), 'creme-brulee');
+	assert.equal(slugify('naïve façade'), 'naive-facade');
+	assert.equal(slugify('Ångström'), 'angstrom');
+	assert.equal(slugify('São Paulo'), 'sao-paulo');
+	assert.equal(slugify('Señor Müller'), 'senor-muller');
+	assert.equal(slugify('İstanbul'), 'istanbul');
+});
+
+test('rule 3: compatibility forms are folded (NFKD)', () => {
+	assert.equal(slugify('ﬁnancial'), 'financial'); // U+FB01 ligature
+	assert.equal(slugify('ＡＢＣ　１２３'), 'abc-123'); // full-width letters, digits and space
+	assert.equal(slugify('x²'), 'x2');
+});
+
+test('rule 4: the result is lowercase', () => {
+	assert.equal(slugify('HELLO WORLD'), 'hello-world');
+	assert.equal(slugify('MiXeD CaSe'), 'mixed-case');
+	assert.equal(slugify('CAFÉ'), 'cafe');
+	assert.equal(slugify('ÀÉÎÕÜ'), 'aeiou');
+	assert.equal(slugify('ÆØÅ'), 'aeoa');
+});
+
+test('rule 5: runs of non-alphanumerics become a single hyphen', () => {
+	assert.equal(slugify('hello   world'), 'hello-world');
+	assert.equal(slugify('hello, world!'), 'hello-world');
+	assert.equal(slugify('a -- b __ c'), 'a-b-c');
+	assert.equal(slugify('a\t\n\r b'), 'a-b');
+	assert.equal(slugify('foo...bar///baz'), 'foo-bar-baz');
+	assert.equal(slugify('snake_case_name'), 'snake-case-name');
+	assert.equal(slugify('a & b @ c'), 'a-b-c');
+});
+
+test('rule 5: characters that do not fold to ASCII act as separators', () => {
+	assert.equal(slugify('hello 東京 world'), 'hello-world');
+	assert.equal(slugify('I ❤️ JS'), 'i-js');
+	assert.equal(slugify('one😀two'), 'one-two');
+});
+
+test('rule 5: no leading or trailing hyphens', () => {
+	assert.equal(slugify('  --hello--  '), 'hello');
+	assert.equal(slugify('!!!hello!!!'), 'hello');
+	assert.equal(slugify('-a-'), 'a');
+	assert.equal(slugify('(hello world)'), 'hello-world');
+	assert.equal(slugify('東京 tower'), 'tower');
+});
+
+test('rule 5: input without letters or digits gives ""', () => {
+	assert.equal(slugify(''), '');
+	assert.equal(slugify('   '), '');
+	assert.equal(slugify('!!!'), '');
+	assert.equal(slugify('---'), '');
+	assert.equal(slugify("'"), '');
+	assert.equal(slugify('’’'), '');
+	assert.equal(slugify('😀 🎉'), '');
+	assert.equal(slugify('東京'), '');
+});
+
+test('rule 5: digits are preserved', () => {
+	assert.equal(slugify('123'), '123');
+	assert.equal(slugify('Top 10 tips for 2024'), 'top-10-tips-for-2024');
+	assert.equal(slugify('v1.2.3'), 'v1-2-3');
+	assert.equal(slugify('0'), '0');
+});
+
+test('rule 6: without maxLength the slug is returned whole', () => {
+	const long = 'the quick brown fox jumps over the lazy dog '.repeat(5);
+	const expected = 'the-quick-brown-fox-jumps-over-the-lazy-dog-'.repeat(5).slice(0, -1);
+	assert.equal(slugify(long), expected);
+	assert.equal(slugify(long, {}), expected);
+	assert.equal(slugify(long, { maxLength: undefined }), expected);
+});
+
+test('rule 6: no truncation when the slug fits', () => {
+	assert.equal(slugify('hello world', { maxLength: 50 }), 'hello-world');
+	assert.equal(slugify('hello world', { maxLength: 12 }), 'hello-world');
+});
+
+test('rule 6: slug exactly maxLength long is unchanged', () => {
+	assert.equal(slugify('hello world', { maxLength: 11 }), 'hello-world');
+	assert.equal(slugify('hello', { maxLength: 5 }), 'hello');
+});
+
+test('rule 6: cut landing exactly on a word boundary', () => {
+	assert.equal(slugify('hello world foo', { maxLength: 11 }), 'hello-world');
+	assert.equal(slugify('hello world', { maxLength: 5 }), 'hello');
+});
+
+test('rule 6: cut landing just after a hyphen leaves no trailing hyphen', () => {
+	assert.equal(slugify('hello world', { maxLength: 6 }), 'hello');
+	assert.equal(slugify('hello world foo', { maxLength: 12 }), 'hello-world');
+});
+
+test('rule 6: cut mid-word drops the whole word', () => {
+	assert.equal(slugify('hello world', { maxLength: 8 }), 'hello');
+	assert.equal(slugify('hello world', { maxLength: 10 }), 'hello');
+	assert.equal(slugify('hello world foo', { maxLength: 14 }), 'hello-world');
+	assert.equal(slugify('a bb ccc dddd', { maxLength: 7 }), 'a-bb');
+});
+
+test('rule 6: first word longer than maxLength is cut to maxLength', () => {
+	assert.equal(slugify('hello world', { maxLength: 3 }), 'hel');
+	assert.equal(slugify('hello', { maxLength: 4 }), 'hell');
+	assert.equal(slugify('supercalifragilistic word', { maxLength: 5 }), 'super');
+});
+
+test('rule 6: maxLength 1', () => {
+	assert.equal(slugify('hello world', { maxLength: 1 }), 'h');
+	assert.equal(slugify('a b c', { maxLength: 1 }), 'a');
+	assert.equal(slugify('a b c', { maxLength: 2 }), 'a');
+	assert.equal(slugify('a b c', { maxLength: 3 }), 'a-b');
+});
+
+test('rule 6: length is measured on the final slug', () => {
+	// "straße" is 6 input characters but 7 slug characters ("strasse").
+	assert.equal(slugify('straße', { maxLength: 7 }), 'strasse');
+	assert.equal(slugify('straße', { maxLength: 6 }), 'strass');
+	assert.equal(slugify('Große Straße', { maxLength: 13 }), 'grosse');
+	assert.equal(slugify('Große Straße', { maxLength: 14 }), 'grosse-strasse');
+	assert.equal(slugify('Ærø Øst', { maxLength: 7 }), 'aero');
+	assert.equal(slugify('Þór Þorsteinsson', { maxLength: 3 }), 'tho');
+	assert.equal(slugify("Don't stop believin'", { maxLength: 9 }), 'dont-stop');
+	assert.equal(slugify('  hello,  world!!  ', { maxLength: 11 }), 'hello-world');
+	assert.equal(slugify('Café   Crème', { maxLength: 11 }), 'cafe-creme');
+	assert.equal(slugify('!!!', { maxLength: 5 }), '');
+});
+
+test('rule 6: result never exceeds maxLength or ends with a hyphen', () => {
+	const inputs = [
+		'hello world foo',
+		'a bb ccc dddd eeeee',
+		'Ærøskøbing Straße Œuvre Þór',
+		"Don't stop believin' 2024",
+		'x y',
+	];
+	for (const input of inputs) {
+		const full = slugify(input);
+		const firstWord = full.split('-')[0];
+		for (let maxLength = 1; maxLength <= full.length + 2; maxLength++) {
+			const result = slugify(input, { maxLength });
+			const label = `${JSON.stringify(input)} maxLength=${maxLength} -> ${JSON.stringify(result)}`;
+			assert.ok(result.length <= maxLength, label);
+			assert.ok(!result.endsWith('-'), label);
+			if (full.length <= maxLength) {
+				assert.equal(result, full, label);
+			} else if (firstWord.length > maxLength) {
+				assert.equal(result, firstWord.slice(0, maxLength), label);
+			} else {
+				// A prefix of whole words, and the next word would not have fitted.
+				assert.ok(full.startsWith(`${result}-`), label);
+				const next = full.indexOf('-', result.length + 1);
+				assert.ok((next === -1 ? full.length : next) > maxLength, label);
+			}
+		}
+	}
+});
+
+test('rule 6: maxLength must be a positive integer', () => {
+	for (const maxLength of [0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, '5', null]) {
+		assert.throws(() => slugify('hello world', { maxLength }), RangeError, String(maxLength));
+	}
+});

```

Decide:
- winner: the better candidate's label, or "" if neither is acceptable. A candidate whose check FAILED cannot win.
- beatsBar: true only if a demanding reviewer, shown the winner next to the reference for this part, would accept it as at least as good. Be strict; "close" is false.
- biggestGap: the single most important gap between the winner (or the best attempt) and the bar, written as an instruction a builder can act on.
- candidates: a 1–10 score and a one-line reason for each.

Answer with JSON only, matching: {"winner":"","beatsBar":false,"biggestGap":"","candidates":[{"label":"","score":0,"reason":""}]}