# scheduler

A small in-process job scheduler: priorities, dependencies, retries, cancellation and a concurrency limit.

```js
import { createScheduler } from './src/scheduler.mjs';

const s = createScheduler({ concurrency: 2 });
const build = s.add('build', async () => { /* … */ }, { priority: 5 });
s.add('test', runTests, { after: [build], retries: 2 });
const { started, failed, skipped, cancelled } = await s.runAll();
```

## Behaviour

- `createScheduler({ concurrency = 1 })`: `concurrency` must be a positive integer (otherwise a `RangeError`).
- `add(name, run, { priority = 0, after = [], retries = 0 })` returns the job's id.
  - `run` is a function, which may return a promise; otherwise `add` throws a `TypeError`.
  - `after` lists the ids of jobs that must finish successfully before this one may start. An unknown id throws an `Error`.
- **Ready jobs start in priority order:** higher `priority` first, and jobs with equal priority in the order they were added. A job is ready when every job it depends on has finished successfully.
- **Concurrency:** at most `concurrency` jobs run at once. When one finishes, the best ready job starts.
- **Failure:** a job fails if `run` throws or its promise rejects. With `retries: n`, it is run again straight away, up to n more times, before it counts as failed.
- **Skipping:** when a job fails or is cancelled, every job that depends on it, directly or through other jobs, is skipped: it never runs.
- **`cancel(id)`** removes a job that hasn't started yet and returns `true`. For a job that has started or ended, or an unknown id, it returns `false`. It can be called before or during `runAll`, for example from inside another job.
- **`runAll()`** resolves when nothing is left to run, with `{ started, failed, skipped, cancelled }`: lists of job names, each in the order things happened. A retried job appears in `started` once.
