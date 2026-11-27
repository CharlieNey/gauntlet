/** Word-wrap text to a width in terminal columns, by grapheme cluster. Reference solution for the bench. */
const WIDE = [
	[0x1100, 0x115f], [0x2e80, 0x303e], [0x3041, 0x33ff], [0x3400, 0x4dbf], [0x4e00, 0x9fff], [0xa000, 0xa4cf],
	[0xac00, 0xd7a3], [0xf900, 0xfaff], [0xfe30, 0xfe4f], [0xff00, 0xff60], [0xffe0, 0xffe6], [0x1f1e6, 0x1f1ff],
	[0x1f300, 0x1f64f], [0x1f900, 0x1f9ff], [0x20000, 0x3fffd],
];
const segmenter = new Intl.Segmenter('en', { granularity: 'grapheme' });

const clusterWidth = (cluster) => {
	const cp = cluster.codePointAt(0);
	return WIDE.some(([lo, hi]) => cp >= lo && cp <= hi) ? 2 : 1;
};

export function wrap(text, width) {
	if (!Number.isInteger(width) || width < 1) throw new RangeError('width must be a positive integer');
	const out = [];
	for (const line of String(text).split(/\r?\n/)) {
		let cur = '';
		let curWidth = 0;
		for (const word of line.split(/ +/).filter(Boolean)) {
			const clusters = [...segmenter.segment(word)].map((s) => s.segment);
			const wordWidth = clusters.reduce((n, c) => n + clusterWidth(c), 0);
			if (cur && curWidth + 1 + wordWidth <= width) {
				cur += ` ${word}`;
				curWidth += 1 + wordWidth;
			} else if (wordWidth <= width) {
				if (cur) out.push(cur);
				cur = word;
				curWidth = wordWidth;
			} else {
				// Too wide for any line: start a new line and cut it, never inside a cluster. The last
				// piece stays open, so the next word can join it.
				if (cur) out.push(cur);
				cur = '';
				curWidth = 0;
				for (const c of clusters) {
					const w = clusterWidth(c);
					if (cur && curWidth + w > width) {
						out.push(cur);
						cur = '';
						curWidth = 0;
					}
					cur += c;
					curWidth += w;
				}
			}
		}
		out.push(cur);
	}
	return out;
}
