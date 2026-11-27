/** Turn text into a URL slug. Reference solution for the bench. */
const MAP = { ß: 'ss', æ: 'ae', Æ: 'ae', œ: 'oe', Œ: 'oe', ø: 'o', Ø: 'o', ł: 'l', Ł: 'l', đ: 'd', Đ: 'd', ð: 'd', Ð: 'd', þ: 'th', Þ: 'th' };

export function slugify(text, { maxLength } = {}) {
	let s = String(text)
		.replace(/['’]/g, '')
		.replace(/[ßæÆœŒøØłŁđĐðÐþÞ]/g, (c) => MAP[c])
		.normalize('NFKD')
		.replace(/\p{M}/gu, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
	if (maxLength && s.length > maxLength) {
		const cut = s.lastIndexOf('-', maxLength);
		s = cut > 0 ? s.slice(0, cut) : s.slice(0, maxLength);
	}
	return s;
}
