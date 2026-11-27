import {describe, expect, it} from 'vitest';

import {NORMALIZED_QUERY, normalizeQuery} from '../src/content/clean-url';

describe('normalizeQuery', () => {
  it('returns null when the URL is already normalized', () => {
    expect(normalizeQuery('https://www.reddit.com/r/pics/?tl=ru')).toBeNull();
    expect(
      normalizeQuery('https://www.reddit.com/r/pics/?tl=ru#t1_abc'),
    ).toBeNull();
  });

  it('strips every query parameter and adds tl=ru', () => {
    expect(
      normalizeQuery(
        'https://www.reddit.com/r/AskReddit/comments/1g2h3i/top_post/' +
          '?rd_n=1357&rdt=2468&utm_medium=email&context=3&q=hello%20world',
      ),
    ).toBe(
      'https://www.reddit.com/r/AskReddit/comments/1g2h3i/top_post/?tl=ru',
    );
  });

  it('adds tl=ru when there is no query at all', () => {
    expect(normalizeQuery('https://www.reddit.com/r/pics/')).toBe(
      'https://www.reddit.com/r/pics/?tl=ru',
    );
    expect(normalizeQuery('https://www.reddit.com/')).toBe(
      'https://www.reddit.com/?tl=ru',
    );
  });

  it('replaces a partial or wrong-language tl parameter', () => {
    expect(normalizeQuery('https://www.reddit.com/?tl=en')).toBe(
      'https://www.reddit.com/?tl=ru',
    );
    expect(normalizeQuery('https://www.reddit.com/?tl=ru&rdt=1')).toBe(
      'https://www.reddit.com/?tl=ru',
    );
  });

  it('preserves the fragment and the exact path', () => {
    expect(
      normalizeQuery(
        'https://www.reddit.com/r/x/comments/1/t/?utm_source=a#t1_abc',
      ),
    ).toBe('https://www.reddit.com/r/x/comments/1/t/?tl=ru#t1_abc');
  });

  it('removes a dangling "?"', () => {
    expect(normalizeQuery('https://www.reddit.com/r/pics/?')).toBe(
      'https://www.reddit.com/r/pics/?tl=ru',
    );
  });

  it('ignores non-https and unparseable input', () => {
    expect(normalizeQuery('http://www.reddit.com/?utm_source=x')).toBeNull();
    expect(normalizeQuery('not a url')).toBeNull();
    expect(normalizeQuery('')).toBeNull();
  });

  it('exports the normalized query used by the DNR ruleset', () => {
    expect(NORMALIZED_QUERY).toBe('tl=ru');
  });
});
