/** A small HTTP router. Reference solution for the bench. */
const RANK = { lit: 0, param: 1, wild: 2 };

function parsePattern(pattern) {
	if (typeof pattern !== 'string' || !pattern.startsWith('/')) throw new Error(`a pattern starts with "/": ${pattern}`);
	const parts = pattern.slice(1).split('/');
	return parts.map((p, i) => {
		if (p.startsWith(':') && p.length > 1) return { type: 'param', name: p.slice(1) };
		if (p.startsWith('*') && p.length > 1) {
			if (i !== parts.length - 1) throw new Error(`a wildcard must be the last segment: ${pattern}`);
			return { type: 'wild', name: p.slice(1) };
		}
		return { type: 'lit', value: p };
	});
}

function matchSegments(pattern, segs) {
	const params = {};
	for (let i = 0; i < pattern.length; i += 1) {
		const p = pattern[i];
		if (p.type === 'wild') {
			const rest = segs.slice(i);
			if (!rest.some((s) => s !== '')) return null;
			params[p.name] = rest.join('/');
			return params;
		}
		if (i >= segs.length) return null;
		if (p.type === 'lit') {
			if (segs[i] !== p.value) return null;
		} else {
			if (segs[i] === '') return null;
			params[p.name] = segs[i];
		}
	}
	return segs.length === pattern.length ? params : null;
}

function compareRank(a, b) {
	for (let i = 0; i < Math.max(a.length, b.length); i += 1) {
		const d = (RANK[a[i]?.type] ?? -1) - (RANK[b[i]?.type] ?? -1);
		if (d) return d;
	}
	return 0;
}

export function createRouter() {
	const routes = [];
	const shapes = new Set();

	/** Routes whose pattern matches these decoded segments, most specific first. */
	const candidates = (segs) => routes
		.map((r) => ({ route: r, params: matchSegments(r.pattern, segs) }))
		.filter((c) => c.params)
		.sort((x, y) => compareRank(x.route.pattern, y.route.pattern));
	const serves = (route, method) => route.method === method || (method === 'HEAD' && route.method === 'GET');

	function pick(found, method) {
		const usable = found.filter((c) => serves(c.route, method));
		if (!usable.length) return null;
		// Among equally specific routes, an exact method beats HEAD's fallback to GET.
		const best = usable.filter((c) => compareRank(c.route.pattern, usable[0].route.pattern) === 0);
		return best.find((c) => c.route.method === method) ?? best[0];
	}

	return {
		add(method, pattern, handler) {
			const m = String(method).toUpperCase();
			const parsed = parsePattern(pattern);
			const shape = `${m} ${parsed.map((p) => (p.type === 'lit' ? `=${p.value}` : p.type)).join('/')}`;
			if (shapes.has(shape)) throw new Error(`duplicate route: ${m} ${pattern}`);
			shapes.add(shape);
			routes.push({ method: m, pattern: parsed, handler });
		},
		match(method, url) {
			const m = String(method).toUpperCase();
			const noFragment = String(url).split('#')[0];
			const q = noFragment.indexOf('?');
			const path = q >= 0 ? noFragment.slice(0, q) : noFragment;
			const query = q >= 0 ? noFragment.slice(q) : '';
			const segsOf = (p) => p.slice(1).split('/').map((s) => decodeURIComponent(s));
			let segs;
			try {
				segs = segsOf(path);
			} catch {
				return { status: 400 };
			}
			const found = candidates(segs);
			if (found.length) {
				const hit = pick(found, m);
				if (hit) return { status: 200, handler: hit.route.handler, params: hit.params };
				const methods = new Set(found.map((c) => c.route.method));
				if (methods.has('GET')) methods.add('HEAD');
				return { status: 405, allow: [...methods].sort().join(', ') };
			}
			if (path !== '/') {
				const other = path.endsWith('/') ? path.slice(0, -1) : `${path}/`;
				if (pick(candidates(segsOf(other)), m)) return { status: 308, location: `${other}${query}` };
			}
			return { status: 404 };
		},
	};
}
