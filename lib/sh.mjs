// Process helpers: a sync runner for git/setup/check commands and an async runner with a
// timeout for the model CLIs.
import { spawn, spawnSync } from 'node:child_process';

/** Run a command synchronously. Returns { code, out, stdout, timedOut } with out = stdout+stderr. */
export function run(cmd, args, { cwd, env, input, allowFail = false, timeoutMs } = {}) {
	const res = spawnSync(cmd, args, { cwd, env: { ...process.env, ...env }, input, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: timeoutMs });
	const out = `${res.stdout ?? ''}${res.stderr ?? ''}`;
	const timedOut = res.error?.code === 'ETIMEDOUT';
	if (res.error && !(timedOut && allowFail)) throw res.error;
	if (res.status !== 0 && !allowFail) throw new Error(`${cmd} ${args.join(' ')} failed (${res.status}): ${out.slice(-800)}`);
	return { code: res.status, out, stdout: res.stdout ?? '', timedOut };
}

/** Run a shell command line (setup / check), never throwing. */
export function shell(line, { cwd, env } = {}) {
	return run('/bin/bash', ['-lc', line], { cwd, env, allowFail: true });
}

/** Spawn a long-running CLI with stdin input and a hard timeout. */
export function spawnWithTimeout(cmd, args, { cwd, input, timeoutMs, env }) {
	return new Promise((resolve) => {
		const started = Date.now();
		const child = spawn(cmd, args, { cwd, env: { ...process.env, ...env }, stdio: ['pipe', 'pipe', 'pipe'] });
		let stdout = '';
		let stderr = '';
		let timedOut = false;
		const timer = setTimeout(() => {
			timedOut = true;
			child.kill('SIGTERM');
			setTimeout(() => child.kill('SIGKILL'), 5000).unref();
		}, timeoutMs);
		child.stdout.on('data', (d) => { stdout += d; });
		child.stderr.on('data', (d) => { stderr += d; });
		child.on('close', (code) => {
			clearTimeout(timer);
			resolve({ code, stdout, stderr, timedOut, ms: Date.now() - started });
		});
		child.on('error', (error) => {
			clearTimeout(timer);
			resolve({ code: -1, stdout, stderr: `${stderr}${error.message}`, timedOut, ms: Date.now() - started });
		});
		child.stdin.end(input ?? '');
	});
}
