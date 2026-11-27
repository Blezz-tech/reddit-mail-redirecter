import {normalizeQuery} from './clean-url';

/**
 * Content-script entry point for https://www.reddit.com (`document_start`).
 *
 * Ensures the address bar shows the normalized query (`?tl=ru`) even for
 * navigations the static DNR rules never see (in-app SPA pushes), using
 * `history.replaceState` so no extra navigation occurs. The page's own
 * history state is passed through untouched.
 */
function main(): void {
  const normalized = normalizeQuery(location.href);
  if (normalized !== null) {
    history.replaceState(history.state, '', normalized);
  }
}

main();
