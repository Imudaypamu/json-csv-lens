/*
 * JSON & CSV Lens - viewer UI. Renders into any element or ShadowRoot, with its own CSS,
 * so the same code powers in-page rendering (content script) and the viewer page.
 */
(function (root) {
  'use strict';
  const L = root.LensCore;

  const CSS = `
  .lens { --bg:#f6f7f9; --panel:#fff; --panel2:#f2f4f7; --ink:#191919; --ink2:#5f6368; --ink3:#8a8f98; --line:rgba(11,11,11,.10); --accent:#6a4ce2; --accent-soft:rgba(106,76,226,.10);
    --k:#7a3e9d; --s:#0a7b3e; --n:#1757ac; --b:#b35900; --z:#8a8f98; --hl:rgba(242,166,0,.35); --sel:rgba(106,76,226,.14); --bad:#b42324;
    font: 13px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; color: var(--ink); background: var(--bg); min-height: 100vh; display: flex; flex-direction: column; }
  .lens.dark { --bg:#111214; --panel:#1b1c1f; --panel2:#24262a; --ink:#efefef; --ink2:#a3a7ad; --ink3:#7c8087; --line:rgba(255,255,255,.10); --accent:#9887ef; --accent-soft:rgba(152,135,239,.16);
    --k:#d7a6f2; --s:#7fd99a; --n:#82b8ff; --b:#ffb366; --z:#8a8f98; --hl:rgba(242,166,0,.30); --sel:rgba(152,135,239,.20); --bad:#ff7b7c; }
  .lens * { box-sizing: border-box; }
  .lens .mono, .lens pre, .lens .tree, .lens code { font-family: ui-monospace, "Cascadia Code", Consolas, monospace; font-size: 12.5px; }
  .lens .bar { position: sticky; top: 0; z-index: 5; display: flex; flex-wrap: wrap; gap: 8px; align-items: center; padding: 8px 14px; background: var(--panel); border-bottom: 1px solid var(--line); }
  .lens .brand { display: flex; gap: 8px; align-items: center; font-weight: 700; margin-right: 6px; }
  .lens .logo { width: 24px; height: 24px; border-radius: 7px; background: linear-gradient(135deg,#6a4ce2,#257de0); color: #fff; display: grid; place-items: center; font-size: 11px; font-weight: 800; }
  .lens .seg { display: inline-flex; background: var(--panel2); border-radius: 8px; padding: 2px; }
  .lens .seg button { all: unset; cursor: pointer; padding: 4px 11px; border-radius: 6px; color: var(--ink2); font-weight: 600; font-size: 12.5px; }
  .lens .seg button.on { background: var(--panel); color: var(--ink); box-shadow: 0 1px 2px rgba(0,0,0,.12); }
  .lens .seg button:focus-visible, .lens .btn:focus-visible { outline: 2px solid var(--accent); }
  .lens input.in { font: inherit; font-size: 12.5px; padding: 5px 9px; border: 1px solid var(--line); border-radius: 7px; background: var(--panel); color: var(--ink); min-width: 0; }
  .lens input.in:focus { outline: 2px solid var(--accent-soft); border-color: var(--accent); }
  .lens input.q { width: 220px; font-family: ui-monospace, Consolas, monospace; }
  .lens .btn { all: unset; cursor: pointer; padding: 4px 10px; border-radius: 7px; border: 1px solid var(--line); background: var(--panel); color: var(--ink); font-size: 12.5px; font-weight: 550; white-space: nowrap; }
  .lens .btn:hover { background: var(--panel2); }
  .lens .btn.pri { background: var(--accent); border-color: var(--accent); color: #fff; }
  .lens .sp { flex: 1; }
  .lens .meta { display: flex; flex-wrap: wrap; gap: 6px; padding: 6px 14px; color: var(--ink2); font-size: 12px; border-bottom: 1px solid var(--line); background: var(--panel); }
  .lens .pill { background: var(--panel2); border-radius: 999px; padding: 1px 8px; }
  .lens .pill.warn { background: rgba(242,166,0,.18); color: var(--b); }
  .lens .body { flex: 1; padding: 12px 14px 60px; }
  .lens .tree { line-height: 1.65; }
  .lens .row { display: flex; align-items: baseline; gap: 4px; padding: 0 4px; border-radius: 4px; cursor: default; white-space: nowrap; }
  .lens .row:hover { background: var(--panel2); }
  .lens .row.sel { background: var(--sel); }
  .lens .row.hit { background: var(--hl); }
  .lens .tg { all: unset; width: 14px; text-align: center; color: var(--ink3); cursor: pointer; flex: none; font-size: 10px; }
  .lens .tg.none { visibility: hidden; }
  .lens .kids { padding-left: 18px; border-left: 1px dotted var(--line); margin-left: 6px; }
  .lens .key { color: var(--k); }
  .lens .idx { color: var(--ink3); }
  .lens .v-s { color: var(--s); white-space: pre-wrap; word-break: break-all; }
  .lens .v-n { color: var(--n); }
  .lens .v-b { color: var(--b); }
  .lens .v-z { color: var(--z); font-style: italic; }
  .lens .v-big { color: var(--n); text-decoration: underline dotted; }
  .lens .sum { color: var(--ink3); }
  .lens .more { all: unset; cursor: pointer; color: var(--accent); font-size: 12px; margin-left: 20px; }
  .lens a.url { color: inherit; text-decoration: underline; text-decoration-color: var(--ink3); }
  .lens .hint { color: var(--ink3); font-size: 11px; margin-left: 6px; font-family: system-ui, sans-serif; }
  .lens .pathbar { position: fixed; left: 0; right: 0; bottom: 0; z-index: 6; display: flex; gap: 6px; align-items: center; padding: 6px 14px; background: var(--panel); border-top: 1px solid var(--line); overflow-x: auto; }
  .lens .pathbar code { background: var(--panel2); padding: 2px 8px; border-radius: 6px; white-space: nowrap; }
  .lens .hits { background: var(--panel); border: 1px solid var(--line); border-radius: 10px; margin-bottom: 12px; max-height: 240px; overflow: auto; }
  .lens .hits .h { display: flex; gap: 10px; padding: 4px 10px; border-bottom: 1px solid var(--line); cursor: pointer; }
  .lens .hits .h:hover { background: var(--panel2); }
  .lens .hits .h .p { color: var(--k); flex: none; max-width: 55%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .lens .hits .h .v { color: var(--ink2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .lens .hits .head { padding: 6px 10px; font-weight: 600; border-bottom: 1px solid var(--line); background: var(--panel2); position: sticky; top: 0; }
  .lens .tbl-wrap { overflow: auto; background: var(--panel); border: 1px solid var(--line); border-radius: 10px; max-height: calc(100vh - 170px); }
  .lens table { border-collapse: collapse; width: max-content; min-width: 100%; }
  .lens th, .lens td { padding: 5px 10px; border-bottom: 1px solid var(--line); text-align: left; vertical-align: top; max-width: 420px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .lens th { position: sticky; top: 0; background: var(--panel2); font-weight: 650; font-size: 12px; cursor: pointer; user-select: none; z-index: 1; }
  .lens th .ty { color: var(--ink3); font-weight: 500; font-size: 10.5px; margin-left: 4px; }
  .lens th.sorted { color: var(--accent); }
  .lens td.n { text-align: right; font-variant-numeric: tabular-nums; }
  .lens td.rn { color: var(--ink3); text-align: right; }
  .lens tr:hover td { background: var(--panel2); }
  .lens .pager { display: flex; gap: 8px; align-items: center; margin-top: 8px; color: var(--ink2); }
  .lens pre.raw { margin: 0; padding: 12px; background: var(--panel); border: 1px solid var(--line); border-radius: 10px; overflow: auto; }
  .lens pre.raw.wrap { white-space: pre-wrap; word-break: break-all; }
  .lens .err { border: 1px solid var(--bad); background: rgba(220,60,61,.06); border-radius: 10px; padding: 12px 14px; margin-bottom: 12px; }
  .lens .err b { color: var(--bad); }
  .lens .err pre { margin: 8px 0 0; white-space: pre; overflow: auto; }
  .lens .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 12px; }
  .lens .card { background: var(--panel); border: 1px solid var(--line); border-radius: 10px; padding: 12px; }
  .lens .card h4 { margin: 0 0 8px; font-size: 13px; display: flex; gap: 6px; align-items: baseline; }
  .lens .kv { display: grid; grid-template-columns: auto 1fr; gap: 2px 12px; font-size: 12px; }
  .lens .kv .k2 { color: var(--ink2); }
  .lens .kv .v2 { font-family: ui-monospace, Consolas, monospace; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .lens .bars .b { display: grid; grid-template-columns: minmax(0, 1fr) 90px 40px; gap: 8px; align-items: center; font-size: 12px; }
  .lens .bars .t { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-family: ui-monospace, Consolas, monospace; }
  .lens .bars .tr { height: 8px; background: var(--panel2); border-radius: 4px; overflow: hidden; }
  .lens .bars .tr i { display: block; height: 100%; background: var(--accent); border-radius: 4px; }
  .lens .bars .c { text-align: right; color: var(--ink2); font-variant-numeric: tabular-nums; }
  .lens .kpis { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 10px; margin-bottom: 12px; }
  .lens .kpi { background: var(--panel); border: 1px solid var(--line); border-left: 3px solid var(--accent); border-radius: 10px; padding: 10px 12px; }
  .lens .kpi .l { font-size: 11px; text-transform: uppercase; letter-spacing: .05em; color: var(--ink2); }
  .lens .kpi .v { font-size: 20px; font-weight: 700; }
  .lens .toast { position: fixed; bottom: 52px; left: 50%; transform: translateX(-50%); background: #222; color: #fff; padding: 6px 14px; border-radius: 8px; opacity: 0; transition: opacity .2s; pointer-events: none; z-index: 9; }
  .lens .toast.show { opacity: 1; }
  .lens .tok-k { color: var(--k); } .lens .tok-s { color: var(--s); } .lens .tok-n { color: var(--n); } .lens .tok-b { color: var(--b); } .lens .tok-z { color: var(--z); }
  `;

  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    if (attrs) for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') el.className = v; else if (k === 'text') el.textContent = v; else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v); else el.setAttribute(k, v === true ? '' : v);
    }
    for (const c of kids.flat(Infinity)) if (c !== null && c !== undefined && c !== false) el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
    return el;
  }
  const clear = (el) => { while (el.firstChild) el.removeChild(el.firstChild); return el; };
  const bytes = (n) => { const u = ['B', 'KB', 'MB', 'GB']; let i = 0; while (n >= 1024 && i < 3) { n /= 1024; i++; } return (i ? n.toFixed(n < 10 ? 1 : 0) : n) + ' ' + u[i]; };
  const num = (n) => Number(n).toLocaleString();
  const pkey = (p) => JSON.stringify(p);

  /**
   * mount(target, {text, kind?, url?, contentType?, title?, onOriginal?, theme?})
   * target: Element or ShadowRoot.
   */
  function mount(target, opts) {
    const style = h('style', { text: CSS });
    const lens = h('div', { class: 'lens' });
    target.appendChild(style); target.appendChild(lens);
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    let theme = opts.theme || 'auto';
    const applyTheme = () => lens.classList.toggle('dark', theme === 'dark' || (theme === 'auto' && mq.matches));
    applyTheme(); mq.addEventListener('change', applyTheme);

    const text = String(opts.text || '');
    const kind = opts.kind || L.sniff(text, opts.contentType, opts.url) || 'json';
    const t0 = performance.now();
    let data = null; let error = null; let xssi = ''; let table = null; let badLines = [];
    try {
      if (kind === 'csv') { table = L.csvTable(text); data = table.rows; }
      else if (kind === 'jsonl') { const r = L.parseJsonLines(text); data = r.rows; badLines = r.bad; }
      else { const s = L.stripXssi(text); xssi = s.prefix; data = L.parseJson(s.text); }
    } catch (e) { error = e; }
    const parseMs = performance.now() - t0;
    const st = data !== null && kind !== 'csv' ? L.stats(data) : null;
    const smallDoc = !!st && st.nodes <= 400;
    if (!table && data !== null) { const ft = L.findTable(data); const tt = L.toTable(ft.rows); table = { columns: tt.columns, rows: tt.rows, path: ft.path }; }

    let view = kind === 'csv' ? 'table' : (opts.view || 'tree');
    if (error) view = 'raw';
    let selected = null; let filter = ''; let qResults = null;
    const rowsByPath = new Map();

    // ---------------------------------------------------------------- chrome
    const toastEl = h('div', { class: 'toast', role: 'status' });
    const toast = (m) => { toastEl.textContent = m; toastEl.classList.add('show'); clearTimeout(toastEl._t); toastEl._t = setTimeout(() => toastEl.classList.remove('show'), 1600); };
    const copy = (t) => navigator.clipboard.writeText(t).then(() => toast('Copied'), () => toast('Copy blocked by the page'));
    const download = (name, content, type) => { const a = h('a', { href: URL.createObjectURL(new Blob([content], { type })), download: name }); document.body.appendChild(a); a.click(); a.remove(); };
    const btn = (label, fn, cls, title) => h('button', { class: 'btn ' + (cls || ''), onclick: fn, title: title || null }, label);

    const views = kind === 'csv' ? ['table', 'raw', 'stats'] : ['tree', 'table', 'raw', 'stats'];
    const seg = h('div', { class: 'seg', role: 'tablist' });
    views.forEach((v) => seg.appendChild(h('button', { role: 'tab', 'data-v': v, onclick: () => setView(v) }, v[0].toUpperCase() + v.slice(1))));
    const search = h('input', { class: 'in', type: 'search', placeholder: kind === 'csv' ? 'Filter rows…' : 'Search keys & values…', 'aria-label': 'Search' });
    const q = h('input', { class: 'in q', type: 'text', placeholder: '$.data[*].id', title: 'JSONPath: $.a.b, [0], [*], ..name, [1:5], [a,b]', 'aria-label': 'JSONPath query' });
    let sTimer;
    search.addEventListener('input', () => { clearTimeout(sTimer); sTimer = setTimeout(() => { filter = search.value; qResults = null; render(); }, 180); });
    q.addEventListener('keydown', (e) => { if (e.key === 'Enter') runQuery(); });
    const bar = h('div', { class: 'bar' },
      h('span', { class: 'brand' }, h('span', { class: 'logo' }, '{ }'), 'Lens'),
      seg, search, kind === 'csv' ? null : q, kind === 'csv' ? null : btn('Run', runQuery, '', 'Run JSONPath query'),
      h('span', { class: 'sp' }),
      kind !== 'csv' ? btn('Expand', () => expandAll(true), '', 'Expand all (first 2,000 nodes)') : null,
      kind !== 'csv' ? btn('Collapse', () => expandAll(false)) : null,
      btn('Copy', () => copy(kind === 'csv' ? text : data !== null ? L.pretty(data) : text), '', 'Copy formatted'),
      btn('Save', () => kind === 'csv' ? download(fileName('csv'), text, 'text/csv') : download(fileName('json'), data !== null ? L.pretty(data) : text, 'application/json')),
      table && table.rows.length ? btn(kind === 'csv' ? 'JSON' : 'CSV', () => kind === 'csv' ? download(fileName('json'), JSON.stringify(data, null, 2), 'application/json') : download(fileName('csv'), L.csvOf(table.columns, table.rows), 'text/csv'), '', kind === 'csv' ? 'Download as JSON' : 'Download the table as CSV') : null,
      btn('◐', () => { theme = lens.classList.contains('dark') ? 'light' : 'dark'; applyTheme(); if (opts.onTheme) opts.onTheme(theme); }, '', 'Toggle dark mode'),
      opts.onOriginal ? btn('Original', opts.onOriginal, '', 'Show the page as the browser rendered it') : null);
    const meta = h('div', { class: 'meta' },
      h('span', { class: 'pill' }, kind === 'jsonl' ? 'JSON Lines' : kind.toUpperCase()),
      h('span', { class: 'pill' }, bytes(new Blob([text]).size)),
      st ? h('span', { class: 'pill' }, `${num(st.nodes)} nodes · depth ${st.depth}`) : null,
      table && table.rows.length > 1 ? h('span', { class: 'pill' }, `${num(table.rows.length)} rows × ${table.columns.length} columns`) : null,
      kind === 'csv' && table ? h('span', { class: 'pill' }, `delimiter ${table.delimiter === '\t' ? 'TAB' : JSON.stringify(table.delimiter)}`) : null,
      h('span', { class: 'pill' }, `parsed in ${parseMs < 1 ? '<1' : Math.round(parseMs)} ms`),
      st && st.bigNumbers ? h('span', { class: 'pill warn', title: 'Integers larger than 2^53 are shown exactly (JSON.parse would round them)' }, `${st.bigNumbers} big integers kept exact`) : null,
      xssi ? h('span', { class: 'pill warn', title: 'Anti-JSON-hijacking prefix removed before parsing' }, `prefix ${xssi} removed`) : null,
      badLines.length ? h('span', { class: 'pill warn' }, `${badLines.length} bad lines`) : null,
      table && table.ragged ? h('span', { class: 'pill warn' }, `${table.ragged} ragged rows`) : null,
      opts.title ? h('span', { class: 'pill', style: { maxWidth: '40vw', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, title: opts.title }, opts.title) : null);
    const body = h('div', { class: 'body' });
    const pathbar = h('div', { class: 'pathbar' });
    lens.append(bar, meta, body, pathbar, toastEl);

    function fileName(ext) { const base = String(opts.url || 'data').split(/[?#]/)[0].split('/').filter(Boolean).pop() || 'data'; return base.replace(/\.(json|jsonl|ndjson|csv|tsv)$/i, '') + '.' + ext; }
    function setView(v) { view = v; render(); }

    // ---------------------------------------------------------------- render
    function render() {
      [...seg.children].forEach((b) => { const on = b.dataset.v === view; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
      clear(body); rowsByPath.clear();
      pathbar.style.display = view === 'tree' ? 'flex' : 'none';
      if (error) body.appendChild(errorBox());
      if (badLines.length && view !== 'raw') body.appendChild(h('div', { class: 'err' }, h('b', null, `${badLines.length} lines could not be parsed. `), badLines.slice(0, 5).map((b) => h('div', { class: 'mono' }, `line ${b.line}: ${b.error}`))));
      if (view === 'tree' && data !== null) renderTree();
      else if (view === 'table' && table) renderTable();
      else if (view === 'stats') renderStats();
      else renderRaw();
      updatePathbar();
    }

    function errorBox() {
      const lines = text.split('\n'); const ln = error.line || 1; const from = Math.max(0, ln - 3);
      const snippet = lines.slice(from, ln + 1).map((l, i) => `${String(from + i + 1).padStart(5)} │ ${l.slice(0, 200)}`).join('\n') + (error.col ? '\n' + ' '.repeat(8 + Math.min(error.col - 1, 200)) + '^' : '');
      return h('div', { class: 'err' }, h('b', null, 'Invalid JSON: '), error.message, h('pre', { class: 'mono' }, snippet));
    }

    // ---- tree
    function valueEl(v) {
      if (v === null) return h('span', { class: 'v-z' }, 'null');
      if (L.isBig(v)) return h('span', { class: 'v-big', title: 'Exact big integer (beyond 2^53)' }, v.raw);
      if (typeof v === 'number') {
        const el = h('span', { class: 'v-n' }, String(v));
        if (Number.isInteger(v) && v > 9.4e8 && v < 4.2e12) { const ms = v > 4.2e9 ? v : v * 1000; el.appendChild(h('span', { class: 'hint' }, new Date(ms).toISOString().replace('.000Z', 'Z'))); }
        return el;
      }
      if (typeof v === 'boolean') return h('span', { class: 'v-b' }, String(v));
      const s = String(v);
      const shown = s.length > 300 ? s.slice(0, 300) + '…' : s;
      const el = h('span', { class: 'v-s', title: s.length > 300 ? `${num(s.length)} characters` : null });
      if (/^https?:\/\/\S+$/.test(s)) el.append('"', h('a', { class: 'url', href: s, target: '_blank', rel: 'noopener noreferrer' }, shown), '"');
      else el.textContent = JSON.stringify(shown);
      if (s.length > 300) el.appendChild(h('button', { class: 'more', onclick: (e) => { e.stopPropagation(); el.textContent = JSON.stringify(s); } }, 'show all'));
      return el;
    }
    const isCont = (v) => v !== null && typeof v === 'object' && !L.isBig(v);
    function summary(v) { return Array.isArray(v) ? `[ ${num(v.length)} ${v.length === 1 ? 'item' : 'items'} ]` : `{ ${num(Object.keys(v).length)} ${Object.keys(v).length === 1 ? 'key' : 'keys'} }`; }

    function nodeEl(key, v, path, depth, autoOpen) {
      const wrap = h('div');
      const cont = isCont(v);
      const tg = h('button', { class: 'tg' + (cont ? '' : ' none'), 'aria-label': 'Toggle' }, cont ? '▶' : '');
      const keyEl = key === null ? null : typeof key === 'number' ? h('span', { class: 'idx' }, key + ':') : h('span', { class: 'key' }, JSON.stringify(key).slice(1, -1) + ':');
      const row = h('div', { class: 'row', tabindex: '-1' }, tg, keyEl, cont ? h('span', { class: 'sum' }, summary(v)) : valueEl(v));
      row._path = path; rowsByPath.set(pkey(path), row);
      row.addEventListener('click', (e) => { if (e.target.closest('a,.more')) return; select(path, row); if (cont && e.target === tg) toggle(); });
      row.addEventListener('dblclick', () => cont && toggle());
      wrap.appendChild(row);
      let kids = null;
      function open() {
        if (kids) { kids.style.display = ''; tg.textContent = '▼'; wrap._open = true; return; }
        kids = h('div', { class: 'kids' }); wrap.appendChild(kids); tg.textContent = '▼'; wrap._open = true;
        fillKids(kids, v, path, depth);
      }
      function close() { if (kids) kids.style.display = 'none'; tg.textContent = '▶'; wrap._open = false; }
      function toggle() { if (wrap._open) close(); else open(); }
      wrap._open = false; wrap._openFn = open; wrap._closeFn = close; row._wrap = wrap;
      if (cont && autoOpen) open();
      return wrap;
    }
    const CHUNK = 100;
    function fillKids(kids, v, path, depth) {
      const entries = Array.isArray(v) ? v.map((x, i) => [i, x]) : Object.keys(v).map((k) => [k, v[k]]);
      const autoOpen = (depth < 1 && entries.length <= 50) || (smallDoc && depth < 4);
      if (entries.length <= CHUNK) { entries.forEach(([k, x]) => kids.appendChild(nodeEl(k, x, path.concat(k), depth + 1, autoOpen && isCont(x)))); return; }
      let shown = 0;
      const more = h('button', { class: 'more' });
      const add = () => {
        const end = Math.min(entries.length, shown + CHUNK * 5);
        for (; shown < end; shown++) { const [k, x] = entries[shown]; kids.insertBefore(nodeEl(k, x, path.concat(k), depth + 1, false), more); }
        more.textContent = shown < entries.length ? `show ${num(Math.min(CHUNK * 5, entries.length - shown))} more of ${num(entries.length - shown)} remaining` : '';
        if (shown >= entries.length) more.remove();
      };
      more.addEventListener('click', add);
      kids.appendChild(more); add();
      kids._ensure = (i) => { while (shown <= i && shown < entries.length) add(); };
    }
    function renderTree() {
      const tree = h('div', { class: 'tree' });
      if (filter || qResults) body.appendChild(hitsPanel());
      tree.appendChild(nodeEl(null, data, [], 0, true));
      body.appendChild(tree);
      if (selected) { const r = reveal(selected); if (r) r.classList.add('sel'); }
    }
    function hitsPanel() {
      const list = qResults || L.search(data, filter).map((p) => ({ path: p, value: getAt(p) }));
      const box = h('div', { class: 'hits' }, h('div', { class: 'head' }, qResults ? `${num(list.length)} query results` : `${num(list.length)}${list.length >= 2000 ? '+' : ''} matches for “${filter}”`,
        qResults && list.length ? h('span', { style: { float: 'right' } }, btn('Copy values', () => copy(L.pretty(list.map((r) => r.value)))), ' ', btn('Clear', () => { qResults = null; q.value = ''; render(); })) : null));
      list.slice(0, 500).forEach((r) => box.appendChild(h('div', { class: 'h mono', onclick: () => { const row = reveal(r.path); if (row) { select(r.path, row); row.scrollIntoView({ block: 'center' }); row.classList.add('hit'); setTimeout(() => row.classList.remove('hit'), 1200); } } },
        h('span', { class: 'p' }, L.formatPath(r.path)), h('span', { class: 'v' }, preview(r.value)))));
      return box;
    }
    function preview(v) { if (isCont(v)) return summary(v); const s = L.isBig(v) ? v.raw : JSON.stringify(v); return s.length > 120 ? s.slice(0, 120) + '…' : s; }
    function getAt(path) { return path.reduce((v, k) => (v === null || v === undefined ? v : v[k]), data); }
    function reveal(path) {
      let row = rowsByPath.get(pkey([]));
      for (let i = 0; i < path.length; i++) {
        const parent = row && row._wrap; if (!parent) return null;
        if (!parent._open) parent._openFn();
        let r = rowsByPath.get(pkey(path.slice(0, i + 1)));
        if (!r) { const kids = parent.querySelector(':scope > .kids'); if (kids && kids._ensure && typeof path[i] === 'number') { kids._ensure(path[i]); r = rowsByPath.get(pkey(path.slice(0, i + 1))); } }
        row = r;
      }
      return row || null;
    }
    function select(path, row) {
      lens.querySelectorAll('.row.sel').forEach((r) => r.classList.remove('sel'));
      selected = path; if (row) row.classList.add('sel');
      updatePathbar();
    }
    function updatePathbar() {
      clear(pathbar);
      const p = selected || [];
      pathbar.append(h('span', { class: 'hint', style: { marginLeft: 0 } }, 'Path'), h('code', null, L.formatPath(p)));
      [['JSONPath', 'jsonpath'], ['JS', 'js'], ['Python', 'python'], ['jq', 'jq'], ['Spark col', 'spark']].forEach(([label, style]) => pathbar.appendChild(btn(label, () => copy(L.formatPath(p, style)), '', 'Copy as ' + label)));
      pathbar.appendChild(btn('Value', () => { const v = getAt(p); copy(isCont(v) ? L.pretty(v) : L.isBig(v) ? v.raw : typeof v === 'string' ? v : JSON.stringify(v)); }, '', 'Copy the selected value'));
    }
    function expandAll(open) {
      if (view !== 'tree') setView('tree');
      let budget = 2000;
      const walk = (wrap) => {
        if (!wrap || budget <= 0) return;
        if (open) { if (!wrap._open && wrap._openFn) { wrap._openFn(); budget--; } } else if (wrap._open && wrap._closeFn && wrap !== body.querySelector('.tree > div')) wrap._closeFn();
        const kids = wrap.querySelector(':scope > .kids'); if (kids) [...kids.children].forEach((c) => c.querySelector && walk(c));
      };
      walk(body.querySelector('.tree > div'));
      if (!open) toast('Collapsed');
    }
    function runQuery() {
      const s = q.value.trim(); if (!s) { qResults = null; render(); return; }
      try { qResults = L.query(data, s).map((r) => ({ path: r.path, value: r.value })); filter = ''; search.value = ''; view = 'tree'; render(); }
      catch (e) { toast(e.message); }
    }

    // ---- table
    let sortCol = null; let sortDir = 1; let page = 0; const PAGE = 200;
    function renderTable() {
      if (!table.rows.length) { body.appendChild(h('div', { class: 'card' }, 'No rows.')); return; }
      if (table.path && table.path.length) body.appendChild(h('div', { class: 'hint', style: { margin: '0 0 8px' } }, `Rows from ${L.formatPath(table.path)}`));
      let rows = table.rows;
      if (filter) { const f = filter.toLowerCase(); rows = rows.filter((r) => table.columns.some((c) => { const v = r[c]; return v !== null && v !== undefined && (typeof v === 'object' && !L.isBig(v) ? JSON.stringify(v) : String(v)).toLowerCase().includes(f); })); }
      if (sortCol) rows = [...rows].sort((a, b) => { const x = a[sortCol]; const y = b[sortCol]; if (x === y) return 0; if (x === null || x === undefined) return 1; if (y === null || y === undefined) return -1; return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true })) * sortDir; });
      const pages = Math.max(1, Math.ceil(rows.length / PAGE)); if (page >= pages) page = pages - 1;
      const types = {}; table.columns.forEach((c) => { types[c] = L.columnStats(table.rows.slice(0, 500), c).type; });
      const thead = h('tr', null, h('th', { style: { cursor: 'default' } }, '#'), table.columns.map((c) => h('th', { class: sortCol === c ? 'sorted' : '', title: 'Sort by ' + c, onclick: () => { if (sortCol === c) sortDir = -sortDir; else { sortCol = c; sortDir = 1; } render(); } },
        c, h('span', { class: 'ty' }, types[c]), sortCol === c ? (sortDir > 0 ? ' ▲' : ' ▼') : '')));
      const tb = h('tbody');
      rows.slice(page * PAGE, (page + 1) * PAGE).forEach((r, i) => tb.appendChild(h('tr', null, h('td', { class: 'rn mono' }, page * PAGE + i + 1), table.columns.map((c) => {
        const v = r[c]; const isN = typeof v === 'number' || L.isBig(v);
        const txt = v === null || v === undefined ? '' : typeof v === 'object' && !L.isBig(v) ? JSON.stringify(v) : String(v);
        return h('td', { class: (isN ? 'n ' : '') + 'mono', title: txt.length > 60 ? txt.slice(0, 2000) : null }, v === null ? h('span', { class: 'v-z' }, 'null') : txt);
      }))));
      body.appendChild(h('div', { class: 'tbl-wrap' }, h('table', null, h('thead', null, thead), tb)));
      body.appendChild(h('div', { class: 'pager' }, `${num(rows.length)} rows${rows.length !== table.rows.length ? ` (filtered from ${num(table.rows.length)})` : ''}`, h('span', { class: 'sp' }),
        pages > 1 ? [btn('‹ Prev', () => { page = Math.max(0, page - 1); render(); }), `Page ${page + 1} of ${pages}`, btn('Next ›', () => { page = Math.min(pages - 1, page + 1); render(); })] : null));
    }

    // ---- raw
    let wrapRaw = true; let minified = false;
    function highlight(json) {
      const frag = document.createDocumentFragment();
      const re = /("(?:[^"\\]|\\.)*")(\s*:)?|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|\b(true|false)\b|\b(null)\b/g;
      let last = 0; let m;
      while ((m = re.exec(json))) {
        if (m.index > last) frag.appendChild(document.createTextNode(json.slice(last, m.index)));
        const cls = m[1] ? (m[2] ? 'tok-k' : 'tok-s') : m[3] ? 'tok-n' : m[4] ? 'tok-b' : 'tok-z';
        frag.appendChild(h('span', { class: cls }, m[1] || m[0]));
        if (m[2]) frag.appendChild(document.createTextNode(m[2]));
        last = re.lastIndex;
      }
      if (last < json.length) frag.appendChild(document.createTextNode(json.slice(last)));
      return frag;
    }
    function renderRaw() {
      const out = data !== null && kind !== 'csv' ? (minified ? L.pretty(data, 0) : L.pretty(data)) : text;
      body.appendChild(h('div', { class: 'pager', style: { marginTop: '0', marginBottom: '8px' } },
        data !== null && kind !== 'csv' ? btn(minified ? 'Pretty' : 'Minify', () => { minified = !minified; render(); }) : null,
        btn(wrapRaw ? 'No wrap' : 'Wrap', () => { wrapRaw = !wrapRaw; render(); }), btn('Copy', () => copy(out))));
      const pre = h('pre', { class: 'raw mono' + (wrapRaw ? ' wrap' : '') });
      if (data !== null && kind !== 'csv' && out.length < 3e6) pre.appendChild(highlight(out)); else pre.textContent = out;
      body.appendChild(pre);
    }

    // ---- stats
    function renderStats() {
      const kp = h('div', { class: 'kpis' });
      const k = (l, v) => kp.appendChild(h('div', { class: 'kpi' }, h('div', { class: 'l' }, l), h('div', { class: 'v' }, v)));
      k('Size', bytes(new Blob([text]).size));
      if (st) { k('Nodes', num(st.nodes)); k('Max depth', String(st.depth)); k('Objects / arrays', `${num(st.objects)} / ${num(st.arrays)}`); }
      if (table && table.rows.length) { k('Rows', num(table.rows.length)); k('Columns', String(table.columns.length)); }
      body.appendChild(kp);
      const grid = h('div', { class: 'grid' });
      if (st && st.keys.length) {
        const max = st.keys[0][1];
        grid.appendChild(h('div', { class: 'card' }, h('h4', null, 'Most common keys'), h('div', { class: 'bars' }, st.keys.slice(0, 12).map(([key, c]) => h('div', { class: 'b' }, h('span', { class: 't' }, key), h('span', { class: 'tr' }, h('i', { style: { width: (c / max * 100) + '%' } })), h('span', { class: 'c' }, num(c)))))));
      }
      if (table && table.rows.length > 1) table.columns.slice(0, 60).forEach((c) => {
        const s = L.columnStats(table.rows, c);
        const max = s.top.length ? s.top[0].count : 1;
        grid.appendChild(h('div', { class: 'card' },
          h('h4', null, h('span', { class: 'mono' }, c), h('span', { class: 'hint' }, s.mixed ? 'mixed: ' + Object.keys(s.types).join(', ') : s.type)),
          h('div', { class: 'kv' },
            h('span', { class: 'k2' }, 'Nulls'), h('span', { class: 'v2' }, `${num(s.nulls)} (${(s.nulls / s.count * 100).toFixed(1)}%)`),
            h('span', { class: 'k2' }, 'Distinct'), h('span', { class: 'v2' }, num(s.distinct) + (s.unique ? ' · unique' : '')),
            s.min !== null ? [h('span', { class: 'k2' }, 'Min'), h('span', { class: 'v2', title: String(s.min) }, String(s.min))] : null,
            s.max !== null ? [h('span', { class: 'k2' }, 'Max'), h('span', { class: 'v2', title: String(s.max) }, String(s.max))] : null,
            s.mean !== null ? [h('span', { class: 'k2' }, 'Mean'), h('span', { class: 'v2' }, Number(s.mean.toFixed(4)).toLocaleString())] : null,
            s.maxLen ? [h('span', { class: 'k2' }, 'Length'), h('span', { class: 'v2' }, `${s.minLen}–${s.maxLen}`)] : null),
          s.top.length && !s.unique ? h('div', { class: 'bars', style: { marginTop: '8px' } }, s.top.slice(0, 5).map((t) => h('div', { class: 'b' }, h('span', { class: 't', title: t.value }, t.value), h('span', { class: 'tr' }, h('i', { style: { width: (t.count / max * 100) + '%' } })), h('span', { class: 'c' }, num(t.count))))) : null));
      });
      body.appendChild(grid);
    }

    render();
    return { lens, setView, get data() { return data; }, get error() { return error; }, get kind() { return kind; }, runQuery: (s) => { q.value = s; runQuery(); } };
  }

  const api = { mount, CSS };
  root.LensUI = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
