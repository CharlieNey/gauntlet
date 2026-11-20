// Git plumbing. Builders only ever work in throwaway worktrees outside the repo, so the main
// checkout (and anyone else editing it) is never touched. Nothing here pushes.
import { run } from './sh.mjs';

const git = (dir, ...args) => run('git', ['-C', dir, ...args]);

export const rev = (repo, ref) => git(repo, 'rev-parse', '--verify', `${ref}^{commit}`).stdout.trim();

export function createBranch(repo, name, commit) {
	git(repo, 'branch', name, commit);
}

/** Point a branch at a commit. Only used for branches that no worktree has checked out. */
export function moveBranch(repo, name, commit) {
	git(repo, 'branch', '-f', name, commit);
}

export function addWorktree(repo, dir, branch, commit) {
	git(repo, 'worktree', 'add', '-q', '-b', branch, dir, commit);
}

export function removeWorktree(repo, dir) {
	run('git', ['-C', repo, 'worktree', 'remove', '--force', dir], { allowFail: true });
}

export function deleteBranch(repo, name) {
	run('git', ['-C', repo, 'branch', '-D', name], { allowFail: true });
}

/** Commit everything a builder changed. Returns the new commit, or null when nothing changed. */
export function commitAll(dir, message) {
	git(dir, 'add', '-A');
	const staged = run('git', ['-C', dir, 'diff', '--cached', '--quiet'], { allowFail: true });
	if (staged.code === 0) return null;
	git(dir, 'commit', '-q', '--no-verify', '-m', message);
	return rev(dir, 'HEAD');
}

export function diff(dir, from, to, maxChars = 24000) {
	const stat = git(dir, 'diff', '--stat', from, to).stdout.trim();
	const full = git(dir, 'diff', from, to).stdout;
	return { stat, patch: full.length > maxChars ? `${full.slice(0, maxChars)}\n… (${full.length - maxChars} more characters)` : full };
}
