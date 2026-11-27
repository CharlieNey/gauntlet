// The two model CLIs, behind one shape: { ok, text, data, costUsd, tokens, ms, error }.
//   Claude (Fable, Opus): `claude -p` with JSON output, optional --json-schema.
//   Sol: `codex exec -` (prompt on stdin), optional --output-schema, -i for images.
// GAUNTLET_FAKE=1 swaps both for canned answers so the loop can be tested for free.
import fs from 'node:fs';
import path from 'node:path';
import { spawnWithTimeout } from './sh.mjs';

// Read at call time: --dry-run sets it after this module has loaded.
const isFake = () => process.env.GAUNTLET_FAKE === '1';

function tryJson(text) {
	if (!text) return null;
	try {
		return JSON.parse(text);
	} catch {
		const fenced = /```(?:json)?\s*([\s\S]*?)```/.exec(text);
		if (fenced) {
			try { return JSON.parse(fenced[1]); } catch { /* fall through */ }
		}
		const start = text.indexOf('{');
		const end = text.lastIndexOf('}');
		if (start >= 0 && end > start) {
			try { return JSON.parse(text.slice(start, end + 1)); } catch { /* no JSON */ }
		}
		return null;
	}
}

/**
 * The `claude` command line. With `isolate`, the machine's user settings (and so its hooks and
 * plugins) and MCP servers are left out: only the repo's own project/local settings load. Login
 * still works (`--bare` would also skip CLAUDE.md, but it needs an API key instead of a plan).
 */
export function claudeArgs({ model, permissionMode, schema, tools, addDirs = [], isolate = false }) {
	const args = ['-p', '--model', model, '--output-format', 'json'];
	if (isolate) args.push('--setting-sources', 'project,local', '--strict-mcp-config');
	if (permissionMode) args.push('--permission-mode', permissionMode);
	if (schema) args.push('--json-schema', JSON.stringify(schema));
	if (tools?.length) args.push('--allowedTools', ...tools);
	if (addDirs.length) args.push('--add-dir', ...addDirs);
	return args;
}

export async function runClaude({ kind, model, cwd, prompt, tools, permissionMode, schema, addDirs = [], timeoutMs, fake, isolate = false }) {
	if (isFake()) return fakeAnswer(kind, cwd, fake);
	const args = claudeArgs({ model, permissionMode, schema, tools, addDirs, isolate });
	const res = await spawnWithTimeout('claude', args, { cwd, input: prompt, timeoutMs });
	const out = tryJson(res.stdout);
	const text = out?.result ?? res.stdout;
	const ok = res.code === 0 && !res.timedOut && !out?.is_error;
	return {
		ok,
		text,
		data: out?.structured_output ?? tryJson(text),
		costUsd: typeof out?.total_cost_usd === 'number' ? out.total_cost_usd : null,
		tokens: out?.usage ?? null,
		ms: res.ms,
		error: ok ? null : `${res.timedOut ? 'timed out; ' : ''}exit ${res.code}: ${(res.stderr || text || '').slice(-600)}`,
	};
}

/**
 * The `codex exec` command line. With `isolate`, $CODEX_HOME/config.toml is not loaded (login still
 * works). Codex may still read a global AGENTS.md from $CODEX_HOME; avoiding that would mean moving
 * its credentials, which this doesn't do.
 */
export function codexArgs({ model, sandbox = 'workspace-write', cwd, outFile, schemaFile, images = [], isolate = false }) {
	// The prompt comes first ("-" = read stdin) because -i takes every value after it.
	const args = ['exec', '-', '-m', model, '-s', sandbox, '-C', cwd, '--skip-git-repo-check', '--ephemeral', '--json', '-o', outFile];
	if (isolate) args.push('--ignore-user-config');
	if (schemaFile) args.push('--output-schema', schemaFile);
	for (const image of images) args.push('-i', image);
	return args;
}

export async function runCodex({ kind, model, cwd, prompt, sandbox = 'workspace-write', images = [], schema, scratchDir, timeoutMs, fake, isolate = false }) {
	if (isFake()) return fakeAnswer(kind, cwd, fake);
	fs.mkdirSync(scratchDir, { recursive: true });
	const outFile = path.join(scratchDir, `codex-${Date.now()}.txt`);
	let schemaFile = null;
	if (schema) {
		schemaFile = path.join(scratchDir, `schema-${Date.now()}.json`);
		fs.writeFileSync(schemaFile, JSON.stringify(schema));
	}
	const args = codexArgs({ model, sandbox, cwd, outFile, schemaFile, images, isolate });
	const res = await spawnWithTimeout('codex', args, { cwd, input: prompt, timeoutMs });
	const text = fs.existsSync(outFile) ? fs.readFileSync(outFile, 'utf8') : '';
	const ok = res.code === 0 && !res.timedOut;
	return {
		ok,
		text,
		data: tryJson(text),
		costUsd: null, // billed to the ChatGPT plan; tokens below when the event stream reports them
		tokens: codexTokens(res.stdout),
		ms: res.ms,
		error: ok ? null : `${res.timedOut ? 'timed out; ' : ''}exit ${res.code}: ${(res.stderr || res.stdout).slice(-600)}`,
	};
}

/** Sum any token counts in codex's --json event stream (the format varies by version). */
function codexTokens(jsonl) {
	const total = { input: 0, output: 0 };
	let seen = false;
	for (const line of jsonl.split('\n')) {
		const event = tryJson(line.trim());
		const usage = event?.usage ?? event?.msg?.usage ?? event?.info?.total_token_usage;
		if (!usage) continue;
		seen = true;
		total.input = Math.max(total.input, usage.input_tokens ?? 0);
		total.output = Math.max(total.output, usage.output_tokens ?? 0);
	}
	return seen ? total : null;
}

function fakeAnswer(kind, cwd, fake = {}) {
	const base = { ok: true, costUsd: 0, tokens: null, ms: 1, error: null };
	if (kind === 'plan') {
		const data = { parts: [
			{ id: 'part-one', title: 'Part one', goal: 'First fake part', doneWhen: 'fake judge says so', files: [] },
			{ id: 'part-two', title: 'Part two', goal: 'Second fake part', doneWhen: 'fake judge says so', files: [] },
		] };
		return { ...base, text: JSON.stringify(data), data };
	}
	if (kind === 'build') {
		// Like a real builder, the fake one doesn't sign its work, so tests can check that nothing
		// the harness adds tells the judge who built what.
		const dir = path.join(cwd, 'gauntlet-fake');
		fs.mkdirSync(dir, { recursive: true });
		const file = `${fake.part}-r${fake.round}-${Math.random().toString(36).slice(2, 8)}.txt`;
		fs.writeFileSync(path.join(dir, file), 'fake work\n');
		return { ...base, text: `Changed: gauntlet-fake/${file}.\nChecked: fake.\nMissing: nothing.` };
	}
	if (kind === 'judge') {
		const labels = fake.labels ?? ['A'];
		const data = {
			winner: labels[0],
			beatsBar: (fake.round ?? 1) >= 2,
			biggestGap: 'Fake gap: make it better.',
			candidates: labels.map((label, i) => ({ label, score: 8 - i, reason: 'fake' })),
		};
		return { ...base, text: JSON.stringify(data), data };
	}
	return { ...base, text: '' };
}
