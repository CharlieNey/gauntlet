You are the judge in a gauntlet loop. You did not build any of this, and you don't know who did. Judge only what is in front of you: the screenshots, the check results and the code, never claims.

Overall goal: Implement parseCsv(text) in src/csv.mjs. It returns the records in the text, each record an array of field strings. Rules:
1. Fields are separated by commas.
2. A record ends at a line break: LF (\n) or CRLF (\r\n). A CR on its own is ordinary data.
3. A line break at the very end of the input does not start another record. Empty input returns [].
4. An empty line between records is a record with one empty field: [''].
5. A field that starts with a double quote is quoted. It ends at the next double quote that is not doubled. Inside it, "" stands for one ", and commas and line breaks are part of the field.
6. After a closing quote, the next character must be a comma, a line break or the end of the input. Anything else throws an Error whose message contains `line N`, where N is 1 plus the number of LF characters before the offending character.
7. A quoted field that never closes throws an Error whose message contains `unterminated`.
8. A double quote inside a field that did not start with one is ordinary data: a"b stays a"b.
9. Whitespace is never trimmed.
10. Records may have different numbers of fields; keep them as they are.
Add tests in test/ for these rules. Use only Node built-ins.
Part: Implement parseCsv with rule-by-rule tests. Implement the exported parseCsv(text) in src/csv.mjs (replacing the 'not implemented' stub) as a single-pass character state machine using only Node built-ins, and add node:test + node:assert/strict tests in test/csv.test.mjs covering every numbered rule. Behaviour required: (1) commas separate fields; (2) records end at LF or CRLF, a lone CR is ordinary field data (e.g. 'a\rb' -> [['a\rb']]); (3) a single trailing line break does not add a record, '' returns [], while 'a\n\n' yields [['a'],['']]; (4) an empty line between records is ['']; (5) a field starting with " is quoted, ends at the next undoubled ", "" inside becomes one ", commas/LF/CRLF inside are kept verbatim; (6) after a closing quote only comma, LF, CRLF or end of input is allowed, otherwise throw an Error whose message contains `line N` with N = 1 + number of LF characters before the offending character (LFs inside quoted fields count); (7) an unclosed quoted field throws an Error whose message contains `unterminated`; (8) a quote in a field that did not start with one is literal (a"b stays a"b); (9) no whitespace trimming (' a ' stays, and ' "a"' is an unquoted field with literal quotes); (10) ragged records are kept as is. Also get edge cases right: trailing comma gives a final empty field ('a,' -> [['a','']]), '""' -> [['']], a quoted field at end of input without a line break, a quoted empty field followed by a line break, CRLF directly after a closing quote, a closing quote followed by a lone CR (not followed by LF) is a rule-6 error, and input of just '\n' -> [['']]. Tests must use exact deepStrictEqual on full results and assert.throws with message regexes (e.g. /line 3/, /unterminated/), with test names that cite the rule number they cover.
Done when: The `npm test --silent` output shows all tests passing with zero failures and zero skipped/todo, and the diff shows: (a) src/csv.mjs no longer throws 'not implemented' and uses no imports beyond Node built-ins; (b) test/csv.test.mjs contains at least one named, non-trivial test per rule 1-10, each asserting exact expected arrays via deepStrictEqual (not just length or truthiness), including: empty input -> [], trailing LF and trailing CRLF not adding a record, lone CR kept as data, blank line -> [''], quoted field with embedded comma, embedded LF, embedded CRLF and doubled quote, rule-6 error asserting a specific `line N` with N > 1 where at least one preceding LF is inside a quoted field, rule-6 error on line 1, an `unterminated` error, a"b literal, whitespace preserved around both unquoted and next to quoted contexts, ragged records, and trailing comma producing an empty last field; (c) reading the parser code, no rule is violated: no trim calls, no splitting on bare \r, line number computed by counting LF characters before the offending character, and errors are real Error instances. Any rule lacking a passing test, or any visible logic contradicting a rule, fails the part.
Round: 1
Reference bar:
There is no reference implementation to compare with: the bar is the numbered rules in the goal. A demanding reviewer accepts an attempt only if every rule holds.

### Candidate A
Check: PASSED
Check output (tail):
```
✔ rule 1: basic records (0.931417ms)
✔ rule 1: commas separate fields in a single record (0.082375ms)
✔ rule 1: empty fields between, before and after commas (0.064459ms)
✔ rule 1: trailing comma produces an empty last field (0.065042ms)
✔ rule 2: LF ends a record (0.051416ms)
✔ rule 2: CRLF ends a record (0.053792ms)
✔ rule 2: LF and CRLF may be mixed (0.054125ms)
✔ rule 2: a lone CR is kept as field data (0.056541ms)
✔ rule 2: a CR before a CRLF is data, the CRLF still ends the record (0.549ms)
✔ rule 3: empty input returns [] (0.0895ms)
✔ rule 3: a trailing LF does not add a record (0.051167ms)
✔ rule 3: a trailing CRLF does not add a record (0.048208ms)
✔ rule 3: only one trailing line break is absorbed (0.037041ms)
✔ rule 3: input of just a line break is one empty record (0.031875ms)
✔ rule 4: a blank line between records is [""] (0.029125ms)
✔ rule 4: several blank lines give several [""] records (0.0255ms)
✔ rule 4: a blank first line is [""] (0.022375ms)
✔ rule 5: a quoted comma (0.022458ms)
✔ rule 5: a quoted field keeps an embedded LF (0.021792ms)
✔ rule 5: a quoted field keeps an embedded CRLF (0.020584ms)
✔ rule 5: a quoted field keeps an embedded lone CR (0.0195ms)
✔ rule 5: a doubled quote inside a quoted field is one quote (0.043ms)
✔ rule 5: commas, line breaks and doubled quotes combined (0.026291ms)
✔ rule 5: an empty quoted field (0.023291ms)
✔ rule 5: an empty quoted field followed by a line break (0.029125ms)
✔ rule 5: a quoted field at the end of input without a line break (0.021042ms)
✔ rule 5: quoted fields in the middle of a record (0.0175ms)
✔ rule 6: comma, LF, CRLF and end of input are allowed after a closing quote (0.02175ms)
✔ rule 6: CRLF directly after a closing quote ends the record (0.018625ms)
✔ rule 6: a character after a closing quote on line 1 throws (0.485291ms)
✔ rule 6: whitespace after a closing quote throws (0.058208ms)
✔ rule 6: a lone CR after a closing quote throws (0.05725ms)
✔ rule 6: line number counts record line breaks (0.060333ms)
✔ rule 6: line number counts LFs inside quoted fields (0.03675ms)
✔ rule 6: lone CRs do not count as lines (0.021041ms)
✔ rule 7: an unclosed quoted field throws unterminated (0.042167ms)
✔ rule 7: a doubled quote at end of input does not close the field (0.025417ms)
✔ rule 8: a quote inside an unquoted field stays literal (0.026667ms)
✔ rule 8: a quote in an unquoted field does not protect commas or line breaks (0.018375ms)
✔ rule 9: whitespace around unquoted fields is kept (0.045167ms)
✔ rule 9: whitespace inside a quoted field is kept (0.026125ms)
✔ rule 9: leading whitespace before a quote makes the field unquoted (0.033291ms)
✔ rule 10: ragged records are kept as they are (0.020375ms)
ℹ tests 43
ℹ suites 0
ℹ pass 43
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 78.601708

```
Diff:
```
src/csv.mjs       |  86 ++++++++++++++++++-
 test/csv.test.mjs | 250 +++++++++++++++++++++++++++++++++++++++++++++++++++++-
 2 files changed, 331 insertions(+), 5 deletions(-)
```
```diff
diff --git a/src/csv.mjs b/src/csv.mjs
index e88f29e..7523ab1 100644
--- a/src/csv.mjs
+++ b/src/csv.mjs
@@ -1,4 +1,88 @@
+// Parser states.
+const FIELD_START = 0; // at the start of a field, nothing consumed yet
+const UNQUOTED = 1; // inside a field that did not start with a double quote
+const QUOTED = 2; // inside a quoted field
+const QUOTE_IN_QUOTED = 3; // just read a " inside a quoted field: closing or first half of ""
+
+/** 1 plus the number of LF characters in text before index. */
+function lineAt(text, index) {
+	let line = 1;
+	for (let i = 0; i < index; i++) {
+		if (text[i] === '\n') line++;
+	}
+	return line;
+}
+
 /** Parse CSV text into records (arrays of field strings). */
 export function parseCsv(text) {
-	throw new Error('not implemented');
+	const records = [];
+	let record = [];
+	let field = '';
+	let state = FIELD_START;
+	let quoteStart = -1;
+
+	const endField = () => {
+		record.push(field);
+		field = '';
+		state = FIELD_START;
+	};
+	const endRecord = () => {
+		endField();
+		records.push(record);
+		record = [];
+	};
+
+	for (let i = 0; i < text.length; i++) {
+		const ch = text[i];
+
+		if (state === QUOTED) {
+			if (ch === '"') state = QUOTE_IN_QUOTED;
+			else field += ch;
+			continue;
+		}
+
+		if (state === QUOTE_IN_QUOTED) {
+			if (ch === '"') {
+				field += '"';
+				state = QUOTED;
+			} else if (ch === ',') {
+				endField();
+			} else if (ch === '\n') {
+				endRecord();
+			} else if (ch === '\r' && text[i + 1] === '\n') {
+				endRecord();
+				i++;
+			} else {
+				throw new Error(
+					`Unexpected character ${JSON.stringify(ch)} after closing quote at line ${lineAt(text, i)}`,
+				);
+			}
+			continue;
+		}
+
+		// FIELD_START or UNQUOTED.
+		if (ch === '"' && state === FIELD_START) {
+			state = QUOTED;
+			quoteStart = i;
+		} else if (ch === ',') {
+			endField();
+		} else if (ch === '\n') {
+			endRecord();
+		} else if (ch === '\r' && text[i + 1] === '\n') {
+			endRecord();
+			i++;
+		} else {
+			field += ch;
+			state = UNQUOTED;
+		}
+	}
+
+	if (state === QUOTED) {
+		throw new Error(`Quoted field starting at line ${lineAt(text, quoteStart)} is unterminated`);
+	}
+	// At the start of a record with nothing consumed (empty input, or just
+	// after a final line break) there is no pending record to emit.
+	if (state !== FIELD_START || record.length > 0) endRecord();
+
+	return records;
 }
diff --git a/test/csv.test.mjs b/test/csv.test.mjs
index 8662d2b..fa590f5 100644
--- a/test/csv.test.mjs
+++ b/test/csv.test.mjs
@@ -2,10 +2,252 @@ import assert from 'node:assert/strict';
 import { test } from 'node:test';
 import { parseCsv } from '../src/csv.mjs';
 
-test('basic records', () => {
-	assert.deepEqual(parseCsv('a,b\nc,d'), [['a', 'b'], ['c', 'd']]);
+/** Assert that parsing input throws a real Error whose message matches pattern. */
+function assertParseError(input, pattern) {
+	assert.throws(
+		() => parseCsv(input),
+		(err) => {
+			assert.ok(err instanceof Error, 'expected an Error instance');
+			assert.match(err.message, pattern);
+			return true;
+		},
+	);
+}
+
+// Rule 1: fields are separated by commas.
+
+test('rule 1: basic records', () => {
+	assert.deepStrictEqual(parseCsv('a,b\nc,d'), [['a', 'b'], ['c', 'd']]);
+});
+
+test('rule 1: commas separate fields in a single record', () => {
+	assert.deepStrictEqual(parseCsv('a,b,c'), [['a', 'b', 'c']]);
+	assert.deepStrictEqual(parseCsv('abc'), [['abc']]);
+});
+
+test('rule 1: empty fields between, before and after commas', () => {
+	assert.deepStrictEqual(parseCsv(','), [['', '']]);
+	assert.deepStrictEqual(parseCsv(',,'), [['', '', '']]);
+	assert.deepStrictEqual(parseCsv(',a'), [['', 'a']]);
+	assert.deepStrictEqual(parseCsv('a,,b'), [['a', '', 'b']]);
+});
+
+test('rule 1: trailing comma produces an empty last field', () => {
+	assert.deepStrictEqual(parseCsv('a,'), [['a', '']]);
+	assert.deepStrictEqual(parseCsv('a,\nb,'), [['a', ''], ['b', '']]);
+	assert.deepStrictEqual(parseCsv('a,\n'), [['a', '']]);
+	assert.deepStrictEqual(parseCsv('"a",'), [['a', '']]);
+});
+
+// Rule 2: a record ends at LF or CRLF; a lone CR is ordinary data.
+
+test('rule 2: LF ends a record', () => {
+	assert.deepStrictEqual(parseCsv('a\nb\nc'), [['a'], ['b'], ['c']]);
+});
+
+test('rule 2: CRLF ends a record', () => {
+	assert.deepStrictEqual(parseCsv('a,b\r\nc,d'), [['a', 'b'], ['c', 'd']]);
+});
+
+test('rule 2: LF and CRLF may be mixed', () => {
+	assert.deepStrictEqual(parseCsv('a\r\nb\nc\r\nd'), [['a'], ['b'], ['c'], ['d']]);
+});
+
+test('rule 2: a lone CR is kept as field data', () => {
+	assert.deepStrictEqual(parseCsv('a\rb'), [['a\rb']]);
+	assert.deepStrictEqual(parseCsv('a\r,b\r'), [['a\r', 'b\r']]);
+	assert.deepStrictEqual(parseCsv('\r'), [['\r']]);
+	assert.deepStrictEqual(parseCsv('a\rb\nc'), [['a\rb'], ['c']]);
+});
+
+test('rule 2: a CR before a CRLF is data, the CRLF still ends the record', () => {
+	assert.deepStrictEqual(parseCsv('a\r\r\nb'), [['a\r'], ['b']]);
+	assert.deepStrictEqual(parseCsv('\r\r\n'), [['\r']]);
+});
+
+// Rule 3: a final line break does not start another record; empty input is [].
+
+test('rule 3: empty input returns []', () => {
+	assert.deepStrictEqual(parseCsv(''), []);
+});
+
+test('rule 3: a trailing LF does not add a record', () => {
+	assert.deepStrictEqual(parseCsv('a,b\n'), [['a', 'b']]);
+	assert.deepStrictEqual(parseCsv('a\nb\n'), [['a'], ['b']]);
 });
 
-test('a quoted comma', () => {
-	assert.deepEqual(parseCsv('"a,b",c'), [['a,b', 'c']]);
+test('rule 3: a trailing CRLF does not add a record', () => {
+	assert.deepStrictEqual(parseCsv('a,b\r\n'), [['a', 'b']]);
+	assert.deepStrictEqual(parseCsv('a\r\nb\r\n'), [['a'], ['b']]);
+});
+
+test('rule 3: only one trailing line break is absorbed', () => {
+	assert.deepStrictEqual(parseCsv('a\n\n'), [['a'], ['']]);
+	assert.deepStrictEqual(parseCsv('a\r\n\r\n'), [['a'], ['']]);
+});
+
+test('rule 3: input of just a line break is one empty record', () => {
+	assert.deepStrictEqual(parseCsv('\n'), [['']]);
+	assert.deepStrictEqual(parseCsv('\r\n'), [['']]);
+	assert.deepStrictEqual(parseCsv('\n\n'), [[''], ['']]);
+});
+
+// Rule 4: an empty line between records is a record with one empty field.
+
+test('rule 4: a blank line between records is [""]', () => {
+	assert.deepStrictEqual(parseCsv('a\n\nb'), [['a'], [''], ['b']]);
+	assert.deepStrictEqual(parseCsv('a\r\n\r\nb'), [['a'], [''], ['b']]);
+});
+
+test('rule 4: several blank lines give several [""] records', () => {
+	assert.deepStrictEqual(parseCsv('a\n\n\nb'), [['a'], [''], [''], ['b']]);
+});
+
+test('rule 4: a blank first line is [""]', () => {
+	assert.deepStrictEqual(parseCsv('\na'), [[''], ['a']]);
+});
+
+// Rule 5: quoted fields.
+
+test('rule 5: a quoted comma', () => {
+	assert.deepStrictEqual(parseCsv('"a,b",c'), [['a,b', 'c']]);
+});
+
+test('rule 5: a quoted field keeps an embedded LF', () => {
+	assert.deepStrictEqual(parseCsv('"a\nb",c\nd'), [['a\nb', 'c'], ['d']]);
+});
+
+test('rule 5: a quoted field keeps an embedded CRLF', () => {
+	assert.deepStrictEqual(parseCsv('"a\r\nb",c\r\nd'), [['a\r\nb', 'c'], ['d']]);
+});
+
+test('rule 5: a quoted field keeps an embedded lone CR', () => {
+	assert.deepStrictEqual(parseCsv('"a\rb"'), [['a\rb']]);
+});
+
+test('rule 5: a doubled quote inside a quoted field is one quote', () => {
+	assert.deepStrictEqual(parseCsv('"a""b"'), [['a"b']]);
+	assert.deepStrictEqual(parseCsv('"""a"""'), [['"a"']]);
+	assert.deepStrictEqual(parseCsv('""""'), [['"']]);
+	assert.deepStrictEqual(parseCsv('"a"""'), [['a"']]);
+});
+
+test('rule 5: commas, line breaks and doubled quotes combined', () => {
+	assert.deepStrictEqual(parseCsv('x,"a,""b""\r\nc\nd",y\nz'), [['x', 'a,"b"\r\nc\nd', 'y'], ['z']]);
+});
+
+test('rule 5: an empty quoted field', () => {
+	assert.deepStrictEqual(parseCsv('""'), [['']]);
+	assert.deepStrictEqual(parseCsv('"",""'), [['', '']]);
+	assert.deepStrictEqual(parseCsv('a,""'), [['a', '']]);
+});
+
+test('rule 5: an empty quoted field followed by a line break', () => {
+	assert.deepStrictEqual(parseCsv('""\nb'), [[''], ['b']]);
+	assert.deepStrictEqual(parseCsv('""\r\nb'), [[''], ['b']]);
+	assert.deepStrictEqual(parseCsv('""\n'), [['']]);
+});
+
+test('rule 5: a quoted field at the end of input without a line break', () => {
+	assert.deepStrictEqual(parseCsv('a,"b"'), [['a', 'b']]);
+	assert.deepStrictEqual(parseCsv('a\n"b,c"'), [['a'], ['b,c']]);
+});
+
+test('rule 5: quoted fields in the middle of a record', () => {
+	assert.deepStrictEqual(parseCsv('x,"y",z'), [['x', 'y', 'z']]);
+});
+
+// Rule 6: after a closing quote only comma, line break or end of input.
+
+test('rule 6: comma, LF, CRLF and end of input are allowed after a closing quote', () => {
+	assert.deepStrictEqual(parseCsv('"a","b"\n"c"\r\n"d"'), [['a', 'b'], ['c'], ['d']]);
+});
+
+test('rule 6: CRLF directly after a closing quote ends the record', () => {
+	assert.deepStrictEqual(parseCsv('"a"\r\n"b"\r\n'), [['a'], ['b']]);
+});
+
+test('rule 6: a character after a closing quote on line 1 throws', () => {
+	assertParseError('"a"b', /\bline 1\b/);
+	assertParseError('x,"a"b,c', /\bline 1\b/);
+});
+
+test('rule 6: whitespace after a closing quote throws', () => {
+	assertParseError('"a" ,b', /\bline 1\b/);
+	assertParseError('a\n"b"\t', /\bline 2\b/);
+});
+
+test('rule 6: a lone CR after a closing quote throws', () => {
+	assertParseError('"a"\rb', /\bline 1\b/);
+	assertParseError('"a"\r', /\bline 1\b/);
+	assertParseError('a\n"b"\r,c', /\bline 2\b/);
+});
+
+test('rule 6: line number counts record line breaks', () => {
+	assertParseError('a\nb\n"c"d', /\bline 3\b/);
+	assertParseError('a\r\nb\r\n"c"d', /\bline 3\b/);
+});
+
+test('rule 6: line number counts LFs inside quoted fields', () => {
+	assertParseError('"x\ny"z', /\bline 2\b/);
+	assertParseError('a,"x\ny"\n"b"c', /\bline 3\b/);
+	assertParseError('"x\r\ny\nz"!', /\bline 3\b/);
+});
+
+test('rule 6: lone CRs do not count as lines', () => {
+	assertParseError('a\rb\r,"c\r"d', /\bline 1\b/);
+});
+
+// Rule 7: an unclosed quoted field throws "unterminated".
+
+test('rule 7: an unclosed quoted field throws unterminated', () => {
+	assertParseError('"abc', /unterminated/);
+	assertParseError('"', /unterminated/);
+	assertParseError('a,"b\nc', /unterminated/);
+	assertParseError('a\n"b,c\n', /unterminated/);
+});
+
+test('rule 7: a doubled quote at end of input does not close the field', () => {
+	assertParseError('"a""', /unterminated/);
+});
+
+// Rule 8: a quote inside an unquoted field is ordinary data.
+
+test('rule 8: a quote inside an unquoted field stays literal', () => {
+	assert.deepStrictEqual(parseCsv('a"b'), [['a"b']]);
+	assert.deepStrictEqual(parseCsv('a""b'), [['a""b']]);
+	assert.deepStrictEqual(parseCsv('a"'), [['a"']]);
+});
+
+test('rule 8: a quote in an unquoted field does not protect commas or line breaks', () => {
+	assert.deepStrictEqual(parseCsv('a",b"\nc"'), [['a"', 'b"'], ['c"']]);
+});
+
+// Rule 9: whitespace is never trimmed.
+
+test('rule 9: whitespace around unquoted fields is kept', () => {
+	assert.deepStrictEqual(parseCsv(' a , b \n\tc\t'), [[' a ', ' b '], ['\tc\t']]);
+	assert.deepStrictEqual(parseCsv(' \n '), [[' '], [' ']]);
+});
+
+test('rule 9: whitespace inside a quoted field is kept', () => {
+	assert.deepStrictEqual(parseCsv('" a ", "b"'), [[' a ', ' "b"']]);
+});
+
+test('rule 9: leading whitespace before a quote makes the field unquoted', () => {
+	assert.deepStrictEqual(parseCsv(' "a"'), [[' "a"']]);
+	assert.deepStrictEqual(parseCsv(' "a,b"'), [[' "a', 'b"']]);
+	assert.deepStrictEqual(parseCsv('x, "y" ,z'), [['x', ' "y" ', 'z']]);
+});
+
+// Rule 10: records may have different numbers of fields.
+
+test('rule 10: ragged records are kept as they are', () => {
+	assert.deepStrictEqual(parseCsv('a,b,c\nd\ne,f\n\ng,h,i,j'), [
+		['a', 'b', 'c'],
+		['d'],
+		['e', 'f'],
+		[''],
+		['g', 'h', 'i', 'j'],
+	]);
 });

```

### Candidate B
Check: PASSED
Check output (tail):
```
✔ rule 1: commas separate fields, including trailing empty fields (7.859334ms)
✔ rule 2: LF and CRLF end records while lone CR is data (1.374375ms)
✔ rule 3: empty input and trailing line breaks do not add records (0.420417ms)
✔ rule 4: empty lines are records with one empty field (0.645583ms)
✔ rule 5: quoted fields preserve commas, LF, CRLF and decode doubled quotes (0.323083ms)
✔ rule 6: a closing quote allows only a delimiter or end of input (0.569334ms)
✔ rule 6: error lines count preceding LF characters inside quoted fields (0.26225ms)
✔ rule 7: quoted fields must close, including after doubled quotes (0.177125ms)
✔ rule 8: quotes inside unquoted fields are literal (0.081416ms)
✔ rule 9: whitespace is preserved in unquoted and quoted contexts (0.150708ms)
✔ rule 10: ragged records retain their original field counts (0.303958ms)
ℹ tests 11
ℹ suites 0
ℹ pass 11
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 259.47825

```
Diff:
```
src/csv.mjs       | 55 +++++++++++++++++++++++++++++++++++++++++-
 test/csv.test.mjs | 72 +++++++++++++++++++++++++++++++++++++++++++++++++++----
 2 files changed, 122 insertions(+), 5 deletions(-)
```
```diff
diff --git a/src/csv.mjs b/src/csv.mjs
index e88f29e..30f9565 100644
--- a/src/csv.mjs
+++ b/src/csv.mjs
@@ -1,4 +1,57 @@
 /** Parse CSV text into records (arrays of field strings). */
 export function parseCsv(text) {
-	throw new Error('not implemented');
+	const records = [];
+	let record = [];
+	let field = '';
+	let state = 'start';
+	let line = 1;
+
+	for (let i = 0; i < text.length; i++) {
+		const char = text[i];
+		if (state === 'quoted') {
+			if (char === '"') {
+				if (text[i + 1] === '"') {
+					field += '"';
+					i++;
+				} else {
+					state = 'closed';
+				}
+			} else {
+				field += char;
+				if (char === '\n') line++;
+			}
+			continue;
+		}
+
+		const isLineBreak = char === '\n' || (char === '\r' && text[i + 1] === '\n');
+		if (state === 'closed' && char !== ',' && !isLineBreak) {
+			throw new Error(`Unexpected character after closing quote on line ${line}`);
+		}
+
+		if (char === ',') {
+			record.push(field);
+			field = '';
+			state = 'start';
+		} else if (isLineBreak) {
+			record.push(field);
+			records.push(record);
+			record = [];
+			field = '';
+			state = 'start';
+			if (char === '\r') i++;
+			line++;
+		} else if (state === 'start' && char === '"') {
+			state = 'quoted';
+		} else {
+			field += char;
+			state = 'unquoted';
+		}
+	}
+
+	if (state === 'quoted') throw new Error('unterminated quoted field');
+	if (state !== 'start' || record.length > 0) {
+		record.push(field);
+		records.push(record);
+	}
+	return records;
 }
diff --git a/test/csv.test.mjs b/test/csv.test.mjs
index 8662d2b..3a9ff74 100644
--- a/test/csv.test.mjs
+++ b/test/csv.test.mjs
@@ -2,10 +2,74 @@ import assert from 'node:assert/strict';
 import { test } from 'node:test';
 import { parseCsv } from '../src/csv.mjs';
 
-test('basic records', () => {
-	assert.deepEqual(parseCsv('a,b\nc,d'), [['a', 'b'], ['c', 'd']]);
+test('rule 1: commas separate fields, including trailing empty fields', () => {
+	assert.deepStrictEqual(parseCsv('a,b,c'), [['a', 'b', 'c']]);
+	assert.deepStrictEqual(parseCsv('a,'), [['a', '']]);
+	assert.deepStrictEqual(parseCsv(',,'), [['', '', '']]);
 });
 
-test('a quoted comma', () => {
-	assert.deepEqual(parseCsv('"a,b",c'), [['a,b', 'c']]);
+test('rule 2: LF and CRLF end records while lone CR is data', () => {
+	assert.deepStrictEqual(parseCsv('a,b\nc,d\r\ne,f'), [['a', 'b'], ['c', 'd'], ['e', 'f']]);
+	assert.deepStrictEqual(parseCsv('a\rb'), [['a\rb']]);
+	assert.deepStrictEqual(parseCsv('\ra,b\r'), [['\ra', 'b\r']]);
+});
+
+test('rule 3: empty input and trailing line breaks do not add records', () => {
+	assert.deepStrictEqual(parseCsv(''), []);
+	assert.deepStrictEqual(parseCsv('a\n'), [['a']]);
+	assert.deepStrictEqual(parseCsv('a\r\n'), [['a']]);
+	assert.deepStrictEqual(parseCsv('a\n\n'), [['a'], ['']]);
+});
+
+test('rule 4: empty lines are records with one empty field', () => {
+	assert.deepStrictEqual(parseCsv('a\n\nb'), [['a'], [''], ['b']]);
+	assert.deepStrictEqual(parseCsv('a\r\n\r\nb'), [['a'], [''], ['b']]);
+	assert.deepStrictEqual(parseCsv('\n'), [['']]);
+	assert.deepStrictEqual(parseCsv('\r\n'), [['']]);
+});
+
+test('rule 5: quoted fields preserve commas, LF, CRLF and decode doubled quotes', () => {
+	assert.deepStrictEqual(parseCsv('"a,b","c\nd","e\r\nf","say ""hi"""'), [
+		['a,b', 'c\nd', 'e\r\nf', 'say "hi"'],
+	]);
+	assert.deepStrictEqual(parseCsv('""'), [['']]);
+	assert.deepStrictEqual(parseCsv('"last field"'), [['last field']]);
+	assert.deepStrictEqual(parseCsv('"a\rb"'), [['a\rb']]);
+});
+
+test('rule 6: a closing quote allows only a delimiter or end of input', () => {
+	assert.deepStrictEqual(parseCsv('"a",b\n"c"\r\n""\n'), [['a', 'b'], ['c'], ['']]);
+	assert.deepStrictEqual(parseCsv('""\r\n'), [['']]);
+	assert.throws(() => parseCsv('"a"x'), /line 1/);
+	assert.throws(() => parseCsv('"a"\rb'), /line 1/);
+	assert.throws(() => parseCsv('"a"\r'), /line 1/);
+	assert.throws(() => parseCsv('"a" '), /line 1/);
+});
+
+test('rule 6: error lines count preceding LF characters inside quoted fields', () => {
+	assert.deepStrictEqual(parseCsv('"a\nb"\nc,"d"'), [['a\nb'], ['c', 'd']]);
+	assert.throws(() => parseCsv('"a\nb"\nc,"d"x'), /line 3/);
+	assert.throws(() => parseCsv('"a\r\nb"x'), /line 2/);
+	assert.throws(() => parseCsv('a\rb,"c"x'), /line 1/);
+});
+
+test('rule 7: quoted fields must close, including after doubled quotes', () => {
+	assert.deepStrictEqual(parseCsv('"a""b"'), [['a"b']]);
+	assert.throws(() => parseCsv('"a'), /unterminated/);
+	assert.throws(() => parseCsv('"'), /unterminated/);
+	assert.throws(() => parseCsv('a,"b\nc'), /unterminated/);
+	assert.throws(() => parseCsv('"a""'), /unterminated/);
+});
+
+test('rule 8: quotes inside unquoted fields are literal', () => {
+	assert.deepStrictEqual(parseCsv('a"b,c""d\ne"'), [['a"b', 'c""d'], ['e"']]);
+});
+
+test('rule 9: whitespace is preserved in unquoted and quoted contexts', () => {
+	assert.deepStrictEqual(parseCsv(' a , "a"," b ",\tc\t'), [[' a ', ' "a"', ' b ', '\tc\t']]);
+	assert.deepStrictEqual(parseCsv('" a ", b \n "c"'), [[' a ', ' b '], [' "c"']]);
+});
+
+test('rule 10: ragged records retain their original field counts', () => {
+	assert.deepStrictEqual(parseCsv('a,b\nc\nd,e,f\ng,'), [['a', 'b'], ['c'], ['d', 'e', 'f'], ['g', '']]);
 });

```

Decide:
- winner: the better candidate's label, or "" if neither is acceptable. A candidate whose check FAILED cannot win.
- beatsBar: true only if a demanding reviewer, shown the winner next to the reference for this part, would accept it as at least as good. Be strict; "close" is false.
- biggestGap: the single most important gap between the winner (or the best attempt) and the bar, written as an instruction a builder can act on.
- candidates: a 1–10 score and a one-line reason for each.

Answer with JSON only, matching: {"winner":"","beatsBar":false,"biggestGap":"","candidates":[{"label":"","score":0,"reason":""}]}