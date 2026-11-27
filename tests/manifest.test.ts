import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

import {describe, expect, it} from 'vitest';

import manifest from '../src/manifest.json';

const srcDir = fileURLToPath(new URL('../src/', import.meta.url));

describe('manifest.json', () => {
  it('is Manifest V3 with valid metadata', () => {
    expect(manifest.manifest_version).toBe(3);
    expect(manifest.name).toBeTruthy();
    expect(manifest.version).toMatch(/^\d+(\.\d+){0,3}$/);
    // Chrome Web Store description limit.
    expect(manifest.description.length).toBeLessThanOrEqual(132);
  });

  it('requests least-privilege permissions', () => {
    expect(manifest.permissions).toEqual(['declarativeNetRequest']);
    // Both hosts are redirected by the static ruleset, and redirect
    // actions require host access to the request URL.
    expect(manifest.host_permissions).toEqual([
      'https://click.redditmail.com/*',
      'https://www.reddit.com/*',
    ]);
  });

  it('ships the DNR ruleset as an enabled static manifest resource', () => {
    const resources = manifest.declarative_net_request.rule_resources;
    expect(resources).toHaveLength(1);
    expect(resources[0].enabled).toBe(true);
    expect(existsSync(srcDir + resources[0].path)).toBe(true);
  });

  it('declares only the reddit.com content script built by esbuild', () => {
    const script = manifest.content_scripts[0];
    expect(script.matches).toEqual(['https://www.reddit.com/*']);
    expect(script.js).toEqual(['content.js']);
    expect(script.run_at).toBe('document_start');
  });

  it('has no background script: static rules need no service worker', () => {
    expect(manifest).not.toHaveProperty('background');
  });

  it('references icon files that exist', () => {
    for (const iconPath of Object.values(manifest.icons)) {
      expect(existsSync(srcDir + iconPath)).toBe(true);
    }
  });
});
