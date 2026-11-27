import assert from 'node:assert/strict';
import { test } from 'node:test';
import { nextRun } from '../src/cron.mjs';

const after = new Date('2026-11-27T10:17:30Z'); // a Friday

test('every fifteen minutes', () => {
	assert.equal(nextRun('*/15 * * * *', after, 'UTC').toISOString(), '2026-11-27T10:30:00.000Z');
});

test('weekday mornings', () => {
	assert.equal(nextRun('0 9 * * mon-fri', after, 'UTC').toISOString(), '2026-11-30T09:00:00.000Z');
});
