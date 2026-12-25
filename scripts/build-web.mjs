#!/usr/bin/env node
/* Builds public/: the only folder Vercel puts on the internet (vercel.json: buildCommand + outputDirectory).
   Everything else in the repository (backend, tests, notes, scripts) stays off the website. To publish a new
   top-level file or folder, add it to WEB_FILES. scripts/dev.mjs serves the same list. */
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const WEB_FILES = ['brainbow.html', 'css', 'js', 'fonts'];

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = path.join(root, 'public');
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  for (const f of WEB_FILES) {
    const src = path.join(root, f);
    if (!existsSync(src)) { console.error(`[build-web] missing ${f}`); process.exit(1); }
    cpSync(src, path.join(out, f), { recursive: true });
  }
  console.log(`[build-web] public/ = ${WEB_FILES.join(', ')}`);
}
