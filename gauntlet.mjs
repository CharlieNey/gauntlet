#!/usr/bin/env node
// Gauntlet: a small builder/critic loop. Fable plans the parts and judges every round; Opus and
// Sol build competing attempts in throwaway git worktrees; an attempt only ends a part when the
// judge, blind to who built it, says it beats the reference. See README.md.
//
//   node gauntlet.mjs <spec.json> [--dry-run] [--parts N] [--rounds N] [--keep]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runClaude, runCodex } from './lib/agents.mjs';
import * as git from './lib/git.mjs';
import { JUDGE_SCHEMA, PLAN_SCHEMA, buildPrompt, judgePrompt, planPrompt } from './lib/prompts.mjs';
import { shell } from './lib/sh.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DEFAULTS = {
	base: 'HEAD',
	maxParts: 3,
	maxRounds: 4,
	builders: ['opus', 'sol'],
	models: { orchestrator: 'claude-fable-5-1', opus: 'claude-opus-5-5', sol: 'gpt-6.1-sol' },
	secondCritic: null, // 'sol' adds Codex as a second blind judge; both must agree to pass
	builderTools: ['Read', 'Edit', 'Write', 'Glob', 'Grep', 'Bash(pnpm:*)', 'Bash(npm:*)', 'Bash(npx:*)', 'Bash(node:*)', 'Bash(git status:*)', 'Bash(git diff:*)'],
	setup: null, // run once in each fresh worktree (e.g. "pnpm install --frozen-lockfile --offline")
	check: null, // run after each build; exit 0 = pass; screenshots go to $GAUNTLET_OUT
	context: [],
	bar: [], // reference images
	barNotes: '',
	agentTimeoutMin: 25,
	wallClockMin: 180,
};
const IMAGE = /\.(png|jpe?g|webp|gif)$/i;

function parseArgs(argv) {
	const args = { spec: null, dryRun: false, keep: false };
	for (let i = 0; i < argv.length; i += 1) {
		const a = argv[i];
		if (a === '--dry-run') args.dryRun = true;
		else if (a === '--keep') args.keep = true;
		else if (a === '--parts') args.parts = Number(argv[++i]);
		else if (a === '--rounds') args.rounds = Number(argv[++i]);
		else if (!a.startsWith('--')) args.spec = a;
	}
	if (!args.spec) {
		console.error('usage: node gauntlet.mjs <spec.json> [--dry-run] [--parts N] [--rounds N] [--keep]');
		process.exit(2);
	}
	return args;
}

function loadSpec(file, args) {
	const dir = path.dirname(path.resolve(file));
	const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
	const expand = (p) => path.resolve(dir, p.replace(/^~(?=$|\/)/, os.homedir()));
	const spec = { ...DEFAULTS, ...raw, models: { ...DEFAULTS.models, ...(raw.models ?? {}) } };
	if (!spec.repo) throw new Error('spec.repo is required');
	spec.repo = expand(spec.repo);
	if (raw.goalFile) spec.goal = fs.readFileSync(expand(raw.goalFile), 'utf8').trim();
	if (!spec.goal) throw new Error('spec.goal (or goalFile) is required');
	spec.bar = (spec.bar ?? []).map(expand);
	for (const p of spec.bar) if (!fs.existsSync(p)) throw new Error(`bar file not found: ${p}`);
	if (args.parts) spec.maxParts = args.parts;
	if (args.rounds) spec.maxRounds = args.rounds;
	spec.name = spec.name ?? path.basename(file, '.json');
	return spec;
}

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
const stamp = () => new Date().toISOString().replace(/[-:]/g, '').replace(/\..*/, '').replace('T', '-');
const shuffle = (xs) => xs.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(([, x]) => x);
const usesCodex = (spec, builder) => builder === 'sol' || /^(gpt|o\d)/.test(spec.models[builder] ?? '');

async function main() {
	const args = parseArgs(process.argv.slice(2));
	if (args.dryRun) process.env.GAUNTLET_FAKE = '1';
	const spec = loadSpec(args.spec, args);
	const runId = `${slug(spec.name)}-${stamp()}`;
	const runDir = path.join(HERE, 'runs', runId);
	fs.mkdirSync(runDir, { recursive: true });
	const logFile = path.join(runDir, 'log.md');
	const log = (line) => {
		console.log(line);
		fs.appendFileSync(logFile, `${line}\n`);
	};
	const timeoutMs = spec.agentTimeoutMin * 60_000;
	const deadline = Date.now() + spec.wallClockMin * 60_000;
	const totals = { claudeUsd: 0, codexTokens: { input: 0, output: 0 }, calls: 0 };
	const tally = (res) => {
		totals.calls += 1;
		if (res.costUsd) totals.claudeUsd += res.costUsd;
		if (res.tokens?.input) { totals.codexTokens.input += res.tokens.input; totals.codexTokens.output += res.tokens.output ?? 0; }
	};

	// The reference images live in the run folder so every agent can open them.
	const barDir = path.join(runDir, 'bar');
	fs.mkdirSync(barDir, { recursive: true });
	const barImages = spec.bar.filter((p) => IMAGE.test(p)).map((p, i) => {
		const dest = path.join(barDir, `reference-${i + 1}${path.extname(p)}`);
		fs.copyFileSync(p, dest);
		return dest;
	});

	const base = git.rev(spec.repo, spec.base);
	const runBranch = `gauntlet/${runId}`;
	git.createBranch(spec.repo, runBranch, base);
	const worktrees = new Set();
	const candidateBranches = new Set();
	const cleanup = () => {
		for (const wt of worktrees) git.removeWorktree(spec.repo, wt);
		worktrees.clear();
	};
	process.on('SIGINT', () => { log('\nInterrupted: removing worktrees.'); cleanup(); process.exit(130); });

	log(`# Gauntlet ${runId}\n\nRepo ${spec.repo} @ ${base.slice(0, 9)} → branch \`${runBranch}\`\nOrchestrator ${spec.models.orchestrator}; builders ${spec.builders.map((b) => `${b} (${spec.models[b]})`).join(', ')}${spec.secondCritic ? `; second critic ${spec.models[spec.secondCritic]}` : ''}\nCaps: ${spec.maxParts} parts × ${spec.maxRounds} rounds, ${spec.agentTimeoutMin} min per agent, ${spec.wallClockMin} min total${args.dryRun ? '\nDRY RUN (fake agents)' : ''}\n`);

	// 1. Fable plans the parts.
	const planned = await runClaude({
		kind: 'plan', model: spec.models.orchestrator, cwd: spec.repo, prompt: planPrompt(spec, barImages),
		tools: ['Read', 'Glob', 'Grep'], schema: PLAN_SCHEMA, addDirs: [barDir], timeoutMs,
	});
	tally(planned);
	if (!planned.ok || !planned.data?.parts?.length) throw new Error(`planning failed: ${planned.error ?? planned.text?.slice(0, 400)}`);
	const parts = planned.data.parts.slice(0, spec.maxParts);
	fs.writeFileSync(path.join(runDir, 'plan.json'), JSON.stringify(parts, null, 2));
	log(`## Plan\n${parts.map((p, i) => `${i + 1}. **${p.title}** (${p.id}): ${p.goal}\n   Done when: ${p.doneWhen}`).join('\n')}\n`);

	async function build(builder, part, round, start, gap) {
		const name = `${part.id}-r${round}-${builder}`;
		const wt = path.join(runDir, 'wt', name);
		const branch = `gauntlet-wip/${runId}/${name}`;
		git.addWorktree(spec.repo, wt, branch, start);
		worktrees.add(wt);
		candidateBranches.add(branch);
		if (spec.setup) {
			const setup = shell(spec.setup, { cwd: wt });
			if (setup.code !== 0) log(`  ${builder}: setup failed (${setup.code}): ${setup.out.slice(-300)}`);
		}
		const prompt = buildPrompt({ spec, part, gap, round, barImages, check: spec.check });
		const fake = { builder, part: part.id, round };
		const res = usesCodex(spec, builder)
			? await runCodex({ kind: 'build', model: spec.models[builder], cwd: wt, prompt, images: barImages.slice(0, 4), scratchDir: path.join(runDir, 'codex'), timeoutMs, fake })
			: await runClaude({ kind: 'build', model: spec.models[builder], cwd: wt, prompt, tools: spec.builderTools, permissionMode: 'acceptEdits', addDirs: [barDir], timeoutMs, fake });
		tally(res);
		const commit = git.commitAll(wt, `gauntlet ${part.id} round ${round} (${builder})`);
		let check = { ok: true, skipped: true, tail: '(no check command)' };
		let shots = [];
		if (commit && spec.check) {
			const shotDir = path.join(runDir, 'shots', name);
			fs.mkdirSync(shotDir, { recursive: true });
			const out = shell(spec.check, { cwd: wt, env: { GAUNTLET_OUT: shotDir } });
			check = { ok: out.code === 0, skipped: false, tail: out.out.slice(-3000) };
			shots = fs.readdirSync(shotDir).filter((f) => IMAGE.test(f)).sort().map((f) => path.join(shotDir, f));
		}
		const summary = (res.text ?? '').trim().split('\n').slice(-3).join(' / ');
		log(`  ${builder}: ${res.ok ? 'done' : `ERROR ${res.error}`} in ${Math.round(res.ms / 1000)} s; ${commit ? `commit ${commit.slice(0, 9)}` : 'no changes'}; check ${commit ? (check.skipped ? 'skipped' : check.ok ? 'passed' : 'FAILED') : '—'}${summary ? `\n    "${summary.slice(0, 300)}"` : ''}`);
		return { builder, name, wt, commit, check, shots, diff: commit ? git.diff(wt, start, commit) : null, agentOk: res.ok };
	}

	async function judge(part, round, candidates) {
		const dir = path.join(runDir, 'judge', `${part.id}-r${round}`);
		fs.mkdirSync(dir, { recursive: true });
		const bar = barImages.map((p, i) => {
			const dest = path.join(dir, `reference-${i + 1}${path.extname(p)}`);
			fs.copyFileSync(p, dest);
			return path.basename(dest);
		});
		// Blind: random order, letters only, screenshots renamed after the letter.
		const labelled = shuffle(candidates).map((c, i) => {
			const label = String.fromCharCode(65 + i);
			const shots = c.shots.map((p, j) => {
				const dest = path.join(dir, `${label}-${j + 1}${path.extname(p)}`);
				fs.copyFileSync(p, dest);
				return path.basename(dest);
			});
			return { ...c, label, shots };
		});
		const prompt = judgePrompt({ spec, part, round, barImages: bar, candidates: labelled });
		const fake = { labels: labelled.map((c) => c.label), round };
		const verdict = await runClaude({ kind: 'judge', model: spec.models.orchestrator, cwd: dir, prompt, tools: ['Read', 'Glob'], schema: JUDGE_SCHEMA, timeoutMs, fake });
		tally(verdict);
		let second = null;
		if (spec.secondCritic) {
			const images = [...bar, ...labelled.flatMap((c) => c.shots)].map((f) => path.join(dir, f));
			second = await runCodex({ kind: 'judge', model: spec.models[spec.secondCritic], cwd: dir, prompt, sandbox: 'read-only', images, schema: JUDGE_SCHEMA, scratchDir: path.join(runDir, 'codex'), timeoutMs, fake });
			tally(second);
		}
		fs.writeFileSync(path.join(dir, 'verdict.json'), JSON.stringify({ labels: labelled.map((c) => ({ label: c.label, builder: c.builder, commit: c.commit })), verdict: verdict.data, second: second?.data ?? null, errors: [verdict.error, second?.error].filter(Boolean) }, null, 2));
		return { labelled, verdict, second };
	}

	// 2. Each part: competing builds, a blind judgement, repeat from the best attempt until it
	//    beats the bar or the round cap.
	const results = [];
	for (const part of parts) {
		log(`## ${part.title}`);
		let start = git.rev(spec.repo, runBranch);
		let gap = null;
		let best = null;
		const rounds = [];
		let status = 'capped';
		for (let round = 1; round <= spec.maxRounds; round += 1) {
			if (Date.now() > deadline) { status = 'out of time'; break; }
			log(`### Round ${round}${gap ? `\nGap to close: ${gap}` : ''}`);
			const built = await Promise.all(spec.builders.map((b) => build(b, part, round, start, gap)));
			const live = built.filter((c) => c.commit);
			if (!live.length) {
				log('  No builder changed anything.');
				rounds.push({ round, candidates: built, verdict: null });
				gap = gap ?? 'Nothing was changed. Make the change this part asks for.';
				for (const c of built) { git.removeWorktree(spec.repo, c.wt); worktrees.delete(c.wt); }
				continue;
			}
			const { labelled, verdict, second } = await judge(part, round, live);
			const v = verdict.data;
			const winner = v ? labelled.find((c) => c.label === v.winner && c.check.ok) ?? null : null;
			const agree = !second || (second.data && second.data.winner === v?.winner && second.data.beatsBar);
			const passed = Boolean(winner && v.beatsBar && agree);
			for (const c of labelled) {
				const score = v?.candidates?.find((s) => s.label === c.label);
				log(`  ${c.label} = ${c.builder}: ${score ? `${score.score}/10, ${score.reason}` : 'no score'}`);
			}
			if (!v) log(`  Judge failed: ${verdict.error ?? 'no JSON'}`);
			else log(`  Winner: ${winner ? `${winner.label} (${winner.builder})` : 'none'}; beats the bar: ${v.beatsBar ? 'yes' : 'no'}${second ? `; second critic: ${second.data ? `${second.data.winner || 'none'}, beats bar ${second.data.beatsBar ? 'yes' : 'no'}` : `failed (${second.error})`}` : ''}`);
			rounds.push({ round, candidates: labelled.map(({ diff, ...c }) => c), verdict: v, second: second?.data ?? null });
			if (winner) { best = winner; start = winner.commit; }
			for (const c of built) { git.removeWorktree(spec.repo, c.wt); worktrees.delete(c.wt); }
			if (passed) { status = 'passed'; break; }
			gap = v?.biggestGap ?? gap;
			if (second?.data?.biggestGap && second.data.biggestGap !== gap) gap = `${gap} Also: ${second.data.biggestGap}`;
		}
		if (best) git.moveBranch(spec.repo, runBranch, best.commit);
		log(`Result: **${status}**${best ? `, kept ${best.builder}'s ${best.commit.slice(0, 9)}` : ', nothing kept'}\n`);
		results.push({ part, status, best: best ? { builder: best.builder, commit: best.commit } : null, rounds });
		if (Date.now() > deadline) break;
	}

	// 3. Report and cleanup. Winning commits are on the run branch; the rest are discarded.
	cleanup();
	if (!args.keep) for (const b of candidateBranches) git.deleteBranch(spec.repo, b);
	const report = [
		`# Gauntlet report: ${spec.name}`,
		'',
		`- Run: \`${runId}\` (log: runs/${runId}/log.md)`,
		`- Result branch: \`${runBranch}\` in ${spec.repo}, from ${base.slice(0, 9)}. Nothing was pushed or merged.`,
		`- Review: \`git -C ${spec.repo} log --oneline ${base.slice(0, 9)}..${runBranch}\` and \`git -C ${spec.repo} diff ${base.slice(0, 9)} ${runBranch}\``,
		`- Agent calls: ${totals.calls}; Claude API-equivalent cost $${totals.claudeUsd.toFixed(2)} (on a Max plan this is usage, not a bill); Codex tokens ${totals.codexTokens.input ? `${totals.codexTokens.input} in / ${totals.codexTokens.output} out` : 'not reported'}`,
		'',
		'| Part | Result | Rounds | Kept |',
		'|---|---|---|---|',
		...results.map((r) => `| ${r.part.title} | ${r.status} | ${r.rounds.length} | ${r.best ? `${r.best.builder} ${r.best.commit.slice(0, 9)}` : '—'} |`),
		'',
		'Who won each round (the judge never saw these names):',
		...results.flatMap((r) => r.rounds.map((x) => `- ${r.part.id} round ${x.round}: ${x.verdict ? `${x.candidates.find((c) => c.label === x.verdict.winner)?.builder ?? 'none'}${x.verdict.beatsBar ? ' (beat the bar)' : ''}; gap: ${x.verdict.biggestGap}` : 'no verdict'}`)),
		'',
	].join('\n');
	fs.writeFileSync(path.join(runDir, 'report.md'), report);
	log(`\n${report}`);
}

main().catch((error) => {
	console.error(error);
	process.exit(1);
});
