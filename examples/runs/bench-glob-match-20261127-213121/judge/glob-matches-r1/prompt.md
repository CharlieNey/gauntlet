You are the judge in a gauntlet loop. You did not build any of this, and you don't know who did. Judge only what is in front of you: the screenshots, the check results and the code, never claims.

Overall goal: Implement matches(pattern, path) in src/glob.mjs, returning true or false. Rules:
1. Paths and patterns use / as the separator. Matching is case-sensitive and must cover the whole path.
2. ? matches exactly one character other than /.
3. * matches any run of characters other than /, including none. Two or more stars that are not a whole path segment (a**b) behave like one *.
4. ** as a whole path segment matches zero or more whole segments: a/**/b matches a/b, a/x/b and a/x/y/b; **/b matches b and any path ending in /b. A trailing ** (a/**) matches everything below a, but not a itself.
5. [abc] matches one of the listed characters, [a-z] one character in the range, and [!abc] one character that is not listed (never /).
6. A backslash makes the next character literal: \* matches a *, \? matches a ?.
7. Dotfiles: a path segment that starts with . is matched only by a pattern segment that starts with a literal . — *, ?, [...] and ** never match a leading dot. So *.js does not match .eslintrc.js, and **/x does not match .git/x.
Add tests in test/ for these rules. Use only Node built-ins; no glob package.
Part: Implement matches(pattern, path) with rule-by-rule tests. Replace the throwing stub in src/glob.mjs with a working `export function matches(pattern, path)` that returns a strict boolean, using only Node built-ins (no glob/minimatch package, no new dependencies). Implement all seven rules: (1) `/` separator, case-sensitive, whole-path match (no partial/prefix/suffix matches); (2) `?` = exactly one non-`/` char; (3) `*` = any run of non-`/` chars including empty, and runs of 2+ stars that are not a whole segment (`a**b`, `**b`, `a**`) behave like a single `*` and never cross `/`; (4) `**` as a whole segment matches zero or more whole segments: `a/**/b` matches `a/b`, `a/x/b`, `a/x/y/b`; `**/b` matches `b` and anything ending in `/b`; trailing `a/**` matches everything below `a` but not `a` itself; (5) `[abc]`, `[a-z]` ranges, `[!abc]` negation, classes never match `/`; (6) backslash makes the next char literal (`\*`, `\?`, also `\[` and `\\`), so the escaped char loses its special meaning; (7) dotfiles: a path segment starting with `.` is matched only by a pattern segment starting with a literal `.` — `*`, `?`, `[...]` (including negated classes like `[!a]`) and `**` never match a leading dot, in any segment, including segments swallowed by `**` (`**/x` does not match `.git/x`, `a/**` does not match `a/.hidden` or `a/.git/x`), while `.*`, `.git/**`, `**/.env` do match. Literal characters that are regex-special (`.`, `+`, `(`, `$`, `^`, `|`, `{`) must match only themselves. Avoid catastrophic backtracking on patterns with many stars. Then rewrite test/glob.test.mjs using node:test and node:assert with tests grouped and named per rule (e.g. `describe('rule 3: *')`), each rule having both positive (true) and negative (false) assertions, including every example quoted in the goal and the edge cases above. `npm test --silent` must run them and pass.
Done when: The check output of `npm test --silent` shows the node:test run with 0 failures, 0 skipped/todo, and a non-trivial number of passing tests whose names visibly cover rules 1–7. The diff shows: (a) src/glob.mjs no longer throws, exports `matches`, imports nothing outside Node built-ins, and package.json gains no dependencies; (b) test/glob.test.mjs contains, for each of the seven rules, at least one assertion expecting true and one expecting false, and literally includes the goal's examples: `a/**/b` vs `a/b`, `a/x/b`, `a/x/y/b` (true); `**/b` vs `b` and `x/y/b` (true); `a/**` vs `a/x`, `a/x/y` (true) and vs `a` (false); `a**b` behaving as one star (matches `axxb`, not `a/b` or `ax/yb`); `*` and `?` not matching `/`; `?` not matching empty; `[abc]`, `[a-z]`, `[!abc]` hits and misses plus a class not matching `/`; `\*` matching `*` but not other chars, `\?` matching `?` only; case-sensitivity (`a` vs `A` false); whole-path matching (pattern `a` vs `a/b` or `ab` false); `*.js` vs `.eslintrc.js` false; `**/x` vs `.git/x` false; `?`, `[...]`/`[!...]` and trailing `a/**` not matching a leading-dot segment; and a literal-dot pattern (`.*` or `.git/**` or `**/.env`) matching a dotfile true; (c) no test is weakened to pass (no assertions of the wrong expected value against the rules, no skip/todo/only, no try/catch swallowing failures), and reading the implementation reveals no rule violated (e.g. regex-special literals escaped, dot rule applied in every segment including those consumed by `**`).
Round: 1
Reference bar:
There is no reference implementation to compare with: the bar is the numbered rules in the goal. A demanding reviewer accepts an attempt only if every rule holds.

### Candidate A
Check: PASSED
Check output (tail):
```
▶ rule 1: separators, case, and whole paths
  ✔ matches literal paths and returns strict booleans (0.406167ms)
  ✔ requires the entire path, including separators (0.069709ms)
  ✔ regex-special literals only match themselves (0.102667ms)
✔ rule 1: separators, case, and whole paths (0.993917ms)
▶ rule 2: ?
  ✔ matches exactly one non-separator character (0.068833ms)
✔ rule 2: ? (0.123125ms)
▶ rule 3: *
  ✔ matches zero or more characters within one segment (0.092584ms)
  ✔ embedded runs of stars behave as a single star (0.061833ms)
  ✔ handles many separated stars without exponential backtracking (1.567792ms)
✔ rule 3: * (1.832292ms)
▶ rule 4: ** as a whole segment
  ✔ matches zero, one, or multiple intermediate segments (0.144708ms)
  ✔ supports a leading globstar (0.053417ms)
  ✔ a trailing globstar requires a segment below its parent (0.063167ms)
  ✔ combines multiple globstars without losing segment boundaries (0.0585ms)
✔ rule 4: ** as a whole segment (0.426167ms)
▶ rule 5: character classes
  ✔ [abc] matches one listed character (0.27775ms)
  ✔ [a-z] matches a character in the range (0.079875ms)
  ✔ [!abc] negates membership but never matches a separator (0.058041ms)
✔ rule 5: character classes (0.476416ms)
▶ rule 6: backslash escapes
  ✔ escaped stars and question marks are literal (0.059583ms)
  ✔ escaped brackets, backslashes, and other characters are literal (0.095167ms)
✔ rule 6: backslash escapes (0.186166ms)
▶ rule 7: dotfiles
  ✔ wildcards and classes cannot start a leading-dot segment (0.07ms)
  ✔ globstars cannot consume hidden segments at any depth (0.050083ms)
  ✔ a literal leading dot explicitly permits dotfiles (0.143375ms)
✔ rule 7: dotfiles (0.298875ms)
ℹ tests 19
ℹ suites 7
ℹ pass 19
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 66.580417

```
Diff:
```
src/glob.mjs       | 125 +++++++++++++++++++++++++++-
 test/glob.test.mjs | 233 +++++++++++++++++++++++++++++++++++++++++++++++++++--
 2 files changed, 351 insertions(+), 7 deletions(-)
```
```diff
diff --git a/src/glob.mjs b/src/glob.mjs
index 68b129e..35d95b3 100644
--- a/src/glob.mjs
+++ b/src/glob.mjs
@@ -1,4 +1,127 @@
 /** Does `path` match the glob `pattern`? */
 export function matches(pattern, path) {
-	throw new Error('not implemented');
+	const segments = parsePattern(pattern);
+	const parts = path.split('/');
+	let reachable = new Array(parts.length + 1).fill(false);
+	reachable[0] = true;
+
+	for (let i = 0; i < segments.length; i++) {
+		const tokens = segments[i];
+		const next = new Array(parts.length + 1).fill(false);
+		const globstar = tokens.length === 1 && tokens[0].type === 'star'
+			&& tokens[0].count === 2;
+
+		if (globstar) {
+			for (let j = 0; j <= parts.length; j++) {
+				// A final ** must consume a segment, preserving the slash in a/**.
+				if (i < segments.length - 1 && reachable[j]) next[j] = true;
+				if (j < parts.length && (reachable[j] || next[j])
+					&& !parts[j].startsWith('.')) next[j + 1] = true;
+			}
+		} else {
+			for (let j = 0; j < parts.length; j++) {
+				if (reachable[j] && matchesSegment(tokens, parts[j])) next[j + 1] = true;
+			}
+		}
+		reachable = next;
+	}
+
+	return reachable[parts.length];
+}
+
+function parsePattern(pattern) {
+	const chars = Array.from(pattern);
+	const segments = [[]];
+	let tokens = segments[0];
+	for (let i = 0; i < chars.length; i++) {
+		let char = chars[i];
+		if (char === '\\') {
+			char = chars[++i] ?? '\\';
+			if (char !== '/') {
+				tokens.push({ type: 'literal', value: char });
+				continue;
+			}
+		}
+		if (char === '/') {
+			tokens = [];
+			segments.push(tokens);
+		} else if (char === '*') {
+			const previous = tokens[tokens.length - 1];
+			if (previous?.type === 'star') previous.count++;
+			else tokens.push({ type: 'star', count: 1 });
+		} else if (char === '?') {
+			tokens.push({ type: 'any' });
+		} else if (char === '[') {
+			const parsed = parseClass(chars, i + 1);
+			if (parsed) {
+				tokens.push(parsed.token);
+				i = parsed.end;
+			} else {
+				tokens.push({ type: 'literal', value: char });
+			}
+		} else {
+			tokens.push({ type: 'literal', value: char });
+		}
+	}
+	return segments;
+}
+
+function parseClass(chars, start) {
+	let i = start;
+	const negated = chars[i] === '!';
+	if (negated) i++;
+	const members = [];
+	while (i < chars.length) {
+		if (chars[i] === ']' && members.length > 0) {
+			const ranges = [];
+			for (let j = 0; j < members.length; j++) {
+				const first = members[j].value.codePointAt(0);
+				if (members[j + 1]?.value === '-' && !members[j + 1].escaped
+					&& members[j + 2]) {
+					ranges.push([first, members[j + 2].value.codePointAt(0)]);
+					j += 2;
+				} else {
+					ranges.push([first, first]);
+				}
+			}
+			return { token: { type: 'class', negated, ranges }, end: i };
+		}
+		const escaped = chars[i] === '\\';
+		if (escaped) i++;
+		if (i >= chars.length) return null;
+		members.push({ value: chars[i++], escaped });
+	}
+	// Treat an unclosed bracket as a literal character.
+	return null;
+}
+
+function matchesSegment(tokens, segment) {
+	if (segment.startsWith('.')
+		&& !(tokens[0]?.type === 'literal' && tokens[0].value === '.')) return false;
+
+	const chars = Array.from(segment);
+	let reachable = new Array(chars.length + 1).fill(false);
+	reachable[0] = true;
+	for (const token of tokens) {
+		const next = new Array(chars.length + 1).fill(false);
+		if (token.type === 'star') {
+			next[0] = reachable[0];
+			for (let j = 1; j <= chars.length; j++) {
+				next[j] = reachable[j] || next[j - 1];
+			}
+		} else {
+			for (let j = 1; j <= chars.length; j++) {
+				if (!reachable[j - 1]) continue;
+				if (token.type === 'any') next[j] = true;
+				else if (token.type === 'literal') next[j] = token.value === chars[j - 1];
+				else {
+					const code = chars[j - 1].codePointAt(0);
+					const included = token.ranges.some(([low, high]) => low <= code && code <= high);
+					next[j] = token.negated ? !included : included;
+				}
+			}
+		}
+		reachable = next;
+	}
+	return reachable[chars.length];
 }
diff --git a/test/glob.test.mjs b/test/glob.test.mjs
index fbb3581..2f8c62d 100644
--- a/test/glob.test.mjs
+++ b/test/glob.test.mjs
@@ -1,12 +1,233 @@
 import assert from 'node:assert/strict';
-import { test } from 'node:test';
+import { describe, test } from 'node:test';
 import { matches } from '../src/glob.mjs';
 
-test('star', () => {
-	assert.equal(matches('*.js', 'index.js'), true);
-	assert.equal(matches('*.js', 'index.ts'), false);
+describe('rule 1: separators, case, and whole paths', () => {
+	test('matches literal paths and returns strict booleans', () => {
+		assert.equal(matches('a/b', 'a/b'), true);
+		assert.equal(matches('', ''), true);
+		assert.equal(matches('a', 'A'), false);
+		assert.equal(matches('A', 'a'), false);
+		assert.equal(matches('a/b', 'a\\b'), false);
+	});
+
+	test('requires the entire path, including separators', () => {
+		assert.equal(matches('a', 'a'), true);
+		assert.equal(matches('a', 'a/b'), false);
+		assert.equal(matches('a', 'ab'), false);
+		assert.equal(matches('a', 'ba'), false);
+		assert.equal(matches('a', 'x/a'), false);
+		assert.equal(matches('a', 'a/'), false);
+		assert.equal(matches('/a', 'a'), false);
+		assert.equal(matches('a//b', 'a/b'), false);
+		assert.equal(matches('', 'a'), false);
+	});
+
+	test('regex-special literals only match themselves', () => {
+		for (const literal of ['.', '+', '(', ')', '$', '^', '|', '{', '}', ']']) {
+			// A prefix allows testing literal . without invoking the dotfile rule.
+			assert.equal(matches(`a${literal}b`, `a${literal}b`), true);
+			assert.equal(matches(`a${literal}b`, 'axb'), false);
+			assert.equal(matches(`a${literal}b`, 'ab'), false);
+		}
+	});
+});
+
+describe('rule 2: ?', () => {
+	test('matches exactly one non-separator character', () => {
+		assert.equal(matches('?', 'a'), true);
+		assert.equal(matches('a?c', 'abc'), true);
+		assert.equal(matches('a/?', 'a/b'), true);
+		assert.equal(matches('?', ''), false);
+		assert.equal(matches('?', 'ab'), false);
+		assert.equal(matches('?', '/'), false);
+		assert.equal(matches('a?b', 'a/b'), false);
+	});
+});
+
+describe('rule 3: *', () => {
+	test('matches zero or more characters within one segment', () => {
+		assert.equal(matches('*', ''), true);
+		assert.equal(matches('*', 'abc'), true);
+		assert.equal(matches('a*b', 'ab'), true);
+		assert.equal(matches('a*b', 'axxb'), true);
+		assert.equal(matches('*.js', 'index.js'), true);
+		assert.equal(matches('*.js', 'index.ts'), false);
+		assert.equal(matches('*', '/'), false);
+		assert.equal(matches('*', 'a/b'), false);
+		assert.equal(matches('a*b', 'ax/yb'), false);
+	});
+
+	test('embedded runs of stars behave as a single star', () => {
+		assert.equal(matches('a**b', 'axxb'), true);
+		assert.equal(matches('a**b', 'ab'), true);
+		assert.equal(matches('a**b', 'a/b'), false);
+		assert.equal(matches('a**b', 'ax/yb'), false);
+		assert.equal(matches('**b', 'xxb'), true);
+		assert.equal(matches('**b', 'b'), true);
+		assert.equal(matches('**b', 'x/b'), false);
+		assert.equal(matches('a**', 'axx'), true);
+		assert.equal(matches('a**', 'a'), true);
+		assert.equal(matches('a**', 'a/x'), false);
+		assert.equal(matches('a***b', 'axxb'), true);
+		assert.equal(matches('a***b', 'ax/yb'), false);
+	});
+
+	test('handles many separated stars without exponential backtracking', () => {
+		const pattern = `${'a*'.repeat(100)}b`;
+		assert.equal(matches(pattern, `${'a'.repeat(200)}b`), true);
+		assert.equal(matches(pattern, `${'a'.repeat(200)}c`), false);
+		assert.equal(matches(`${'*'.repeat(1000)}b`, 'xxb'), true);
+		assert.equal(matches(`${'*'.repeat(1000)}b`, 'x/b'), false);
+	});
+});
+
+describe('rule 4: ** as a whole segment', () => {
+	test('matches zero, one, or multiple intermediate segments', () => {
+		assert.equal(matches('a/**/b', 'a/b'), true);
+		assert.equal(matches('a/**/b', 'a/x/b'), true);
+		assert.equal(matches('a/**/b', 'a/x/y/b'), true);
+		assert.equal(matches('a/**/b', 'a/x/y/c'), false);
+		assert.equal(matches('a/**/b', 'a/xb'), false);
+		assert.equal(matches('a/**/b', 'x/a/b'), false);
+		assert.equal(matches('src/**/*.js', 'src/a/b.js'), true);
+		assert.equal(matches('src/**/*.js', 'src/index.js'), true);
+		assert.equal(matches('src/**/*.js', 'src/index.ts'), false);
+	});
+
+	test('supports a leading globstar', () => {
+		assert.equal(matches('**/b', 'b'), true);
+		assert.equal(matches('**/b', 'x/y/b'), true);
+		assert.equal(matches('**/b', 'x/b'), true);
+		assert.equal(matches('**/b', 'xb'), false);
+		assert.equal(matches('**/b', 'b/x'), false);
+	});
+
+	test('a trailing globstar requires a segment below its parent', () => {
+		assert.equal(matches('a/**', 'a/x'), true);
+		assert.equal(matches('a/**', 'a/x/y'), true);
+		assert.equal(matches('a/**', 'a'), false);
+		assert.equal(matches('a/**', 'ab/x'), false);
+		assert.equal(matches('**', 'x/y'), true);
+		assert.equal(matches('**', '.hidden'), false);
+	});
+
+	test('combines multiple globstars without losing segment boundaries', () => {
+		assert.equal(matches('**/a/**/b', 'a/b'), true);
+		assert.equal(matches('**/a/**/b', 'x/a/y/z/b'), true);
+		assert.equal(matches('a/**/**/b', 'a/b'), true);
+		assert.equal(matches('a/**/**', 'a/x'), true);
+		assert.equal(matches('a/**/**', 'a'), false);
+		assert.equal(matches('**/a/**/b', 'x/a/y/b/c'), false);
+	});
+});
+
+describe('rule 5: character classes', () => {
+	test('[abc] matches one listed character', () => {
+		assert.equal(matches('[abc]', 'a'), true);
+		assert.equal(matches('[abc]', 'c'), true);
+		assert.equal(matches('[abc]', 'd'), false);
+		assert.equal(matches('[abc]', ''), false);
+		assert.equal(matches('[abc]', 'ab'), false);
+		assert.equal(matches('[abc]', '/'), false);
+	});
+
+	test('[a-z] matches a character in the range', () => {
+		assert.equal(matches('[a-z]', 'a'), true);
+		assert.equal(matches('[a-z]', 'm'), true);
+		assert.equal(matches('[a-z]', 'z'), true);
+		assert.equal(matches('[a-z]', 'A'), false);
+		assert.equal(matches('[a-z]', '0'), false);
+		assert.equal(matches('[a-z]', '/'), false);
+		assert.equal(matches('[a-cx-z0-9]', '7'), true);
+		assert.equal(matches('[a-cx-z0-9]', 'm'), false);
+	});
+
+	test('[!abc] negates membership but never matches a separator', () => {
+		assert.equal(matches('[!abc]', 'd'), true);
+		assert.equal(matches('[!abc]', 'z'), true);
+		assert.equal(matches('[!abc]', 'a'), false);
+		assert.equal(matches('[!abc]', 'c'), false);
+		assert.equal(matches('[!abc]', '/'), false);
+		assert.equal(matches('[!abc]', ''), false);
+		assert.equal(matches('[!a-z]', '7'), true);
+		assert.equal(matches('[!a-z]', 'm'), false);
+		assert.equal(matches('a[!x]b', 'a/b'), false);
+	});
 });
 
-test('globstar', () => {
-	assert.equal(matches('src/**/*.js', 'src/a/b.js'), true);
+describe('rule 6: backslash escapes', () => {
+	test('escaped stars and question marks are literal', () => {
+		assert.equal(matches('\\*', '*'), true);
+		assert.equal(matches('\\*', 'x'), false);
+		assert.equal(matches('\\*', ''), false);
+		assert.equal(matches('\\*', 'xx'), false);
+		assert.equal(matches('\\?', '?'), true);
+		assert.equal(matches('\\?', 'x'), false);
+		assert.equal(matches('\\?', ''), false);
+		assert.equal(matches('a/\\*', 'a/*'), true);
+		assert.equal(matches('a/\\*', 'a/x'), false);
+	});
+
+	test('escaped brackets, backslashes, and other characters are literal', () => {
+		assert.equal(matches('\\[abc]', '[abc]'), true);
+		assert.equal(matches('\\[abc]', 'a'), false);
+		assert.equal(matches('\\\\', '\\'), true);
+		assert.equal(matches('\\\\', ''), false);
+		assert.equal(matches('\\\\', '/'), false);
+		assert.equal(matches('\\a', 'a'), true);
+		assert.equal(matches('\\a', '\\a'), false);
+		assert.equal(matches('[a\\-z]', '-'), true);
+		assert.equal(matches('[a\\-z]', 'm'), false);
+		assert.equal(matches('\\**', '*abc'), true);
+		assert.equal(matches('\\**', 'abc'), false);
+		assert.equal(matches('\\*\\*', '**'), true);
+		assert.equal(matches('\\*\\*', 'a/b'), false);
+	});
+});
+
+describe('rule 7: dotfiles', () => {
+	test('wildcards and classes cannot start a leading-dot segment', () => {
+		assert.equal(matches('*.js', 'index.js'), true);
+		assert.equal(matches('*.js', '.eslintrc.js'), false);
+		assert.equal(matches('*', '.hidden'), false);
+		assert.equal(matches('?', 'x'), true);
+		assert.equal(matches('?', '.'), false);
+		assert.equal(matches('?env', '.env'), false);
+		assert.equal(matches('[.]env', '.env'), false);
+		assert.equal(matches('[!a]', 'b'), true);
+		assert.equal(matches('[!a]', '.'), false);
+		assert.equal(matches('[!a]*', '.env'), false);
+		assert.equal(matches('*.env', '.env'), false);
+		assert.equal(matches('a/*', 'a/.hidden'), false);
+		assert.equal(matches('a/?', 'a/.'), false);
+		assert.equal(matches('a/[!a]*', 'a/.hidden'), false);
+	});
+
+	test('globstars cannot consume hidden segments at any depth', () => {
+		assert.equal(matches('**/x', 'a/b/x'), true);
+		assert.equal(matches('**/x', '.git/x'), false);
+		assert.equal(matches('**/x', 'a/.git/x'), false);
+		assert.equal(matches('a/**', 'a/x/y'), true);
+		assert.equal(matches('a/**', 'a/.hidden'), false);
+		assert.equal(matches('a/**', 'a/.git/x'), false);
+		assert.equal(matches('a/**', 'a/x/.git/y'), false);
+		assert.equal(matches('a/**/b', 'a/.git/b'), false);
+		assert.equal(matches('**', 'a/.hidden'), false);
+	});
+
+	test('a literal leading dot explicitly permits dotfiles', () => {
+		assert.equal(matches('.*', '.eslintrc.js'), true);
+		assert.equal(matches('.*', 'index.js'), false);
+		assert.equal(matches('.git/**', '.git/config'), true);
+		assert.equal(matches('.git/**', '.git/objects/ab'), true);
+		assert.equal(matches('.git/**', '.git/.hidden'), false);
+		assert.equal(matches('**/.env', '.env'), true);
+		assert.equal(matches('**/.env', 'a/b/.env'), true);
+		assert.equal(matches('**/.env', '.git/.env'), false);
+		assert.equal(matches('a/.*', 'a/.hidden'), true);
+		assert.equal(matches('\\.*', '.hidden'), true);
+		assert.equal(matches('a/.git/**/x', 'a/.git/b/x'), true);
+		assert.equal(matches('a/.git/**/x', 'a/.git/.hidden/x'), false);
+	});
 });

```

### Candidate B
Check: PASSED
Check output (tail):
```
ot match "a" (0.0095ms)
    ✔ "a\\?" does not match "ab" (0.009375ms)
  ✔ \? matches only ? (0.090583ms)
  ▶ other escapes
    ✔ "\\[abc]" matches "[abc]" (0.030833ms)
    ✔ "\\\\" matches "\\" (0.009375ms)
    ✔ "a\\\\b" matches "a\\b" (0.009417ms)
    ✔ "\\a" matches "a" (0.00975ms)
    ✔ "[\\]]" matches "]" (0.011083ms)
    ✔ "[\\!a]" matches "!" (0.010625ms)
    ✔ "a\\/b" matches "a/b" (0.009666ms)
    ✔ "\\[abc]" does not match "a" (0.010375ms)
    ✔ "\\\\" does not match "a" (0.013209ms)
    ✔ "[\\!a]" does not match "b" (0.010583ms)
  ✔ other escapes (0.198916ms)
✔ rule 6: backslash escapes (0.612875ms)
▶ rule 7: dotfiles need a literal leading dot
  ▶ wildcards never match a leading dot
    ✔ "*.js" does not match ".eslintrc.js" (0.039209ms)
    ✔ "*" does not match ".env" (0.010417ms)
    ✔ "*" does not match ".." (0.009792ms)
    ✔ "?env" does not match ".env" (0.067167ms)
    ✔ "?" does not match "." (0.0155ms)
    ✔ "[.]env" does not match ".env" (0.014375ms)
    ✔ "[!a]env" does not match ".env" (0.009833ms)
    ✔ "[!a-z]*" does not match ".x" (0.010666ms)
    ✔ "a/*" does not match "a/.b" (0.019542ms)
    ✔ "*/x" does not match ".git/x" (0.011167ms)
    ✔ "a/*/b" does not match "a/.git/b" (0.024792ms)
  ✔ wildcards never match a leading dot (0.305667ms)
  ▶ ** never swallows a dot segment
    ✔ "**/x" does not match ".git/x" (0.034875ms)
    ✔ "**/x" does not match "a/.git/x" (0.011167ms)
    ✔ "**" does not match ".git" (0.009959ms)
    ✔ "**" does not match "a/.git/b" (0.010542ms)
    ✔ "a/**" does not match "a/.hidden" (0.016084ms)
    ✔ "a/**" does not match "a/.git/x" (0.009459ms)
    ✔ "a/**" does not match "a/b/.c" (0.011583ms)
    ✔ "a/**/b" does not match "a/.git/b" (0.012334ms)
    ✔ "**/*.js" does not match "src/.eslintrc.js" (0.011708ms)
    ✔ ".git/**" does not match ".git" (0.010291ms)
  ✔ ** never swallows a dot segment (0.233ms)
  ▶ a literal leading dot matches dotfiles
    ✔ ".*" matches ".eslintrc.js" (0.045959ms)
    ✔ ".*" matches ".env" (0.011667ms)
    ✔ ".eslintrc.js" matches ".eslintrc.js" (0.012083ms)
    ✔ ".?nv" matches ".env" (0.011042ms)
    ✔ "\\.env" matches ".env" (0.011542ms)
    ✔ ".git/**" matches ".git/x" (0.011375ms)
    ✔ ".git/**" matches ".git/objects/ab" (0.016625ms)
    ✔ "**/.env" matches ".env" (0.011875ms)
    ✔ "**/.env" matches "a/b/.env" (0.01175ms)
    ✔ "a/.*/b" matches "a/.git/b" (0.012042ms)
    ✔ ".*" does not match "x.env" (0.011333ms)
    ✔ "**/.env" does not match ".git/.env" (0.011875ms)
  ✔ a literal leading dot matches dotfiles (0.2805ms)
  ▶ dots that are not leading are ordinary characters
    ✔ "*.js" matches "a.b.js" (0.022375ms)
    ✔ "*" matches "a." (0.011042ms)
    ✔ "a/**" matches "a/b.c/d" (0.010334ms)
    ✔ "?.js" matches "a.js" (0.011125ms)
  ✔ dots that are not leading are ordinary characters (0.092917ms)
✔ rule 7: dotfiles need a literal leading dot (0.959ms)
ℹ tests 210
ℹ suites 28
ℹ pass 210
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 88.87725

```
Diff:
```
src/glob.mjs       | 193 +++++++++++++++++++++++++++-
 test/glob.test.mjs | 367 ++++++++++++++++++++++++++++++++++++++++++++++++++++-
 2 files changed, 553 insertions(+), 7 deletions(-)
```
```diff
diff --git a/src/glob.mjs b/src/glob.mjs
index 68b129e..9912d2d 100644
--- a/src/glob.mjs
+++ b/src/glob.mjs
@@ -1,4 +1,195 @@
+// A small glob matcher. The pattern is split into `/`-separated segments and
+// matched segment by segment against the path, so no wildcard can ever cross a
+// `/`. Within a segment every token except `*` consumes exactly one character,
+// which lets `*` be matched with the linear "backtrack to the last star"
+// algorithm instead of a regex (no catastrophic backtracking, and no need to
+// escape regex-special literals). `**` segments are resolved with a dynamic
+// programming table over (pattern segment, path segment), which is
+// O(segments × segments) however many `**` the pattern has.
+
+const GLOBSTAR = Symbol('globstar');
+const STAR = { type: 'star' };
+const ANY = { type: 'any' };
+
 /** Does `path` match the glob `pattern`? */
 export function matches(pattern, path) {
-	throw new Error('not implemented');
+	if (typeof pattern !== 'string' || typeof path !== 'string') {
+		throw new TypeError('matches(pattern, path) expects two strings');
+	}
+	return matchSegments(compile(pattern), path.split('/'));
+}
+
+/** Turn a pattern into an array of segments: GLOBSTAR or a token list. */
+function compile(pattern) {
+	return splitPattern(pattern).map((raw) => (raw === '**' ? GLOBSTAR : tokenize(raw)));
+}
+
+/**
+ * Split on `/`. Escapes are kept for the tokenizer, except `\/`: an escaped
+ * slash is still a literal slash, i.e. a separator.
+ */
+function splitPattern(pattern) {
+	const segments = [];
+	let current = '';
+	for (let i = 0; i < pattern.length; i++) {
+		const ch = pattern[i];
+		if (ch === '\\' && i + 1 < pattern.length) {
+			if (pattern[i + 1] === '/') {
+				segments.push(current);
+				current = '';
+			} else {
+				current += ch + pattern[i + 1];
+			}
+			i++;
+		} else if (ch === '/') {
+			segments.push(current);
+			current = '';
+		} else {
+			current += ch;
+		}
+	}
+	segments.push(current);
+	return segments;
+}
+
+/** Tokenize one pattern segment (never contains an unescaped `/`). */
+function tokenize(raw) {
+	const chars = Array.from(raw);
+	const tokens = [];
+	for (let i = 0; i < chars.length; i++) {
+		const ch = chars[i];
+		if (ch === '\\') {
+			// A trailing backslash has nothing to escape and stands for itself.
+			tokens.push(literal(i + 1 < chars.length ? chars[++i] : '\\'));
+		} else if (ch === '*') {
+			// A run of stars inside a segment behaves like a single star.
+			if (tokens.at(-1) !== STAR) tokens.push(STAR);
+		} else if (ch === '?') {
+			tokens.push(ANY);
+		} else if (ch === '[') {
+			const parsed = parseClass(chars, i);
+			if (parsed) {
+				tokens.push(parsed.token);
+				i = parsed.end;
+			} else {
+				tokens.push(literal('['));
+			}
+		} else {
+			tokens.push(literal(ch));
+		}
+	}
+	return tokens;
+}
+
+function literal(char) {
+	return { type: 'literal', char };
+}
+
+/**
+ * Parse a character class starting at chars[start] === '['. Supports `!`
+ * negation, `a-z` ranges, a leading `]` as a member, and backslash escapes.
+ * Returns null when the class is never closed, so the `[` is a literal.
+ */
+function parseClass(chars, start) {
+	let i = start + 1;
+	let negated = false;
+	if (chars[i] === '!') {
+		negated = true;
+		i++;
+	}
+	const ranges = [];
+	for (let first = true; i < chars.length; i++, first = false) {
+		let ch = chars[i];
+		if (ch === ']' && !first) {
+			return { token: { type: 'class', negated, ranges }, end: i };
+		}
+		if (ch === '\\' && i + 1 < chars.length) ch = chars[++i];
+		const lo = ch.codePointAt(0);
+		let hi = lo;
+		if (chars[i + 1] === '-' && i + 2 < chars.length && chars[i + 2] !== ']') {
+			i += 2;
+			let end = chars[i];
+			if (end === '\\' && i + 1 < chars.length) end = chars[++i];
+			hi = end.codePointAt(0);
+		}
+		ranges.push([lo, hi]);
+	}
+	return null;
+}
+
+/** Does a single (non-star) token match the single character `ch`? */
+function matchOne(token, ch) {
+	switch (token.type) {
+		case 'literal':
+			return token.char === ch;
+		case 'any':
+			return true;
+		case 'class': {
+			const cp = ch.codePointAt(0);
+			const listed = token.ranges.some(([lo, hi]) => lo <= cp && cp <= hi);
+			return listed !== token.negated;
+		}
+	}
+	return false;
+}
+
+/** Does the token list match the whole path segment? */
+function matchSegment(tokens, segment) {
+	// Dotfiles: a leading dot is only matched by a leading literal dot.
+	if (segment[0] === '.' && !(tokens[0]?.type === 'literal' && tokens[0].char === '.')) {
+		return false;
+	}
+	const chars = Array.from(segment);
+	let t = 0;
+	let c = 0;
+	let starAt = -1; // token index of the most recent star
+	let starFrom = 0; // char index that star currently extends to
+	while (c < chars.length) {
+		if (t < tokens.length && tokens[t] !== STAR && matchOne(tokens[t], chars[c])) {
+			t++;
+			c++;
+		} else if (t < tokens.length && tokens[t] === STAR) {
+			starAt = t++;
+			starFrom = c;
+		} else if (starAt !== -1) {
+			// Let the last star swallow one more character and retry.
+			t = starAt + 1;
+			c = ++starFrom;
+		} else {
+			return false;
+		}
+	}
+	while (t < tokens.length && tokens[t] === STAR) t++;
+	return t === tokens.length;
+}
+
+/** Match pattern segments against path segments, resolving `**`. */
+function matchSegments(segments, parts) {
+	const P = segments.length;
+	const N = parts.length;
+	const width = N + 1;
+	// ok[i * width + j]: do segments[i..] match parts[j..] exactly?
+	const ok = new Uint8Array((P + 1) * width);
+	ok[P * width + N] = 1;
+	for (let i = P - 1; i >= 0; i--) {
+		const segment = segments[i];
+		const row = i * width;
+		const next = (i + 1) * width;
+		if (segment === GLOBSTAR) {
+			// A trailing `**` needs at least one segment (`a/**` is not `a`).
+			const zeroAllowed = i < P - 1;
+			ok[row + N] = zeroAllowed ? ok[next + N] : 0;
+			for (let j = N - 1; j >= 0; j--) {
+				const zero = zeroAllowed && ok[next + j] === 1;
+				// `**` never swallows a dot segment.
+				const consume = parts[j][0] !== '.' && (ok[next + j + 1] === 1 || ok[row + j + 1] === 1);
+				ok[row + j] = zero || consume ? 1 : 0;
+			}
+		} else {
+			for (let j = N - 1; j >= 0; j--) {
+				ok[row + j] = ok[next + j + 1] === 1 && matchSegment(segment, parts[j]) ? 1 : 0;
+			}
+		}
+	}
+	return ok[0] === 1;
 }
diff --git a/test/glob.test.mjs b/test/glob.test.mjs
index fbb3581..db11f8a 100644
--- a/test/glob.test.mjs
+++ b/test/glob.test.mjs
@@ -1,12 +1,367 @@
 import assert from 'node:assert/strict';
-import { test } from 'node:test';
+import { describe, it } from 'node:test';
 import { matches } from '../src/glob.mjs';
 
-test('star', () => {
-	assert.equal(matches('*.js', 'index.js'), true);
-	assert.equal(matches('*.js', 'index.ts'), false);
+/** One `it` per case, named after the pattern, the path and the expected result. */
+function cases(list) {
+	for (const [pattern, path, expected] of list) {
+		const name = `${JSON.stringify(pattern)} ${expected ? 'matches' : 'does not match'} ${JSON.stringify(path)}`;
+		it(name, () => {
+			assert.equal(matches(pattern, path), expected);
+		});
+	}
+}
+
+describe('matches()', () => {
+	it('returns a strict boolean', () => {
+		assert.equal(typeof matches('a', 'a'), 'boolean');
+		assert.equal(typeof matches('a', 'b'), 'boolean');
+		assert.equal(typeof matches('**', 'a/b'), 'boolean');
+		assert.equal(typeof matches('a/**', 'a'), 'boolean');
+	});
+
+	it('rejects non-string arguments', () => {
+		assert.throws(() => matches(undefined, 'a'), TypeError);
+		assert.throws(() => matches('a', null), TypeError);
+	});
+});
+
+describe('rule 1: / separator, case-sensitive, whole-path match', () => {
+	describe('exact paths', () => {
+		cases([
+			['a', 'a', true],
+			['a/b', 'a/b', true],
+			['src/index.js', 'src/index.js', true],
+			['', '', true],
+			['a', 'A', false],
+			['A', 'a', false],
+			['Index.js', 'index.js', false],
+			['a', 'a/b', false],
+			['a', 'ab', false],
+			['ab', 'a', false],
+			['b', 'ab', false],
+			['b', 'a/b', false],
+			['a/b', 'a', false],
+			['a/b', 'a/b/c', false],
+			['a/b', 'x/a/b', false],
+			['a', 'a/', false],
+			['a', '/a', false],
+			['a/b', 'a\\b', false],
+			['', 'a', false],
+		]);
+	});
+
+	describe('regex-special literals match only themselves', () => {
+		cases([
+			['a.b', 'a.b', true],
+			['a.b', 'axb', false],
+			['a+b', 'a+b', true],
+			['a+b', 'aab', false],
+			['(a)', '(a)', true],
+			['(a)', 'a', false],
+			['$a^', '$a^', true],
+			['^a$', 'a', false],
+			['a|b', 'a|b', true],
+			['a|b', 'a', false],
+			['a|b', 'b', false],
+			['{a,b}', '{a,b}', true],
+			['{a,b}', 'a', false],
+			['a{2}', 'a{2}', true],
+			['a{2}', 'aa', false],
+			['.*', '.*', true],
+			['a]b', 'a]b', true],
+		]);
+	});
+});
+
+describe('rule 2: ?', () => {
+	cases([
+		['?', 'a', true],
+		['a?c', 'abc', true],
+		['??', 'ab', true],
+		['?/?', 'a/b', true],
+		['?.js', 'a.js', true],
+		['?', '?', true],
+		['?', '', false],
+		['a?c', 'ac', false],
+		['a?', 'a', false],
+		['?', 'ab', false],
+		['??', 'a', false],
+		['?', '/', false],
+		['a?b', 'a/b', false],
+		['??', 'a/', false],
+	]);
+});
+
+describe('rule 3: *', () => {
+	describe('single star', () => {
+		cases([
+			['*', 'abc', true],
+			['*', '', true],
+			['a*', 'a', true],
+			['*.js', 'index.js', true],
+			['a*b', 'ab', true],
+			['a*b', 'axxb', true],
+			['*a*', 'banana', true],
+			['*/*', 'a/b', true],
+			['*.js', 'index.ts', false],
+			['*', 'a/b', false],
+			['a*b', 'a/b', false],
+			['a*', 'ba', false],
+			['*.js', 'src/index.js', false],
+			['*/*', 'a', false],
+		]);
+	});
+
+	describe('two or more stars inside a segment behave like one *', () => {
+		cases([
+			['a**b', 'axxb', true],
+			['a**b', 'ab', true],
+			['a***b', 'axyzb', true],
+			['**b', 'xb', true],
+			['**b', 'b', true],
+			['a**', 'abc', true],
+			['x/a**b/y', 'x/aqb/y', true],
+			['a**b', 'a/b', false],
+			['a**b', 'ax/yb', false],
+			['a**b', 'axxc', false],
+			['**b', 'x/b', false],
+			['a**', 'a/b', false],
+			['a**', 'ba', false],
+		]);
+	});
+
+	it('does not backtrack catastrophically on many stars', () => {
+		const started = performance.now();
+		const stars = 'a*'.repeat(30) + 'b';
+		assert.equal(matches(stars, 'a'.repeat(5000)), false);
+		assert.equal(matches(stars, 'a'.repeat(5000) + 'b'), true);
+		assert.equal(matches('*a*a*a*a*a*a*a*a*a*a*c', 'a'.repeat(5000)), false);
+		assert.ok(performance.now() - started < 2000, 'took too long');
+	});
+});
+
+describe('rule 4: ** as a whole segment', () => {
+	describe('a/**/b matches zero or more segments between a and b', () => {
+		cases([
+			['a/**/b', 'a/b', true],
+			['a/**/b', 'a/x/b', true],
+			['a/**/b', 'a/x/y/b', true],
+			['a/**/**/b', 'a/b', true],
+			['a/**/**/b', 'a/x/y/z/b', true],
+			['a/**/b', 'a/x/c', false],
+			['a/**/b', 'b', false],
+			['a/**/b', 'ab', false],
+			['a/**/b', 'a/xb', false],
+			['a/**/b', 'x/a/b', false],
+			['a/**/b', 'a/b/c', false],
+		]);
+	});
+
+	describe('**/b matches b and anything ending in /b', () => {
+		cases([
+			['**/b', 'b', true],
+			['**/b', 'x/b', true],
+			['**/b', 'x/y/b', true],
+			['**/b', 'ab', false],
+			['**/b', 'x/ab', false],
+			['**/b', 'b/x', false],
+		]);
+	});
+
+	describe('trailing a/** matches everything below a but not a', () => {
+		cases([
+			['a/**', 'a/x', true],
+			['a/**', 'a/x/y', true],
+			['a/**', 'a/b.c', true],
+			['a/**', 'a', false],
+			['a/**', 'ab/x', false],
+			['a/**', 'b/x', false],
+			['a/**/**', 'a', false],
+		]);
+	});
+
+	describe('** combined with other segments', () => {
+		cases([
+			['**', 'a', true],
+			['**', 'a/b/c', true],
+			['src/**/*.js', 'src/a/b.js', true],
+			['src/**/*.js', 'src/b.js', true],
+			['**/a/**/b', 'x/a/y/b', true],
+			['**/a/**/b', 'a/b', true],
+			['src/**/*.js', 'src/a/b.ts', false],
+			['src/**/*.js', 'lib/a/b.js', false],
+			['**/a/**/b', 'x/y/b', false],
+		]);
+	});
+
+	it('stays fast with many ** segments', () => {
+		const started = performance.now();
+		const pattern = Array(20).fill('**/a').join('/') + '/**/b';
+		assert.equal(matches(pattern, 'a/'.repeat(500) + 'c'), false);
+		assert.equal(matches(pattern, 'a/'.repeat(500) + 'b'), true);
+		assert.ok(performance.now() - started < 2000, 'took too long');
+	});
+});
+
+describe('rule 5: [...] character classes', () => {
+	describe('[abc] lists characters', () => {
+		cases([
+			['[abc]', 'a', true],
+			['[abc]', 'b', true],
+			['[abc]', 'c', true],
+			['file.[jt]s', 'file.ts', true],
+			['[]]', ']', true],
+			['[a-]', '-', true],
+			['[abc]', 'd', false],
+			['[abc]', 'A', false],
+			['[abc]', '', false],
+			['[abc]', 'ab', false],
+		]);
+	});
+
+	describe('[a-z] matches a range', () => {
+		cases([
+			['[a-z]', 'a', true],
+			['[a-z]', 'm', true],
+			['[a-z]', 'z', true],
+			['x[0-9]y', 'x5y', true],
+			['[a-cx-z]', 'y', true],
+			['[a-z]', 'A', false],
+			['[a-z]', '0', false],
+			['[a-cx-z]', 'm', false],
+			['x[0-9]y', 'xay', false],
+		]);
+	});
+
+	describe('[!abc] matches a character that is not listed', () => {
+		cases([
+			['[!abc]', 'd', true],
+			['[!a-z]', 'A', true],
+			['[!]]', 'a', true],
+			['[!abc]', 'a', false],
+			['[!abc]', 'b', false],
+			['[!a-z]', 'q', false],
+			['[!abc]', '', false],
+			['[!]]', ']', false],
+		]);
+	});
+
+	describe('classes never match /', () => {
+		cases([
+			['a[!x]b', 'a/b', false],
+			['a[!abc]b', 'a/b', false],
+			['[!abc]', '/', false],
+			['a[.-0]b', 'a/b', false],
+			['a[.-0]b', 'a.b', true],
+		]);
+	});
+
+	describe('an unclosed [ is a literal', () => {
+		cases([
+			['[abc', '[abc', true],
+			['[abc', 'a', false],
+		]);
+	});
 });
 
-test('globstar', () => {
-	assert.equal(matches('src/**/*.js', 'src/a/b.js'), true);
+describe('rule 6: backslash escapes', () => {
+	describe('\\* matches only *', () => {
+		cases([
+			['\\*', '*', true],
+			['a\\*b', 'a*b', true],
+			['*\\*', 'abc*', true],
+			['\\*\\*', '**', true],
+			['\\*', 'a', false],
+			['\\*', '', false],
+			['\\*', 'ab', false],
+			['a\\*b', 'axb', false],
+			['*\\*', 'abc', false],
+			['\\*\\*', 'ab', false],
+			['\\*\\*/b', 'a/b', false],
+		]);
+	});
+
+	describe('\\? matches only ?', () => {
+		cases([
+			['\\?', '?', true],
+			['a\\?', 'a?', true],
+			['\\?', 'a', false],
+			['a\\?', 'ab', false],
+		]);
+	});
+
+	describe('other escapes', () => {
+		cases([
+			['\\[abc]', '[abc]', true],
+			['\\\\', '\\', true],
+			['a\\\\b', 'a\\b', true],
+			['\\a', 'a', true],
+			['[\\]]', ']', true],
+			['[\\!a]', '!', true],
+			['a\\/b', 'a/b', true],
+			['\\[abc]', 'a', false],
+			['\\\\', 'a', false],
+			['[\\!a]', 'b', false],
+		]);
+	});
+});
+
+describe('rule 7: dotfiles need a literal leading dot', () => {
+	describe('wildcards never match a leading dot', () => {
+		cases([
+			['*.js', '.eslintrc.js', false],
+			['*', '.env', false],
+			['*', '..', false],
+			['?env', '.env', false],
+			['?', '.', false],
+			['[.]env', '.env', false],
+			['[!a]env', '.env', false],
+			['[!a-z]*', '.x', false],
+			['a/*', 'a/.b', false],
+			['*/x', '.git/x', false],
+			['a/*/b', 'a/.git/b', false],
+		]);
+	});
+
+	describe('** never swallows a dot segment', () => {
+		cases([
+			['**/x', '.git/x', false],
+			['**/x', 'a/.git/x', false],
+			['**', '.git', false],
+			['**', 'a/.git/b', false],
+			['a/**', 'a/.hidden', false],
+			['a/**', 'a/.git/x', false],
+			['a/**', 'a/b/.c', false],
+			['a/**/b', 'a/.git/b', false],
+			['**/*.js', 'src/.eslintrc.js', false],
+			['.git/**', '.git', false],
+		]);
+	});
+
+	describe('a literal leading dot matches dotfiles', () => {
+		cases([
+			['.*', '.eslintrc.js', true],
+			['.*', '.env', true],
+			['.eslintrc.js', '.eslintrc.js', true],
+			['.?nv', '.env', true],
+			['\\.env', '.env', true],
+			['.git/**', '.git/x', true],
+			['.git/**', '.git/objects/ab', true],
+			['**/.env', '.env', true],
+			['**/.env', 'a/b/.env', true],
+			['a/.*/b', 'a/.git/b', true],
+			['.*', 'x.env', false],
+			['**/.env', '.git/.env', false],
+		]);
+	});
+
+	describe('dots that are not leading are ordinary characters', () => {
+		cases([
+			['*.js', 'a.b.js', true],
+			['*', 'a.', true],
+			['a/**', 'a/b.c/d', true],
+			['?.js', 'a.js', true],
+		]);
+	});
 });

```

Decide:
- winner: the better candidate's label, or "" if neither is acceptable. A candidate whose check FAILED cannot win.
- beatsBar: true only if a demanding reviewer, shown the winner next to the reference for this part, would accept it as at least as good. Be strict; "close" is false.
- biggestGap: the single most important gap between the winner (or the best attempt) and the bar, written as an instruction a builder can act on.
- candidates: a 1–10 score and a one-line reason for each.

Answer with JSON only, matching: {"winner":"","beatsBar":false,"biggestGap":"","candidates":[{"label":"","score":0,"reason":""}]}