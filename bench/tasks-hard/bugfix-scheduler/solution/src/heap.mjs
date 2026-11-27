/** A binary heap of jobs: higher priority first, then lower seq (added earlier). Jobs can be removed by id. */
export class JobHeap {
	constructor() {
		this.items = [];
		this.index = new Map(); // job id → position in items
	}

	get size() {
		return this.items.length;
	}

	before(a, b) {
		return a.priority > b.priority || (a.priority === b.priority && a.seq < b.seq);
	}

	push(job) {
		this.items.push(job);
		this.index.set(job.id, this.items.length - 1);
		this.up(this.items.length - 1);
	}

	pop() {
		return this.items.length ? this.removeAt(0) : undefined;
	}

	remove(id) {
		const i = this.index.get(id);
		if (i === undefined) return false;
		this.removeAt(i);
		return true;
	}

	removeAt(i) {
		const removed = this.items[i];
		const last = this.items.pop();
		this.index.delete(removed.id);
		if (i < this.items.length) {
			this.items[i] = last;
			this.index.set(last.id, i);
			this.down(i);
			this.up(i);
		}
		return removed;
	}

	up(i) {
		while (i > 0) {
			const parent = (i - 1) >> 1;
			if (!this.before(this.items[i], this.items[parent])) return;
			this.swap(i, parent);
			i = parent;
		}
	}

	down(i) {
		for (;;) {
			const left = 2 * i + 1;
			const right = left + 1;
			let best = i;
			if (left < this.items.length && this.before(this.items[left], this.items[best])) best = left;
			if (right < this.items.length && this.before(this.items[right], this.items[best])) best = right;
			if (best === i) return;
			this.swap(i, best);
			i = best;
		}
	}

	swap(i, j) {
		[this.items[i], this.items[j]] = [this.items[j], this.items[i]];
		this.index.set(this.items[i].id, i);
		this.index.set(this.items[j].id, j);
	}
}
