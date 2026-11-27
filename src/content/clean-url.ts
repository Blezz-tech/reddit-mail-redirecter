/**
 * Query normalization for Reddit URLs.
 *
 * Reddit pages should carry exactly one query parameter — `tl=ru` — so
 * every other parameter (tracking or not) is dropped. Pure logic with no
 * DOM dependencies so it can be unit-tested in plain Node; the
 * content-script entry point (`index.ts`) is a thin wrapper around it.
 */

/** The only query the extension leaves on reddit.com URLs. */
export const NORMALIZED_QUERY = 'tl=ru';

/**
 * Rewrites an absolute https URL so its query is exactly
 * `NORMALIZED_QUERY`. The path and the fragment are preserved.
 *
 * @param href Absolute URL, typically `location.href`.
 * @returns The normalized URL, or `null` when the URL is already
 *     normalized, is not https, or cannot be parsed.
 */
export function normalizeQuery(href: string): string | null {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:') {
    return null;
  }
  if (url.search === `?${NORMALIZED_QUERY}`) {
    return null; // Already normalized: leave the exact bytes untouched.
  }
  url.search = NORMALIZED_QUERY;
  return url.toString();
}
