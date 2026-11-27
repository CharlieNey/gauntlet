// Prompts and output schemas. Schemas list every property as required with no extras, which
// both `claude --json-schema` and Codex's strict `--output-schema` accept.

export const PLAN_SCHEMA = {
	type: 'object',
	additionalProperties: false,
	required: ['parts'],
	properties: {
		parts: {
			type: 'array',
			items: {
				type: 'object',
				additionalProperties: false,
				required: ['id', 'title', 'goal', 'doneWhen', 'files'],
				properties: {
					id: { type: 'string', description: 'kebab-case, unique' },
					title: { type: 'string' },
					goal: { type: 'string', description: 'what to build in this part, concretely' },
					doneWhen: { type: 'string', description: 'how a judge decides this part matches the bar' },
					files: { type: 'array', items: { type: 'string' } },
				},
			},
		},
	},
};

export const JUDGE_SCHEMA = {
	type: 'object',
	additionalProperties: false,
	required: ['winner', 'beatsBar', 'biggestGap', 'candidates'],
	properties: {
		winner: { type: 'string', description: 'label of the better candidate, or "" if neither is acceptable' },
		beatsBar: { type: 'boolean', description: 'true only if a demanding reviewer would take the winner over the reference' },
		biggestGap: { type: 'string', description: 'the single most important gap to the bar, as an instruction for the next round' },
		candidates: {
			type: 'array',
			items: {
				type: 'object',
				additionalProperties: false,
				required: ['label', 'score', 'reason'],
				properties: { label: { type: 'string' }, score: { type: 'number' }, reason: { type: 'string' } },
			},
		},
	},
};

function barText(spec, barImages) {
	const notes = spec.barNotes ? `\n${spec.barNotes}` : '';
	const images = barImages.length ? `\nReference images (open each one): ${barImages.join(', ')}` : '';
	return `${notes}${images}` || '\n(no reference given; judge against the goal itself)';
}

export function planPrompt(spec, barImages) {
	return `You are the lead of a gauntlet loop: builders make things, separate critics compare them with a real reference, and anything that loses goes back for another round. You plan and judge; you never write code.

Repository: ${spec.repo} (read what you need; do not edit anything).
Goal: ${spec.goal}
${spec.context?.length ? `Read these first: ${spec.context.join(', ')}\n` : ''}Reference bar:${barText(spec, barImages)}

Split the goal into at most ${spec.maxParts} parts, in build order (later parts build on earlier ones). Each part must be small enough for one builder to finish in one session, and judgeable on its own against the reference. The judge cannot run anything: it sees only the output of the check command (${spec.check ? `\`${spec.check}\`` : 'none is set'}), any screenshots it saves, and the diff. So write doneWhen as something a reader of those can decide; anything that must be executed belongs in the check. For each part give: id (kebab-case), title, goal (what to build, concretely), doneWhen (what a judge must see to say it matches the bar), and files (the files likely to change).

Answer with JSON only: {"parts":[{"id":"","title":"","goal":"","doneWhen":"","files":[]}]}`;
}

export function buildPrompt({ spec, part, gap, round, barImages, check }) {
	return `You are a builder in a gauntlet loop, working in a throwaway git worktree of ${spec.repo}. A separate judge will compare your result with the reference, without knowing who built it.

Overall goal: ${spec.goal}
This part: ${part.title}. ${part.goal}
Done when: ${part.doneWhen}
${part.files?.length ? `Likely files: ${part.files.join(', ')}\n` : ''}${spec.context?.length ? `Project context: ${spec.context.join(', ')}\n` : ''}Reference bar:${barText(spec, barImages)}
${gap ? `\nRound ${round}. The judge compared the best attempt so far (the code you're starting from) with the bar. The biggest gap: ${gap}\nClose that gap first.\n` : ''}
Rules:
- Change only what this part needs. Keep the project's conventions.
${check ? `- Check your work with: ${check}\n` : ''}- Don't commit, push or create branches; the harness commits your changes.
- Stay inside this worktree.
- Finish with three short lines: what you changed, how you checked it, what is still missing.`;
}

export function judgePrompt({ spec, part, round, barImages, candidates }) {
	const blocks = candidates.map((c) => `### Candidate ${c.label}
Check: ${c.check.ok ? 'PASSED' : 'FAILED'}${c.check.skipped ? ' (no check command)' : ''}
Check output (tail):
\`\`\`
${c.check.tail}
\`\`\`
${c.shots.length ? `Screenshots (open each one): ${c.shots.join(', ')}\n` : ''}Diff:
\`\`\`
${c.diff.stat}
\`\`\`
\`\`\`diff
${c.diff.patch}
\`\`\``).join('\n\n');
	return `You are the judge in a gauntlet loop. You did not build any of this, and you don't know who did. Judge only what is in front of you: the screenshots, the check results and the code, never claims.

Overall goal: ${spec.goal}
Part: ${part.title}. ${part.goal}
Done when: ${part.doneWhen}
Round: ${round}
Reference bar:${barText(spec, barImages)}

${blocks}

Decide:
- winner: the better candidate's label, or "" if neither is acceptable. A candidate whose check FAILED cannot win.
- beatsBar: true only if a demanding reviewer, shown the winner next to the reference for this part, would accept it as at least as good. Be strict; "close" is false.
- biggestGap: the single most important gap between the winner (or the best attempt) and the bar, written as an instruction a builder can act on.
- candidates: a 1–10 score and a one-line reason for each.

Answer with JSON only, matching: {"winner":"","beatsBar":false,"biggestGap":"","candidates":[{"label":"","score":0,"reason":""}]}`;
}
