// Hidden tests: the builders and the judge never see these.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRouter } from '../src/router.mjs';

const router = (routes) => {
	const r = createRouter();
	for (const [method, pattern, handler] of routes) r.add(method, pattern, handler);
	return r;
};
const ok = (handler, params = {}) => ({ status: 200, handler, params });

test('rule 1: the root', () => {
	assert.deepEqual(router([['GET', '/', 'root']]).match('GET', '/'), ok('root'));
});

test('rule 1: a wildcard takes the rest of the path', () => {
	const r = router([['GET', '/static/*path', 'static']]);
	assert.deepEqual(r.match('GET', '/static/css/site.css'), ok('static', { path: 'css/site.css' }));
});

test('rule 1: a wildcard needs at least one non-empty segment', () => {
	const r = router([['GET', '/static/*path', 'static']]);
	assert.deepEqual(r.match('GET', '/static'), { status: 404 });
	assert.deepEqual(r.match('GET', '/static/'), { status: 404 });
});

test('rule 1: a param never matches an empty segment', () => {
	const r = router([['GET', '/u/:id', 'user']]);
	assert.deepEqual(r.match('GET', '/u/'), { status: 404 });
	assert.deepEqual(r.match('GET', '/u//x'), { status: 404 });
});

test('rule 2: methods are case-insensitive', () => {
	const r = router([['get', '/a', 'a']]);
	assert.deepEqual(r.match('Get', '/a'), ok('a'));
});

test('rule 2: the same method and shape twice throws', () => {
	const r = router([['GET', '/a/:x', 'one']]);
	assert.throws(() => r.add('get', '/a/:y', 'two'), Error);
});

test('rule 2: another method, or another shape, is fine', () => {
	const r = router([['GET', '/a/:x', 'one']]);
	assert.doesNotThrow(() => r.add('POST', '/a/:y', 'two'));
	assert.doesNotThrow(() => r.add('GET', '/a/*rest', 'three'));
	assert.doesNotThrow(() => r.add('GET', '/a/b', 'four'));
});

test('rule 3: the query and fragment are ignored', () => {
	assert.deepEqual(router([['GET', '/a', 'a']]).match('GET', '/a?x=1&y=/z#top'), ok('a'));
});

test('rule 3: %2F stays inside one param', () => {
	const r = router([['GET', '/files/:name', 'file'], ['GET', '/files/:dir/:name', 'nested']]);
	assert.deepEqual(r.match('GET', '/files/a%2Fb'), ok('file', { name: 'a/b' }));
});

test('rule 3: params are decoded', () => {
	assert.deepEqual(router([['GET', '/q/:term', 'q']]).match('GET', '/q/caf%C3%A9%20au%20lait'), ok('q', { term: 'café au lait' }));
});

test('rule 3: literals compare with the decoded segment', () => {
	assert.deepEqual(router([['GET', '/café', 'cafe']]).match('GET', '/caf%C3%A9'), ok('cafe'));
});

test('rule 3: malformed percent-encoding is 400', () => {
	const r = router([['GET', '/q/:term', 'q']]);
	assert.deepEqual(r.match('GET', '/q/%E0%A4%A'), { status: 400 });
	assert.deepEqual(r.match('GET', '/q/100%'), { status: 400 });
});

test('rule 4: a literal beats a param, whatever the order', () => {
	const r = router([['GET', '/users/:id', 'user'], ['GET', '/users/me', 'me']]);
	assert.deepEqual(r.match('GET', '/users/me'), ok('me'));
	assert.deepEqual(r.match('GET', '/users/7'), ok('user', { id: '7' }));
});

test('rule 4: a param beats a wildcard, whatever the order', () => {
	const r = router([['GET', '/files/*rest', 'rest'], ['GET', '/files/:name', 'one']]);
	assert.deepEqual(r.match('GET', '/files/x'), ok('one', { name: 'x' }));
	assert.deepEqual(r.match('GET', '/files/x/y'), ok('rest', { rest: 'x/y' }));
});

test('rule 4: the leftmost segment decides first', () => {
	const r = router([['GET', '/:a/b', 'param-first'], ['GET', '/a/:b', 'literal-first']]);
	assert.deepEqual(r.match('GET', '/a/b'), ok('literal-first', { b: 'b' }));
});

test('rule 4: backtracking to a param', () => {
	const r = router([['GET', '/a/b/c', 'abc'], ['GET', '/a/:x/d', 'axd']]);
	assert.deepEqual(r.match('GET', '/a/b/d'), ok('axd', { x: 'b' }));
});

test('rule 4: backtracking to a wildcard', () => {
	const r = router([['GET', '/a/b/c', 'abc'], ['GET', '/a/*rest', 'rest']]);
	assert.deepEqual(r.match('GET', '/a/b/z'), ok('rest', { rest: 'b/z' }));
});

test('rule 4: the method chooses among matching routes', () => {
	const r = router([['POST', '/users/me', 'update-me'], ['GET', '/users/:id', 'user']]);
	assert.deepEqual(r.match('GET', '/users/me'), ok('user', { id: 'me' }));
	assert.deepEqual(r.match('POST', '/users/me'), ok('update-me'));
});

test('rule 5: HEAD falls back to GET', () => {
	assert.deepEqual(router([['GET', '/a', 'get-a']]).match('HEAD', '/a'), ok('get-a'));
});

test('rule 5: an explicit HEAD route wins over GET', () => {
	const r = router([['GET', '/a', 'get-a'], ['HEAD', '/a', 'head-a']]);
	assert.deepEqual(r.match('HEAD', '/a'), ok('head-a'));
});

test('rule 7: 405 with Allow', () => {
	const r = router([['GET', '/x', 'g'], ['POST', '/x', 'p'], ['PUT', '/x', 'u']]);
	assert.deepEqual(r.match('DELETE', '/x'), { status: 405, allow: 'GET, HEAD, POST, PUT' });
});

test('rule 7: Allow lists every route that matches the path', () => {
	const r = router([['GET', '/u/:id', 'user'], ['DELETE', '/u/me', 'delete-me']]);
	assert.deepEqual(r.match('PUT', '/u/me'), { status: 405, allow: 'DELETE, GET, HEAD' });
});

test('rule 7: no HEAD in Allow without GET', () => {
	assert.deepEqual(router([['POST', '/x', 'p']]).match('GET', '/x'), { status: 405, allow: 'POST' });
});

test('rule 8: remove a trailing slash', () => {
	assert.deepEqual(router([['GET', '/docs', 'docs']]).match('GET', '/docs/'), { status: 308, location: '/docs' });
});

test('rule 8: add a trailing slash, keeping the query', () => {
	assert.deepEqual(router([['GET', '/blog/', 'blog']]).match('GET', '/blog?page=2'), { status: 308, location: '/blog/?page=2' });
});

test('rule 8: the location is not decoded', () => {
	assert.deepEqual(router([['GET', '/café', 'cafe']]).match('GET', '/caf%C3%A9/'), { status: 308, location: '/caf%C3%A9' });
});

test('rule 8: only for a route that serves the method', () => {
	assert.deepEqual(router([['GET', '/docs', 'docs']]).match('POST', '/docs/'), { status: 404 });
});

test('rule 8: no redirect when the path itself matches', () => {
	const r = router([['GET', '/docs', 'docs'], ['GET', '/docs/', 'docs-index']]);
	assert.deepEqual(r.match('GET', '/docs/'), ok('docs-index'));
});

test('rule 8: plain 404', () => {
	assert.deepEqual(router([['GET', '/a', 'a']]).match('GET', '/b'), { status: 404 });
});
