/** Split an amount of money by weights, exactly. Reference solution for the bench. */
const MINOR = { JPY: 0, KRW: 0, CLP: 0, USD: 2, EUR: 2, GBP: 2, CHF: 2, BHD: 3, KWD: 3, JOD: 3, TND: 3 };

/** The exact decimal value String(w) shows, as an integer and a power of ten: w = n × 10^exp. */
function exact(w) {
	const m = /^(\d+)(?:\.(\d+))?(?:e([+-]?\d+))?$/i.exec(String(w));
	const frac = m[2] ?? '';
	return { n: BigInt(m[1] + frac), exp: Number(m[3] ?? 0) - frac.length };
}

export function allocate(amount, weights, currency) {
	if (!Object.hasOwn(MINOR, currency)) throw new RangeError(`unknown currency: ${currency}`);
	const digits = MINOR[currency];
	const m = typeof amount === 'string' ? /^(-)?(\d+)(?:\.(\d+))?$/.exec(amount) : null;
	if (!m || (m[3] ?? '').length > digits) throw new RangeError(`not a ${currency} amount: ${amount}`);
	if (!Array.isArray(weights) || !weights.length || weights.some((w) => typeof w !== 'number' || !Number.isFinite(w) || w < 0) || !weights.some((w) => w > 0)) {
		throw new RangeError('weights must be finite numbers >= 0, not all zero');
	}
	const negative = Boolean(m[1]);
	const units = BigInt(m[2] + (m[3] ?? '').padEnd(digits, '0'));

	// Scale every weight to an integer on a common power of ten.
	const parts = weights.map(exact);
	const low = Math.min(...parts.map((p) => p.exp));
	const ints = parts.map((p) => p.n * 10n ** BigInt(p.exp - low));
	const total = ints.reduce((a, b) => a + b, 0n);

	const shares = ints.map((w) => (units * w) / total);
	const remainders = ints.map((w) => (units * w) % total);
	let left = units - shares.reduce((a, b) => a + b, 0n);
	const order = remainders.map((r, i) => i).sort((a, b) => (remainders[b] > remainders[a] ? 1 : remainders[b] < remainders[a] ? -1 : a - b));
	for (const i of order) {
		if (left === 0n) break;
		shares[i] += 1n;
		left -= 1n;
	}
	return shares.map((s) => {
		const text = s.toString().padStart(digits + 1, '0');
		const body = digits ? `${text.slice(0, -digits)}.${text.slice(-digits)}` : text;
		return negative && s > 0n ? `-${body}` : body;
	});
}
