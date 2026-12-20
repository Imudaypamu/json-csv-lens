# JSON & CSV Lens

> Raw API responses, `.json`, `.jsonl` and CSV files, shown as a searchable tree, a sortable table and column statistics, right in the browser tab.

© 2026 Imudaypamu · Source: [github.com/Imudaypamu/json-csv-lens](https://github.com/Imudaypamu/json-csv-lens)

**JSON & CSV Lens** is a Microsoft Edge and Google Chrome extension for anyone who reads API responses, data exports and pipeline output. Open any JSON URL (an API endpoint, a presigned S3 link, a local file) and Lens renders it instead of plain text. You can also click the toolbar button to paste text or drop a file.

![Manifest V3](https://img.shields.io/badge/Manifest-V3-1757ac) ![Edge](https://img.shields.io/badge/Edge-supported-0078d7) ![Chrome](https://img.shields.io/badge/Chrome-supported-4285f4) ![Private](https://img.shields.io/badge/data-stays%20local-00b894)

## Features

| | |
|---|---|
| **Tree** | Collapsible tree with type colours and item counts. Big arrays load in chunks, so multi-MB responses stay fast. URLs are clickable, epoch timestamps show their date, and long strings are truncated with *show all*. |
| **Table** | Finds the array of records, even inside an envelope like `{"data": [...]}`, and shows it as a table. Nested keys are flattened (`customer.tier`). Click a header to sort, type to filter, 200 rows per page. |
| **Stats** | Node count, depth, most common keys, plus a card per column with null %, distinct count, unique flag, min / max / mean, string lengths and top values. A quick data-quality check for any extract. |
| **Raw** | Pretty or minified, syntax-highlighted, wrap on or off. |
| **Search** | Matches keys and values. Click a hit to jump to it in the tree. |
| **JSONPath** | `$.data[*].id`, `$..name`, `[-1]`, `[0:5]`, `['odd key']`, `[a,b]`. Results link back into the tree and *Copy values* copies them as JSON. |
| **Copy path** | For the selected node, copy the path as JSONPath, JavaScript, Python, jq or a Spark column (`customer.tier`), or copy the value itself. |
| **Exact big numbers** | 64-bit IDs (Twitter/Snowflake IDs, Kafka offsets, DynamoDB numbers) stay exact. Plain `JSON.parse` silently rounds them. |
| **Errors that help** | Invalid JSON shows the message, line and column, plus a snippet with a caret. |
| **JSON Lines** | One record per line. Bad lines are listed, good lines are still shown. |
| **CSV / TSV** | Auto-detects `,` `;` tab `\|`, handles quoted fields with newlines, de-duplicates headers and flags ragged rows. Download as JSON. |
| **Export** | Copy formatted, save JSON, download the table as CSV. |
| **Also** | Removes anti-XSSI prefixes like `)]}'` before parsing. Dark mode (follows the system or toggles). An *Original* button shows the raw page again. |

## When does it render a page?

Only when the browser would show the page as **plain text** and the content really is JSON, JSON Lines or CSV. That means `application/json`, `*+json`, `application/x-ndjson`, `text/plain` and similar types, with a body that is a single text block. Normal web pages are never touched. Turn auto-rendering, or CSV rendering, off from the viewer page settings.

> **Local files:** to open `file:///…/data.json` with Lens, open `edge://extensions` (or `chrome://extensions`) → JSON & CSV Lens → **Details** and turn on **Allow access to file URLs**.

## Privacy

- Permission: `storage` (your settings). The content script runs on every page, but it exits immediately unless the page is a plain-text JSON / CSV document.
- Parsing and rendering happen in your browser. Lens makes no network requests and has no analytics or remote code.

<!-- common:start -->
## Installation

Works in **Microsoft Edge** and **Google Chrome** (Manifest V3, version 114 or newer) and other Chromium browsers.

**From a release**

1. Download `json-csv-lens-x.y.z.zip` from the [Releases](https://github.com/Imudaypamu/json-csv-lens/releases) page and unzip it.
2. Open `edge://extensions` (Edge) or `chrome://extensions` (Chrome).
3. Turn on **Developer mode**, click **Load unpacked**, and pick the unzipped folder.
4. Pin the extension from the puzzle-piece menu so its icon stays in the toolbar.

**From source**

```bash
git clone https://github.com/Imudaypamu/json-csv-lens.git
```
Then use **Load unpacked** on the cloned folder. After you edit a file, click the reload icon on the extension's card.

## Development

| Task | Command |
|---|---|
| Run unit tests | `node test/run.js` |
| Build the store / release zip | `python scripts/package.py` → `dist/json-csv-lens-<version>.zip` |
| Debug | `edge://extensions` → the extension's card → **Inspect views** (service worker or page) |

Plain JavaScript with **no dependencies, no build step and no remote code**. Everything runs locally in your browser, and nothing is sent anywhere.

```
manifest.json   # Manifest V3
background.js   # service worker
lib/            # logic with no browser APIs (unit-tested in Node)
shared/         # UI kit: ui.css, charts.js (SVG charts), theme.js (light/dark)
icons/          # 16, 32, 48 and 128 px icons
test/           # zero-dependency unit tests
```

## Branching model

| Branch | Purpose |
|---|---|
| `main` | Stable, released code. Every release is tagged. |
| `develop` | Integration branch. Feature branches merge here first. |
| `release` | Release staging: version bump, changelog and final checks before merging into `main`. |

Workflow: `feature/*` → `develop` → `release` → `main` (tagged `vX.Y.Z`).

## License

[MIT](LICENSE) · © 2026 Imudaypamu · Source: [github.com/Imudaypamu/json-csv-lens](https://github.com/Imudaypamu/json-csv-lens)
<!-- common:end -->
