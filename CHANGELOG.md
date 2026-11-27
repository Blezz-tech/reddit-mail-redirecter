# Changelog

All notable changes to this project are documented in this file. The format is
based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this
project adheres to
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.2.0] - 2026-11-27

### Changed

- **Full query normalization.** Every `www.reddit.com` navigation now ends
  up with exactly one query parameter, `?tl=ru`: two new static DNR rules
  redirect any non-normalized top-level request to the same path with the
  query replaced (so the parameter takes effect server-side), and an `allow`
  exception rule prevents redirect loops. The content script now calls
  `normalizeQuery()` instead of `removeTrackingParams()`, keeping the
  address bar normalized for in-app navigations.
- **Host permission re-added:** `https://www.reddit.com/*` is required by
  the new redirect rule (redirect actions need host access to the request
  URL).

### Removed

- The tracking-parameter denylist (`utm_*`, `rd_n`, …): all query parameters
  are stripped now, per the new normalization behaviour.

## [1.1.0] - 2026-11-27

Rewrite following the official Chrome extension best practices
(developer.chrome.com), in TypeScript.

### Changed

- **Migrated to TypeScript** (`strict` mode) with an esbuild build pipeline;
  sources live in `src/`, the loadable extension is produced in `dist/`.
- **Static `declarative_net_request` ruleset in the manifest** replaces the
  `background.js` service worker that registered a dynamic rule `onInstalled`.
  The rule is now active from the very first navigation — no startup race and
  no runtime code to maintain. The background script was removed entirely.
- **Fewer permissions**: dropped the `https://www.reddit.com/*` host
  permission (manifest-declared content scripts do not need it). Only
  `declarativeNetRequest` and `https://click.redditmail.com/*` remain, which
  is what a redirect action requires.
- **Safer redirect rule**: the regex only unwraps embedded `http(s)`
  destinations (previously any `.+`), and requests are prefiltered by
  `requestDomains` before the regex runs.
- **Content script strips only tracking parameters** (`utm_*`, `rd_n`, `rdt`,
  `$deep_link`, `post_fullname`, common click IDs, …) instead of the entire
  query string and fragment, so functional parameters like `?context=3` and
  URL fragments survive. `history.replaceState` now preserves the page's own
  history state.

### Added

- Extension icons (16/32/48/128 px) and a reproducible generator script.
- Unit tests (vitest) for the URL cleaning logic, the DNR rule, and the
  manifest.
- CI via GitHub Actions: typecheck → lint → test → build, with the built
  extension uploaded as an artifact.
- ESLint (typescript-eslint, type-aware) + Prettier in Google TypeScript
  style, `.editorconfig`, `CHANGELOG.md`, MIT `LICENSE`.

## [1.0]

### Added

- Dynamic DNR rule unwrapping `click.redditmail.com/CL0/…` links, registered
  from a background service worker on install.
- Content script stripping the whole query string and fragment on
  `www.reddit.com`.
