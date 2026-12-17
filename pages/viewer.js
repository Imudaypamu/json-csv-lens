/* JSON & CSV Lens - viewer page: paste, drop or open a file. */
(function () {
  'use strict';
  const { h, btn, hero, card, toast } = window.UI;
  const start = document.getElementById('start');
  const lensBox = document.getElementById('lens');
  const fileInput = document.getElementById('file');

  const SAMPLE = '{\n  "request_id": "a8f1c2",\n  "generated_at": 1797465600,\n  "next_page": "https://api.example.com/v1/orders?cursor=eyJwIjoyfQ",\n  "data": [\n' +
    [['ORD-1001', 1314564158231363611n, 'gold', 129.5, true, '2026-12-17T06:30:00Z', ['express']], ['ORD-1002', 1314564158231363612n, 'silver', 42, false, '2026-12-17T07:05:12Z', []],
      ['ORD-1003', 1314564158231363613n, null, 310.25, true, '2026-12-17T08:44:03Z', ['gift', 'express']], ['ORD-1004', 1314564158231363614n, 'gold', 18.99, true, '2026-12-17T09:12:45Z', []]]
      .map(([id, big, tier, amt, paid, ts, tags]) => `    {"order_id": "${id}", "customer_id": ${big}, "customer": {"tier": ${tier ? '"' + tier + '"' : 'null'}, "country": "IN"}, "amount": ${amt}, "paid": ${paid}, "created_at": "${ts}", "tags": ${JSON.stringify(tags)}}`).join(',\n') +
    '\n  ]\n}';

  function show(text, name) {
    const t = String(text || '');
    if (!t.trim()) { toast('Nothing to show'); return; }
    start.style.display = 'none';
    lensBox.innerHTML = '';
    document.body.style.background = 'transparent';
    let kind = window.LensCore.sniff(t, '', name || '');
    if (!kind) kind = /^\s*[[{"]/.test(t) ? 'json' : window.LensCore.detectDelimiter(t) ? 'csv' : 'json';
    chrome.storage.sync.get({ theme: 'auto' }).then((s) => {
      window.LensUI.mount(lensBox, { text: t, kind, url: name || 'pasted', title: name || 'Pasted text', theme: s.theme, onTheme: (th) => chrome.storage.sync.set({ theme: th }),
        onOriginal: () => { lensBox.innerHTML = ''; start.style.display = ''; document.body.style.background = ''; history.replaceState(null, '', location.pathname); } });
    });
    document.title = (name || 'Pasted') + ' · JSON & CSV Lens';
  }

  async function settings() {
    const s = await chrome.storage.sync.get({ autoRender: true, csv: true, theme: 'auto' });
    const opt = (key, title, desc) => h('label', null, h('input', { type: 'checkbox', checked: !!s[key], onchange: async (e) => { await chrome.storage.sync.set({ [key]: e.target.checked }); toast('Saved'); } }), h('div', null, h('b', null, title), h('div', { class: 'd' }, desc)));
    return h('div', { class: 'settings' },
      opt('autoRender', 'Render JSON pages automatically', 'API responses and .json / .jsonl files open in Lens instead of plain text.'),
      opt('csv', 'Render CSV / TSV served as text', 'For example raw.githubusercontent.com or S3 links served as text/plain.'),
      h('label', null, h('select', { class: 'input', onchange: async (e) => { await chrome.storage.sync.set({ theme: e.target.value }); toast('Saved'); } },
        ['auto', 'light', 'dark'].map((v) => h('option', { value: v, selected: s.theme === v }, v === 'auto' ? 'Follow system' : v[0].toUpperCase() + v.slice(1)))),
        h('div', null, h('b', null, 'Theme'), h('div', { class: 'd' }, 'Light, dark or follow the system setting.'))));
  }

  async function renderStart() {
    const ta = h('textarea', { class: 'input', placeholder: 'Paste JSON, JSON Lines (one object per line) or CSV here…  or drop a file anywhere on this page', spellcheck: 'false' });
    const drop = h('div', { class: 'drop' }, ta, h('div', { class: 'row' },
      btn('View', () => show(ta.value), { kind: 'primary' }), btn('Open file…', () => fileInput.click()), btn('Try a sample', () => show(SAMPLE, 'orders.json')),
      h('span', { class: 'subtle' }, 'Ctrl+Enter to view · files stay on your computer')));
    ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) show(ta.value); });
    start.append(
      hero({ icon: '{ }', title: 'JSON & CSV Lens', subtitle: 'A fast, private viewer for JSON, JSON Lines and CSV: tree, table, stats and JSONPath, with exact big numbers.' }),
      drop,
      h('div', { class: 'mt-16' }, card('What it does', h('div', { class: 'feat' },
        [['Opens automatically', 'Any JSON API response or .json / .jsonl file you open in the browser.'], ['Tree', 'Lazy rendering for big files, URL links, epoch timestamps shown as dates.'],
          ['Table', 'Arrays of objects become a sortable, filterable table with nested keys flattened.'], ['Stats', 'Null %, distinct values, min / max / mean and top values per column.'],
          ['JSONPath', '$.data[*].id, ..name, [1:5] - results link back into the tree.'], ['Paths', 'Copy as JSONPath, JavaScript, Python, jq or a Spark column name.'],
          ['Exact numbers', 'IDs above 2^53 stay exact (plain JSON.parse rounds them).'], ['Export', 'Download the table as CSV, or CSV as JSON.']].map(([t, d]) => h('div', null, h('b', null, t), d))))),
      h('div', { class: 'mt-16' }, card('Settings', await settings())));
  }

  fileInput.addEventListener('change', async () => { const f = fileInput.files[0]; fileInput.value = ''; if (f) show(await f.text(), f.name); });
  document.addEventListener('dragover', (e) => { e.preventDefault(); const d = document.querySelector('.drop'); if (d) d.classList.add('over'); });
  document.addEventListener('dragleave', () => { const d = document.querySelector('.drop'); if (d) d.classList.remove('over'); });
  document.addEventListener('drop', async (e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) show(await f.text(), f.name); else { const t = e.dataTransfer.getData('text'); if (t) show(t); } });
  window.addEventListener('paste', (e) => { if (start.style.display === 'none' || document.activeElement.tagName === 'TEXTAREA') return; const t = e.clipboardData.getData('text'); if (t) show(t); });

  renderStart();
  if (new URLSearchParams(location.search).get('sample')) show(SAMPLE, 'orders.json');
})();
