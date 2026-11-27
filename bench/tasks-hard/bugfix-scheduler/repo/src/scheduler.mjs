/** A small in-process job scheduler. See README.md for how it behaves. */
import { JobHeap } from './heap.mjs';

const OPEN = new Set(['waiting', 'ready']);

export function createScheduler({ concurrency = 1 } = {}) {
	if (!Number.isInteger(concurrency) || concurrency < 1) throw new RangeError('concurrency must be a positive integer');
	const jobs = new Map();
	const queue = new JobHeap();
	const result = { started: [], failed: [], skipped: [], cancelled: [] };
	let nextId = 1;

	const dependents = (id) => [...jobs.values()].filter((j) => j.after.includes(id));
	// A job is ready once every dependency has settled.
	const isReady = (job) => job.after.every((d) => ['done', 'skipped'].includes(jobs.get(d).state));

	function enqueue(job) {
		job.state = 'ready';
		queue.push(job);
	}

	function skip(job) {
		if (!OPEN.has(job.state)) return;
		if (job.state === 'ready') queue.remove(job.id);
		job.state = 'skipped';
		result.skipped.push(job.name);
		for (const d of dependents(job.id)) if (d.state === 'waiting' && isReady(d)) enqueue(d);
	}

	function add(name, run, { priority = 0, after = [], retries = 0 } = {}) {
		if (typeof run !== 'function') throw new TypeError('run must be a function');
		for (const d of after) if (!jobs.has(d)) throw new Error(`unknown dependency: ${d}`);
		const id = nextId;
		nextId += 1;
		const job = { id, seq: id, name, run, priority, after: [...after], retries, state: 'waiting' };
		jobs.set(id, job);
		if (job.after.some((d) => ['failed', 'skipped', 'cancelled'].includes(jobs.get(d).state))) skip(job);
		else if (isReady(job)) enqueue(job);
		return id;
	}

	function cancel(id) {
		const job = jobs.get(id);
		if (!job || !OPEN.has(job.state)) return false;
		if (job.state === 'ready') queue.remove(id);
		job.state = 'cancelled';
		result.cancelled.push(job.name);
		for (const d of dependents(id)) skip(d);
		return true;
	}

	async function attempt(job) {
		for (let i = 0; ; i += 1) {
			try {
				await job.run();
				return true;
			} catch {
				if (i >= job.retries) return false;
			}
		}
	}

	function finish(job, ok) {
		job.state = ok ? 'done' : 'failed';
		if (!ok) {
			result.failed.push(job.name);
			for (const d of dependents(job.id)) skip(d);
			return;
		}
		for (const d of dependents(job.id)) if (d.state === 'waiting' && isReady(d)) enqueue(d);
	}

	function runAll() {
		return new Promise((resolve) => {
			let running = 0;
			const pump = () => {
				while (running < concurrency && queue.size) {
					const job = queue.pop();
					job.state = 'running';
					result.started.push(job.name);
					running += 1;
					attempt(job).then((ok) => {
						running -= 1;
						finish(job, ok);
						pump();
					});
				}
				if (running === 0 && !queue.size) {
					resolve({ started: [...result.started], failed: [...result.failed], skipped: [...result.skipped], cancelled: [...result.cancelled] });
				}
			};
			pump();
		});
	}

	return { add, cancel, runAll };
}
