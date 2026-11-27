/** Look up a JSON Pointer (RFC 6901) in a document. Reference solution for the bench. */
export function get(doc, pointer) {
	if (pointer === '') return doc;
	if (typeof pointer !== 'string' || pointer[0] !== '/') throw new SyntaxError(`a JSON pointer starts with "/": ${pointer}`);
	const raw = pointer.slice(1).split('/');
	for (const t of raw) if (/~(?![01])/.test(t)) throw new SyntaxError(`bad ~ escape in "${t}"`);
	let cur = doc;
	for (const t of raw) {
		const token = t.replace(/~1/g, '/').replace(/~0/g, '~');
		if (Array.isArray(cur)) {
			if (!/^(0|[1-9]\d*)$/.test(token) || Number(token) >= cur.length) return undefined;
			cur = cur[Number(token)];
		} else if (cur !== null && typeof cur === 'object') {
			if (!Object.hasOwn(cur, token)) return undefined;
			cur = cur[token];
		} else {
			return undefined;
		}
	}
	return cur;
}
