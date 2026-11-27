#!/usr/bin/env node
/**
 * Builds the unpacked extension into `dist/`.
 *
 * - Bundles `src/content/index.ts` into a single IIFE (`dist/content.js`);
 *   MV3 content scripts cannot be ES modules, so bundling is required.
 * - Copies static assets (manifest, DNR ruleset, icons) verbatim.
 *
 * Usage:
 *   node scripts/build.mjs            # production build (minified)
 *   node scripts/build.mjs --watch    # dev build, rebuilds on change
 */
import {cp, mkdir, rm} from 'node:fs/promises';
import path from 'node:path';

import * as esbuild from 'esbuild';

const ROOT = path.resolve(import.meta.dirname, '..');
const DIST = path.join(ROOT, 'dist');
const WATCH = process.argv.includes('--watch');

async function copyStaticFiles() {
  await cp(
    path.join(ROOT, 'src/manifest.json'),
    path.join(DIST, 'manifest.json'),
  );
  await cp(path.join(ROOT, 'src/rules.json'), path.join(DIST, 'rules.json'));
  await cp(path.join(ROOT, 'src/icons'), path.join(DIST, 'icons'), {
    recursive: true,
  });
}

/** @type {import('esbuild').BuildOptions} */
const options = {
  entryPoints: [path.join(ROOT, 'src/content/index.ts')],
  outfile: path.join(DIST, 'content.js'),
  bundle: true,
  format: 'iife',
  target: 'chrome88', // matches minimum_chrome_version in the manifest
  legalComments: 'none',
  logLevel: 'info',
};

await rm(DIST, {recursive: true, force: true});
await mkdir(DIST, {recursive: true});

if (WATCH) {
  options.minify = false;
  options.sourcemap = 'inline';
  const ctx = await esbuild.context(options);
  await ctx.watch();
  // Static files are copied once; re-run a full build after changing them.
  await copyStaticFiles();
  console.log('[watch] rebuilding dist/content.js on source changes…');
} else {
  options.minify = true;
  await esbuild.build(options);
  await copyStaticFiles();
  console.log('[build] dist/ is ready — load it via chrome://extensions');
}
