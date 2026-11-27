You are the judge in a gauntlet loop. You did not build any of this, and you don't know who did. Judge only what is in front of you: the screenshots, the check results and the code, never claims.

Overall goal: Implement get(doc, pointer) in src/pointer.mjs: JSON Pointer lookup (RFC 6901). Rules:
1. The empty pointer "" refers to the whole document.
2. Any other pointer must start with /; if it doesn't, throw a SyntaxError.
3. The pointer is split on / into tokens. In each token, ~1 stands for / and ~0 for ~ (decode ~1 first, so ~01 becomes ~1). A ~ followed by anything other than 0 or 1, or at the end of a token, throws a SyntaxError.
4. A malformed pointer throws a SyntaxError even if the lookup would fail before reaching the bad part.
5. For an object, a token names an own property (inherited ones like toString or __proto__ don't count). "/" refers to the property named "".
6. For an array, a token is an index only if it is 0 or digits without a leading zero (1, 10, but not 01, -1, 1.0 or length). "-" and indexes past the end refer to nothing.
7. If any step refers to nothing, or steps into something that is not an object or array (a string, number, boolean or null), return undefined. Present values are returned as they are, including null, false, 0 and "".
Add tests in test/ for these rules. Use only Node built-ins.
Part: JSON Pointer get() with rule-by-rule tests. Implement and export get(doc, pointer) in src/pointer.mjs (Node built-ins only, no dependencies) and add node:test tests in test/pointer.test.mjs covering every numbered rule.

Behaviour required:
1. "" returns doc itself (any type, including primitives).
2. Any non-empty pointer not starting with / throws SyntaxError.
3. Split on / into tokens (dropping the leading empty piece only); decode each token with ~1 -> / first, then ~0 -> ~ (so ~01 -> ~1, not /). A ~ followed by anything but 0 or 1, or at the end of a token, throws SyntaxError.
4. Validate the WHOLE pointer before/independently of the lookup: a malformed token throws SyntaxError even when an earlier step is missing or hits a primitive (e.g. get({}, '/missing/~2'), get({a:1}, '/a/b/~')).
5. Objects: only own properties count (use Object.hasOwn or equivalent); toString, constructor, __proto__, hasOwnProperty on a plain object return undefined unless they are own properties. "/" looks up the own property named ""; "/a/" looks up "" inside a; "//" is two empty tokens.
6. Arrays: a token is an index only if it matches ^(0|[1-9][0-9]*)$. 01, -1, 1.0, 1e0, ' 1', '', 'length', and '-' return undefined; an index >= length returns undefined.
7. Any step that refers to nothing, or steps into a string, number, boolean or null (including e.g. '/0' or '/length' on a string), returns undefined without throwing. Present values are returned unchanged, including null, false, 0, "" and same-reference objects/arrays.

Tests: one describe/group per rule (name the rule number in the test title), using node:test and node:assert/strict. Assert the error class with assert.throws(..., SyntaxError). Include at minimum the cases listed above plus: the RFC 6901 section 5 example document (/foo, /foo/0, /, /a~1b, /c%d, /e^f, /g|h, /i\\j, /k\"l, '/ ', /m~0n); ~01 decoding to key '~1'; an own property literally named '__proto__' or 'toString' being found (e.g. via JSON.parse or Object.defineProperty); nested object/array mixes; index 10 in an array of 11+ elements; falsy present values (null, false, 0, "") returned with strict equality and distinguished from undefined; a non-string-keyed miss on a primitive at each of string/number/boolean/null.

Do not change package.json's test script; `npm test --silent` must run the suite.
Done when: The `npm test --silent` output shows all tests passing with 0 failures, 0 skipped/todo, and a non-trivial count of tests whose titles visibly cover rules 1 through 7. In the diff: (a) src/pointer.mjs exports get, uses only Node built-ins, and no longer throws 'not implemented'; (b) syntax validation of every token (leading-slash check and bad ~ escapes) happens before or independently of traversal, so no early return undefined can precede a SyntaxError for a later malformed token; (c) decoding replaces ~1 before ~0; (d) object lookup is guarded by an own-property check (Object.hasOwn / hasOwnProperty.call), not `in` or bare indexing; (e) array lookup is gated by a strict ^(0|[1-9]\d*)$-style test plus a bounds check, with '-' yielding undefined; (f) stepping into null or a non-object returns undefined rather than throwing; (g) present values are returned as-is with no falsy coercion (no `|| undefined`, no `?? ` rewriting null). In the test diff, each of the seven rules has at least one assertion exercising its specific edge cases: '' on the whole doc; missing leading slash -> SyntaxError; ~0/~1/~01 decoding and '~2' plus trailing '~' -> SyntaxError; malformed pointer after a missing step still -> SyntaxError; inherited toString/__proto__ -> undefined and '/' -> property ''; 01, -1, 1.0, length, '-' and past-end index -> undefined; stepping into string/number/boolean/null -> undefined; null, false, 0 and '' returned strictly equal. Tests are real assertions (no empty bodies, no skips, no tests tailored to pass by weakening a rule), and no files outside src/ and test/ are changed.
Round: 1
Reference bar:
There is no reference implementation to compare with: the bar is the numbered rules in the goal. A demanding reviewer accepts an attempt only if every rule holds.

### Candidate A
Check: PASSED
Check output (tail):
```
e 3: "~" followed by anything but 0 or 1 throws SyntaxError (0.062375ms)
  ✔ rule 3: "~" at the end of a token throws SyntaxError (0.04225ms)
✔ rule 3: tokens are split on "/" and ~1 / ~0 are decoded (1.169542ms)
▶ rule 4: a malformed pointer throws even if the lookup would fail first
  ✔ rule 4: bad token after a missing property still throws (0.051875ms)
  ✔ rule 4: bad token after stepping into a primitive still throws (0.045125ms)
  ✔ rule 4: bad token after an invalid or out-of-range array index still throws (0.04425ms)
  ✔ rule 4: bad token after a successful prefix still throws (0.035666ms)
✔ rule 4: a malformed pointer throws even if the lookup would fail first (0.223125ms)
▶ rule 5: object tokens name own properties only
  ✔ rule 5: inherited properties of a plain object return undefined (0.07175ms)
  ✔ rule 5: properties inherited from a custom prototype return undefined (0.026083ms)
  ✔ rule 5: an own property named "__proto__" is found (0.662458ms)
  ✔ rule 5: own properties shadowing Object.prototype names are found (0.05725ms)
  ✔ rule 5: null-prototype objects work (0.027875ms)
  ✔ rule 5: "/" refers to the property named "" (0.026792ms)
  ✔ rule 5: "/a/" refers to "" inside a (0.023292ms)
  ✔ rule 5: "//" is two empty tokens (0.024166ms)
  ✔ rule 5: missing own properties return undefined (0.019333ms)
✔ rule 5: object tokens name own properties only (1.05ms)
▶ rule 6: array tokens must be canonical indexes within bounds
  ✔ rule 6: valid indexes return elements (0.057667ms)
  ✔ rule 6: multi-digit index 10 in an array of 12 elements (0.025625ms)
  ✔ rule 6: non-canonical index tokens return undefined (0.034416ms)
  ✔ rule 6: "-" refers to nothing (0.029708ms)
  ✔ rule 6: indexes past the end return undefined (0.0315ms)
  ✔ rule 6: array methods and non-index own properties are not reachable (0.024ms)
  ✔ rules 5 and 6: nested object/array mixes (0.04875ms)
✔ rule 6: array tokens must be canonical indexes within bounds (0.339833ms)
▶ rule 7: missing paths and primitives yield undefined; present values are returned as-is
  ✔ rule 7: stepping into a string returns undefined (0.047334ms)
  ✔ rule 7: stepping into a number returns undefined (0.024708ms)
  ✔ rule 7: stepping into a boolean returns undefined (0.019709ms)
  ✔ rule 7: stepping into null returns undefined (0.024459ms)
  ✔ rule 7: stepping past a missing step returns undefined (0.01875ms)
  ✔ rule 7: falsy present values are returned strictly, not as undefined (0.058041ms)
  ✔ rule 7: -0 and NaN are returned unchanged (0.04925ms)
  ✔ rule 7: nested objects and arrays are returned by reference (0.043ms)
✔ rule 7: missing paths and primitives yield undefined; present values are returned as-is (0.36325ms)
▶ RFC 6901 section 5 example (rules 1, 3, 5, 6)
  ✔ RFC 6901 section 5: every example pointer resolves (0.050417ms)
✔ RFC 6901 section 5 example (rules 1, 3, 5, 6) (0.069375ms)
ℹ tests 44
ℹ suites 8
ℹ pass 44
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 70.361041

```
Diff:
```
src/pointer.mjs       |  52 +++++++-
 test/pointer.test.mjs | 343 +++++++++++++++++++++++++++++++++++++++++++++++++-
 2 files changed, 388 insertions(+), 7 deletions(-)
```
```diff
diff --git a/src/pointer.mjs b/src/pointer.mjs
index 94cba8f..935f93e 100644
--- a/src/pointer.mjs
+++ b/src/pointer.mjs
@@ -1,4 +1,52 @@
-/** Look up a JSON Pointer (RFC 6901) in a document. */
+// An array index token: "0", or digits with no leading zero.
+const ARRAY_INDEX = /^(0|[1-9][0-9]*)$/;
+
+// A "~" not followed by "0" or "1" (including one at the end of a token).
+const BAD_ESCAPE = /~(?![01])/;
+
+/**
+ * Split a pointer into decoded reference tokens.
+ * Validates the whole pointer up front, so a malformed token always throws,
+ * however far a lookup would have got.
+ */
+function parse(pointer) {
+	if (typeof pointer !== 'string') {
+		throw new TypeError(`JSON Pointer must be a string, got ${typeof pointer}`);
+	}
+	if (pointer === '') return [];
+	if (pointer[0] !== '/') {
+		throw new SyntaxError(`JSON Pointer must be "" or start with "/": ${JSON.stringify(pointer)}`);
+	}
+	return pointer.slice(1).split('/').map((token) => {
+		if (BAD_ESCAPE.test(token)) {
+			throw new SyntaxError(`Invalid "~" escape in JSON Pointer token ${JSON.stringify(token)}`);
+		}
+		// ~1 before ~0, so "~01" decodes to "~1" rather than "/".
+		return token.replace(/~1/g, '/').replace(/~0/g, '~');
+	});
+}
+
+/**
+ * Look up a JSON Pointer (RFC 6901) in a document.
+ * Returns the referenced value as-is, or undefined if it refers to nothing.
+ * Throws SyntaxError for a malformed pointer.
+ */
 export function get(doc, pointer) {
-	throw new Error('not implemented');
+	const tokens = parse(pointer);
+	let value = doc;
+	for (const token of tokens) {
+		if (Array.isArray(value)) {
+			if (!ARRAY_INDEX.test(token)) return undefined;
+			const index = Number(token);
+			if (index >= value.length) return undefined;
+			value = value[index];
+		} else if (typeof value === 'object' && value !== null) {
+			if (!Object.hasOwn(value, token)) return undefined;
+			value = value[token];
+		} else {
+			// Strings, numbers, booleans, null (and undefined) have no children.
+			return undefined;
+		}
+	}
+	return value;
 }
diff --git a/test/pointer.test.mjs b/test/pointer.test.mjs
index 2b0f927..c92660b 100644
--- a/test/pointer.test.mjs
+++ b/test/pointer.test.mjs
@@ -1,13 +1,346 @@
 import assert from 'node:assert/strict';
-import { test } from 'node:test';
+import { describe, test } from 'node:test';
 import { get } from '../src/pointer.mjs';
 
 const doc = { foo: ['bar', 'baz'] };
 
-test('whole document', () => {
-	assert.equal(get(doc, ''), doc);
+// RFC 6901 section 5 example document.
+const rfc = {
+	foo: ['bar', 'baz'],
+	'': 0,
+	'a/b': 1,
+	'c%d': 2,
+	'e^f': 3,
+	'g|h': 4,
+	'i\\j': 5,
+	'k"l': 6,
+	' ': 7,
+	'm~n': 8,
+};
+
+describe('rule 1: the empty pointer refers to the whole document', () => {
+	test('rule 1: "" returns the same object', () => {
+		assert.equal(get(doc, ''), doc);
+		assert.equal(get(rfc, ''), rfc);
+	});
+
+	test('rule 1: "" returns the same array', () => {
+		const arr = [1, 2, 3];
+		assert.equal(get(arr, ''), arr);
+	});
+
+	test('rule 1: "" returns primitive documents unchanged', () => {
+		assert.equal(get('text', ''), 'text');
+		assert.equal(get(42, ''), 42);
+		assert.equal(get(0, ''), 0);
+		assert.equal(get(false, ''), false);
+		assert.equal(get(true, ''), true);
+		assert.equal(get('', ''), '');
+		assert.equal(get(null, ''), null);
+	});
+});
+
+describe('rule 2: a non-empty pointer must start with "/"', () => {
+	test('rule 2: pointers without a leading "/" throw SyntaxError', () => {
+		for (const pointer of ['foo', 'foo/0', '0', '#/foo', ' /foo', '~1', '~0', '-']) {
+			assert.throws(() => get(rfc, pointer), SyntaxError, `pointer ${JSON.stringify(pointer)}`);
+		}
+	});
+
+	test('rule 2: the check applies whatever the document is', () => {
+		assert.throws(() => get(null, 'a'), SyntaxError);
+		assert.throws(() => get('str', '0'), SyntaxError);
+		assert.throws(() => get([1], '0'), SyntaxError);
+		assert.throws(() => get({ foo: 1 }, 'foo'), SyntaxError);
+	});
+
+	test('rule 2: a non-string pointer throws TypeError', () => {
+		assert.throws(() => get(doc, undefined), TypeError);
+		assert.throws(() => get(doc, null), TypeError);
+		assert.throws(() => get(doc, 0), TypeError);
+		assert.throws(() => get(doc, ['foo']), TypeError);
+	});
+});
+
+describe('rule 3: tokens are split on "/" and ~1 / ~0 are decoded', () => {
+	test('rule 3: "/" separates tokens', () => {
+		assert.equal(get({ a: { b: { c: 'deep' } } }, '/a/b/c'), 'deep');
+	});
+
+	test('rule 3: ~1 decodes to "/"', () => {
+		assert.equal(get({ 'a/b': 1, a: { b: 2 } }, '/a~1b'), 1);
+	});
+
+	test('rule 3: ~0 decodes to "~"', () => {
+		assert.equal(get({ 'm~n': 8 }, '/m~0n'), 8);
+		assert.equal(get({ '~': 'tilde' }, '/~0'), 'tilde');
+	});
+
+	test('rule 3: ~01 decodes to "~1", not "/" (~1 is replaced first)', () => {
+		const obj = { '~1': 'tilde-one', '/': 'slash', '~/': 'wrong' };
+		assert.equal(get(obj, '/~01'), 'tilde-one');
+	});
+
+	test('rule 3: other escape combinations decode correctly', () => {
+		const obj = { '/0': 'slash-zero', '~': 'tilde', '~/': 'tilde-slash', '/~': 'slash-tilde', '~~': 'two' };
+		assert.equal(get(obj, '/~10'), 'slash-zero');
+		assert.equal(get(obj, '/~0~1'), 'tilde-slash');
+		assert.equal(get(obj, '/~1~0'), 'slash-tilde');
+		assert.equal(get(obj, '/~0~0'), 'two');
+	});
+
+	test('rule 3: escapes are decoded in every token', () => {
+		assert.equal(get({ 'a/b': { 'c~d': ['x'] } }, '/a~1b/c~0d/0'), 'x');
+	});
+
+	test('rule 3: no percent-decoding is applied', () => {
+		assert.equal(get({ 'c%d': 2, 'c%25d': 'enc' }, '/c%d'), 2);
+		assert.equal(get({ '%7E': 'raw' }, '/%7E'), 'raw');
+	});
+
+	test('rule 3: "~" followed by anything but 0 or 1 throws SyntaxError', () => {
+		for (const pointer of ['/~2', '/a~2b', '/~a', '/~~', '/~/', '/~-', '/~ ', '/~10~9']) {
+			assert.throws(() => get(rfc, pointer), SyntaxError, `pointer ${JSON.stringify(pointer)}`);
+		}
+	});
+
+	test('rule 3: "~" at the end of a token throws SyntaxError', () => {
+		for (const pointer of ['/~', '/a~', '/~0~', '/a~/1', '/foo/~', '/foo~/0']) {
+			assert.throws(() => get(rfc, pointer), SyntaxError, `pointer ${JSON.stringify(pointer)}`);
+		}
+	});
+});
+
+describe('rule 4: a malformed pointer throws even if the lookup would fail first', () => {
+	test('rule 4: bad token after a missing property still throws', () => {
+		assert.throws(() => get({}, '/missing/~2'), SyntaxError);
+		assert.throws(() => get({}, '/a/b/c/~'), SyntaxError);
+		assert.throws(() => get({}, '/toString/~x'), SyntaxError);
+	});
+
+	test('rule 4: bad token after stepping into a primitive still throws', () => {
+		assert.throws(() => get({ a: 1 }, '/a/b/~'), SyntaxError);
+		assert.throws(() => get({ a: null }, '/a/~3'), SyntaxError);
+		assert.throws(() => get('str', '/0/~'), SyntaxError);
+		assert.throws(() => get(null, '/x/~9'), SyntaxError);
+		assert.throws(() => get(undefined, '/x/~'), SyntaxError);
+	});
+
+	test('rule 4: bad token after an invalid or out-of-range array index still throws', () => {
+		assert.throws(() => get([], '/5/~'), SyntaxError);
+		assert.throws(() => get(['a'], '/-/~2'), SyntaxError);
+		assert.throws(() => get(['a'], '/01/~'), SyntaxError);
+	});
+
+	test('rule 4: bad token after a successful prefix still throws', () => {
+		assert.throws(() => get({ a: { b: 1 } }, '/a/b/~9'), SyntaxError);
+		assert.throws(() => get(rfc, '/foo/0/~'), SyntaxError);
+	});
+});
+
+describe('rule 5: object tokens name own properties only', () => {
+	test('rule 5: inherited properties of a plain object return undefined', () => {
+		for (const name of ['toString', 'constructor', '__proto__', 'hasOwnProperty', 'valueOf', 'isPrototypeOf']) {
+			assert.equal(get({}, `/${name}`), undefined, name);
+			assert.equal(get({ a: {} }, `/a/${name}`), undefined, `a/${name}`);
+		}
+	});
+
+	test('rule 5: properties inherited from a custom prototype return undefined', () => {
+		const obj = Object.create({ inherited: 'from-proto' });
+		obj.own = 'mine';
+		assert.equal(get(obj, '/inherited'), undefined);
+		assert.equal(get(obj, '/own'), 'mine');
+	});
+
+	test('rule 5: an own property named "__proto__" is found', () => {
+		const parsed = JSON.parse('{"__proto__": {"x": 1}}');
+		assert.deepEqual(get(parsed, '/__proto__'), { x: 1 });
+		assert.equal(get(parsed, '/__proto__/x'), 1);
+	});
+
+	test('rule 5: own properties shadowing Object.prototype names are found', () => {
+		const viaJson = JSON.parse('{"toString": "own-toString", "constructor": 0}');
+		assert.equal(get(viaJson, '/toString'), 'own-toString');
+		assert.equal(get(viaJson, '/constructor'), 0);
+
+		const viaDefine = {};
+		Object.defineProperty(viaDefine, 'hasOwnProperty', { value: 'defined', enumerable: false });
+		assert.equal(get(viaDefine, '/hasOwnProperty'), 'defined');
+	});
+
+	test('rule 5: null-prototype objects work', () => {
+		const obj = Object.create(null);
+		obj.k = 'v';
+		assert.equal(get(obj, '/k'), 'v');
+		assert.equal(get(obj, '/toString'), undefined);
+	});
+
+	test('rule 5: "/" refers to the property named ""', () => {
+		assert.equal(get(rfc, '/'), 0);
+		assert.equal(get({ '': 'empty-key' }, '/'), 'empty-key');
+		assert.equal(get({ a: 1 }, '/'), undefined);
+	});
+
+	test('rule 5: "/a/" refers to "" inside a', () => {
+		assert.equal(get({ a: { '': 'inner' }, '': 'outer' }, '/a/'), 'inner');
+		assert.equal(get({ a: { b: 1 } }, '/a/'), undefined);
+	});
+
+	test('rule 5: "//" is two empty tokens', () => {
+		assert.equal(get({ '': { '': 'deep' } }, '//'), 'deep');
+		assert.equal(get({ '': 'shallow' }, '//'), undefined);
+	});
+
+	test('rule 5: missing own properties return undefined', () => {
+		assert.equal(get({ a: 1 }, '/b'), undefined);
+		assert.equal(get({ a: 1 }, '/A'), undefined);
+	});
+});
+
+describe('rule 6: array tokens must be canonical indexes within bounds', () => {
+	const arr = ['a', 'b', 'c'];
+	const eleven = Array.from({ length: 12 }, (_, i) => `item${i}`);
+
+	test('rule 6: valid indexes return elements', () => {
+		assert.equal(get(arr, '/0'), 'a');
+		assert.equal(get(arr, '/1'), 'b');
+		assert.equal(get(arr, '/2'), 'c');
+		assert.equal(get(doc, '/foo/0'), 'bar');
+	});
+
+	test('rule 6: multi-digit index 10 in an array of 12 elements', () => {
+		assert.equal(get(eleven, '/10'), 'item10');
+		assert.equal(get(eleven, '/11'), 'item11');
+		assert.equal(get(eleven, '/12'), undefined);
+	});
+
+	test('rule 6: non-canonical index tokens return undefined', () => {
+		for (const token of ['01', '00', '010', '-1', '1.0', '1e0', '+1', '0x1', ' 1', '1 ', '1a', '', 'length', 'Infinity', 'NaN']) {
+			assert.equal(get(eleven, `/${token}`), undefined, `token ${JSON.stringify(token)}`);
+		}
+	});
+
+	test('rule 6: "-" refers to nothing', () => {
+		assert.equal(get(arr, '/-'), undefined);
+		assert.equal(get([], '/-'), undefined);
+		assert.equal(get({ list: arr }, '/list/-'), undefined);
+	});
+
+	test('rule 6: indexes past the end return undefined', () => {
+		assert.equal(get(arr, '/3'), undefined);
+		assert.equal(get(arr, '/100'), undefined);
+		assert.equal(get([], '/0'), undefined);
+		assert.equal(get(arr, '/9007199254740993'), undefined);
+		assert.equal(get(arr, '/99999999999999999999999'), undefined);
+	});
+
+	test('rule 6: array methods and non-index own properties are not reachable', () => {
+		const tagged = ['x'];
+		tagged.extra = 'hidden';
+		assert.equal(get(tagged, '/extra'), undefined);
+		assert.equal(get(tagged, '/map'), undefined);
+		assert.equal(get(tagged, '/constructor'), undefined);
+	});
+
+	test('rules 5 and 6: nested object/array mixes', () => {
+		const data = {
+			users: [
+				{ name: 'ada', tags: ['math', 'engines'] },
+				{ name: 'bob', tags: [], matrix: [[1, 2], [3, [4, { deep: 'end' }]]] },
+			],
+		};
+		assert.equal(get(data, '/users/0/name'), 'ada');
+		assert.equal(get(data, '/users/0/tags/1'), 'engines');
+		assert.equal(get(data, '/users/1/matrix/1/1/1/deep'), 'end');
+		assert.equal(get(data, '/users/1/matrix/0/1'), 2);
+		assert.equal(get(data, '/users/1/tags/0'), undefined);
+		assert.equal(get(data, '/users/2/name'), undefined);
+		assert.equal(get(data, '/users/01/name'), undefined);
+		assert.equal(get(data, '/users/-/name'), undefined);
+	});
+});
+
+describe('rule 7: missing paths and primitives yield undefined; present values are returned as-is', () => {
+	test('rule 7: stepping into a string returns undefined', () => {
+		assert.equal(get('abc', '/0'), undefined);
+		assert.equal(get('abc', '/length'), undefined);
+		assert.equal(get({ s: 'abc' }, '/s/0'), undefined);
+		assert.equal(get({ s: 'abc' }, '/s/length'), undefined);
+		assert.equal(get({ s: '' }, '/s/'), undefined);
+	});
+
+	test('rule 7: stepping into a number returns undefined', () => {
+		assert.equal(get(5, '/0'), undefined);
+		assert.equal(get({ n: 5 }, '/n/toFixed'), undefined);
+		assert.equal(get({ n: 0 }, '/n/0'), undefined);
+	});
+
+	test('rule 7: stepping into a boolean returns undefined', () => {
+		assert.equal(get(true, '/0'), undefined);
+		assert.equal(get({ b: false }, '/b/valueOf'), undefined);
+		assert.equal(get({ b: true }, '/b/0'), undefined);
+	});
+
+	test('rule 7: stepping into null returns undefined', () => {
+		assert.equal(get(null, '/0'), undefined);
+		assert.equal(get(null, '/a'), undefined);
+		assert.equal(get(null, '/'), undefined);
+		assert.equal(get({ z: null }, '/z/0'), undefined);
+		assert.equal(get({ z: null }, '/z/a/b'), undefined);
+	});
+
+	test('rule 7: stepping past a missing step returns undefined', () => {
+		assert.equal(get({}, '/a/b/c'), undefined);
+		assert.equal(get([], '/0/0'), undefined);
+		assert.equal(get(undefined, '/a'), undefined);
+	});
+
+	test('rule 7: falsy present values are returned strictly, not as undefined', () => {
+		const falsy = { n: null, f: false, z: 0, e: '', list: [null, false, 0, ''] };
+		assert.strictEqual(get(falsy, '/n'), null);
+		assert.strictEqual(get(falsy, '/f'), false);
+		assert.strictEqual(get(falsy, '/z'), 0);
+		assert.strictEqual(get(falsy, '/e'), '');
+		assert.strictEqual(get(falsy, '/list/0'), null);
+		assert.strictEqual(get(falsy, '/list/1'), false);
+		assert.strictEqual(get(falsy, '/list/2'), 0);
+		assert.strictEqual(get(falsy, '/list/3'), '');
+		for (const pointer of ['/n', '/f', '/z', '/e', '/list/0', '/list/1', '/list/2', '/list/3']) {
+			assert.notStrictEqual(get(falsy, pointer), undefined, pointer);
+		}
+	});
+
+	test('rule 7: -0 and NaN are returned unchanged', () => {
+		assert.equal(get({ v: -0 }, '/v'), -0);
+		assert.ok(Object.is(get({ v: -0 }, '/v'), -0));
+		assert.ok(Number.isNaN(get([NaN], '/0')));
+	});
+
+	test('rule 7: nested objects and arrays are returned by reference', () => {
+		const inner = { x: 1 };
+		const list = [inner];
+		const root = { inner, list };
+		assert.equal(get(root, '/inner'), inner);
+		assert.equal(get(root, '/list'), list);
+		assert.equal(get(root, '/list/0'), inner);
+	});
 });
 
-test('array element', () => {
-	assert.equal(get(doc, '/foo/0'), 'bar');
+describe('RFC 6901 section 5 example (rules 1, 3, 5, 6)', () => {
+	test('RFC 6901 section 5: every example pointer resolves', () => {
+		assert.equal(get(rfc, ''), rfc);
+		assert.deepEqual(get(rfc, '/foo'), ['bar', 'baz']);
+		assert.equal(get(rfc, '/foo'), rfc.foo);
+		assert.equal(get(rfc, '/foo/0'), 'bar');
+		assert.equal(get(rfc, '/'), 0);
+		assert.equal(get(rfc, '/a~1b'), 1);
+		assert.equal(get(rfc, '/c%d'), 2);
+		assert.equal(get(rfc, '/e^f'), 3);
+		assert.equal(get(rfc, '/g|h'), 4);
+		assert.equal(get(rfc, '/i\\j'), 5);
+		assert.equal(get(rfc, '/k"l'), 6);
+		assert.equal(get(rfc, '/ '), 7);
+		assert.equal(get(rfc, '/m~0n'), 8);
+	});
 });

```

### Candidate B
Check: PASSED
Check output (tail):
```
▶ Rule 1: the empty pointer returns the whole document
  ✔ preserves object and array references (0.339541ms)
  ✔ returns primitive documents unchanged (0.0665ms)
✔ Rule 1: the empty pointer returns the whole document (0.9915ms)
▶ Rule 2: non-empty pointers must start with /
  ✔ rejects missing leading slashes with SyntaxError (0.240959ms)
✔ Rule 2: non-empty pointers must start with / (0.307666ms)
▶ Rule 3: tokens decode RFC 6901 escapes
  ✔ looks up every RFC 6901 section 5 example (0.188875ms)
  ✔ decodes ~1 before ~0 without decoding the result again (0.047959ms)
  ✔ rejects invalid and trailing tilde escapes (0.069834ms)
✔ Rule 3: tokens decode RFC 6901 escapes (0.419ms)
▶ Rule 4: validate the whole pointer before lookup
  ✔ rejects malformed tokens after a missing property (0.273792ms)
  ✔ rejects malformed tokens after hitting primitives or null (0.09875ms)
  ✔ rejects malformed tokens after an invalid array index (0.485ms)
✔ Rule 4: validate the whole pointer before lookup (0.9875ms)
▶ Rule 5: objects expose only own properties and preserve empty tokens
  ✔ ignores inherited built-in and custom properties (0.127416ms)
  ✔ finds own properties even when their names match prototype properties (0.065125ms)
  ✔ supports null-prototype objects and non-enumerable own properties (0.029875ms)
  ✔ retains leading, trailing and consecutive empty tokens (0.036875ms)
  ✔ permits numeric-looking and dash keys on objects (0.0265ms)
✔ Rule 5: objects expose only own properties and preserve empty tokens (0.356291ms)
▶ Rule 6: array tokens must be canonical indexes within bounds
  ✔ looks up zero and multi-digit indexes (0.076542ms)
  ✔ rejects non-index tokens even if they are own array properties (0.054625ms)
  ✔ returns undefined at and past the end, including huge indexes (0.0305ms)
  ✔ treats array holes and inherited indexes as missing (0.026542ms)
✔ Rule 6: array tokens must be canonical indexes within bounds (0.23075ms)
▶ Rule 7: missing steps return undefined and present values stay unchanged
  ✔ returns undefined for missing properties at any depth (0.039542ms)
  ✔ cannot traverse strings, numbers, booleans, null or undefined (0.053292ms)
  ✔ returns present falsy values with strict equality (0.046625ms)
  ✔ traverses mixed objects and arrays, preserving references (0.028916ms)
✔ Rule 7: missing steps return undefined and present values stay unchanged (0.207834ms)
ℹ tests 22
ℹ suites 7
ℹ pass 22
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 172.386833

```
Diff:
```
src/pointer.mjs       |  26 ++++++-
 test/pointer.test.mjs | 184 ++++++++++++++++++++++++++++++++++++++++++++++++--
 2 files changed, 203 insertions(+), 7 deletions(-)
```
```diff
diff --git a/src/pointer.mjs b/src/pointer.mjs
index 94cba8f..dedf30d 100644
--- a/src/pointer.mjs
+++ b/src/pointer.mjs
@@ -1,4 +1,28 @@
 /** Look up a JSON Pointer (RFC 6901) in a document. */
 export function get(doc, pointer) {
-	throw new Error('not implemented');
+	if (pointer === '') return doc;
+	if (!pointer.startsWith('/')) {
+		throw new SyntaxError('A JSON Pointer must start with /');
+	}
+
+	// Validate every token before traversal so misses cannot hide invalid syntax.
+	const tokens = pointer.slice(1).split('/').map((token) => {
+		if (/~(?:[^01]|$)/.test(token)) {
+			throw new SyntaxError('Invalid JSON Pointer escape');
+		}
+		return token.replace(/~1/g, '/').replace(/~0/g, '~');
+	});
+
+	let value = doc;
+	for (const token of tokens) {
+		if (value === null || typeof value !== 'object') return undefined;
+		if (Array.isArray(value)) {
+			if (!/^(0|[1-9][0-9]*)$/.test(token) || Number(token) >= value.length) {
+				return undefined;
+			}
+		}
+		if (!Object.hasOwn(value, token)) return undefined;
+		value = value[token];
+	}
+	return value;
 }
diff --git a/test/pointer.test.mjs b/test/pointer.test.mjs
index 2b0f927..21e978d 100644
--- a/test/pointer.test.mjs
+++ b/test/pointer.test.mjs
@@ -1,13 +1,185 @@
 import assert from 'node:assert/strict';
-import { test } from 'node:test';
+import { describe, test } from 'node:test';
 import { get } from '../src/pointer.mjs';
 
-const doc = { foo: ['bar', 'baz'] };
+describe('Rule 1: the empty pointer returns the whole document', () => {
+	test('preserves object and array references', () => {
+		for (const doc of [{ foo: ['bar'] }, ['bar']]) {
+			assert.strictEqual(get(doc, ''), doc);
+		}
+	});
 
-test('whole document', () => {
-	assert.equal(get(doc, ''), doc);
+	test('returns primitive documents unchanged', () => {
+		for (const doc of ['text', '', 42, 0, true, false, null, undefined]) {
+			assert.strictEqual(get(doc, ''), doc);
+		}
+	});
 });
 
-test('array element', () => {
-	assert.equal(get(doc, '/foo/0'), 'bar');
+describe('Rule 2: non-empty pointers must start with /', () => {
+	test('rejects missing leading slashes with SyntaxError', () => {
+		for (const pointer of ['foo', 'foo/0', '#/foo', ' ', '~1foo']) {
+			assert.throws(() => get({}, pointer), SyntaxError);
+		}
+	});
+});
+
+describe('Rule 3: tokens decode RFC 6901 escapes', () => {
+	const doc = {
+		foo: ['bar', 'baz'],
+		'': 0,
+		'a/b': 1,
+		'c%d': 2,
+		'e^f': 3,
+		'g|h': 4,
+		'i\\j': 5,
+		'k"l': 6,
+		' ': 7,
+		'm~n': 8,
+	};
+
+	test('looks up every RFC 6901 section 5 example', () => {
+		const examples = [
+			['/foo', doc.foo], ['/foo/0', 'bar'], ['/', 0],
+			['/a~1b', 1], ['/c%d', 2], ['/e^f', 3], ['/g|h', 4],
+			['/i\\j', 5], ['/k"l', 6], ['/ ', 7], ['/m~0n', 8],
+		];
+		for (const [pointer, expected] of examples) {
+			assert.strictEqual(get(doc, pointer), expected, pointer);
+		}
+	});
+
+	test('decodes ~1 before ~0 without decoding the result again', () => {
+		assert.strictEqual(get({ '~1': 'tilde-one', '/': 'slash' }, '/~01'), 'tilde-one');
+		assert.strictEqual(get({ '~/~/': 'repeated' }, '/~0~1~0~1'), 'repeated');
+	});
+
+	test('rejects invalid and trailing tilde escapes', () => {
+		for (const pointer of ['/~2', '/~', '/a~x', '/~~0', '/~1~', '/~0~2']) {
+			assert.throws(() => get({}, pointer), SyntaxError, pointer);
+		}
+	});
+});
+
+describe('Rule 4: validate the whole pointer before lookup', () => {
+	test('rejects malformed tokens after a missing property', () => {
+		assert.throws(() => get({}, '/missing/~2'), SyntaxError);
+		assert.throws(() => get({}, '/missing/deeper/~'), SyntaxError);
+	});
+
+	test('rejects malformed tokens after hitting primitives or null', () => {
+		assert.throws(() => get({ a: 1 }, '/a/b/~'), SyntaxError);
+		for (const value of ['text', 1, false, null]) {
+			assert.throws(() => get({ a: value }, '/a/~2'), SyntaxError);
+			assert.throws(() => get(value, '/missing/~'), SyntaxError);
+		}
+	});
+
+	test('rejects malformed tokens after an invalid array index', () => {
+		assert.throws(() => get([], '/01/~2'), SyntaxError);
+		assert.throws(() => get([], '/99/~'), SyntaxError);
+	});
+});
+
+describe('Rule 5: objects expose only own properties and preserve empty tokens', () => {
+	test('ignores inherited built-in and custom properties', () => {
+		for (const key of ['toString', 'constructor', '__proto__', 'hasOwnProperty']) {
+			assert.strictEqual(get({}, `/${key}`), undefined);
+		}
+		assert.strictEqual(get(Object.create({ inherited: 1 }), '/inherited'), undefined);
+	});
+
+	test('finds own properties even when their names match prototype properties', () => {
+		const doc = JSON.parse('{"__proto__":1,"toString":2,"constructor":3,"hasOwnProperty":4}');
+		for (const [key, value] of Object.entries(doc)) {
+			assert.strictEqual(get(doc, `/${key}`), value);
+		}
+	});
+
+	test('supports null-prototype objects and non-enumerable own properties', () => {
+		const doc = Object.create(null);
+		Object.defineProperty(doc, 'hidden', { value: 42 });
+		assert.strictEqual(get(doc, '/hidden'), 42);
+	});
+
+	test('retains leading, trailing and consecutive empty tokens', () => {
+		const empty = { '': 'two empty tokens' };
+		const doc = { '': empty, a: { '': 'trailing token' } };
+		assert.strictEqual(get(doc, '/'), empty);
+		assert.strictEqual(get(doc, '/a/'), 'trailing token');
+		assert.strictEqual(get(doc, '//'), 'two empty tokens');
+	});
+
+	test('permits numeric-looking and dash keys on objects', () => {
+		const doc = { '01': 1, '-': 2, length: 3 };
+		assert.strictEqual(get(doc, '/01'), 1);
+		assert.strictEqual(get(doc, '/-'), 2);
+		assert.strictEqual(get(doc, '/length'), 3);
+	});
+});
+
+describe('Rule 6: array tokens must be canonical indexes within bounds', () => {
+	test('looks up zero and multi-digit indexes', () => {
+		const doc = Array.from({ length: 12 }, (_, index) => `item ${index}`);
+		assert.strictEqual(get(doc, '/0'), 'item 0');
+		assert.strictEqual(get(doc, '/1'), 'item 1');
+		assert.strictEqual(get(doc, '/10'), 'item 10');
+	});
+
+	test('rejects non-index tokens even if they are own array properties', () => {
+		const doc = ['zero', 'one'];
+		for (const token of ['01', '-1', '1.0', '1e0', ' 1', '', '-', '+1', '1\n']) {
+			Object.defineProperty(doc, token, { value: 'not an index', configurable: true });
+			assert.strictEqual(get(doc, `/${token}`), undefined, JSON.stringify(token));
+		}
+		assert.strictEqual(get(doc, '/length'), undefined);
+	});
+
+	test('returns undefined at and past the end, including huge indexes', () => {
+		for (const pointer of ['/2', '/3', '/999999999999999999999999999999999999']) {
+			assert.strictEqual(get(['zero', 'one'], pointer), undefined);
+		}
+		assert.strictEqual(get([], '/0'), undefined);
+	});
+
+	test('treats array holes and inherited indexes as missing', () => {
+		const doc = new Array(1);
+		const prototype = Object.create(Array.prototype);
+		prototype[0] = 'inherited';
+		Object.setPrototypeOf(doc, prototype);
+		assert.strictEqual(get(doc, '/0'), undefined);
+	});
+});
+
+describe('Rule 7: missing steps return undefined and present values stay unchanged', () => {
+	test('returns undefined for missing properties at any depth', () => {
+		assert.strictEqual(get({}, '/missing'), undefined);
+		assert.strictEqual(get({ a: {} }, '/a/missing/deeper'), undefined);
+	});
+
+	test('cannot traverse strings, numbers, booleans, null or undefined', () => {
+		for (const value of ['abc', 42, true, false, null, undefined]) {
+			for (const pointer of ['/0', '/length', '/missing']) {
+				assert.strictEqual(get(value, pointer), undefined);
+				assert.strictEqual(get({ a: value }, `/a${pointer}`), undefined);
+			}
+		}
+	});
+
+	test('returns present falsy values with strict equality', () => {
+		for (const value of [null, false, 0, '']) {
+			assert.strictEqual(get({ a: value }, '/a'), value);
+			assert.strictEqual(get([value], '/0'), value);
+			assert.notStrictEqual(get({ a: value }, '/a'), undefined);
+		}
+	});
+
+	test('traverses mixed objects and arrays, preserving references', () => {
+		const leaf = { result: 'found' };
+		const items = [leaf];
+		const doc = { groups: [{ items }] };
+		assert.strictEqual(get(doc, '/groups/0/items'), items);
+		assert.strictEqual(get(doc, '/groups/0/items/0'), leaf);
+		assert.strictEqual(get(doc, '/groups/0/items/0/result'), 'found');
+	});
 });

```

Decide:
- winner: the better candidate's label, or "" if neither is acceptable. A candidate whose check FAILED cannot win.
- beatsBar: true only if a demanding reviewer, shown the winner next to the reference for this part, would accept it as at least as good. Be strict; "close" is false.
- biggestGap: the single most important gap between the winner (or the best attempt) and the bar, written as an instruction a builder can act on.
- candidates: a 1–10 score and a one-line reason for each.

Answer with JSON only, matching: {"winner":"","beatsBar":false,"biggestGap":"","candidates":[{"label":"","score":0,"reason":""}]}