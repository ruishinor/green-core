// Strict reader for World of Warcraft SavedVariables files.
// A SavedVariables file is Lua source that the game writes as a list of `Name = value` lines where the
// value is built only from tables, strings, numbers, booleans and nil. This reader accepts exactly that
// subset and refuses anything else (function calls, operators, variables), so a file can never run code.
// Tables keep their key types: Lua's [1429] (number) and ["1429"] (string) are different keys.

export class LuaTable {
  constructor() { this.entries = []; }       // [key, value][], in file order
  get(key) { const e = this.entries.find(([k]) => k === key); return e ? e[1] : undefined; }
}

const MAX_BYTES = 10 * 1024 * 1024, MAX_DEPTH = 32, MAX_VALUES = 250_000;

export function parseSavedVariables(text) {
  if (typeof text !== "string") throw new TypeError("Expected text");
  if (text.length > MAX_BYTES) throw new Error("File is too large");
  let i = 0, values = 0;
  const fail = (msg) => { const line = text.slice(0, i).split("\n").length; throw new Error(`${msg} (line ${line})`); };
  const ws = () => {
    for (;;) {
      while (i < text.length && /\s/.test(text[i])) i++;
      if (text.startsWith("--", i)) { while (i < text.length && text[i] !== "\n") i++; continue; }
      return;
    }
  };
  const name = () => { const m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(text.slice(i, i + 256)); if (!m) fail("Expected a name"); i += m[0].length; return m[0]; };
  const number = () => {
    const m = /^-?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/.exec(text.slice(i, i + 64));
    if (!m) fail("Expected a value");
    i += m[0].length;
    const n = Number(m[0]); if (!Number.isFinite(n)) fail("Number out of range"); return n;
  };
  const string = () => {
    const q = text[i++]; const parts = []; let bytes = [];
    const flush = () => { if (bytes.length) { parts.push(new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(bytes))); bytes = []; } };
    while (i < text.length) {
      const c = text[i++];
      if (c === q) { flush(); return parts.join(""); }
      if (c === "\n") fail("Unfinished string");
      if (c !== "\\") { flush(); parts.push(c); continue; }
      const e = text[i++];
      const simple = { n: "\n", t: "\t", r: "\r", a: "\x07", b: "\b", f: "\f", v: "\v", "\\": "\\", '"': '"', "'": "'", "\n": "\n" }[e];
      if (simple !== undefined) { flush(); parts.push(simple); continue; }
      if (e >= "0" && e <= "9") {
        let d = e; while (d.length < 3 && text[i] >= "0" && text[i] <= "9") d += text[i++];
        const b = Number(d); if (b > 255) fail("Invalid escape"); bytes.push(b); continue;
      }
      fail("Unsupported escape");
    }
    fail("Unfinished string");
  };
  const value = (depth) => {
    if (++values > MAX_VALUES) fail("Too many values");
    ws();
    const c = text[i];
    if (c === "{") return table(depth + 1);
    if (c === '"' || c === "'") return string();
    if (text.startsWith("true", i) && !/\w/.test(text[i + 4] ?? "")) { i += 4; return true; }
    if (text.startsWith("false", i) && !/\w/.test(text[i + 5] ?? "")) { i += 5; return false; }
    if (text.startsWith("nil", i) && !/\w/.test(text[i + 3] ?? "")) { i += 3; return null; }
    return number();
  };
  const table = (depth) => {
    if (depth > MAX_DEPTH) fail("Tables nested too deeply");
    i++; const t = new LuaTable(); let n = 1;
    for (;;) {
      ws();
      if (text[i] === "}") { i++; return t; }
      let key;
      if (text[i] === "[") {
        i++; key = value(depth); ws(); if (text[i++] !== "]") fail("Expected ]"); ws(); if (text[i++] !== "=") fail("Expected =");
        if (key === null || typeof key === "boolean") fail("Unsupported table key");
      } else if (/[A-Za-z_]/.test(text[i]) && /^[A-Za-z_]\w*\s*=(?!=)/.test(text.slice(i, i + 300)) && !/^(true|false|nil)\b/.test(text.slice(i, i + 6))) {
        key = name(); ws(); i++;
      } else key = n++;
      const v = value(depth);
      if (v !== null) t.entries.push([key, v]);
      ws();
      if (text[i] === "," || text[i] === ";") { i++; continue; }
      ws(); if (text[i] === "}") { i++; return t; }
      fail("Expected , or }");
    }
  };
  const globals = new Map();
  for (;;) {
    ws(); if (i >= text.length) return globals;
    const n = name(); ws(); if (text[i++] !== "=") fail("Expected = after " + n);
    const v = value(0); if (v !== null) globals.set(n, v);
  }
}
