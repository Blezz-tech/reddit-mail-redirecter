import {describe, expect, it} from 'vitest';

import rules from '../src/rules.json';

/**
 * declarativeNetRequest evaluates `regexFilter` with RE2, expands
 * `regexSubstitution` templates like `\1`, and applies the single
 * highest-priority matching rule per request (redirects then re-enter
 * evaluation). JavaScript regex semantics are a close enough approximation
 * for these patterns once `\N` is mapped to `$N`.
 */
type StaticRule = (typeof rules)[number];

interface CompiledRule {
  rule: StaticRule;
  matches: (url: string) => boolean;
  apply: (url: string) => string | null;
}

const MAX_HOPS = 5; // Chrome's per-request redirect cap.

function compile(rule: StaticRule): CompiledRule {
  const regex = new RegExp(rule.condition.regexFilter);
  const redirect = rule.action.redirect;
  const substitution =
    redirect === undefined
      ? null
      : redirect.regexSubstitution.replace(/\\(\d)/g, '$$$1');
  return {
    rule,
    matches: (url: string): boolean => regex.test(url),
    apply: (url: string): string | null =>
      substitution === null ? null : url.replace(regex, substitution),
  };
}

const compiled = rules.map(compile);
const [unwrapRule, allowRule, normalizeRule] = compiled;

/** Simulates Chrome's DNR evaluation loop for a main_frame request. */
function evaluate(startUrl: string): string {
  let url = startUrl;
  for (let hop = 0; hop < MAX_HOPS; hop += 1) {
    const matching = compiled
      .filter(entry => entry.matches(url))
      .sort((a, b) => b.rule.priority - a.rule.priority);
    const winner = matching[0];
    if (winner === undefined) {
      return url;
    }
    if (winner.rule.action.type === 'allow') {
      return url;
    }
    const redirected = winner.apply(url);
    if (redirected === null || redirected === url) {
      throw new Error(`rule ${winner.rule.id} produced no progress`);
    }
    url = redirected;
  }
  throw new Error('redirect loop: exceeded the hop cap');
}

describe('rules.json', () => {
  it('declares the three static rules', () => {
    expect(rules).toHaveLength(3);
    expect(rules.map(rule => rule.id)).toEqual([1, 2, 3]);
  });

  it('keeps every rule on top-level navigations only', () => {
    for (const rule of rules) {
      expect(rule.condition.resourceTypes).toEqual(['main_frame']);
    }
  });

  it('unwraps a Reddit email tracking link (rule 1)', () => {
    expect(
      unwrapRule.matches(
        'https://click.redditmail.com/CL0/https://www.reddit.com/r/x/?a=1',
      ),
    ).toBe(true);
    expect(
      unwrapRule.apply(
        'https://click.redditmail.com/CL0/https://www.reddit.com/r/x/?a=1',
      ),
    ).toBe('https://www.reddit.com/r/x/?a=1');
  });

  it('refuses to unwrap non-http(s) destinations (rule 1)', () => {
    expect(
      unwrapRule.matches(
        'https://click.redditmail.com/CL0/javascript:alert(1)',
      ),
    ).toBe(false);
    expect(
      unwrapRule.matches('https://evil.example/CL0/https://www.reddit.com/'),
    ).toBe(false);
  });

  it('lets already-normalized URLs through without a redirect (rule 2)', () => {
    expect(allowRule.matches('https://www.reddit.com/r/x?tl=ru')).toBe(true);
    expect(allowRule.matches('https://www.reddit.com/r/x?tl=en')).toBe(false);
    expect(allowRule.matches('https://www.reddit.com/r/x?tl=ru&x=1')).toBe(
      false,
    );
    expect(allowRule.matches('https://www.reddit.com/r/x')).toBe(false);
    expect(allowRule.rule.priority).toBeGreaterThan(
      normalizeRule.rule.priority,
    );
  });

  it('rewrites any other reddit.com query to ?tl=ru (rule 3)', () => {
    expect(
      normalizeRule.apply('https://www.reddit.com/r/x/?utm_source=1&rdt=2'),
    ).toBe('https://www.reddit.com/r/x/?tl=ru');
    expect(normalizeRule.apply('https://www.reddit.com/')).toBe(
      'https://www.reddit.com/?tl=ru',
    );
    expect(
      normalizeRule.matches(
        'https://click.redditmail.com/CL0/https://www.reddit.com/',
      ),
    ).toBe(false);
  });

  it('settles in at most two hops and never loops', () => {
    expect(
      evaluate(
        'https://click.redditmail.com/CL0/https://www.reddit.com/r/AskReddit/comments/1abc/title/?rd_n=1&utm_source=reddit',
      ),
    ).toBe('https://www.reddit.com/r/AskReddit/comments/1abc/title/?tl=ru');
    expect(evaluate('https://www.reddit.com/r/pics/?sort=top')).toBe(
      'https://www.reddit.com/r/pics/?tl=ru',
    );
    expect(evaluate('https://www.reddit.com/r/pics/')).toBe(
      'https://www.reddit.com/r/pics/?tl=ru',
    );
    expect(evaluate('https://www.reddit.com/r/pics/?tl=ru')).toBe(
      'https://www.reddit.com/r/pics/?tl=ru',
    );
    expect(evaluate('https://www.reddit.com/')).toBe(
      'https://www.reddit.com/?tl=ru',
    );
    expect(evaluate('https://www.reddit.com/?tl=ru')).toBe(
      'https://www.reddit.com/?tl=ru',
    );
  });

  it('leaves non-reddit navigations untouched', () => {
    expect(evaluate('https://example.com/?utm_source=1')).toBe(
      'https://example.com/?utm_source=1',
    );
  });
});
