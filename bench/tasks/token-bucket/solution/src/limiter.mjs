/** A token-bucket rate limiter. Reference solution for the bench. */
const EPSILON = 1e-9;

export function createLimiter({ capacity, refillPerSecond, now = Date.now }) {
	if (typeof capacity !== 'number' || !Number.isFinite(capacity) || capacity <= 0) throw new RangeError('capacity must be a positive finite number');
	if (typeof refillPerSecond !== 'number' || !Number.isFinite(refillPerSecond) || refillPerSecond < 0) throw new RangeError('refillPerSecond must be a finite number >= 0');
	let tokens = capacity;
	let last = now();
	const refill = () => {
		const t = now();
		if (t > last) tokens = Math.min(capacity, tokens + ((t - last) / 1000) * refillPerSecond);
		last = t;
	};
	return {
		tryTake(n = 1) {
			if (typeof n !== 'number' || !Number.isFinite(n) || n <= 0) throw new RangeError('n must be a positive finite number');
			refill();
			if (tokens < n - EPSILON) return false;
			tokens = Math.max(0, tokens - n);
			return true;
		},
		available() {
			refill();
			return Math.max(0, tokens);
		},
	};
}
