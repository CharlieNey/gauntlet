You are the judge in a gauntlet loop. You did not build any of this, and you don't know who did. Judge only what is in front of you: the screenshots, the check results and the code, never claims.

Overall goal: Implement satisfies(version, range) in src/semver.mjs, returning true or false. Rules:
1. A version is MAJOR.MINOR.PATCH (non-negative integers), optionally followed by -PRERELEASE: dot-separated identifiers of [0-9A-Za-z-]. No leading "v", no build metadata. For anything else, return false.
2. Precedence: compare MAJOR, MINOR, PATCH numerically. A version with a prerelease is lower than the same version without one. Prerelease identifiers compare left to right: numeric ones numerically, others as ASCII strings, and a numeric identifier is lower than a non-numeric one. If all compared identifiers are equal, the shorter list is lower. So 1.0.0-alpha < 1.0.0-alpha.1 < 1.0.0-alpha.beta < 1.0.0-beta < 1.0.0-beta.2 < 1.0.0-beta.11 < 1.0.0-rc.1 < 1.0.0.
3. A range is one or more comparator sets joined by ||; it is satisfied if any set is. A set is items separated by whitespace; it is satisfied if every item is.
4. Comparators: <, <=, >, >=, = or no operator (equal), followed by a full version. Whitespace may sit between an operator and its version (">= 1.2.3").
5. X-ranges: *, x, X or an empty set match any version. 1.x or 1 means >=1.0.0 <2.0.0; 1.2.x or 1.2 means >=1.2.0 <1.3.0.
6. Tilde: ~1.2.3 means >=1.2.3 <1.3.0; ~1.2 means >=1.2.0 <1.3.0; ~1 means >=1.0.0 <2.0.0.
7. Caret allows changes that don't modify the left-most non-zero part: ^1.2.3 means >=1.2.3 <2.0.0; ^0.2.3 means >=0.2.3 <0.3.0; ^0.0.3 means >=0.0.3 <0.0.4; ^1.2 means >=1.2.0 <2.0.0; ^0.2 means >=0.2.0 <0.3.0.
8. Hyphen ranges: 1.2.3 - 2.3.4 means >=1.2.3 <=2.3.4. A partial version on the left is filled with zeros (1.2 - 2.3.4 means >=1.2.0 <=2.3.4). A partial version on the right includes everything it names: 1.2.3 - 2.3 means >=1.2.3 <2.4.0, and 1.2.3 - 2 means >=1.2.3 <3.0.0.
9. Prereleases: a version with a prerelease satisfies a comparator set only if it satisfies every item and at least one comparator in that set (after the expansions above) has a prerelease and the same MAJOR.MINOR.PATCH. So 1.2.4-beta does not satisfy ^1.2.3, * does not match 1.0.0-beta, but 1.2.3-beta.2 satisfies >=1.2.3-beta.1.
Add tests in test/ for these rules. Use only Node built-ins; no semver package.
Part: Implement satisfies(version, range) with rule-by-rule tests. Replace the stub in src/semver.mjs with a working `export function satisfies(version, range)` that returns strictly true or false (never throws), using only Node built-ins (no semver package, no new dependencies). It must implement all nine rules of the goal:
(1) Strict version parsing: MAJOR.MINOR.PATCH non-negative integers, optional -PRERELEASE of dot-separated non-empty [0-9A-Za-z-] identifiers; a leading 'v', build metadata (+...), missing parts, empty identifiers, non-strings or any other form return false.
(2) Precedence: numeric major/minor/patch; prerelease lower than release; identifiers compared left to right, numeric numerically, others by ASCII, numeric < non-numeric, shorter list lower when a prefix.
(3) Ranges: sets joined by ||, any set satisfies; items in a set separated by whitespace, all must hold.
(4) Comparators <, <=, >, >=, = or none, with optional whitespace between operator and version (">= 1.2.3").
(5) X-ranges: *, x, X and the empty set match any version; 1.x / 1 => >=1.0.0 <2.0.0; 1.2.x / 1.2 => >=1.2.0 <1.3.0.
(6) Tilde: ~1.2.3 => >=1.2.3 <1.3.0; ~1.2 => >=1.2.0 <1.3.0; ~1 => >=1.0.0 <2.0.0.
(7) Caret: ^1.2.3 => >=1.2.3 <2.0.0; ^0.2.3 => >=0.2.3 <0.3.0; ^0.0.3 => >=0.0.3 <0.0.4; ^1.2 => >=1.2.0 <2.0.0; ^0.2 => >=0.2.0 <0.3.0.
(8) Hyphen ranges: 1.2.3 - 2.3.4 => >=1.2.3 <=2.3.4; partial left zero-filled (1.2 - 2.3.4 => >=1.2.0 <=2.3.4); partial right inclusive of everything named (1.2.3 - 2.3 => >=1.2.3 <2.4.0; 1.2.3 - 2 => >=1.2.3 <3.0.0).
(9) Prerelease gating per comparator set: a prerelease version satisfies a set only if it satisfies every item AND at least one comparator in that set (after expansion) has a prerelease with the same MAJOR.MINOR.PATCH.
An unparseable range must yield false, not an exception.

Also rewrite test/semver.test.mjs (node:test + node:assert) so it has a clearly named describe/test group per rule 1-9, with both true and false assertions for each, including every example literally stated in the goal and the boundary values of each expansion (lower bound included, upper bound excluded/included as specified). Tests must call satisfies only through the public export; expectations must come from the rules, not from the implementation's output.
Done when: The `npm test --silent` output shows all tests passing (fail 0, nonzero pass count, no skipped/todo tests), and the diff shows:
- src/semver.mjs no longer throws 'not implemented', imports nothing outside Node built-ins, and package.json gains no dependencies.
- test/semver.test.mjs contains a named group for each of rules 1-9, each with assertions expecting true and assertions expecting false, and none are weakened (no skip/todo, no try/catch swallowing, no assertions computed from the implementation itself).
- Visible in the test diff as passing assertions, at minimum:
  R1: 'v1.2.3', '1.2', '1.2.3+build', '1.2.3-' / '1.2.3-a..b', and '' as version all give false.
  R2: the full chain 1.0.0-alpha < 1.0.0-alpha.1 < 1.0.0-alpha.beta < 1.0.0-beta < 1.0.0-beta.2 < 1.0.0-beta.11 < 1.0.0-rc.1 < 1.0.0 is checked for adjacent pairs via comparators (e.g. '1.0.0-beta.11' satisfies '>1.0.0-beta.2' and not '<1.0.0-beta.2'), and numeric ordering such as 1.10.0 > 1.9.0.
  R3: an || range where only the second set matches gives true, where none match gives false; a multi-item set fails when one item fails.
  R4: each of <, <=, >, >=, =, and bare version at its boundary, plus '>= 1.2.3' with whitespace.
  R5: '*', 'x', 'X', '' match 1.2.3; '1.x' and '1' accept 1.0.0 and 1.9.9, reject 2.0.0 and 0.9.9; '1.2.x' and '1.2' accept 1.2.0/1.2.9, reject 1.3.0.
  R6: ~1.2.3 (accept 1.2.3, 1.2.9; reject 1.2.2, 1.3.0), ~1.2, ~1 (reject 2.0.0).
  R7: all five caret examples with lower bound accepted and upper bound rejected (e.g. ^0.0.3 rejects 0.0.4, ^0.2.3 rejects 0.3.0, ^1.2 accepts 1.9.0 and rejects 2.0.0).
  R8: all four hyphen examples, including 2.3.4 accepted / 2.3.5 rejected for '1.2.3 - 2.3.4', 2.3.9 accepted / 2.4.0 rejected for '1.2.3 - 2.3', 2.9.9 accepted / 3.0.0 rejected for '1.2.3 - 2', and 1.2.0 accepted for '1.2 - 2.3.4'.
  R9: 1.2.4-beta does not satisfy ^1.2.3; 1.0.0-beta does not satisfy '*'; 1.2.3-beta.2 satisfies '>=1.2.3-beta.1'; 1.2.4-beta does not satisfy '>=1.2.3-beta.1' (different tuple); gating is per set (a prerelease comparator in one || set does not unlock another set).
- Reading the implementation, nothing contradicts a rule: prerelease gating is evaluated per comparator set after expansion, hyphen ranges are recognised before whitespace splitting, operator-space-version is handled, and invalid versions/ranges return false rather than throw.
Round: 1
Reference bar:
There is no reference implementation to compare with: the bar is the numbered rules in the goal. A demanding reviewer accepts an attempt only if every rule holds.

### Candidate A
Check: PASSED
Check output (tail):
```
▶ Rule 1: strict version parsing
  ✔ accepts full versions and valid prerelease identifiers (0.982542ms)
  ✔ rejects invalid versions and non-string inputs without throwing (0.229584ms)
✔ Rule 1: strict version parsing (1.880125ms)
▶ Rule 2: numeric and prerelease precedence
  ✔ checks both directions of every adjacent pair in the stated chain (0.405167ms)
  ✔ compares core numbers and numeric identifiers without precision loss (0.4325ms)
✔ Rule 2: numeric and prerelease precedence (0.937791ms)
▶ Rule 3: OR ranges and AND comparator sets
  ✔ accepts any matching set and requires all items within it (0.090292ms)
  ✔ rejects unparseable ranges, including invalid alternatives (0.090167ms)
✔ Rule 3: OR ranges and AND comparator sets (0.264917ms)
▶ Rule 4: comparators and optional operator whitespace
  ✔ checks equality boundaries for every comparator (0.094667ms)
  ✔ allows whitespace between each operator and its full version (0.0635ms)
✔ Rule 4: comparators and optional operator whitespace (0.249584ms)
▶ Rule 5: wildcard and partial X-ranges
  ✔ wildcards and empty sets accept releases (0.08275ms)
  ✔ major ranges include their lower bound and exclude their upper bound (0.106375ms)
  ✔ minor ranges include their lower bound and exclude their upper bound (0.076083ms)
✔ Rule 5: wildcard and partial X-ranges (0.316333ms)
▶ Rule 6: tilde expansions
  ✔ ~1.2.3 expands to >=1.2.3 <1.3.0 (0.0485ms)
  ✔ ~1.2 expands to >=1.2.0 <1.3.0 (0.034042ms)
  ✔ ~1 expands to >=1.0.0 <2.0.0 (0.033875ms)
✔ Rule 6: tilde expansions (0.15125ms)
▶ Rule 7: caret expansions
  ✔ ^1.2.3 includes 1.2.3 and excludes 2.0.0 (0.04475ms)
  ✔ ^0.2.3 includes 0.2.3 and excludes 0.3.0 (0.018375ms)
  ✔ ^0.0.3 includes 0.0.3 and excludes 0.0.4 (0.020083ms)
  ✔ ^1.2 includes 1.2.0 and excludes 2.0.0 (0.01725ms)
  ✔ ^0.2 includes 0.2.0 and excludes 0.3.0 (0.029542ms)
✔ Rule 7: caret expansions (0.175583ms)
▶ Rule 8: hyphen ranges and partial endpoints
  ✔ 1.2.3 - 2.3.4 includes both full endpoints (0.06775ms)
  ✔ 1.2 - 2.3.4 zero-fills the lower endpoint (0.043542ms)
  ✔ 1.2.3 - 2.3 includes the entire upper minor (0.037ms)
  ✔ 1.2.3 - 2 includes the entire upper major (0.036667ms)
  ✔ recognizes hyphens within sets and rejects malformed endpoints (0.049417ms)
✔ Rule 8: hyphen ranges and partial endpoints (0.282541ms)
▶ Rule 9: prerelease gating per expanded comparator set
  ✔ requires a prerelease comparator with the same core tuple (0.04825ms)
  ✔ never carries prerelease admission across OR sets (0.033417ms)
  ✔ uses comparator prereleases after tilde, caret and hyphen expansion (0.062167ms)
✔ Rule 9: prerelease gating per expanded comparator set (0.177166ms)
ℹ tests 27
ℹ suites 9
ℹ pass 27
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 76.317625

```
Diff:
```
src/semver.mjs       | 144 ++++++++++++++++++++++++++++++-
 test/semver.test.mjs | 233 +++++++++++++++++++++++++++++++++++++++++++++++++--
 2 files changed, 369 insertions(+), 8 deletions(-)
```
```diff
diff --git a/src/semver.mjs b/src/semver.mjs
index 6017b89..6542389 100644
--- a/src/semver.mjs
+++ b/src/semver.mjs
@@ -1,4 +1,144 @@
-/** Does `version` satisfy `range`? */
+const versionPattern = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/;
+const partialPattern = /^(\d+|[xX*])(?:\.(\d+|[xX*]))?(?:\.(\d+|[xX*]))?(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/;
+
+function parseVersion(text) {
+	const match = versionPattern.exec(text);
+	if (!match || match[0] !== text) return null;
+	return {
+		core: match.slice(1, 4).map(BigInt),
+		prerelease: match[4] ? match[4].split('.') : [],
+	};
+}
+
+function parsePartial(text) {
+	const match = partialPattern.exec(text);
+	if (!match || match[0] !== text) return null;
+	const parts = match.slice(1, 4).filter(part => part !== undefined);
+	const wildcard = parts.findIndex(part => /^[xX*]$/.test(part));
+	if (wildcard !== -1 && parts.slice(wildcard).some(part => !/^[xX*]$/.test(part))) return null;
+	const precision = wildcard === -1 ? parts.length : wildcard;
+	if (match[4] && (precision !== 3 || wildcard !== -1)) return null;
+	return {
+		version: {
+			core: [0, 1, 2].map(index => index < precision ? BigInt(parts[index]) : 0n),
+			prerelease: match[4] ? match[4].split('.') : [],
+		},
+		precision,
+		wildcard: wildcard !== -1,
+	};
+}
+
+function compareNumber(left, right) {
+	return left < right ? -1 : left > right ? 1 : 0;
+}
+
+function compare(left, right) {
+	for (let index = 0; index < 3; index++) {
+		const order = compareNumber(left.core[index], right.core[index]);
+		if (order) return order;
+	}
+	const a = left.prerelease;
+	const b = right.prerelease;
+	if (!a.length || !b.length) return a.length ? -1 : b.length ? 1 : 0;
+	for (let index = 0; index < Math.min(a.length, b.length); index++) {
+		const numericA = /^\d+$/.test(a[index]);
+		const numericB = /^\d+$/.test(b[index]);
+		let order;
+		if (numericA && numericB) order = compareNumber(BigInt(a[index]), BigInt(b[index]));
+		else if (numericA !== numericB) order = numericA ? -1 : 1;
+		else order = compareNumber(a[index], b[index]);
+		if (order) return order;
+	}
+	return compareNumber(a.length, b.length);
+}
+
+function upperBound(version, index) {
+	return {
+		core: version.core.map((part, position) => position < index ? part : position === index ? part + 1n : 0n),
+		prerelease: [],
+	};
+}
+
+function expandItem(item) {
+	const match = /^([<>]=?|=|~|\^)?(.+)$/.exec(item);
+	if (!match) return null;
+	const operator = match[1] || '';
+	const partial = parsePartial(match[2]);
+	if (!partial) return null;
+	const { version, precision } = partial;
+	if (operator === '~' || operator === '^') {
+		if (partial.wildcard || precision === 0) return null;
+		let index = precision >= 2 ? 1 : 0;
+		if (operator === '^') {
+			index = version.core.slice(0, precision).findIndex(part => part !== 0n);
+			if (index === -1) index = precision - 1;
+		}
+		return [{ operator: '>=', version }, { operator: '<', version: upperBound(version, index) }];
+	}
+	if (operator) {
+		if (precision !== 3 || partial.wildcard) return null;
+		return [{ operator, version }];
+	}
+	if (precision === 0) return [];
+	if (precision === 3) return [{ operator: '=', version }];
+	return [{ operator: '>=', version }, { operator: '<', version: upperBound(version, precision - 1) }];
+}
+
+function parseSet(text) {
+	const comparators = [];
+	let valid = true;
+	// Extract hyphen ranges before splitting the remaining whitespace-separated items.
+	const rest = text.replace(/(\S+)\s+-\s+(\S+)/g, (_, left, right) => {
+		const lower = parsePartial(left);
+		const upper = parsePartial(right);
+		if (!lower || !upper || lower.wildcard || upper.wildcard) {
+			valid = false;
+			return ' ';
+		}
+		comparators.push({ operator: '>=', version: lower.version });
+		comparators.push(upper.precision === 3
+			? { operator: '<=', version: upper.version }
+			: { operator: '<', version: upperBound(upper.version, upper.precision - 1) });
+		return ' ';
+	});
+	if (!valid) return null;
+	const items = rest.trim() ? rest.trim().split(/\s+/) : [];
+	for (let index = 0; index < items.length; index++) {
+		let item = items[index];
+		if (/^(?:[<>]=?|=|~|\^)$/.test(item)) {
+			if (++index === items.length) return null;
+			item += items[index];
+		}
+		const expanded = expandItem(item);
+		if (!expanded) return null;
+		comparators.push(...expanded);
+	}
+	return comparators;
+}
+
+function matchesComparator(version, comparator) {
+	const order = compare(version, comparator.version);
+	switch (comparator.operator) {
+		case '<': return order < 0;
+		case '<=': return order <= 0;
+		case '>': return order > 0;
+		case '>=': return order >= 0;
+		case '=': return order === 0;
+		default: return false;
+	}
+}
+
+/** Does `version` satisfy `range`? Invalid inputs return false. */
 export function satisfies(version, range) {
-	throw new Error('not implemented');
+	if (typeof version !== 'string' || typeof range !== 'string') return false;
+	const parsed = parseVersion(version);
+	if (!parsed) return false;
+	const sets = range.split('||').map(parseSet);
+	if (sets.some(set => set === null)) return false;
+	return sets.some(set => {
+		if (!set.every(comparator => matchesComparator(parsed, comparator))) return false;
+		return parsed.prerelease.length === 0 || set.some(comparator =>
+			comparator.version.prerelease.length > 0 &&
+			comparator.version.core.every((part, index) => part === parsed.core[index]));
+	});
 }
diff --git a/test/semver.test.mjs b/test/semver.test.mjs
index e95790d..b9c6940 100644
--- a/test/semver.test.mjs
+++ b/test/semver.test.mjs
@@ -1,12 +1,233 @@
 import assert from 'node:assert/strict';
-import { test } from 'node:test';
+import { describe, test } from 'node:test';
 import { satisfies } from '../src/semver.mjs';
 
-test('caret', () => {
-	assert.equal(satisfies('1.2.3', '^1.0.0'), true);
-	assert.equal(satisfies('2.0.0', '^1.0.0'), false);
+describe('Rule 1: strict version parsing', () => {
+	test('accepts full versions and valid prerelease identifiers', () => {
+		for (const version of ['0.0.0', '1.2.3', '10.20.30', '01.002.0003', '1.2.3-alpha.1', '1.2.3-AZ.az.09.a-b.-']) {
+			assert.equal(satisfies(version, `=${version}`), true, version);
+		}
+	});
+
+	test('rejects invalid versions and non-string inputs without throwing', () => {
+		for (const version of ['v1.2.3', '1.2', '1.2.3+build', '1.2.3-', '1.2.3-a..b', '', '1', '1.2.3.4', '-1.2.3', '1.-2.3', '1.2.-3', '1.2.3-a_b', '1.2.3-.a', '1.2.3-a.', ' 1.2.3', '1.2.3 ', '1.2.3\n', '1.2.3-α', null, undefined, 123, true, {}, [], Symbol('version')]) {
+			assert.equal(satisfies(version, '*'), false, String(version));
+		}
+	});
+});
+
+describe('Rule 2: numeric and prerelease precedence', () => {
+	test('checks both directions of every adjacent pair in the stated chain', () => {
+		const pairs = [
+			['1.0.0-alpha', '1.0.0-alpha.1'],
+			['1.0.0-alpha.1', '1.0.0-alpha.beta'],
+			['1.0.0-alpha.beta', '1.0.0-beta'],
+			['1.0.0-beta', '1.0.0-beta.2'],
+			['1.0.0-beta.2', '1.0.0-beta.11'],
+			['1.0.0-beta.11', '1.0.0-rc.1'],
+			['1.0.0-rc.1', '1.0.0'],
+		];
+		for (const [lower, higher] of pairs) {
+			assert.equal(satisfies(higher, `>${lower}`), true, `${higher} > ${lower}`);
+			assert.equal(satisfies(higher, `<${lower}`), false, `${higher} < ${lower}`);
+			// The additional comparator admits the lower prerelease tuple (rule 9).
+			assert.equal(satisfies(lower, `<${higher} >=${lower}`), true, `${lower} < ${higher}`);
+			assert.equal(satisfies(lower, `>${higher} >=${lower}`), false, `${lower} > ${higher}`);
+		}
+	});
+
+	test('compares core numbers and numeric identifiers without precision loss', () => {
+		assert.equal(satisfies('1.10.0', '>1.9.0'), true);
+		assert.equal(satisfies('1.10.0', '<1.9.0'), false);
+		assert.equal(satisfies('10.0.0', '>9.99.99'), true);
+		assert.equal(satisfies('1.0.10', '>1.0.9'), true);
+		assert.equal(satisfies('9007199254740993.0.0', '>9007199254740992.0.0'), true);
+		assert.equal(satisfies('9007199254740992.0.0', '=9007199254740993.0.0'), false);
+		assert.equal(satisfies('1.0.0-9007199254740993', '>1.0.0-9007199254740992'), true);
+		assert.equal(satisfies('1.0.0-9007199254740992', '=1.0.0-9007199254740993'), false);
+		assert.equal(satisfies('1.0.0-2', '<1.0.0-a'), true);
+		assert.equal(satisfies('1.0.0-2', '>1.0.0-a'), false);
+		assert.equal(satisfies('1.0.0-Z', '<1.0.0-a'), true);
+		assert.equal(satisfies('1.0.0-Z', '>1.0.0-a'), false);
+		assert.equal(satisfies('1.0.0-01', '=1.0.0-1'), true);
+	});
+});
+
+describe('Rule 3: OR ranges and AND comparator sets', () => {
+	test('accepts any matching set and requires all items within it', () => {
+		assert.equal(satisfies('2.5.0', '>=1.0.0 <2.0.0 || >=2.0.0 <3.0.0'), true);
+		assert.equal(satisfies('3.0.0', '>=1.0.0 <2.0.0 || >=2.0.0 <3.0.0'), false);
+		assert.equal(satisfies('1.2.3', '>=1.0.0 <2.0.0'), true);
+		assert.equal(satisfies('2.0.0', '>=1.0.0 <2.0.0'), false);
+		assert.equal(satisfies('1.2.3', '\t>=1.0.0\n<2.0.0  '), true);
+		assert.equal(satisfies('1.2.3', '>2.0.0 <1.0.0'), false);
+	});
+
+	test('rejects unparseable ranges, including invalid alternatives', () => {
+		for (const range of ['garbage', '>=', '><1.2.3', '!=1.2.3', '1.2.3 | 2.0.0', '1.2.3 || garbage', 'garbage || *', '1.2.3 ||| 2.0.0', '1.2.3+build', '>=v1.2.3', '1.2.3-a..b', null, undefined, 123, {}, [], Symbol('range')]) {
+			assert.equal(satisfies('1.2.3', range), false, String(range));
+		}
+	});
+});
+
+describe('Rule 4: comparators and optional operator whitespace', () => {
+	test('checks equality boundaries for every comparator', () => {
+		for (const [range, expected] of [['<1.2.3', false], ['<=1.2.3', true], ['>1.2.3', false], ['>=1.2.3', true], ['=1.2.3', true], ['1.2.3', true]]) {
+			assert.equal(satisfies('1.2.3', range), expected, range);
+		}
+		assert.equal(satisfies('1.2.2', '<1.2.3'), true);
+		assert.equal(satisfies('1.2.4', '<=1.2.3'), false);
+		assert.equal(satisfies('1.2.4', '>1.2.3'), true);
+		assert.equal(satisfies('1.2.2', '>=1.2.3'), false);
+		assert.equal(satisfies('1.2.4', '=1.2.3'), false);
+		assert.equal(satisfies('1.2.2', '1.2.3'), false);
+	});
+
+	test('allows whitespace between each operator and its full version', () => {
+		for (const [range, version] of [['< 1.2.3', '1.2.2'], ['<= 1.2.3', '1.2.3'], ['> 1.2.3', '1.2.4'], ['>= 1.2.3', '1.2.3'], ['= 1.2.3', '1.2.3']]) {
+			assert.equal(satisfies(version, range), true, range);
+		}
+		assert.equal(satisfies('1.2.2', '>= 1.2.3'), false);
+		assert.equal(satisfies('1.2.3', '>= 1.2.3 < 2.0.0'), true);
+		assert.equal(satisfies('2.0.0', '>= 1.2.3 < 2.0.0'), false);
+	});
+});
+
+describe('Rule 5: wildcard and partial X-ranges', () => {
+	test('wildcards and empty sets accept releases', () => {
+		for (const range of ['*', 'x', 'X', '', '  \t\n']) {
+			assert.equal(satisfies('1.2.3', range), true, range);
+			assert.equal(satisfies('1.0.0-beta', range), false, range);
+		}
+		assert.equal(satisfies('1.2.3', '<1.0.0 || '), true);
+	});
+
+	test('major ranges include their lower bound and exclude their upper bound', () => {
+		for (const range of ['1.x', '1']) {
+			assert.equal(satisfies('1.0.0', range), true, range);
+			assert.equal(satisfies('1.9.9', range), true, range);
+			assert.equal(satisfies('2.0.0', range), false, range);
+			assert.equal(satisfies('0.9.9', range), false, range);
+		}
+	});
+
+	test('minor ranges include their lower bound and exclude their upper bound', () => {
+		for (const range of ['1.2.x', '1.2']) {
+			assert.equal(satisfies('1.2.0', range), true, range);
+			assert.equal(satisfies('1.2.9', range), true, range);
+			assert.equal(satisfies('1.3.0', range), false, range);
+			assert.equal(satisfies('1.1.9', range), false, range);
+		}
+		assert.equal(satisfies('1.9.9', '1.X'), true);
+		assert.equal(satisfies('1.2.9', '1.2.*'), true);
+		assert.equal(satisfies('1.2.3', '1.x.3'), false);
+	});
 });
 
-test('a comparator set', () => {
-	assert.equal(satisfies('1.2.3', '>=1.0.0 <2.0.0'), true);
+describe('Rule 6: tilde expansions', () => {
+	test('~1.2.3 expands to >=1.2.3 <1.3.0', () => {
+		assert.equal(satisfies('1.2.3', '~1.2.3'), true);
+		assert.equal(satisfies('1.2.9', '~1.2.3'), true);
+		assert.equal(satisfies('1.2.2', '~1.2.3'), false);
+		assert.equal(satisfies('1.3.0', '~1.2.3'), false);
+	});
+
+	test('~1.2 expands to >=1.2.0 <1.3.0', () => {
+		assert.equal(satisfies('1.2.0', '~1.2'), true);
+		assert.equal(satisfies('1.2.9', '~1.2'), true);
+		assert.equal(satisfies('1.1.9', '~1.2'), false);
+		assert.equal(satisfies('1.3.0', '~1.2'), false);
+	});
+
+	test('~1 expands to >=1.0.0 <2.0.0', () => {
+		assert.equal(satisfies('1.0.0', '~1'), true);
+		assert.equal(satisfies('1.9.9', '~1'), true);
+		assert.equal(satisfies('0.9.9', '~1'), false);
+		assert.equal(satisfies('2.0.0', '~1'), false);
+	});
+});
+
+describe('Rule 7: caret expansions', () => {
+	for (const [range, lower, inside, below, upper] of [
+		['^1.2.3', '1.2.3', '1.9.9', '1.2.2', '2.0.0'],
+		['^0.2.3', '0.2.3', '0.2.9', '0.2.2', '0.3.0'],
+		['^0.0.3', '0.0.3', '0.0.3', '0.0.2', '0.0.4'],
+		['^1.2', '1.2.0', '1.9.0', '1.1.9', '2.0.0'],
+		['^0.2', '0.2.0', '0.2.9', '0.1.9', '0.3.0'],
+	]) {
+		test(`${range} includes ${lower} and excludes ${upper}`, () => {
+			assert.equal(satisfies(lower, range), true);
+			assert.equal(satisfies(inside, range), true);
+			assert.equal(satisfies(below, range), false);
+			assert.equal(satisfies(upper, range), false);
+		});
+	}
+});
+
+describe('Rule 8: hyphen ranges and partial endpoints', () => {
+	test('1.2.3 - 2.3.4 includes both full endpoints', () => {
+		assert.equal(satisfies('1.2.3', '1.2.3 - 2.3.4'), true);
+		assert.equal(satisfies('2.3.4', '1.2.3 - 2.3.4'), true);
+		assert.equal(satisfies('1.2.2', '1.2.3 - 2.3.4'), false);
+		assert.equal(satisfies('2.3.5', '1.2.3 - 2.3.4'), false);
+	});
+
+	test('1.2 - 2.3.4 zero-fills the lower endpoint', () => {
+		assert.equal(satisfies('1.2.0', '1.2 - 2.3.4'), true);
+		assert.equal(satisfies('2.3.4', '1.2 - 2.3.4'), true);
+		assert.equal(satisfies('1.1.9', '1.2 - 2.3.4'), false);
+		assert.equal(satisfies('2.3.5', '1.2 - 2.3.4'), false);
+	});
+
+	test('1.2.3 - 2.3 includes the entire upper minor', () => {
+		assert.equal(satisfies('1.2.3', '1.2.3 - 2.3'), true);
+		assert.equal(satisfies('2.3.9', '1.2.3 - 2.3'), true);
+		assert.equal(satisfies('1.2.2', '1.2.3 - 2.3'), false);
+		assert.equal(satisfies('2.4.0', '1.2.3 - 2.3'), false);
+	});
+
+	test('1.2.3 - 2 includes the entire upper major', () => {
+		assert.equal(satisfies('1.2.3', '1.2.3 - 2'), true);
+		assert.equal(satisfies('2.9.9', '1.2.3 - 2'), true);
+		assert.equal(satisfies('1.2.2', '1.2.3 - 2'), false);
+		assert.equal(satisfies('3.0.0', '1.2.3 - 2'), false);
+	});
+
+	test('recognizes hyphens within sets and rejects malformed endpoints', () => {
+		assert.equal(satisfies('1.5.0', '1 - 2 <2.0.0'), true);
+		assert.equal(satisfies('2.0.0', '1 - 2 <2.0.0'), false);
+		assert.equal(satisfies('3.2.0', '1 - 2 || 3 - 4'), true);
+		for (const range of ['1.2.3 -', '- 2.3.4', '1.2.3 - invalid', 'invalid - 2.3.4', '2.3.4 - 1.2.3']) {
+			assert.equal(satisfies('1.2.3', range), false, range);
+		}
+	});
+});
+
+describe('Rule 9: prerelease gating per expanded comparator set', () => {
+	test('requires a prerelease comparator with the same core tuple', () => {
+		assert.equal(satisfies('1.2.4-beta', '^1.2.3'), false);
+		assert.equal(satisfies('1.0.0-beta', '*'), false);
+		assert.equal(satisfies('1.2.3-beta.2', '>=1.2.3-beta.1'), true);
+		assert.equal(satisfies('1.2.4-beta', '>=1.2.3-beta.1'), false);
+		assert.equal(satisfies('1.2.3-beta.0', '>=1.2.3-beta.1'), false);
+		assert.equal(satisfies('1.2.3', '>=1.2.3-beta.1'), true);
+	});
+
+	test('never carries prerelease admission across OR sets', () => {
+		assert.equal(satisfies('1.2.3-beta.2', '<1.0.0 >=1.2.3-beta.1 || >=1.0.0'), false);
+		assert.equal(satisfies('1.2.3-beta.2', '>=1.0.0 || <1.0.0 >=1.2.3-beta.1'), false);
+		assert.equal(satisfies('1.2.3-beta.2', '<1.0.0 || >=1.2.3-beta.1'), true);
+	});
+
+	test('uses comparator prereleases after tilde, caret and hyphen expansion', () => {
+		for (const range of ['~1.2.3-beta.1', '^1.2.3-beta.1', '1.2.3-beta.1 - 1.3.0']) {
+			assert.equal(satisfies('1.2.3-beta.2', range), true, range);
+			assert.equal(satisfies('1.2.3-beta.0', range), false, range);
+			assert.equal(satisfies('1.2.4-beta', range), false, range);
+		}
+		assert.equal(satisfies('1.2.3-beta.2', '1.0.0 - 1.2.3-beta.3'), true);
+		assert.equal(satisfies('1.2.3-beta.4', '1.0.0 - 1.2.3-beta.3'), false);
+		assert.equal(satisfies('1.2.3-beta.2', '=1.2.3-beta.2'), true);
+		assert.equal(satisfies('1.2.3-beta.2', '=1.2.3-beta.1'), false);
+	});
 });

```

### Candidate B
Check: PASSED
Check output (tail):
```
084041ms)
✔ rule 1: version syntax (1.976417ms)
▶ rule 2: precedence
  ✔ MAJOR, MINOR and PATCH compare numerically, left to right (0.120125ms)
  ✔ a prerelease is lower than the same version without one (0.065208ms)
  ✔ 1.0.0-alpha < 1.0.0-alpha.1 < 1.0.0-alpha.beta < 1.0.0-beta < 1.0.0-beta.2 < 1.0.0-beta.11 < 1.0.0-rc.1 < 1.0.0 (0.137417ms)
  ✔ numeric identifiers compare numerically and are lower than non-numeric ones (0.070625ms)
  ✔ non-numeric identifiers compare as ASCII strings (0.041959ms)
  ✔ when all compared identifiers are equal, the shorter list is lower (0.045583ms)
✔ rule 2: precedence (0.618959ms)
▶ rule 3: ranges and comparator sets
  ✔ a range is satisfied if any || set is (0.126958ms)
  ✔ a range is not satisfied if no || set is (0.034917ms)
  ✔ a set is satisfied only if every whitespace-separated item is (0.04425ms)
  ✔ a range that cannot be parsed gives false (0.058458ms)
✔ rule 3: ranges and comparator sets (0.310666ms)
▶ rule 4: comparators
  ✔ < excludes its version (0.042875ms)
  ✔ <= includes its version (0.022208ms)
  ✔ > excludes its version (0.022917ms)
  ✔ >= includes its version (0.023792ms)
  ✔ = matches only its version (0.03025ms)
  ✔ a version with no operator means equal (0.026167ms)
  ✔ whitespace may sit between an operator and its version (0.0505ms)
✔ rule 4: comparators (0.2825ms)
▶ rule 5: X-ranges
  ✔ *, x, X and the empty set match any version (0.04025ms)
  ✔ 1.x and 1 mean >=1.0.0 <2.0.0 (0.049ms)
  ✔ 1.2.x and 1.2 mean >=1.2.0 <1.3.0 (0.057959ms)
✔ rule 5: X-ranges (0.181042ms)
▶ rule 6: tilde ranges
  ✔ ~1.2.3 means >=1.2.3 <1.3.0 (0.040292ms)
  ✔ ~1.2 means >=1.2.0 <1.3.0 (0.026333ms)
  ✔ ~1 means >=1.0.0 <2.0.0 (0.02475ms)
✔ rule 6: tilde ranges (0.124416ms)
▶ rule 7: caret ranges
  ✔ ^1.2.3 means >=1.2.3 <2.0.0 (0.058833ms)
  ✔ ^0.2.3 means >=0.2.3 <0.3.0 (0.035875ms)
  ✔ ^0.0.3 means >=0.0.3 <0.0.4 (0.029125ms)
  ✔ ^1.2 means >=1.2.0 <2.0.0 (0.029583ms)
  ✔ ^0.2 means >=0.2.0 <0.3.0 (0.027ms)
✔ rule 7: caret ranges (0.2325ms)
▶ rule 8: hyphen ranges
  ✔ 1.2.3 - 2.3.4 means >=1.2.3 <=2.3.4 (0.064834ms)
  ✔ a partial left end is filled with zeros: 1.2 - 2.3.4 means >=1.2.0 <=2.3.4 (0.029916ms)
  ✔ a partial right end includes everything it names: 1.2.3 - 2.3 means >=1.2.3 <2.4.0 (0.175083ms)
  ✔ a partial right end includes everything it names: 1.2.3 - 2 means >=1.2.3 <3.0.0 (0.027833ms)
  ✔ a hyphen range can be one set of several (0.037959ms)
✔ rule 8: hyphen ranges (0.386167ms)
▶ rule 9: prereleases
  ✔ a prerelease needs a comparator with a prerelease on the same MAJOR.MINOR.PATCH (0.056917ms)
  ✔ a prerelease must still satisfy every item in the set (0.03225ms)
  ✔ the prerelease comparator can come from a tilde, caret or hyphen expansion (0.038625ms)
  ✔ releases are not affected (0.019125ms)
  ✔ the prerelease check is made per comparator set (0.028292ms)
✔ rule 9: prereleases (0.218042ms)
ℹ tests 45
ℹ suites 9
ℹ pass 45
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 72.000125

```
Diff:
```
src/semver.mjs       | 232 ++++++++++++++++++++++++++-
 test/semver.test.mjs | 440 ++++++++++++++++++++++++++++++++++++++++++++++++++-
 2 files changed, 664 insertions(+), 8 deletions(-)
```
```diff
diff --git a/src/semver.mjs b/src/semver.mjs
index 6017b89..c292b81 100644
--- a/src/semver.mjs
+++ b/src/semver.mjs
@@ -1,4 +1,232 @@
-/** Does `version` satisfy `range`? */
+// A version is MAJOR.MINOR.PATCH with an optional -PRERELEASE (rule 1). The
+// three numbers are written canonically (no leading zeros, as in SemVer);
+// prerelease identifiers are any non-empty run of [0-9A-Za-z-].
+const VERSION = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/;
+const NUMBER = /^(?:0|[1-9]\d*)$/;
+const NUMERIC_IDENTIFIER = /^\d+$/;
+const WILDCARD = /^[xX*]$/;
+
+// "A - B" with whitespace around the dash, as whole tokens (rule 8).
+const HYPHEN = /(?<!\S)(\S+)\s+-\s+(\S+)(?!\S)/g;
+// An operator standing alone, to be joined to the version after it (rule 4).
+const LONE_OPERATOR = /^(?:<=|>=|<|>|=|~|\^)$/;
+const ITEM = /^(<=|>=|<|>|=|~|\^)?(.*)$/s;
+
+/**
+ * Does `version` satisfy `range`? Always returns true or false; a version or
+ * range that cannot be parsed, or a non-string argument, gives false.
+ */
 export function satisfies(version, range) {
-	throw new Error('not implemented');
+	if (typeof version !== 'string' || typeof range !== 'string') return false;
+	const parsed = parseVersion(version);
+	if (!parsed) return false;
+	const sets = parseRange(range);
+	if (!sets) return false;
+	return sets.some((set) => testSet(set, parsed));
+}
+
+function makeVersion(major, minor, patch, prerelease = []) {
+	return { major, minor, patch, prerelease };
+}
+
+/** Parse a full version (rule 1), or return null. Numbers are BigInts. */
+function parseVersion(text) {
+	const match = VERSION.exec(text);
+	if (!match) return null;
+	const [, major, minor, patch, prerelease] = match;
+	return makeVersion(
+		BigInt(major),
+		BigInt(minor),
+		BigInt(patch),
+		prerelease === undefined ? [] : prerelease.split('.'),
+	);
+}
+
+/**
+ * Parse a possibly partial version as used in ranges: "1.2.3-beta", "1.2",
+ * "1.x", "1.2.*", "*". Missing numbers are filled with zeros; `parts` says how
+ * many were given (0-3). Only a full version may carry a prerelease.
+ */
+function parsePartial(text) {
+	const full = parseVersion(text);
+	if (full) return { ...full, parts: 3 };
+
+	const pieces = text.split('.');
+	if (pieces.length > 3) return null;
+	const numbers = [];
+	let wildcard = false;
+	for (const piece of pieces) {
+		if (WILDCARD.test(piece)) wildcard = true;
+		else if (wildcard || !NUMBER.test(piece)) return null;
+		else numbers.push(BigInt(piece));
+	}
+	const [major = 0n, minor = 0n, patch = 0n] = numbers;
+	return { ...makeVersion(major, minor, patch), parts: numbers.length };
+}
+
+/** Rule 2: negative, zero or positive as `a` is lower, equal or higher. */
+function compareVersions(a, b) {
+	return (
+		compareNumbers(a.major, b.major) ||
+		compareNumbers(a.minor, b.minor) ||
+		compareNumbers(a.patch, b.patch) ||
+		comparePrereleases(a.prerelease, b.prerelease)
+	);
+}
+
+function compareNumbers(a, b) {
+	return a < b ? -1 : a > b ? 1 : 0;
+}
+
+function comparePrereleases(a, b) {
+	// A version without a prerelease is higher than one with.
+	if (a.length === 0 || b.length === 0) return Math.sign(b.length - a.length);
+	for (let i = 0; i < Math.min(a.length, b.length); i++) {
+		const order = compareIdentifiers(a[i], b[i]);
+		if (order !== 0) return order;
+	}
+	// All compared identifiers equal: the shorter list is lower.
+	return Math.sign(a.length - b.length);
+}
+
+function compareIdentifiers(a, b) {
+	const aNumeric = NUMERIC_IDENTIFIER.test(a);
+	const bNumeric = NUMERIC_IDENTIFIER.test(b);
+	if (aNumeric && bNumeric) return compareNumbers(BigInt(a), BigInt(b));
+	if (aNumeric) return -1;
+	if (bNumeric) return 1;
+	return a < b ? -1 : a > b ? 1 : 0; // ASCII order for ASCII-only identifiers
+}
+
+/** Rule 3: a range is a list of comparator sets, or null if unparseable. */
+function parseRange(text) {
+	const sets = [];
+	for (const setText of text.split('||')) {
+		const set = parseSet(setText);
+		if (!set) return null;
+		sets.push(set);
+	}
+	return sets;
+}
+
+/**
+ * Expand one comparator set into plain comparators ({ operator, version } with
+ * operator <, <=, >, >= or =), or return null if any item is unparseable. An
+ * empty list matches any version.
+ */
+function parseSet(text) {
+	const comparators = [];
+	let valid = true;
+
+	// Hyphen ranges contain whitespace, so take them out before splitting.
+	const rest = text.replace(HYPHEN, (_, low, high) => {
+		const expanded = expandHyphen(low, high);
+		if (expanded) comparators.push(...expanded);
+		else valid = false;
+		return ' ';
+	});
+	if (!valid) return null;
+
+	const tokens = rest.split(/\s+/).filter((token) => token !== '');
+	for (let i = 0; i < tokens.length; i++) {
+		let item = tokens[i];
+		if (LONE_OPERATOR.test(item) && i + 1 < tokens.length) item += tokens[++i];
+		const expanded = expandItem(item);
+		if (!expanded) return null;
+		comparators.push(...expanded);
+	}
+	return comparators;
+}
+
+/** One whitespace-free item: a comparator, X-range, tilde or caret range. */
+function expandItem(item) {
+	const [, operator = '', text] = ITEM.exec(item);
+	const partial = parsePartial(text);
+	if (!partial) return null;
+	switch (operator) {
+		case '':
+			// Rule 4 (bare full version means =) and rule 5 (X-ranges).
+			return partial.parts === 3
+				? [{ operator: '=', version: partial }]
+				: span(partial, partial.parts);
+		case '~':
+			// Rule 6: keep MAJOR.MINOR if given, else MAJOR.
+			return span(partial, Math.min(partial.parts, 2));
+		case '^':
+			// Rule 7: keep everything up to the left-most non-zero part.
+			return span(partial, caretKept(partial));
+		default:
+			// Rule 4: <, <=, >, >= and = take a full version.
+			return partial.parts === 3 ? [{ operator, version: partial }] : null;
+	}
+}
+
+/** How many leading parts a caret range holds fixed. */
+function caretKept({ major, minor, parts }) {
+	if (major !== 0n || parts === 1) return 1;
+	if (minor !== 0n || parts === 2) return 2;
+	return 3;
+}
+
+/**
+ * >=lower <next, where next increments the last of the first `kept` parts.
+ * With nothing kept (a bare wildcard) there is no constraint.
+ */
+function span(lower, kept) {
+	if (kept === 0) return [];
+	return [
+		{ operator: '>=', version: lower },
+		{ operator: '<', version: bump(lower, kept) },
+	];
+}
+
+function bump({ major, minor, patch }, kept) {
+	if (kept === 1) return makeVersion(major + 1n, 0n, 0n);
+	if (kept === 2) return makeVersion(major, minor + 1n, 0n);
+	return makeVersion(major, minor, patch + 1n);
+}
+
+/** Rule 8: zero-fill a partial lower end; a partial upper end includes all it names. */
+function expandHyphen(lowText, highText) {
+	const low = parsePartial(lowText);
+	const high = parsePartial(highText);
+	if (!low || !high) return null;
+	const comparators = [];
+	if (low.parts > 0) comparators.push({ operator: '>=', version: low });
+	if (high.parts === 3) comparators.push({ operator: '<=', version: high });
+	else if (high.parts > 0) comparators.push({ operator: '<', version: bump(high, high.parts) });
+	return comparators;
+}
+
+function testComparator({ operator, version: bound }, version) {
+	const order = compareVersions(version, bound);
+	switch (operator) {
+		case '<':
+			return order < 0;
+		case '<=':
+			return order <= 0;
+		case '>':
+			return order > 0;
+		case '>=':
+			return order >= 0;
+		default:
+			return order === 0;
+	}
+}
+
+/**
+ * Rules 3 and 9: every comparator must hold, and a prerelease version also
+ * needs a comparator in this same set that has a prerelease on the same
+ * MAJOR.MINOR.PATCH.
+ */
+function testSet(comparators, version) {
+	if (!comparators.every((comparator) => testComparator(comparator, version))) return false;
+	if (version.prerelease.length === 0) return true;
+	return comparators.some(
+		({ version: bound }) =>
+			bound.prerelease.length > 0 &&
+			bound.major === version.major &&
+			bound.minor === version.minor &&
+			bound.patch === version.patch,
+	);
 }
diff --git a/test/semver.test.mjs b/test/semver.test.mjs
index e95790d..5721da9 100644
--- a/test/semver.test.mjs
+++ b/test/semver.test.mjs
@@ -1,12 +1,440 @@
 import assert from 'node:assert/strict';
-import { test } from 'node:test';
+import { describe, test } from 'node:test';
+import { inspect } from 'node:util';
 import { satisfies } from '../src/semver.mjs';
 
-test('caret', () => {
-	assert.equal(satisfies('1.2.3', '^1.0.0'), true);
-	assert.equal(satisfies('2.0.0', '^1.0.0'), false);
+function assertMatch(version, range) {
+	assert.equal(satisfies(version, range), true, `${inspect(version)} should satisfy ${inspect(range)}`);
+}
+
+function assertNoMatch(version, range) {
+	assert.equal(satisfies(version, range), false, `${inspect(version)} should not satisfy ${inspect(range)}`);
+}
+
+describe('rule 1: version syntax', () => {
+	test('accepts MAJOR.MINOR.PATCH with an optional dot-separated prerelease', () => {
+		assertMatch('1.2.3', '1.2.3');
+		assertMatch('0.0.0', '0.0.0');
+		assertMatch('10.20.30', '10.20.30');
+		assertMatch('1.0.0-alpha', '1.0.0-alpha');
+		assertMatch('1.0.0-alpha.1', '1.0.0-alpha.1');
+		assertMatch('1.0.0-0.3.7', '1.0.0-0.3.7');
+		assertMatch('1.0.0-x-y-z.--', '1.0.0-x-y-z.--');
+		assertMatch('1.0.0-Alpha-1.B2', '>=1.0.0-0');
+	});
+
+	test('rejects a leading "v"', () => {
+		assertNoMatch('v1.2.3', '1.2.3');
+		assertNoMatch('v1.2.3', '*');
+		assertNoMatch('V1.2.3', '>=0.0.0');
+	});
+
+	test('rejects missing parts', () => {
+		assertNoMatch('1.2', '*');
+		assertNoMatch('1.2', '1.2');
+		assertNoMatch('1.2', '1.2.x');
+		assertNoMatch('1.2', '>=1.0.0');
+		assertNoMatch('1', '*');
+		assertNoMatch('1.2.', '*');
+		assertNoMatch('1..3', '*');
+	});
+
+	test('rejects build metadata', () => {
+		assertNoMatch('1.2.3+build', '1.2.3');
+		assertNoMatch('1.2.3+build', '*');
+		assertNoMatch('1.2.3+build', '>=1.0.0');
+		assertNoMatch('1.2.3-beta+build', '>=1.2.3-alpha');
+	});
+
+	test('rejects empty or malformed prerelease identifiers', () => {
+		assertNoMatch('1.2.3-', '*');
+		assertNoMatch('1.2.3-', '>=1.2.3-0');
+		assertNoMatch('1.2.3-a..b', '>=1.2.3-0');
+		assertNoMatch('1.2.3-.a', '>=1.2.3-0');
+		assertNoMatch('1.2.3-a.', '>=1.2.3-0');
+		assertNoMatch('1.2.3-a_b', '>=1.2.3-0');
+	});
+
+	test('rejects the empty string and other non-version text', () => {
+		assertNoMatch('', '*');
+		assertNoMatch('', '');
+		assertNoMatch(' 1.2.3', '*');
+		assertNoMatch('1.2.3 ', '*');
+		assertNoMatch('1.2.3.4', '*');
+		assertNoMatch('-1.2.3', '*');
+		assertNoMatch('1.-2.3', '*');
+		assertNoMatch('1.2.3a', '*');
+		assertNoMatch('a.b.c', '*');
+		assertNoMatch('latest', '*');
+	});
+
+	test('rejects versions that are not strings', () => {
+		assertNoMatch(undefined, '*');
+		assertNoMatch(null, '*');
+		assertNoMatch(123, '*');
+		assertNoMatch({ major: 1, minor: 2, patch: 3 }, '*');
+		assertNoMatch(['1.2.3'], '*');
+	});
+});
+
+describe('rule 2: precedence', () => {
+	test('MAJOR, MINOR and PATCH compare numerically, left to right', () => {
+		assertMatch('1.10.0', '>1.9.0');
+		assertNoMatch('1.10.0', '<1.9.0');
+		assertMatch('1.9.0', '<1.10.0');
+		assertNoMatch('1.9.0', '>1.10.0');
+		assertMatch('10.0.0', '>9.0.0');
+		assertNoMatch('2.0.0', '>10.0.0');
+		assertMatch('1.2.10', '>1.2.9');
+		assertNoMatch('1.2.10', '<=1.2.9');
+		assertMatch('2.0.0', '>1.99.99');
+		assertNoMatch('1.99.99', '>=2.0.0');
+		assertMatch('9007199254740993.0.0', '>9007199254740992.0.0');
+	});
+
+	test('a prerelease is lower than the same version without one', () => {
+		assertMatch('1.0.0', '>1.0.0-alpha');
+		assertNoMatch('1.0.0', '<1.0.0-alpha');
+		assertMatch('1.0.0-rc.1', '>=1.0.0-alpha <1.0.0');
+		assertNoMatch('1.0.0-rc.1', '>=1.0.0-alpha >=1.0.0');
+	});
+
+	test('1.0.0-alpha < 1.0.0-alpha.1 < 1.0.0-alpha.beta < 1.0.0-beta < 1.0.0-beta.2 < 1.0.0-beta.11 < 1.0.0-rc.1 < 1.0.0', () => {
+		assertMatch('1.0.0-alpha.1', '>1.0.0-alpha');
+		assertNoMatch('1.0.0-alpha.1', '<1.0.0-alpha');
+		assertMatch('1.0.0-alpha', '<1.0.0-alpha.1');
+		assertNoMatch('1.0.0-alpha', '>1.0.0-alpha.1');
+
+		assertMatch('1.0.0-alpha.beta', '>1.0.0-alpha.1');
+		assertNoMatch('1.0.0-alpha.beta', '<1.0.0-alpha.1');
+		assertMatch('1.0.0-alpha.1', '<1.0.0-alpha.beta');
+		assertNoMatch('1.0.0-alpha.1', '>1.0.0-alpha.beta');
+
+		assertMatch('1.0.0-beta', '>1.0.0-alpha.beta');
+		assertNoMatch('1.0.0-beta', '<1.0.0-alpha.beta');
+		assertMatch('1.0.0-alpha.beta', '<1.0.0-beta');
+		assertNoMatch('1.0.0-alpha.beta', '>1.0.0-beta');
+
+		assertMatch('1.0.0-beta.2', '>1.0.0-beta');
+		assertNoMatch('1.0.0-beta.2', '<1.0.0-beta');
+		assertMatch('1.0.0-beta', '<1.0.0-beta.2');
+		assertNoMatch('1.0.0-beta', '>1.0.0-beta.2');
+
+		assertMatch('1.0.0-beta.11', '>1.0.0-beta.2');
+		assertNoMatch('1.0.0-beta.11', '<1.0.0-beta.2');
+		assertMatch('1.0.0-beta.2', '<1.0.0-beta.11');
+		assertNoMatch('1.0.0-beta.2', '>1.0.0-beta.11');
+
+		assertMatch('1.0.0-rc.1', '>1.0.0-beta.11');
+		assertNoMatch('1.0.0-rc.1', '<1.0.0-beta.11');
+		assertMatch('1.0.0-beta.11', '<1.0.0-rc.1');
+		assertNoMatch('1.0.0-beta.11', '>1.0.0-rc.1');
+
+		assertMatch('1.0.0', '>1.0.0-rc.1');
+		assertNoMatch('1.0.0', '<1.0.0-rc.1');
+		// A prerelease only meets a set that names its own prerelease tuple (rule 9),
+		// so the `<1.0.0` side is checked alongside a comparator that does.
+		assertMatch('1.0.0-rc.1', '>=1.0.0-rc.1 <1.0.0');
+		assertNoMatch('1.0.0-rc.1', '>=1.0.0-rc.1 >1.0.0');
+	});
+
+	test('numeric identifiers compare numerically and are lower than non-numeric ones', () => {
+		assertMatch('1.0.0-2', '<1.0.0-10');
+		assertNoMatch('1.0.0-10', '<1.0.0-2');
+		assertMatch('1.0.0-1', '<1.0.0-a');
+		assertNoMatch('1.0.0-1', '>1.0.0-a');
+		assertMatch('1.0.0-alpha', '>1.0.0-999');
+		assertMatch('1.0.0-1a', '>1.0.0-2');
+	});
+
+	test('non-numeric identifiers compare as ASCII strings', () => {
+		assertMatch('1.0.0-Beta', '<1.0.0-alpha');
+		assertNoMatch('1.0.0-alpha', '<1.0.0-Beta');
+		assertMatch('1.0.0-a10', '<1.0.0-a9');
+		assertNoMatch('1.0.0-a9', '<1.0.0-a10');
+		assertMatch('1.0.0-a-b', '<1.0.0-a0');
+	});
+
+	test('when all compared identifiers are equal, the shorter list is lower', () => {
+		assertMatch('1.0.0-alpha', '<1.0.0-alpha.1');
+		assertNoMatch('1.0.0-alpha.1', '<=1.0.0-alpha');
+		assertMatch('1.0.0-alpha.1.0', '>1.0.0-alpha.1');
+		assertMatch('1.0.0-alpha.1', '=1.0.0-alpha.1');
+		assertNoMatch('1.0.0-alpha', '=1.0.0-alpha.0');
+	});
+});
+
+describe('rule 3: ranges and comparator sets', () => {
+	test('a range is satisfied if any || set is', () => {
+		assertMatch('1.2.3', '2.x || 1.2.x');
+		assertMatch('1.2.3', '>=1.0.0 <1.3.0 || >=2.0.0');
+		assertMatch('2.5.0', '<1.0.0 || >=2.0.0 <3.0.0');
+		assertMatch('3.1.0', '1.x || 2.x || 3.1.x');
+		assertMatch('2.0.0', '1.x||2.x');
+	});
+
+	test('a range is not satisfied if no || set is', () => {
+		assertNoMatch('3.0.0', '1.x || 2.x');
+		assertNoMatch('1.5.0', '<1.0.0 || >=2.0.0');
+		assertNoMatch('1.5.0', '>=1.0.0 <1.5.0 || >1.5.0 <2.0.0');
+	});
+
+	test('a set is satisfied only if every whitespace-separated item is', () => {
+		assertMatch('1.2.3', '>=1.0.0 <2.0.0');
+		assertNoMatch('2.0.0', '>=1.0.0 <2.0.0');
+		assertNoMatch('0.9.0', '>=1.0.0 <2.0.0');
+		assertMatch('1.5.3', '>=1.0.0 <2.0.0 1.5.x');
+		assertNoMatch('1.6.0', '>=1.0.0 <2.0.0 1.5.x');
+		assertMatch('1.5.0', '  >=1.0.0 \t  <2.0.0  ');
+		assertNoMatch('2.5.0', '  >=1.0.0 \t  <2.0.0  ');
+	});
+
+	test('a range that cannot be parsed gives false', () => {
+		assertNoMatch('1.2.3', 'not a range');
+		assertNoMatch('1.2.3', '1.2.3 | 1.2.4');
+		assertNoMatch('1.2.3', '>=');
+		assertNoMatch('1.2.3', '=>1.2.3');
+		assertNoMatch('1.2.3', '>>1.2.3');
+		assertNoMatch('1.2.3', 'v1.2.3');
+		assertNoMatch('1.2.3', '1.2.3+build');
+		assertNoMatch('1.2.3', '1.2.3.4');
+		assertNoMatch('1.2.3', '1.2.3 -');
+		assertNoMatch('1.2.3', '- 1.2.3');
+		assertNoMatch('1.2.3', undefined);
+		assertNoMatch('1.2.3', null);
+		assertNoMatch('1.2.3', 123);
+		assertNoMatch('1.2.3', ['1.2.3']);
+	});
+});
+
+describe('rule 4: comparators', () => {
+	test('< excludes its version', () => {
+		assertMatch('1.2.2', '<1.2.3');
+		assertNoMatch('1.2.3', '<1.2.3');
+		assertNoMatch('1.2.4', '<1.2.3');
+	});
+
+	test('<= includes its version', () => {
+		assertMatch('1.2.2', '<=1.2.3');
+		assertMatch('1.2.3', '<=1.2.3');
+		assertNoMatch('1.2.4', '<=1.2.3');
+	});
+
+	test('> excludes its version', () => {
+		assertMatch('1.2.4', '>1.2.3');
+		assertNoMatch('1.2.3', '>1.2.3');
+		assertNoMatch('1.2.2', '>1.2.3');
+	});
+
+	test('>= includes its version', () => {
+		assertMatch('1.2.4', '>=1.2.3');
+		assertMatch('1.2.3', '>=1.2.3');
+		assertNoMatch('1.2.2', '>=1.2.3');
+	});
+
+	test('= matches only its version', () => {
+		assertMatch('1.2.3', '=1.2.3');
+		assertNoMatch('1.2.2', '=1.2.3');
+		assertNoMatch('1.2.4', '=1.2.3');
+	});
+
+	test('a version with no operator means equal', () => {
+		assertMatch('1.2.3', '1.2.3');
+		assertNoMatch('1.2.2', '1.2.3');
+		assertNoMatch('1.2.4', '1.2.3');
+	});
+
+	test('whitespace may sit between an operator and its version', () => {
+		assertMatch('1.2.3', '>= 1.2.3');
+		assertMatch('1.2.4', '>= 1.2.3');
+		assertNoMatch('1.2.2', '>= 1.2.3');
+		assertMatch('1.2.2', '<   1.2.3');
+		assertNoMatch('1.2.3', '<   1.2.3');
+		assertMatch('1.2.3', '= 1.2.3');
+		assertNoMatch('1.2.4', '= 1.2.3');
+		assertMatch('1.3.0', '> 1.2.3 <= 1.3.0');
+		assertNoMatch('1.3.1', '> 1.2.3 <= 1.3.0');
+		assertMatch('1.2.3', '>=\t1.2.3');
+	});
+});
+
+describe('rule 5: X-ranges', () => {
+	test('*, x, X and the empty set match any version', () => {
+		assertMatch('1.2.3', '*');
+		assertMatch('1.2.3', 'x');
+		assertMatch('1.2.3', 'X');
+		assertMatch('1.2.3', '');
+		assertMatch('1.2.3', '   ');
+		assertMatch('0.0.0', '*');
+		assertMatch('99.99.99', 'x');
+	});
+
+	test('1.x and 1 mean >=1.0.0 <2.0.0', () => {
+		assertMatch('1.0.0', '1.x');
+		assertMatch('1.9.9', '1.x');
+		assertNoMatch('2.0.0', '1.x');
+		assertNoMatch('0.9.9', '1.x');
+
+		assertMatch('1.0.0', '1');
+		assertMatch('1.9.9', '1');
+		assertNoMatch('2.0.0', '1');
+		assertNoMatch('0.9.9', '1');
+
+		assertMatch('1.5.0', '1.X');
+		assertNoMatch('2.0.0', '1.*');
+	});
+
+	test('1.2.x and 1.2 mean >=1.2.0 <1.3.0', () => {
+		assertMatch('1.2.0', '1.2.x');
+		assertMatch('1.2.9', '1.2.x');
+		assertNoMatch('1.3.0', '1.2.x');
+		assertNoMatch('1.1.9', '1.2.x');
+
+		assertMatch('1.2.0', '1.2');
+		assertMatch('1.2.9', '1.2');
+		assertNoMatch('1.3.0', '1.2');
+		assertNoMatch('1.1.9', '1.2');
+
+		assertMatch('1.2.5', '1.2.X');
+		assertNoMatch('1.3.0', '1.2.*');
+	});
+});
+
+describe('rule 6: tilde ranges', () => {
+	test('~1.2.3 means >=1.2.3 <1.3.0', () => {
+		assertMatch('1.2.3', '~1.2.3');
+		assertMatch('1.2.9', '~1.2.3');
+		assertNoMatch('1.2.2', '~1.2.3');
+		assertNoMatch('1.3.0', '~1.2.3');
+	});
+
+	test('~1.2 means >=1.2.0 <1.3.0', () => {
+		assertMatch('1.2.0', '~1.2');
+		assertMatch('1.2.9', '~1.2');
+		assertNoMatch('1.1.9', '~1.2');
+		assertNoMatch('1.3.0', '~1.2');
+	});
+
+	test('~1 means >=1.0.0 <2.0.0', () => {
+		assertMatch('1.0.0', '~1');
+		assertMatch('1.9.9', '~1');
+		assertNoMatch('0.9.9', '~1');
+		assertNoMatch('2.0.0', '~1');
+	});
 });
 
-test('a comparator set', () => {
-	assert.equal(satisfies('1.2.3', '>=1.0.0 <2.0.0'), true);
+describe('rule 7: caret ranges', () => {
+	test('^1.2.3 means >=1.2.3 <2.0.0', () => {
+		assertMatch('1.2.3', '^1.2.3');
+		assertMatch('1.9.9', '^1.2.3');
+		assertNoMatch('1.2.2', '^1.2.3');
+		assertNoMatch('2.0.0', '^1.2.3');
+		assertMatch('1.2.3', '^1.0.0');
+		assertNoMatch('2.0.0', '^1.0.0');
+	});
+
+	test('^0.2.3 means >=0.2.3 <0.3.0', () => {
+		assertMatch('0.2.3', '^0.2.3');
+		assertMatch('0.2.9', '^0.2.3');
+		assertNoMatch('0.2.2', '^0.2.3');
+		assertNoMatch('0.3.0', '^0.2.3');
+	});
+
+	test('^0.0.3 means >=0.0.3 <0.0.4', () => {
+		assertMatch('0.0.3', '^0.0.3');
+		assertNoMatch('0.0.2', '^0.0.3');
+		assertNoMatch('0.0.4', '^0.0.3');
+	});
+
+	test('^1.2 means >=1.2.0 <2.0.0', () => {
+		assertMatch('1.2.0', '^1.2');
+		assertMatch('1.9.0', '^1.2');
+		assertNoMatch('1.1.9', '^1.2');
+		assertNoMatch('2.0.0', '^1.2');
+	});
+
+	test('^0.2 means >=0.2.0 <0.3.0', () => {
+		assertMatch('0.2.0', '^0.2');
+		assertMatch('0.2.9', '^0.2');
+		assertNoMatch('0.1.9', '^0.2');
+		assertNoMatch('0.3.0', '^0.2');
+	});
+});
+
+describe('rule 8: hyphen ranges', () => {
+	test('1.2.3 - 2.3.4 means >=1.2.3 <=2.3.4', () => {
+		assertMatch('1.2.3', '1.2.3 - 2.3.4');
+		assertMatch('2.0.0', '1.2.3 - 2.3.4');
+		assertMatch('2.3.4', '1.2.3 - 2.3.4');
+		assertNoMatch('1.2.2', '1.2.3 - 2.3.4');
+		assertNoMatch('2.3.5', '1.2.3 - 2.3.4');
+	});
+
+	test('a partial left end is filled with zeros: 1.2 - 2.3.4 means >=1.2.0 <=2.3.4', () => {
+		assertMatch('1.2.0', '1.2 - 2.3.4');
+		assertMatch('2.3.4', '1.2 - 2.3.4');
+		assertNoMatch('1.1.9', '1.2 - 2.3.4');
+		assertNoMatch('2.3.5', '1.2 - 2.3.4');
+	});
+
+	test('a partial right end includes everything it names: 1.2.3 - 2.3 means >=1.2.3 <2.4.0', () => {
+		assertMatch('1.2.3', '1.2.3 - 2.3');
+		assertMatch('2.3.9', '1.2.3 - 2.3');
+		assertNoMatch('1.2.2', '1.2.3 - 2.3');
+		assertNoMatch('2.4.0', '1.2.3 - 2.3');
+	});
+
+	test('a partial right end includes everything it names: 1.2.3 - 2 means >=1.2.3 <3.0.0', () => {
+		assertMatch('1.2.3', '1.2.3 - 2');
+		assertMatch('2.9.9', '1.2.3 - 2');
+		assertNoMatch('1.2.2', '1.2.3 - 2');
+		assertNoMatch('3.0.0', '1.2.3 - 2');
+	});
+
+	test('a hyphen range can be one set of several', () => {
+		assertMatch('3.5.0', '1.2.3 - 2.3.4 || 3.x');
+		assertMatch('2.0.0', '1.2.3 - 2.3.4 || 3.x');
+		assertNoMatch('2.5.0', '1.2.3 - 2.3.4 || 3.x');
+	});
+});
+
+describe('rule 9: prereleases', () => {
+	test('a prerelease needs a comparator with a prerelease on the same MAJOR.MINOR.PATCH', () => {
+		assertNoMatch('1.2.4-beta', '^1.2.3');
+		assertNoMatch('1.0.0-beta', '*');
+		assertNoMatch('1.0.0-beta', '');
+		assertNoMatch('1.2.3-beta', '1.2.x');
+		assertNoMatch('1.2.4-beta', '>=1.2.3-beta.1');
+		assertNoMatch('2.0.0-beta', '1.2.3 - 2.0.0');
+		assertMatch('1.2.3-beta.2', '>=1.2.3-beta.1');
+		assertMatch('1.2.3-beta', '1.2.3-beta');
+		assertMatch('2.0.0-beta', '1.2.3 - 2.0.0-rc.1');
+	});
+
+	test('a prerelease must still satisfy every item in the set', () => {
+		assertMatch('1.2.3-beta.2', '>=1.2.3-beta.1 <1.2.3-beta.3');
+		assertNoMatch('1.2.3-beta.2', '>=1.2.3-beta.1 <1.2.3-beta.2');
+		assertNoMatch('1.2.3-alpha', '>=1.2.3-beta.1');
+	});
+
+	test('the prerelease comparator can come from a tilde, caret or hyphen expansion', () => {
+		assertMatch('1.2.3-beta.3', '~1.2.3-beta.2');
+		assertNoMatch('1.2.4-beta', '~1.2.3-beta.2');
+		assertMatch('1.2.3-beta.3', '^1.2.3-beta.2');
+		assertNoMatch('1.3.0-beta', '^1.2.3-beta.2');
+		assertMatch('1.2.3-beta', '1.2.3-alpha - 2.0.0');
+		assertNoMatch('1.5.0-beta', '1.2.3-alpha - 2.0.0');
+	});
+
+	test('releases are not affected', () => {
+		assertMatch('1.2.4', '>=1.2.3-beta.1');
+		assertMatch('1.2.5', '~1.2.3-beta.2');
+	});
+
+	test('the prerelease check is made per comparator set', () => {
+		assertMatch('1.2.3-beta', '>=1.2.3-alpha >=1.0.0');
+		assertMatch('1.2.3-beta', '>=1.2.3-alpha || >=1.0.0');
+		assertNoMatch('1.2.3-beta', '1.2.3-alpha || >=1.0.0');
+		assertNoMatch('1.2.3-beta', '<1.0.0-alpha || >=1.0.0 <2.0.0');
+	});
 });

```

Decide:
- winner: the better candidate's label, or "" if neither is acceptable. A candidate whose check FAILED cannot win.
- beatsBar: true only if a demanding reviewer, shown the winner next to the reference for this part, would accept it as at least as good. Be strict; "close" is false.
- biggestGap: the single most important gap between the winner (or the best attempt) and the bar, written as an instruction a builder can act on.
- candidates: a 1–10 score and a one-line reason for each.

Answer with JSON only, matching: {"winner":"","beatsBar":false,"biggestGap":"","candidates":[{"label":"","score":0,"reason":""}]}