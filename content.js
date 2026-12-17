/* JSON & CSV Lens - content script: renders JSON / JSON Lines / CSV documents the browser shows as plain text. */
(function () {
  'use strict';
  if (window.__lensLoaded || window.top !== window && !/json|csv|text\/plain/.test(document.contentType)) return;
  window.__lensLoaded = true;
  const ct = (document.contentType || '').toLowerCase();
  const TEXT_DOC = /^(application\/([\w.+-]+\+)?json|application\/(x-)?ndjson|application\/(x-)?jsonl(ines)?|application\/json-seq|text\/(plain|csv|tab-separated-values|json|x-json))$/;
  if (!TEXT_DOC.test(ct) || !document.body) return;
  // Only take over documents that are just text (Chromium shows them as <pre>, sometimes plus its own small JSON formatter).
  const elems = [...document.body.children].filter((e) => !/^(SCRIPT|STYLE)$/.test(e.tagName));
  const pre = document.body.querySelector(':scope > pre');
  if (!pre || elems.some((e) => e !== pre && !/json-formatter|edge-json|^$/.test((e.className || '') + '') && e.tagName !== 'DIV')) return;
  const raw = pre.textContent;
  if (!raw.trim() || raw.length > 60 * 1024 * 1024) return;

  chrome.storage.sync.get({ autoRender: true, csv: true, theme: 'auto' }).then((s) => {
    if (!s.autoRender) return;
    const kind = globalThis.LensCore.sniff(raw, ct, location.href);
    if (!kind || (kind === 'csv' && !s.csv)) return;
    const originals = elems.map((e) => [e, e.style.display]);
    const host = document.createElement('div');
    host.id = 'json-csv-lens';
    const shadow = host.attachShadow({ mode: 'open' });
    document.body.appendChild(host);
    const showLens = (on) => {
      originals.forEach(([e, d]) => { e.style.display = on ? 'none' : d; });
      host.style.display = on ? '' : 'none';
      document.body.style.margin = on ? '0' : '';
      backBtn.style.display = on ? 'none' : '';
    };
    const backBtn = document.createElement('button');
    backBtn.textContent = 'Back to Lens view';
    Object.assign(backBtn.style, { position: 'fixed', top: '10px', right: '10px', zIndex: 2147483647, padding: '6px 12px', borderRadius: '8px', border: '0', background: '#6a4ce2', color: '#fff', font: '600 12px system-ui, sans-serif', cursor: 'pointer', display: 'none' });
    backBtn.addEventListener('click', () => showLens(true));
    document.body.appendChild(backBtn);
    globalThis.LensUI.mount(shadow, {
      text: raw, kind, url: location.href, contentType: ct, title: decodeURIComponent(location.pathname.split('/').pop() || location.host), theme: s.theme,
      onOriginal: () => showLens(false), onTheme: (t) => chrome.storage.sync.set({ theme: t })
    });
    showLens(true);
  });
})();
