// End-to-end dry run on a throwaway repo: plan → competing builds → blind judge → report, with
// fake agents (no model calls). Run: node test/smoke.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { run } from '../lib/sh.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'gauntlet-smoke-'));
run('git', ['init', '-q', '-b', 'main', repo]);
run('git', ['-C', repo, 'config', 'user.email', 'smoke@localhost']);
run('git', ['-C', repo, 'config', 'user.name', 'smoke']);
fs.writeFileSync(path.join(repo, 'README.md'), 'hello\n');
run('git', ['-C', repo, 'add', '.']);
run('git', ['-C', repo, 'commit', '-q', '-m', 'init']);
fs.writeFileSync(path.join(repo, 'ref.png'), Buffer.from('89504e470d0a1a0a', 'hex'));

const spec = path.join(repo, 'spec.json');
fs.writeFileSync(spec, JSON.stringify({
	name: 'smoke',
	repo,
	goal: 'Prove the loop works',
	bar: ['ref.png'],
	check: 'test -d gauntlet-fake && cp ../../bar/reference-1.png "$GAUNTLET_OUT/shot.png"',
	maxRounds: 3,
}));

const res = run(process.execPath, [path.join(here, '..', 'gauntlet.mjs'), spec, '--dry-run'], { allowFail: true });
console.log(res.out.split('\n').slice(-14).join('\n'));
assert.equal(res.code, 0, 'harness exits 0');
const branches = run('git', ['-C', repo, 'branch', '--list', 'gauntlet*']).stdout.trim().split('\n').map((b) => b.replace(/^[*+ ]+/, ''));
assert.equal(branches.length, 1, `only the result branch is left: ${branches}`);
const log = run('git', ['-C', repo, 'log', '--oneline', `main..${branches[0]}`]).stdout.trim().split('\n');
assert.equal(log.length, 4, `two parts × passed on round 2 = 4 winning commits, got ${log.length}`);
assert.equal(run('git', ['-C', repo, 'worktree', 'list']).stdout.trim().split('\n').length, 1, 'worktrees removed');
assert.match(res.out, /\| Part one \| passed \| 2 \|/);
const status = run('git', ['-C', repo, 'status', '--porcelain']).stdout.trim().split('\n').sort();
assert.deepEqual(status, ['?? ref.png', '?? spec.json'], 'main checkout untouched');
fs.rmSync(repo, { recursive: true, force: true });
console.log('\nsmoke OK');
