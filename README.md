# Reddit Mail Link Cleaner

[![CI](https://github.com/Blezz-tech/reddit-mail-redirecter/actions/workflows/ci.yml/badge.svg)](https://github.com/Blezz-tech/reddit-mail-redirecter/actions/workflows/ci.yml)
[![Manifest V3](https://img.shields.io/badge/Manifest-V3-blue)](https://developer.chrome.com/docs/extensions/develop/concepts/mv3-migration)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6)](https://www.typescriptlang.org/)

A small privacy extension for Chrome that neutralises Reddit's email
tracking:

1. **Unwraps tracking redirects.** Links from Reddit notification emails go
   through `https://click.redditmail.com/CL0/<real-url>` before landing on
   reddit.com. The extension redirects straight to `<real-url>`, so the
   tracking hop never loads.
2. **Normalizes the query string.** Every `reddit.com` navigation ends up
   with exactly one query parameter — `?tl=ru` — and nothing else. This
   happens at the network level (a static DNR redirect), so Reddit's servers
   only ever see `?tl=ru`, plus a `document_start` content-script pass that
   keeps the address bar normalized for in-app navigations. URL fragments
   are preserved.

```text
Before: https://click.redditmail.com/CL0/https://www.reddit.com/r/AskReddit/comments/1abc/title/?rd_n=1&rdt=2&utm_medium=email&utm_source=reddit
After:  https://www.reddit.com/r/AskReddit/comments/1abc/title/?tl=ru
```

## Install from source

Requires [Node.js](https://nodejs.org/) 20.11 or newer.

```bash
git clone https://github.com/Blezz-tech/reddit-mail-redirecter.git
cd reddit-mail-redirecter
npm ci
npm run build
```

Then load the built extension:

1. Open `chrome://extensions`.
2. Enable **Developer mode** (top-right toggle).
3. Click **Load unpacked** and select the `dist/` folder.

For development, `npm run watch` keeps `dist/content.js` rebuilt (unminified,
with inline source maps). Manifest or rule changes need a full `npm run build`
plus **Reload** on the extension card.

To package for the Chrome Web Store: `cd dist && zip -r ../extension.zip .`

## How it works

| Mechanism                                | File                               | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ---------------------------------------- | ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Static `declarative_net_request` ruleset | [`src/rules.json`](src/rules.json) | Three `main_frame` rules, registered by the browser from the manifest — no service worker, active from the first navigation: (1) unwrap `^https://click\.redditmail\.com/CL0/(https?://.+)$` into the captured destination; (2) `allow` exception for URLs already carrying exactly `?tl=ru`, which prevents a redirect loop; (3) redirect any other `www.reddit.com` navigation to the same path with the query replaced by `?tl=ru`. |
| Content script                           | [`src/content/`](src/content/)     | Thin `document_start` entry point calling the pure, unit-tested `normalizeQuery()` helper; keeps the address bar at `?tl=ru` for navigations DNR never sees (in-app SPA pushes) via `history.replaceState`, preserving the page's own history state.                                                                                                                                                                                   |

### Query normalization

Every `https://www.reddit.com/…` navigation is reduced to the same path
(plus fragment) with exactly one query parameter: `?tl=ru`. Everything else
— `utm_*`, `rd_n`, `rdt`, search queries, sort orders, deep links such as
`?context=3` — is dropped by design. The constant lives in
[`src/content/clean-url.ts`](src/content/clean-url.ts) (`NORMALIZED_QUERY`)
and is mirrored in [`src/rules.json`](src/rules.json).

## Design notes — Chrome extension best practices

This rewrite follows the official Chrome extension guidance
([developer.chrome.com](https://developer.chrome.com/docs/extensions/develop/concepts/overview)):

- **Static rules over dynamic rules.** v1.0 registered its DNR rule from a
  background service worker on `onInstalled`, which races the first
  navigation and keeps runtime code around for no reason. The rule now ships
  as a manifest
  [`rule_resources`](https://developer.chrome.com/docs/extensions/reference/api/declarativeNetRequest#rule-resources)
  entry that Chrome loads before any request is made.
- **No background script at all.** With a static ruleset and a DOM-only
  content script there is nothing else to run at startup, which keeps the
  extension lightweight and simplifies review.
- **Least-privilege permissions.**

  | Permission                               | Why                                                                                                                                                                                                                                                                          |
  | ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | `declarativeNetRequest`                  | Required for the redirect ruleset. `declarativeNetRequestWithHostAccess` was deliberately **not** used: it additionally requires host permission for the request _initiator_, and email links can be clicked from any webmail (Gmail, Outlook, …) — impossible to enumerate. |
  | `host_permissions: click.redditmail.com` | Redirect actions require host access to the request URL.                                                                                                                                                                                                                     |
  | `host_permissions: www.reddit.com`       | Same reason: the query-normalization rule redirects `www.reddit.com` navigations. Re-added in v1.2.0 together with that rule.                                                                                                                                                |
  | content-script match `www.reddit.com`    | Address-bar normalization, only on reddit.com.                                                                                                                                                                                                                               |

- **Hardened redirect regex.** Only embedded `http(s)` destinations are
  unwrapped (v1.0 accepted anything), and the rule is prefiltered by
  `requestDomains` so the regex is only evaluated on the right host.
- **Normalize where it matters.** `?tl=ru` only has an effect if the
  document is actually _requested_ with it, so normalization happens in a
  static DNR redirect — Reddit's servers only ever see `?tl=ru`. An `allow`
  exception rule stops evaluation for already-normalized URLs instead of
  looping. The content script additionally keeps the address bar normalized
  for in-app (SPA) navigations; `history.replaceState` preserves the page's
  own history state, and fragments are never touched.
- **Engineering hygiene.** Strict TypeScript, esbuild bundling (content
  scripts cannot be ES modules), ESLint with type-aware rules, Prettier in
  Google TypeScript style, vitest unit tests, and CI on every push.

## Project layout

```text
├── .github/workflows/ci.yml   # typecheck → lint → test → build
├── scripts/
│   ├── build.mjs              # esbuild + static file copy → dist/
│   └── generate_icons.py      # reproducible icon generation (Pillow)
├── src/
│   ├── content/
│   │   ├── clean-url.ts       # pure URL-cleaning logic (unit-tested)
│   │   └── index.ts           # content-script entry point
│   ├── icons/                 # 16/32/48/128 px icons
│   ├── manifest.json          # MV3 manifest (copied to dist/)
│   └── rules.json             # static declarativeNetRequest ruleset
├── tests/                     # vitest unit tests
└── dist/                      # build output — load this unpacked (git-ignored)
```

## Development

| Command             | What it does                                           |
| ------------------- | ------------------------------------------------------ |
| `npm run build`     | Bundles and copies everything into `dist/` (minified). |
| `npm run watch`     | Rebuilds `dist/content.js` on every source change.     |
| `npm run typecheck` | `tsc --noEmit` in strict mode.                         |
| `npm run lint`      | ESLint + Prettier check (`npm run lint:fix` repairs).  |
| `npm test`          | vitest unit tests (`npm run test:watch` for watch).    |
| `npm run verify`    | Everything CI runs: typecheck, lint, test, build.      |

Regenerate icons with `python3 scripts/generate_icons.py` (needs Pillow).

## Privacy

The extension makes no network requests of its own, has no analytics, no
accounts, and stores no data. Everything happens locally, inside the browser.

## License

[MIT](LICENSE) © Blezz-tech
