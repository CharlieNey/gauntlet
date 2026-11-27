// Hidden tests: the builders and the judge never see these. One test per case.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { nextRun } from '../src/cron.mjs';

const FRI = '2026-11-27T10:17:30Z'; // a Friday
const NY = 'America/New_York';

const CASES = [
	// [name, expression, after, time zone, expected ISO or null]
	['steps', '*/15 * * * *', FRI, 'UTC', '2026-11-27T10:30:00.000Z'],
	['strictly after', '*/15 * * * *', '2026-11-27T10:30:00Z', 'UTC', '2026-11-27T10:45:00.000Z'],
	['strictly after, on the hour', '0 * * * *', '2026-11-27T11:00:00Z', 'UTC', '2026-11-27T12:00:00.000Z'],
	['range with a step', '5-20/5 * * * *', FRI, 'UTC', '2026-11-27T10:20:00.000Z'],
	['hour step', '0 */6 * * *', FRI, 'UTC', '2026-11-27T12:00:00.000Z'],
	['list of a range and a value', '0 8-10,14 * * *', FRI, 'UTC', '2026-11-27T14:00:00.000Z'],
	['day names', '0 9 * * mon-fri', FRI, 'UTC', '2026-11-30T09:00:00.000Z'],
	['Sunday as 7', '0 0 * * 7', FRI, 'UTC', '2026-11-29T00:00:00.000Z'],
	['Sunday as sun', '0 0 * * sun', FRI, 'UTC', '2026-11-29T00:00:00.000Z'],
	['range ending at 7', '0 0 * * 5-7', FRI, 'UTC', '2026-11-28T00:00:00.000Z'],
	['list of days of month', '30 4 1,15 * *', FRI, 'UTC', '2026-12-01T04:30:00.000Z'],
	['month name', '0 12 * jan *', FRI, 'UTC', '2027-01-01T12:00:00.000Z'],
	['names are case-insensitive', '0 0 1 JAN *', FRI, 'UTC', '2027-01-01T00:00:00.000Z'],
	['day of month only', '0 0 13 * *', FRI, 'UTC', '2026-12-13T00:00:00.000Z'],
	['31st skips short months', '0 0 31 * *', FRI, 'UTC', '2026-12-31T00:00:00.000Z'],
	['both day fields restricted: either matches (Friday first)', '0 0 13 * fri', FRI, 'UTC', '2026-12-04T00:00:00.000Z'],
	['both day fields restricted: either matches (Monday first)', '0 0 1 * mon', FRI, 'UTC', '2026-11-30T00:00:00.000Z'],
	['both day fields restricted: either matches (date first)', '0 0 28 * mon', FRI, 'UTC', '2026-11-28T00:00:00.000Z'],
	['29 February', '0 0 29 2 *', FRI, 'UTC', '2028-02-29T00:00:00.000Z'],
	['31 February never comes', '0 0 31 2 *', FRI, 'UTC', null],
	['30 February never comes', '0 0 30 2 *', FRI, 'UTC', null],
	['a half-hour offset zone', '0 9 * * *', FRI, 'Asia/Kolkata', '2026-11-28T03:30:00.000Z'],
	['a skipped local time never matches', '30 2 * * *', '2026-03-07T12:00:00Z', NY, '2026-03-09T06:30:00.000Z'],
	['a skipped local time, London', '30 1 29 3 *', '2026-03-01T00:00:00Z', 'Europe/London', '2027-03-29T00:30:00.000Z'],
	['a repeated local time: the first one', '30 1 * * *', '2026-11-01T05:00:00Z', NY, '2026-11-01T05:30:00.000Z'],
	['a repeated local time matches only once', '30 1 * * *', '2026-11-01T05:30:00Z', NY, '2026-11-02T06:30:00.000Z'],
	['hourly across the clocks going back', '0 * * * *', '2026-11-01T05:30:00Z', NY, '2026-11-01T07:00:00.000Z'],
];
for (const [name, expression, after, tz, want] of CASES) {
	test(name, () => {
		const got = nextRun(expression, new Date(after), tz);
		assert.equal(got === null ? null : got.toISOString(), want);
	});
}

for (const bad of ['* * * *', '* * * * * *', '', '60 * * * *', '* 24 * * *', '* * 0 * *', '* * * 13 *', '* * * * funday', '*/0 * * * *', '5-1 * * * *']) {
	test(`invalid expression ${JSON.stringify(bad)} throws SyntaxError`, () => assert.throws(() => nextRun(bad, new Date(FRI), 'UTC'), SyntaxError));
}

test('an unknown time zone throws RangeError', () => assert.throws(() => nextRun('* * * * *', new Date(FRI), 'Mars/Olympus'), RangeError));
