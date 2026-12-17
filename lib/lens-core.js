/*
 * JSON & CSV Lens - core (no DOM): sniffing, a lossless JSON parser (big integers stay exact),
 * JSON Lines, CSV, JSONPath-lite queries, access paths, table flattening and column statistics.
 */
(function (root) {
  'use strict';

  /** Integers beyond Number.MAX_SAFE_INTEGER keep their exact digits. */
  class BigNum {
    constructor(raw) { this.raw = raw; }
    toJSON() { return this.raw; }
    toString() { return this.raw; }
    valueOf() { return Number(this.raw); }
  }
  const isBig = (v) => v instanceof BigNum;

  class JsonSyntaxError extends Error {
    constructor(msg, pos, text) {
      const before = text.slice(0, pos); const line = before.split('\n').length; const col = pos - before.lastIndexOf('\n');
      super(`${msg} at line ${line}, column ${col}`); this.pos = pos; this.line = line; this.col = col;
    }
  }

  /** Strict JSON parser that keeps big integers exact and reports line/column on errors. */
  function parseJson(text) {
    const s = String(text); let i = 0;
    const fail = (msg) => { throw new JsonSyntaxError(msg || (i >= s.length ? 'Unexpected end of input' : `Unexpected ${JSON.stringify(s[i])}`), Math.min(i, s.length), s); };
    const ws = () => { for (;;) { const c = s.charCodeAt(i); if (c === 32 || c === 10 || c === 13 || c === 9) i++; else break; } };
    const NUM = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;
    function str() {
      i++; let out = ''; let start = i;
      for (;;) {
        if (i >= s.length) fail('Unterminated string');
        const c = s.charCodeAt(i);
        if (c === 34) { out += s.slice(start, i); i++; return out; }
        if (c === 92) {
          out += s.slice(start, i); const e = s[i + 1];
          const map = { '"': '"', '\\': '\\', '/': '/', b: '\b', f: '\f', n: '\n', r: '\r', t: '\t' };
          if (e === 'u') { const hx = s.slice(i + 2, i + 6); if (!/^[0-9a-fA-F]{4}$/.test(hx)) { i += 2; fail('Bad unicode escape'); } out += String.fromCharCode(parseInt(hx, 16)); i += 6; }
          else if (e in map) { out += map[e]; i += 2; } else { i++; fail('Bad escape'); }
          start = i; continue;
        }
        if (c < 32) fail('Control character in string');
        i++;
      }
    }
    function value(depth) {
      if (depth > 5000) fail('Nesting too deep');
      ws(); const c = s[i];
      if (c === '{') {
        i++; const o = {}; ws();
        if (s[i] === '}') { i++; return o; }
        for (;;) {
          ws(); if (s[i] !== '"') fail('Expected a property name');
          const k = str(); ws(); if (s[i] !== ':') fail('Expected ":"'); i++;
          o[k] = value(depth + 1); ws();
          if (s[i] === ',') { i++; continue; } if (s[i] === '}') { i++; return o; } fail('Expected "," or "}"');
        }
      }
      if (c === '[') {
        i++; const a = []; ws();
        if (s[i] === ']') { i++; return a; }
        for (;;) { a.push(value(depth + 1)); ws(); if (s[i] === ',') { i++; continue; } if (s[i] === ']') { i++; return a; } fail('Expected "," or "]"'); }
      }
      if (c === '"') return str();
      if (s.startsWith('true', i)) { i += 4; return true; }
      if (s.startsWith('false', i)) { i += 5; return false; }
      if (s.startsWith('null', i)) { i += 4; return null; }
      NUM.lastIndex = i; const m = NUM.exec(s);
      if (!m) fail();
      i += m[0].length;
      if (!/[.eE]/.test(m[0]) && !Number.isSafeInteger(Number(m[0]))) return new BigNum(m[0]);
      return Number(m[0]);
    }
    if (s.charCodeAt(0) === 0xFEFF) i = 1;
    const v = value(0); ws();
    if (i < s.length) fail('Unexpected text after the JSON value');
    return v;
  }

  /** Strip an anti-XSSI prefix such as )]}', or while(1); */
  function stripXssi(text) {
    const m = /^\s*(\)\]\}',?\s*\n|while\s*\(\s*1\s*\)\s*;|for\s*\(\s*;\s*;\s*\)\s*;)/.exec(text);
    return m ? { text: text.slice(m[0].length), prefix: m[0].trim() } : { text, prefix: '' };
  }

  /** JSON Lines: one value per line. Returns {rows, bad:[{line,error}]} */
  function parseJsonLines(text) {
    const rows = []; const bad = [];
    String(text).split(/\r?\n/).forEach((l, n) => {
      if (!l.trim()) return;
      try { rows.push(parseJson(l)); } catch (e) { bad.push({ line: n + 1, error: e.message }); }
    });
    return { rows, bad };
  }

  // ---------------------------------------------------------------- CSV
  function parseCsv(text, delimiter, maxRows) {
    const d = delimiter || detectDelimiter(text) || ',';
    const rows = []; let row = []; let cur = ''; let q = false; const s = String(text);
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (q) { if (c === '"') { if (s[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; continue; }
      if (c === '"' && cur === '') q = true;
      else if (c === d) { row.push(cur); cur = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && s[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; if (maxRows && rows.length >= maxRows) break; }
      else cur += c;
    }
    if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
    return { delimiter: d, rows: rows.filter((r) => !(r.length === 1 && r[0] === '')) };
  }
  function detectDelimiter(text) {
    const sample = String(text).slice(0, 20000); let best = null; let score = 0;
    for (const d of [',', '\t', ';', '|']) {
      const rows = parseCsv(sample, d, 12).rows.slice(0, 10);
      if (rows.length < 2 || rows[0].length < 2) continue;
      const same = rows.filter((r) => r.length === rows[0].length).length / rows.length;
      if (same >= 0.8 && rows[0].length * same > score) { score = rows[0].length * same; best = d; }
    }
    return best;
  }
  function coerce(v) {
    if (v === '') return null;
    if (/^-?(0|[1-9]\d{0,14})$/.test(v)) return Number(v);
    if (/^-?\d+\.\d+([eE][+-]?\d+)?$/.test(v) && v.length < 18) return Number(v);
    if (/^(true|false)$/i.test(v)) return v.toLowerCase() === 'true';
    return v;
  }
  function csvTable(text, delimiter) {
    const { rows, delimiter: d } = parseCsv(text, delimiter);
    if (!rows.length) return { columns: [], rows: [], delimiter: d };
    const header = rows[0].map((h, i) => (h.trim() || `col${i + 1}`));
    const seen = {}; const cols = header.map((h) => { seen[h] = (seen[h] || 0) + 1; return seen[h] > 1 ? `${h}_${seen[h]}` : h; });
    return { columns: cols, delimiter: d, ragged: rows.slice(1).filter((r) => r.length !== cols.length).length, rows: rows.slice(1).map((r) => Object.fromEntries(cols.map((c, i) => [c, coerce(r[i] ?? '')]))) };
  }

  // ---------------------------------------------------------------- sniffing
  const JSON_TYPES = /^(application|text)\/([\w.+-]+\+)?json$|^application\/(x-)?ndjson$|^application\/(x-)?jsonl(ines)?$|^application\/json-seq$/i;
  function sniff(text, contentType, url) {
    const ct = String(contentType || '').split(';')[0].trim().toLowerCase();
    const path = String(url || '').split(/[?#]/)[0].toLowerCase();
    const t = String(text || '');
    const head = t.slice(0, 2000).replace(/^﻿/, '');
    const trimmed = stripXssi(head).text.trimStart();
    if (/ndjson|jsonl|json-seq/.test(ct) || /\.(jsonl|ndjson)$/.test(path)) return 'jsonl';
    if (/^text\/(csv|tab-separated-values)$/.test(ct) || /\.(csv|tsv)$/.test(path)) return 'csv';
    if (JSON_TYPES.test(ct) || /\.(json|geojson|har)$/.test(path) || /^[[{]/.test(trimmed)) {
      if (/^[[{]/.test(trimmed)) {
        const lines = t.split('\n', 4).filter((l) => l.trim());
        if (lines.length >= 2 && lines.every((l) => /^\s*[[{].*[\]}]\s*$/.test(l))) {
          try { parseJson(t); return 'json'; } catch (e) { return 'jsonl'; }
        }
        return 'json';
      }
      if (JSON_TYPES.test(ct) && /^("|-?\d|true|false|null)/.test(trimmed)) return 'json';
    }
    if ((ct === 'text/plain' || !ct) && detectDelimiter(head) && head.split('\n').length > 2) return 'csv';
    return null;
  }

  // ---------------------------------------------------------------- paths & queries
  const IDENT = /^[A-Za-z_$][\w$]*$/;
  /** path is an array of keys / indexes. */
  function formatPath(path, style) {
    switch (style) {
      case 'js': return 'data' + path.map((k) => (typeof k === 'number' ? `[${k}]` : IDENT.test(k) ? `.${k}` : `[${JSON.stringify(k)}]`)).join('');
      case 'python': return 'data' + path.map((k) => (typeof k === 'number' ? `[${k}]` : `[${JSON.stringify(k)}]`)).join('');
      case 'jq': return path.length ? path.map((k) => (typeof k === 'number' ? `[${k}]` : IDENT.test(k) ? `.${k}` : `[${JSON.stringify(k)}]`)).join('').replace(/^\[/, '.[') : '.';
      case 'spark': return path.filter((k) => typeof k !== 'number').map((k) => (IDENT.test(k) ? k : '`' + k + '`')).join('.') || '*';
      default: return '$' + path.map((k) => (typeof k === 'number' ? `[${k}]` : IDENT.test(k) ? `.${k}` : `['${String(k).replace(/'/g, "\\'")}']`)).join('');
    }
  }

  /** JSONPath-lite: $, .key, ['key'], [n], [-n], [*], .*, ..key, [a,b], [start:end] */
  function parseQuery(q) {
    let s = String(q || '').trim();
    if (!s) return [];
    if (s[0] === '$') s = s.slice(1); else if (s[0] !== '.' && s[0] !== '[') s = '.' + s;
    const steps = []; let i = 0;
    while (i < s.length) {
      if (s.startsWith('..', i)) {
        i += 2; const m = /^(\*|[A-Za-z_$][\w$-]*)/.exec(s.slice(i)); if (!m) throw new Error('Expected a name after ..');
        steps.push({ t: 'desc', k: m[1] }); i += m[1].length;
      } else if (s[i] === '.') {
        i++; const m = /^(\*|[A-Za-z_$@][\w$@-]*)/.exec(s.slice(i)); if (!m) throw new Error('Expected a name after .');
        steps.push(m[1] === '*' ? { t: 'all' } : { t: 'key', k: m[1] }); i += m[1].length;
      } else if (s[i] === '[') {
        const e = s.indexOf(']', i); if (e < 0) throw new Error('Missing ]');
        const inner = s.slice(i + 1, e).trim(); i = e + 1;
        if (inner === '*') steps.push({ t: 'all' });
        else if (/^-?\d+$/.test(inner)) steps.push({ t: 'idx', n: +inner });
        else if (/^(-?\d*):(-?\d*)$/.test(inner)) { const [a, b] = inner.split(':'); steps.push({ t: 'slice', a: a === '' ? null : +a, b: b === '' ? null : +b }); }
        else steps.push({ t: 'keys', ks: inner.split(',').map((x) => x.trim().replace(/^['"]|['"]$/g, '')) });
      } else throw new Error(`Unexpected "${s[i]}" in query`);
    }
    return steps;
  }
  function query(data, q) {
    const steps = parseQuery(q);
    let cur = [{ v: data, p: [] }];
    const kids = (n) => (Array.isArray(n.v) ? n.v.map((v, i) => ({ v, p: n.p.concat(i) })) : n.v && typeof n.v === 'object' && !isBig(n.v) ? Object.keys(n.v).map((k) => ({ v: n.v[k], p: n.p.concat(k) })) : []);
    for (const st of steps) {
      const next = [];
      for (const n of cur) {
        if (st.t === 'key') { if (n.v && typeof n.v === 'object' && !Array.isArray(n.v) && st.k in n.v) next.push({ v: n.v[st.k], p: n.p.concat(st.k) }); }
        else if (st.t === 'keys') st.ks.forEach((k) => { if (n.v && typeof n.v === 'object' && k in n.v) next.push({ v: n.v[k], p: n.p.concat(Array.isArray(n.v) ? +k : k) }); });
        else if (st.t === 'idx') { if (Array.isArray(n.v)) { const j = st.n < 0 ? n.v.length + st.n : st.n; if (j >= 0 && j < n.v.length) next.push({ v: n.v[j], p: n.p.concat(j) }); } }
        else if (st.t === 'slice') { if (Array.isArray(n.v)) { const L = n.v.length; const norm = (x, d) => (x === null ? d : x < 0 ? Math.max(0, L + x) : Math.min(L, x)); for (let j = norm(st.a, 0); j < norm(st.b, L); j++) next.push({ v: n.v[j], p: n.p.concat(j) }); } }
        else if (st.t === 'all') next.push(...kids(n));
        else if (st.t === 'desc') {
          const walk = (m) => { kids(m).forEach((c) => { if (st.k === '*' || c.p[c.p.length - 1] === st.k) next.push(c); walk(c); }); };
          walk(n);
        }
      }
      cur = next;
    }
    return cur.map((n) => ({ value: n.v, path: n.p }));
  }

  /** Nodes whose key or primitive value contains text; returns paths. */
  function search(data, text, limit = 2000) {
    const needle = String(text || '').toLowerCase(); const hits = [];
    if (!needle) return hits;
    const walk = (v, p) => {
      if (hits.length >= limit) return;
      const key = p.length ? String(p[p.length - 1]).toLowerCase() : '';
      if (v === null || typeof v !== 'object' || isBig(v)) { if (key.includes(needle) || String(v).toLowerCase().includes(needle)) hits.push(p); return; }
      if (key.includes(needle)) hits.push(p);
      if (Array.isArray(v)) v.forEach((x, i) => walk(x, p.concat(i))); else Object.keys(v).forEach((k) => walk(v[k], p.concat(k)));
    };
    walk(data, []);
    return hits;
  }

  function stats(data) {
    let nodes = 0; let depth = 0; let arrays = 0; let objects = 0; let bigs = 0; const keys = new Map();
    const walk = (v, d) => {
      nodes++; if (d > depth) depth = d;
      if (isBig(v)) { bigs++; return; }
      if (Array.isArray(v)) { arrays++; v.forEach((x) => walk(x, d + 1)); return; }
      if (v && typeof v === 'object') { objects++; Object.keys(v).forEach((k) => { keys.set(k, (keys.get(k) || 0) + 1); walk(v[k], d + 1); }); }
    };
    walk(data, 0);
    return { nodes, depth, arrays, objects, bigNumbers: bigs, keys: [...keys.entries()].sort((a, b) => b[1] - a[1]).slice(0, 30) };
  }

  // ---------------------------------------------------------------- tables
  /** Find the most table-like array: the value itself, or the largest array of objects within 2 levels. */
  function findTable(data) {
    if (Array.isArray(data)) return { path: [], rows: data };
    let best = null;
    const look = (v, p, d) => {
      if (!v || typeof v !== 'object' || isBig(v) || d > 2) return;
      if (Array.isArray(v)) { if (v.length && typeof v[0] === 'object' && v[0] !== null && (!best || v.length > best.rows.length)) best = { path: p, rows: v }; return; }
      Object.keys(v).forEach((k) => look(v[k], p.concat(k), d + 1));
    };
    look(data, [], 0);
    return best || { path: [], rows: [data] };
  }
  function flattenRow(obj, prefix, out, depth) {
    out = out || {}; depth = depth || 0;
    if (obj === null || typeof obj !== 'object' || isBig(obj) || Array.isArray(obj)) { out[prefix || 'value'] = obj; return out; }
    for (const k of Object.keys(obj)) {
      const v = obj[k]; const key = prefix ? prefix + '.' + k : k;
      if (v && typeof v === 'object' && !Array.isArray(v) && !isBig(v) && depth < 3 && Object.keys(v).length) flattenRow(v, key, out, depth + 1);
      else out[key] = v;
    }
    return out;
  }
  function toTable(rows) {
    const flat = rows.map((r) => flattenRow(r));
    const cols = []; const seen = new Set();
    flat.forEach((r) => Object.keys(r).forEach((k) => { if (!seen.has(k)) { seen.add(k); cols.push(k); } }));
    return { columns: cols, rows: flat };
  }
  const typeName = (v) => (v === null || v === undefined ? 'null' : isBig(v) ? 'bigint' : Array.isArray(v) ? 'array' : typeof v);
  function columnStats(rows, col) {
    const types = {}; const counts = new Map(); let nulls = 0; let min = null; let max = null; let smin = null; let smax = null; let sum = 0; let nums = 0; let minLen = Infinity; let maxLen = 0;
    rows.forEach((r) => {
      const v = r[col]; const t = typeName(v); types[t] = (types[t] || 0) + 1;
      if (t === 'null' || v === '') { nulls++; return; }
      const key = typeof v === 'object' ? JSON.stringify(v) : String(v);
      counts.set(key, (counts.get(key) || 0) + 1);
      if (t === 'number') { nums++; sum += v; if (min === null || v < min) min = v; if (max === null || v > max) max = v; }
      else if (t === 'string') { minLen = Math.min(minLen, v.length); maxLen = Math.max(maxLen, v.length); if (smin === null || v < smin) smin = v; if (smax === null || v > smax) smax = v; }
    });
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([value, count]) => ({ value, count }));
    const dominant = Object.entries(types).filter(([t]) => t !== 'null').sort((a, b) => b[1] - a[1])[0];
    const type = dominant ? dominant[0] : 'null';
    if (type === 'string') { min = smin; max = smax; } else if (type !== 'number') { min = null; max = null; }
    return { column: col, count: rows.length, nulls, distinct: counts.size, types, type, mixed: Object.keys(types).filter((t) => t !== 'null').length > 1, min, max, mean: nums ? sum / nums : null, minLen: maxLen ? minLen : null, maxLen: maxLen || null, top, unique: counts.size === rows.length - nulls && rows.length > 1 };
  }
  function csvOf(columns, rows) {
    const cell = (v) => { if (v === null || v === undefined) return ''; const s = typeof v === 'object' && !isBig(v) ? JSON.stringify(v) : String(v); return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    return [columns.map(cell).join(','), ...rows.map((r) => columns.map((c) => cell(r[c])).join(','))].join('\n');
  }
  function stringify(v, indent) {
    return JSON.stringify(v, (k, x) => x, indent).replace(/"__BIG__(\d+)"/g, '$1');
  }
  /** Pretty print preserving BigNum digits. */
  function pretty(v, indent) {
    const marked = JSON.parse(JSON.stringify(v, function (k, x) { const raw = this[k]; return isBig(raw) ? '__BIG__' + raw.raw : x; }));
    return stringify(marked, indent === undefined ? 2 : indent);
  }

  const api = { BigNum, isBig, JsonSyntaxError, parseJson, stripXssi, parseJsonLines, parseCsv, detectDelimiter, csvTable, sniff, formatPath, parseQuery, query, search, stats, findTable, flattenRow, toTable, columnStats, csvOf, pretty, typeName };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.LensCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
