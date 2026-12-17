/* JSON & CSV Lens - service worker: the toolbar button opens the viewer page. */
'use strict';
chrome.action.onClicked.addListener(() => chrome.tabs.create({ url: chrome.runtime.getURL('pages/viewer.html') }));
chrome.runtime.onInstalled.addListener(async () => {
  const s = await chrome.storage.sync.get(['autoRender']);
  if (s.autoRender === undefined) await chrome.storage.sync.set({ autoRender: true, csv: true, theme: 'auto' });
});
