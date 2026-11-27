#!/usr/bin/env node
// Builds a run.json (format gauntlet-run/1) for a run recorded before the harness wrote one, from
// the files it did write: log.md, plan.json, report.md and judge/*/verdict.json. It only copies
// what those files say; anything they don't record is null.
//
//   node scripts/convert-legacy-run.mjs runs/<id> [--out file.json]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const NOT_RECORDED = 'Converted from log.md, plan.json, report.md and judge/*/verdict.json: the run predates run.json. Durations are whole seconds as logged; build summaries are cut at 300 characters as logged; the spec (goal, check command, references) was not saved, so those fields are null.';

export function convertLegacyRun(dir) {
	const id = path.basename(path.resolve(dir));
	const read = (f) => fs.readFileSync(path.join(dir, f), 'utf8');
	const logText = read('log.md');
	const reportText = read('report.md');
	const planParts = JSON.parse(read('plan.json'));
	const verdicts = (partId, round) => {
		const f = path.join(dir, 'judge', `${partId}-r${round}`, 'verdict.json');
		return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null;
	};

	// Only the run log, not the report appended after it.
	const lines = logText.split('\n');
	const reportAt = lines.findIndex((l) => l.startsWith('# Gauntlet report'));
	const body = reportAt >= 0 ? lines.slice(0, reportAt) : lines;

	const header = /^Orchestrator (\S+); builders (.+?)(?:; second critic (\S+))?$/.exec(body.find((l) => l.startsWith('Orchestrator ')) ?? '');
	const builders = Object.fromEntries([...(header?.[2] ?? '').matchAll(/(\S+) \(([^)]+)\)/g)].map((m) => [m[1], m[2]]));
	const caps = /^Caps: (\d+) parts × (\d+) rounds, (\d+) min per agent, (\d+) min total/.exec(body.find((l) => l.startsWith('Caps: ')) ?? '');
	const repoLine = /^Repo (\S+) @ ([0-9a-f]+)/.exec(body.find((l) => l.startsWith('Repo ')) ?? '');
	const stampMatch = /(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})$/.exec(id);

	const parts = [];
	let part = null;
	let round = null;
	let lastBuild = null;
	for (const line of body) {
		let m;
		if ((m = /^## (.+)$/.exec(line)) && m[1] !== 'Plan') {
			const planned = planParts.find((p) => p.title === m[1]) ?? { id: null, title: m[1], goal: null, doneWhen: null };
			part = { id: planned.id, title: planned.title, goal: planned.goal, doneWhen: planned.doneWhen, status: null, kept: null, rounds: [] };
			parts.push(part);
			round = null;
		} else if (part && (m = /^### Round (\d+)$/.exec(line))) {
			round = { round: Number(m[1]), gap: null, builds: [], judge: null, passed: false };
			part.rounds.push(round);
		} else if (round && (m = /^Gap to close: (.*)$/.exec(line))) {
			round.gap = m[1];
		} else if (round && (m = /^ {2}(\S+): (done|ERROR (.*)) in (\d+) s; (?:commit ([0-9a-f]+)|no changes); check (passed|FAILED|skipped|—)$/.exec(line))) {
			lastBuild = {
				builder: m[1], model: builders[m[1]] ?? null, slot: null, startMs: null, ms: Number(m[4]) * 1000,
				ok: m[2] === 'done', error: m[3] ?? null, commit: m[5] ?? null,
				check: m[6] === '—' ? null : m[6].toLowerCase(), summary: null, diffStat: null, costUsd: null, tokens: null,
			};
			round.builds.push(lastBuild);
		} else if (lastBuild && (m = /^ {4}"(.*)"$/.exec(line))) {
			lastBuild.summary = m[1];
			lastBuild = null;
		} else if (round && (m = /^ {2}Winner: (?:(\S+) \((\S+)\)|none); beats the bar: (yes|no)/.exec(line))) {
			const v = verdicts(part.id, round.round);
			const labels = Object.fromEntries((v?.labels ?? []).map((l) => [l.label, l.builder]));
			for (const b of round.builds) {
				const full = v?.labels?.find((l) => l.builder === b.builder)?.commit;
				if (full && b.commit && full.startsWith(b.commit)) b.commit = full;
			}
			round.judge = {
				model: header?.[1] ?? null, startMs: null, ms: null, costUsd: null, labels,
				winner: v?.verdict?.winner ?? null, kept: m[2] ?? null, beatsBar: v?.verdict?.beatsBar ?? (m[3] === 'yes'),
				biggestGap: v?.verdict?.biggestGap ?? null, scores: v?.verdict?.candidates ?? [], second: v?.second ?? null, error: null,
			};
			round.passed = Boolean(m[2] && round.judge.beatsBar);
		} else if (part && (m = /^Result: \*\*(.+?)\*\*(?:, kept (\S+)'s ([0-9a-f]+))?/.exec(line))) {
			part.status = m[1];
			if (m[2]) {
				const full = part.rounds.flatMap((r) => r.builds).find((b) => b.builder === m[2] && b.commit?.startsWith(m[3]))?.commit ?? m[3];
				part.kept = { builder: m[2], commit: full };
			}
		}
	}

	const totalsLine = /Agent calls: (\d+); Claude API-equivalent cost \$([\d.]+).*?; Codex tokens (?:(\d+) in \/ (\d+) out|not reported)/.exec(reportText);
	return {
		format: 'gauntlet-run/1',
		id,
		name: id.replace(/-\d{8}-\d{6}$/, ''),
		source: NOT_RECORDED,
		dryRun: body.some((l) => l.startsWith('DRY RUN')),
		startedAt: stampMatch ? `${stampMatch[1]}-${stampMatch[2]}-${stampMatch[3]}T${stampMatch[4]}:${stampMatch[5]}:${stampMatch[6]}.000Z` : null,
		finishedAt: null,
		repo: repoLine ? path.basename(repoLine[1]) : null,
		base: repoLine?.[2] ?? null,
		goal: null,
		bar: null,
		check: null,
		caps: caps ? { maxParts: Number(caps[1]), maxRounds: Number(caps[2]), agentTimeoutMin: Number(caps[3]), wallClockMin: Number(caps[4]) } : null,
		models: { orchestrator: header?.[1] ?? null, builders, secondCritic: header?.[3] ?? null },
		plan: { ms: null, costUsd: null, parts: planParts },
		parts,
		totals: totalsLine ? {
			calls: Number(totalsLine[1]),
			claudeUsd: Number(totalsLine[2]),
			codexTokens: totalsLine[3] ? { input: Number(totalsLine[3]), output: Number(totalsLine[4]) } : null,
		} : null,
	};
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	const [dir, flag, out] = process.argv.slice(2);
	if (!dir) {
		console.error('usage: node scripts/convert-legacy-run.mjs runs/<id> [--out file.json]');
		process.exit(2);
	}
	const json = `${JSON.stringify(convertLegacyRun(dir), null, 2)}\n`;
	if (flag === '--out' && out) fs.writeFileSync(out, json);
	else process.stdout.write(json);
}
