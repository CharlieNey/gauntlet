/** Does `path` match the glob `pattern`? Reference solution for the bench. */
const escapeRe = (c) => c.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');

/** A regular expression for one pattern segment (no /). */
function segment(seg) {
	let re = '';
	let i = 0;
	while (i < seg.length) {
		const c = seg[i];
		if (c === '\\' && i + 1 < seg.length) {
			re += escapeRe(seg[i + 1]);
			i += 2;
		} else if (c === '*') {
			while (seg[i] === '*') i += 1;
			re += '[^/]*';
		} else if (c === '?') {
			re += '[^/]';
			i += 1;
		} else if (c === '[' && seg.indexOf(']', i + 1) > i + 1) {
			const end = seg.indexOf(']', i + 1);
			let body = seg.slice(i + 1, end);
			const negate = body[0] === '!';
			if (negate) body = body.slice(1);
			body = body.replace(/[\\\]^]/g, '\\$&');
			re += negate ? `[^/${body}]` : `[${body}]`;
			i = end + 1;
		} else {
			re += escapeRe(c);
			i += 1;
		}
	}
	return new RegExp(`^${re}$`);
}

const literalDot = (seg) => seg.startsWith('.') || seg.startsWith('\\.');

function walk(ps, i, xs, j) {
	if (i === ps.length) return j === xs.length;
	if (ps[i] === '**') {
		if (i === ps.length - 1) return j < xs.length && xs.slice(j).every((x) => !x.startsWith('.'));
		for (let k = j; k <= xs.length; k += 1) {
			if (walk(ps, i + 1, xs, k)) return true;
			if (k < xs.length && xs[k].startsWith('.')) return false;
		}
		return false;
	}
	if (j >= xs.length) return false;
	if (xs[j].startsWith('.') && !literalDot(ps[i])) return false;
	return segment(ps[i]).test(xs[j]) && walk(ps, i + 1, xs, j + 1);
}

export function matches(pattern, path) {
	return walk(pattern.split('/'), 0, path.split('/'), 0);
}
