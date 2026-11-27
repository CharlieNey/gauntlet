/** Does `version` satisfy `range`? Reference solution for the bench. */
const ID = '[0-9A-Za-z-]+';
const VERSION = new RegExp(`^(\\d+)\\.(\\d+)\\.(\\d+)(?:-(${ID}(?:\\.${ID})*))?$`);
const PARTIAL = new RegExp(`^(\\d+|[xX*])(?:\\.(\\d+|[xX*]))?(?:\\.(\\d+|[xX*]))?(?:-(${ID}(?:\\.${ID})*))?$`);

function parse(text) {
	const m = VERSION.exec(text);
	return m ? { major: +m[1], minor: +m[2], patch: +m[3], pre: m[4] ? m[4].split('.') : [] } : null;
}

/** A version that may leave parts out ("1", "1.2", "1.x", "*"); `given` counts the numeric parts. */
function partial(text) {
	const m = PARTIAL.exec(text);
	if (!m) throw new TypeError(`invalid version in range: ${text}`);
	const nums = [m[1], m[2], m[3]];
	let given = 0;
	while (given < 3 && nums[given] !== undefined && !/^[xX*]$/.test(nums[given])) given += 1;
	return { major: given > 0 ? +nums[0] : 0, minor: given > 1 ? +nums[1] : 0, patch: given > 2 ? +nums[2] : 0, pre: given === 3 && m[4] ? m[4].split('.') : [], given };
}

function compareIds(a, b) {
	const na = /^\d+$/.test(a);
	const nb = /^\d+$/.test(b);
	if (na && nb) return Math.sign(Number(a) - Number(b));
	if (na) return -1;
	if (nb) return 1;
	return a < b ? -1 : a > b ? 1 : 0;
}

function compare(a, b) {
	for (const k of ['major', 'minor', 'patch']) if (a[k] !== b[k]) return Math.sign(a[k] - b[k]);
	if (!a.pre.length && !b.pre.length) return 0;
	if (!a.pre.length) return 1; // a release is higher than its prereleases
	if (!b.pre.length) return -1;
	for (let i = 0; i < Math.min(a.pre.length, b.pre.length); i += 1) {
		const c = compareIds(a.pre[i], b.pre[i]);
		if (c) return c;
	}
	return Math.sign(a.pre.length - b.pre.length);
}

const v = (major, minor, patch, pre = []) => ({ major, minor, patch, pre });
const cmp = (op, ver) => ({ op, v: ver });

function expand(token) {
	const m = /^(<=|>=|<|>|=|\^|~)?(.*)$/.exec(token);
	const op = m[1] ?? '';
	const p = partial(m[2]);
	const lower = cmp('>=', v(p.major, p.minor, p.patch, p.pre));
	if (op === '^') {
		if (p.given === 0) return [];
		if (p.major > 0 || p.given === 1) return [lower, cmp('<', v(p.major + 1, 0, 0))];
		if (p.minor > 0 || p.given === 2) return [lower, cmp('<', v(0, p.minor + 1, 0))];
		return [lower, cmp('<', v(0, 0, p.patch + 1))];
	}
	if (op === '~') {
		if (p.given === 0) return [];
		return [lower, p.given === 1 ? cmp('<', v(p.major + 1, 0, 0)) : cmp('<', v(p.major, p.minor + 1, 0))];
	}
	if (p.given === 3) return [cmp(op || '=', v(p.major, p.minor, p.patch, p.pre))];
	// Partial versions (rule 5, and the same reading after an operator).
	const next = p.given === 1 ? v(p.major + 1, 0, 0) : v(p.major, p.minor + 1, 0);
	const start = v(p.major, p.minor, 0);
	if (op === '' || op === '=') return p.given === 0 ? [] : [cmp('>=', start), cmp('<', next)];
	if (op === '>=') return p.given === 0 ? [] : [cmp('>=', start)];
	if (op === '<=') return p.given === 0 ? [] : [cmp('<', next)];
	if (op === '>') return p.given === 0 ? [cmp('<', v(0, 0, 0))] : [cmp('>=', next)];
	return p.given === 0 ? [cmp('<', v(0, 0, 0))] : [cmp('<', start)];
}

function comparators(set) {
	const hyphen = /^\s*(\S+)\s+-\s+(\S+)\s*$/.exec(set);
	if (hyphen) {
		const a = partial(hyphen[1]);
		const b = partial(hyphen[2]);
		const out = [cmp('>=', v(a.major, a.minor, a.patch, a.pre))];
		if (b.given === 3) out.push(cmp('<=', v(b.major, b.minor, b.patch, b.pre)));
		else if (b.given === 2) out.push(cmp('<', v(b.major, b.minor + 1, 0)));
		else if (b.given === 1) out.push(cmp('<', v(b.major + 1, 0, 0)));
		return out;
	}
	const tokens = set.replace(/(<=|>=|<|>|=)\s+/g, '$1').trim().split(/\s+/).filter(Boolean);
	return tokens.flatMap(expand);
}

const test = (ver, { op, v: c }) => {
	const r = compare(ver, c);
	return op === '=' ? r === 0 : op === '<' ? r < 0 : op === '<=' ? r <= 0 : op === '>' ? r > 0 : r >= 0;
};

export function satisfies(version, range) {
	const ver = parse(version);
	if (!ver) return false;
	return range.split('||').some((set) => {
		const cs = comparators(set);
		if (!cs.every((c) => test(ver, c))) return false;
		if (!ver.pre.length) return true;
		return cs.some((c) => c.v.pre.length && c.v.major === ver.major && c.v.minor === ver.minor && c.v.patch === ver.patch);
	});
}
