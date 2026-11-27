/** The next time a five-field cron expression matches, in an IANA time zone. Reference solution for the bench. */
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const FIELDS = [
	{ name: 'minute', min: 0, max: 59 },
	{ name: 'hour', min: 0, max: 23 },
	{ name: 'day of month', min: 1, max: 31 },
	{ name: 'month', min: 1, max: 12, names: MONTHS, offset: 1 },
	{ name: 'day of week', min: 0, max: 7, names: DAYS, offset: 0 },
];

function value(text, field) {
	if (/^\d+$/.test(text)) return Number(text);
	const i = field.names ? field.names.indexOf(text.toLowerCase()) : -1;
	if (i < 0) throw new SyntaxError(`bad ${field.name}: ${text}`);
	return i + field.offset;
}

function parseField(text, field) {
	const out = new Set();
	for (const item of text.split(',')) {
		const m = /^(?:(\*)|([a-z0-9]+)(?:-([a-z0-9]+))?)(?:\/(\d+))?$/i.exec(item);
		if (!m) throw new SyntaxError(`bad ${field.name}: ${item}`);
		let lo = field.min;
		let hi = field.max;
		if (!m[1]) {
			lo = value(m[2], field);
			hi = m[3] !== undefined ? value(m[3], field) : m[4] !== undefined ? field.max : lo;
		}
		const step = m[4] !== undefined ? Number(m[4]) : 1;
		if (step < 1 || lo < field.min || hi > field.max || lo > hi) throw new SyntaxError(`bad ${field.name}: ${item}`);
		for (let v = lo; v <= hi; v += step) out.add(field.names === DAYS && v === 7 ? 0 : v);
	}
	return out;
}

const formatters = new Map();
function localParts(ms, timeZone) {
	if (!formatters.has(timeZone)) {
		formatters.set(timeZone, new Intl.DateTimeFormat('en-US', {
			timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
		}));
	}
	const p = Object.fromEntries(formatters.get(timeZone).formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
	return { y: Number(p.year), mo: Number(p.month), d: Number(p.day), h: Number(p.hour), mi: Number(p.minute), s: Number(p.second) };
}

const offsetAt = (ms, timeZone) => {
	const t = Math.floor(ms / 1000) * 1000;
	const p = localParts(t, timeZone);
	return Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi, p.s) - t;
};

/** Every instant at which the wall clock in `timeZone` reads this local time: none, one, or two. */
function instantsOf(y, mo, d, h, mi, timeZone) {
	const wall = Date.UTC(y, mo - 1, d, h, mi);
	const candidates = new Set([wall - 30 * 36e5, wall, wall + 30 * 36e5].map((probe) => wall - offsetAt(probe, timeZone)));
	return [...candidates].filter((t) => {
		const p = localParts(t, timeZone);
		return p.y === y && p.mo === mo && p.d === d && p.h === h && p.mi === mi;
	}).sort((a, b) => a - b);
}

export function nextRun(expression, after, timeZone) {
	const parts = String(expression).trim().split(/\s+/);
	if (parts.length !== 5 || parts[0] === '') throw new SyntaxError('a cron expression has five fields');
	const [minutes, hours, doms, months, dows] = parts.map((p, i) => parseField(p, FIELDS[i]));
	const domStar = parts[2].startsWith('*');
	const dowStar = parts[4].startsWith('*');
	if (!(after instanceof Date) || Number.isNaN(after.getTime())) throw new TypeError('after must be a valid Date');
	localParts(0, timeZone); // throws a RangeError for an unknown time zone
	const afterMs = after.getTime();
	const minuteList = [...minutes].sort((a, b) => a - b);
	const hourList = [...hours].sort((a, b) => a - b);
	const start = localParts(afterMs, timeZone);
	const startMinutes = start.h * 60 + start.mi;
	let day = Date.UTC(start.y, start.mo - 1, start.d);
	for (let i = 0; i <= 5 * 366; i += 1, day += 864e5) {
		const date = new Date(day);
		const y = date.getUTCFullYear();
		const mo = date.getUTCMonth() + 1;
		const d = date.getUTCDate();
		if (!months.has(mo)) continue;
		const domHit = doms.has(d);
		const dowHit = dows.has(date.getUTCDay());
		// crontab(5): if both day fields are restricted (don't start with *), either one matching counts.
		if (!(domStar || dowStar ? domHit && dowHit : domHit || dowHit)) continue;
		for (const h of hourList) {
			for (const mi of minuteList) {
				if (i === 0 && h * 60 + mi < startMinutes - 180) continue; // clearly earlier than `after`
				const instants = instantsOf(y, mo, d, h, mi, timeZone);
				if (!instants.length) continue; // skipped by a spring-forward change
				const first = instants[0]; // a repeated local time counts only once, the first time
				if (first > afterMs) return new Date(first);
			}
		}
	}
	return null;
}
