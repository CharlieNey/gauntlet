// Hidden tests: the builders and the judge never see these. One test per case.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { get } from '../src/pointer.mjs';

// The example document from RFC 6901, section 5, plus a few values of our own.
const doc = JSON.parse(`{
	"foo": ["bar", "baz"], "": 0, "a/b": 1, "c%d": 2, "e^f": 3, "g|h": 4, "i\\\\j": 5, "k\\"l": 6, " ": 7, "m~n": 8,
	"~1": "tilde-one", "nested": { "": { "": "deep" } }, "nil": null, "no": false, "zero": 0, "blank": "",
	"s": "abc", "__proto__": "own"
}`);

const FOUND = [
	['rule 1: whole document', '', doc],
	['RFC: /foo', '/foo', ['bar', 'baz']],
	['RFC: /foo/0', '/foo/0', 'bar'],
	['rule 5: / is the empty key', '/', 0],
	['RFC: /a~1b', '/a~1b', 1],
	['RFC: /c%d', '/c%d', 2],
	['RFC: /e^f', '/e^f', 3],
	['RFC: /g|h', '/g|h', 4],
	['RFC: /i\\j', '/i\\j', 5],
	['RFC: /k"l', '/k"l', 6],
	['RFC: / (space)', '/ ', 7],
	['RFC: /m~0n', '/m~0n', 8],
	['rule 3: ~01 decodes to ~1', '/~01', 'tilde-one'],
	['rule 5: empty keys all the way down', '/nested//', 'deep'],
	['rule 5: an own __proto__ key', '/__proto__', 'own'],
	['rule 7: null is returned', '/nil', null],
	['rule 7: false is returned', '/no', false],
	['rule 7: 0 is returned', '/zero', 0],
	['rule 7: empty string is returned', '/blank', ''],
	['rule 6: last index', '/foo/1', 'baz'],
];
for (const [name, pointer, want] of FOUND) test(name, () => assert.deepEqual(get(doc, pointer), want));

const MISSING = [
	['rule 6: leading zero', '/foo/01'],
	['rule 6: dash', '/foo/-'],
	['rule 6: past the end', '/foo/2'],
	['rule 6: length is not an index', '/foo/length'],
	['rule 6: negative', '/foo/-1'],
	['rule 6: not an integer', '/foo/1.0'],
	['rule 5: missing key', '/nope'],
	['rule 5: inherited toString', '/nested/toString'],
	['rule 5: inherited constructor', '/nested/constructor'],
	['rule 7: through null', '/nil/x'],
	['rule 7: into a string', '/s/length'],
	['rule 7: into a string by index', '/s/0'],
	['rule 7: into a number', '/zero/x'],
	['rule 7: past a missing step', '/nope/deeper'],
];
for (const [name, pointer] of MISSING) test(name, () => assert.equal(get(doc, pointer), undefined));

test('rule 5: inherited __proto__ on a plain object', () => assert.equal(get({}, '/__proto__'), undefined));

const MALFORMED = [
	['rule 2: no leading slash', 'foo'],
	['rule 3: ~2', '/a~2'],
	['rule 3: ~ at the end', '/a~'],
	['rule 4: bad escape after a missing step', '/nope/a~x'],
];
for (const [name, pointer] of MALFORMED) test(name, () => assert.throws(() => get(doc, pointer), SyntaxError));
