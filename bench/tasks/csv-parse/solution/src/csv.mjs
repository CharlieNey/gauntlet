/** Parse CSV text into records (arrays of field strings). Reference solution for the bench. */
export function parseCsv(text) {
	const records = [];
	let record = [];
	let field = '';
	let fieldStart = true;
	let line = 1;
	let i = 0;
	const isBreak = (at) => text[at] === '\n' || (text[at] === '\r' && text[at + 1] === '\n');
	while (i < text.length) {
		const c = text[i];
		if (fieldStart && c === '"') {
			i += 1;
			let closed = false;
			while (i < text.length) {
				if (text[i] === '"') {
					if (text[i + 1] === '"') { field += '"'; i += 2; continue; }
					closed = true;
					i += 1;
					break;
				}
				if (text[i] === '\n') line += 1;
				field += text[i];
				i += 1;
			}
			if (!closed) throw new Error(`unterminated quoted field (line ${line})`);
			if (i < text.length && text[i] !== ',' && !isBreak(i)) throw new Error(`unexpected character after a closing quote at line ${line}`);
			fieldStart = false;
			continue;
		}
		if (c === ',') {
			record.push(field);
			field = '';
			fieldStart = true;
			i += 1;
		} else if (isBreak(i)) {
			record.push(field);
			records.push(record);
			record = [];
			field = '';
			fieldStart = true;
			i += c === '\r' ? 2 : 1;
			line += 1;
		} else {
			field += c;
			fieldStart = false;
			i += 1;
		}
	}
	if (!(fieldStart && record.length === 0 && field === '')) {
		record.push(field);
		records.push(record);
	}
	return records;
}
