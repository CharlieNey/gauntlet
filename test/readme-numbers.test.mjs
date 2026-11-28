// Every number README.md quotes about a recorded run must come from that run's committed record.
// This rebuilds the quoted text from the records and checks the README still says it.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { load } from '../bench/report.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
const json = (...p) => JSON.parse(fs.readFileSync(path.join(root, ...p), 'utf8'));
const n = (x) => x.toLocaleString('en-US');
const says = (text) => assert.ok(readme.includes(text), `README.md should say: ${text}`);

test('the toy run: times, scores and cost', () => {
	const r = json('examples', 'runs', 'toy-slugify-20261008-151900', 'run.json');
	const [round] = r.parts[0].rounds;
	const build = (b) => round.builds.find((x) => x.builder === b);
	const score = (b) => round.judge.scores.find((s) => s.label === Object.keys(round.judge.labels).find((l) => round.judge.labels[l] === b)).score;
	says(`| Opus | ${build('opus').ms / 1000} s | passed | **${score('opus')}** / 10 (A) |`);
	says(`| Sol | ${build('sol').ms / 1000} s | passed | ${score('sol')} / 10 (B) |`);
	says(`**Cost:** ${r.totals.calls} agent calls. Claude's API-equivalent cost was $${r.totals.claudeUsd.toFixed(2)}`);
	says(`Codex reported ${n(r.totals.codexTokens.input)} input and ${n(r.totals.codexTokens.output)} output tokens.`);
});

test('the first bench: one table row per run, and the totals', () => {
	const rows = load(path.join(root, 'examples', 'runs'));
	assert.equal(rows.length, 6);
	for (const r of rows) {
		const t = r.total;
		says(`| ${r.task} | ${r.single.opus}/${t} | ${r.single.sol}/${t} | ${r.final}/${t} (${r.finalBuilder === 'opus' ? 'Opus' : 'Sol'}) | ${r.detail.opus.score} / ${r.detail.sol.score} | $${r.totals.claudeUsd.toFixed(2)} | ${n(r.totals.codexTokens.input)} |`);
	}
	const calls = rows.reduce((s, r) => s + r.totals.calls, 0);
	const usd = rows.reduce((s, r) => s + r.totals.claudeUsd, 0);
	const codexIn = rows.reduce((s, r) => s + r.totals.codexTokens.input, 0);
	const codexOut = rows.reduce((s, r) => s + r.totals.codexTokens.output, 0);
	says(`**Real cost:** ${calls} agent calls (${calls - rows.length} Claude, ${rows.length} Codex). Claude's API-equivalent cost was $${usd.toFixed(2)}`);
	says(`Codex used ${n(codexIn)} input and ${n(codexOut)} output tokens.`);
	const usds = rows.map((r) => r.totals.claudeUsd);
	const ins = rows.map((r) => r.totals.codexTokens.input);
	says(`Each cost $${Math.min(...usds).toFixed(2)}–$${Math.max(...usds).toFixed(2)} of Claude API-equivalent usage, and ${Math.floor(Math.min(...ins) / 1000)}k–${Math.floor(Math.max(...ins) / 1000)}k Codex input tokens`);
});

test('calibration: every score and the cost', () => {
	const c = json('examples', 'calibration', 'calibration-20261127-230558', 'calibration.json');
	const scores = c.rows.map((r) => `${r.passed}/${r.total}`);
	says(`${scores.slice(0, -1).join(', ')} and ${scores.at(-1)}. That took ${c.totals.calls} calls and $${c.totals.claudeUsd.toFixed(2)} API-equivalent.`);
	assert.ok(c.rows.every((r) => !r.keep), 'the README says the rule kept no task');
});

test('the second judge: picks and tokens', () => {
	const r = json('examples', 'rejudge', 'rejudge-codex-20261127-230559', 'rejudge.json');
	const picks = (variant, builder) => r.rows.filter((x) => x.variant === variant && x.winner === builder).length;
	const runs = new Set(r.rows.map((x) => x.runId)).size;
	says(`Codex picked Sol's attempt in ${picks('as recorded', 'sol')} of ${runs} pairs, and in ${picks('A and B swapped', 'sol')} of ${runs} with A and B swapped.`);
	const recordedOpus = r.rows.filter((x) => x.variant === 'as recorded' && x.recorded === 'opus').length;
	says(`Fable had picked Opus's in ${recordedOpus} of ${runs}.`);
	says(`It took ${r.rows.length} Codex calls, ${n(r.rows.reduce((s, x) => s + x.tokens.input, 0))} input tokens.`);
});
