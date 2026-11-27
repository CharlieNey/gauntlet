/** A TOML v1.0.0 parser, without dates and times. Reference solution for the bench. */
const BARE = /[A-Za-z0-9_-]/;
const SAFE = 9007199254740991n;
const ESCAPES = { b: '\b', t: '\t', n: '\n', f: '\f', r: '\r', '"': '"', '\\': '\\' };

// How each table came to exist, which decides what may later add to it:
//   implicit       created as the parent of a [header]; a later [header] may define it once
//   header         defined by a [header] or [[header]]
//   dotted         created by a dotted key; [headers] may add sub-tables but not define it
//   inline         an inline table value; complete, nothing may add to it
//   inline-dotted  created by a dotted key inside an inline table, while that table is being read
const kinds = new WeakMap();
const arraysOfTables = new WeakSet();
const isTable = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const setKey = (t, k, v) => Object.defineProperty(t, k, { value: v, writable: true, enumerable: true, configurable: true });
const table = (kind) => {
	const t = {};
	kinds.set(t, kind);
	return t;
};

class Parser {
	constructor(src) {
		this.src = src;
		this.i = 0;
		this.line = 1;
	}

	fail(message) {
		throw new SyntaxError(`line ${this.line}: ${message}`);
	}

	peek(n = 0) {
		return this.src[this.i + n];
	}

	eof() {
		return this.i >= this.src.length;
	}

	ws() {
		while (this.peek() === ' ' || this.peek() === '\t') this.i += 1;
	}

	comment() {
		if (this.peek() !== '#') return;
		this.i += 1;
		while (!this.eof() && this.peek() !== '\n' && !(this.peek() === '\r' && this.peek(1) === '\n')) {
			const c = this.src.charCodeAt(this.i);
			if ((c < 0x20 && c !== 9) || c === 0x7f) this.fail('control character in a comment');
			this.i += 1;
		}
	}

	newline() {
		if (this.peek() === '\n') {
			this.i += 1;
		} else if (this.peek() === '\r' && this.peek(1) === '\n') {
			this.i += 2;
		} else {
			return false;
		}
		this.line += 1;
		return true;
	}

	endOfLine() {
		this.ws();
		this.comment();
		if (!this.eof() && !this.newline()) this.fail('expected the end of the line');
	}

	/** Whitespace, comments and newlines, as allowed between array values. */
	blank() {
		for (;;) {
			this.ws();
			this.comment();
			if (!this.newline()) return;
		}
	}

	document() {
		const root = table('header');
		let current = root;
		for (;;) {
			this.blank();
			if (this.eof()) return root;
			if (this.peek() === '[') current = this.header(root);
			else this.keyValue(current, false);
			this.endOfLine();
		}
	}

	keyPath() {
		const keys = [this.simpleKey()];
		for (;;) {
			this.ws();
			if (this.peek() !== '.') return keys;
			this.i += 1;
			this.ws();
			keys.push(this.simpleKey());
		}
	}

	simpleKey() {
		const c = this.peek();
		if (c === '"') {
			if (this.src.startsWith('"""', this.i)) this.fail('a key cannot be a multi-line string');
			return this.basicString();
		}
		if (c === "'") {
			if (this.src.startsWith("'''", this.i)) this.fail('a key cannot be a multi-line string');
			return this.literalString();
		}
		const start = this.i;
		while (!this.eof() && BARE.test(this.peek())) this.i += 1;
		if (this.i === start) this.fail('expected a key');
		return this.src.slice(start, this.i);
	}

	keyValue(target, inline) {
		const keys = this.keyPath();
		this.ws();
		if (this.peek() !== '=') this.fail('expected =');
		this.i += 1;
		this.ws();
		const value = this.value();
		let t = target;
		for (const k of keys.slice(0, -1)) {
			if (!Object.hasOwn(t, k)) {
				const sub = table(inline ? 'inline-dotted' : 'dotted');
				setKey(t, k, sub);
				t = sub;
				continue;
			}
			const v = t[k];
			const kind = isTable(v) ? kinds.get(v) : null;
			const open = inline ? kind === 'inline-dotted' : kind === 'dotted' || kind === 'implicit';
			if (!open) this.fail(`can't add keys to ${k} here`);
			t = v;
		}
		const last = keys[keys.length - 1];
		if (Object.hasOwn(t, last)) this.fail(`duplicate key: ${last}`);
		setKey(t, last, value);
	}

	header(root) {
		this.i += 1;
		const many = this.peek() === '[';
		if (many) this.i += 1;
		this.ws();
		const keys = this.keyPath();
		this.ws();
		if (this.peek() !== ']') this.fail('expected ]');
		this.i += 1;
		if (many) {
			if (this.peek() !== ']') this.fail('expected ]]');
			this.i += 1;
		}
		let t = root;
		for (const k of keys.slice(0, -1)) {
			if (!Object.hasOwn(t, k)) {
				const sub = table('implicit');
				setKey(t, k, sub);
				t = sub;
				continue;
			}
			let v = t[k];
			if (arraysOfTables.has(v)) v = v[v.length - 1];
			else if (!isTable(v) || kinds.get(v) === 'inline') this.fail(`${k} is not a table`);
			t = v;
		}
		const last = keys[keys.length - 1];
		if (many) {
			if (!Object.hasOwn(t, last)) {
				const list = [];
				arraysOfTables.add(list);
				setKey(t, last, list);
			}
			if (!arraysOfTables.has(t[last])) this.fail(`${last} is not an array of tables`);
			const entry = table('header');
			t[last].push(entry);
			return entry;
		}
		if (!Object.hasOwn(t, last)) {
			const entry = table('header');
			setKey(t, last, entry);
			return entry;
		}
		const existing = t[last];
		if (isTable(existing) && kinds.get(existing) === 'implicit') {
			kinds.set(existing, 'header');
			return existing;
		}
		this.fail(`table ${last} is defined more than once`);
	}

	value() {
		const c = this.peek();
		if (c === '"') return this.src.startsWith('"""', this.i) ? this.multilineBasic() : this.basicString();
		if (c === "'") return this.src.startsWith("'''", this.i) ? this.multilineLiteral() : this.literalString();
		if (c === '[') return this.array();
		if (c === '{') return this.inlineTable();
		const start = this.i;
		while (!this.eof() && !/[\s,\]}#]/.test(this.peek())) this.i += 1;
		const token = this.src.slice(start, this.i);
		if (!token) this.fail('expected a value');
		return this.scalar(token);
	}

	scalar(token) {
		if (token === 'true') return true;
		if (token === 'false') return false;
		if (/^[+-]?inf$/.test(token)) return token[0] === '-' ? -Infinity : Infinity;
		if (/^[+-]?nan$/.test(token)) return Number.NaN;
		const digits = token.replace(/_/g, '');
		if (/^0x[0-9a-fA-F](_?[0-9a-fA-F])*$/.test(token)) return this.integer(BigInt(`0x${digits.slice(2)}`));
		if (/^0o[0-7](_?[0-7])*$/.test(token)) return this.integer(BigInt(`0o${digits.slice(2)}`));
		if (/^0b[01](_?[01])*$/.test(token)) return this.integer(BigInt(`0b${digits.slice(2)}`));
		if (/^[+-]?(0|[1-9](_?\d)*)$/.test(token)) return this.integer(BigInt(digits));
		if (/^[+-]?(0|[1-9](_?\d)*)(\.\d(_?\d)*)?([eE][+-]?\d(_?\d)*)?$/.test(token) && /[.eE]/.test(token)) return Number(digits);
		this.fail(`not a value: ${token}`);
	}

	integer(n) {
		if (n > SAFE || n < -SAFE) throw new RangeError(`line ${this.line}: integer out of range`);
		return Number(n);
	}

	checkChar(c, multiline) {
		const code = c.charCodeAt(0);
		if (c === '\n' && multiline) return;
		if ((code < 0x20 && code !== 9) || code === 0x7f) this.fail('control character or newline in a string');
	}

	escape(multiline) {
		const n = this.peek(1);
		if (Object.hasOwn(ESCAPES, n)) {
			this.i += 2;
			return ESCAPES[n];
		}
		if (n === 'u' || n === 'U') {
			const len = n === 'u' ? 4 : 8;
			const hex = this.src.slice(this.i + 2, this.i + 2 + len);
			if (hex.length !== len || !/^[0-9a-fA-F]+$/.test(hex)) this.fail('bad unicode escape');
			const cp = Number.parseInt(hex, 16);
			if (cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff)) this.fail('not a Unicode scalar value');
			this.i += 2 + len;
			return String.fromCodePoint(cp);
		}
		if (multiline) {
			// A backslash at the end of a line trims all whitespace and newlines that follow.
			let j = this.i + 1;
			while (this.src[j] === ' ' || this.src[j] === '\t') j += 1;
			if (this.src[j] === '\n' || (this.src[j] === '\r' && this.src[j + 1] === '\n')) {
				this.i = j;
				for (;;) {
					if (this.peek() === ' ' || this.peek() === '\t') this.i += 1;
					else if (!this.newline()) return '';
				}
			}
		}
		this.fail(`bad escape: \\${n ?? ''}`);
	}

	basicString() {
		this.i += 1;
		let out = '';
		for (;;) {
			if (this.eof()) this.fail('unterminated string');
			const c = this.peek();
			if (c === '"') {
				this.i += 1;
				return out;
			}
			if (c === '\\') {
				out += this.escape(false);
				continue;
			}
			this.checkChar(c, false);
			out += c;
			this.i += 1;
		}
	}

	literalString() {
		this.i += 1;
		let out = '';
		for (;;) {
			if (this.eof()) this.fail('unterminated string');
			const c = this.peek();
			if (c === "'") {
				this.i += 1;
				return out;
			}
			this.checkChar(c, false);
			out += c;
			this.i += 1;
		}
	}

	/** The end of a multi-line string: 3 quotes, plus up to 2 more that belong to the content. */
	closing(quote) {
		let n = 3;
		while (this.src[this.i + n] === quote) n += 1;
		if (n > 5) this.fail('too many quotes');
		this.i += n;
		return quote.repeat(n - 3);
	}

	multilineBasic() {
		this.i += 3;
		this.newline();
		let out = '';
		for (;;) {
			if (this.eof()) this.fail('unterminated string');
			const c = this.peek();
			if (this.src.startsWith('"""', this.i)) return out + this.closing('"');
			if (c === '\\') {
				out += this.escape(true);
			} else if (this.newline()) {
				out += '\n';
			} else {
				this.checkChar(c, true);
				out += c;
				this.i += 1;
			}
		}
	}

	multilineLiteral() {
		this.i += 3;
		this.newline();
		let out = '';
		for (;;) {
			if (this.eof()) this.fail('unterminated string');
			const c = this.peek();
			if (this.src.startsWith("'''", this.i)) return out + this.closing("'");
			if (this.newline()) {
				out += '\n';
			} else {
				this.checkChar(c, true);
				out += c;
				this.i += 1;
			}
		}
	}

	array() {
		this.i += 1;
		const list = [];
		for (;;) {
			this.blank();
			if (this.peek() === ']') {
				this.i += 1;
				return list;
			}
			list.push(this.value());
			this.blank();
			if (this.peek() === ',') {
				this.i += 1;
			} else if (this.peek() === ']') {
				this.i += 1;
				return list;
			} else {
				this.fail('expected , or ]');
			}
		}
	}

	inlineTable() {
		this.i += 1;
		const t = table('inline');
		this.ws();
		if (this.peek() === '}') {
			this.i += 1;
			return t;
		}
		for (;;) {
			this.ws();
			this.keyValue(t, true);
			this.ws();
			if (this.peek() === ',') {
				this.i += 1;
				this.ws();
				if (this.peek() === '}') this.fail('trailing comma in an inline table');
			} else if (this.peek() === '}') {
				this.i += 1;
				return t;
			} else {
				this.fail('expected , or }');
			}
		}
	}
}

export function parse(text) {
	if (typeof text !== 'string') throw new TypeError('parse expects a string');
	return new Parser(text).document();
}
