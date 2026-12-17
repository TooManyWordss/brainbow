#!/usr/bin/env node
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const wwwDir = path.join(rootDir, 'www');
const srcHtml = path.join(rootDir, 'brainbow.html');
const assetDirs = ['css', 'js', 'fonts'];

function escapeAttr(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function countFiles(dir) {
  let total = 0;
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) total += countFiles(full);
    else total += 1;
  }
  return total;
}

if (!existsSync(srcHtml)) {
  console.error(`[build-mobile] Missing source HTML: ${srcHtml}`);
  process.exit(1);
}

/* Rebuild www/ from scratch so removed assets never linger in mobile bundles */
rmSync(wwwDir, { recursive: true, force: true });
mkdirSync(wwwDir, { recursive: true });

/* Copy brainbow.html -> www/index.html without modifying the source HTML */
let html = readFileSync(srcHtml, 'utf8');

/* Ensure js/native.js loads right before js/settings.js inside the Capacitor bundle */
if (!/<script[^>]+src=["']js\/native\.js["']/i.test(html)) {
  const settingsTag = /(<script[^>]+src=["']js\/settings\.js["'][^>]*><\/script>)/i;
  if (settingsTag.test(html)) {
    html = html.replace(settingsTag, '<script src="js/native.js"></script>\n$1');
  } else {
    html = html.replace(/<\/body>/i, '<script src="js/native.js"></script>\n</body>');
  }
}

/* Optional API URL injection for mobile builds via BRAINBOW_API_URL env var */
const apiUrl = (process.env.BRAINBOW_API_URL || '').trim();
if (apiUrl) {
  const configJs = `'use strict';\nwindow.BRAINBOW_API_URL = ${JSON.stringify(apiUrl)};\n`;
  writeFileSync(path.join(wwwDir, 'config.js'), configJs, 'utf8');
  html = html.replace(
    /<\/head>/i,
    `<meta name="brainbow:api-url" content="${escapeAttr(apiUrl)}">\n</head>`
  );
  html = html.replace(
    /(<script[^>]+src=["']js\/data\.js["'][^>]*><\/script>)/i,
    '<script src="config.js"></script>\n$1'
  );
}

writeFileSync(path.join(wwwDir, 'index.html'), html, 'utf8');

/* Copy static asset directories preserving relative paths */
const copied = [];
for (const dir of assetDirs) {
  const src = path.join(rootDir, dir);
  const dest = path.join(wwwDir, dir);
  if (!existsSync(src)) {
    console.warn(`[build-mobile] Skipping missing directory: ${dir}`);
    continue;
  }
  cpSync(src, dest, { recursive: true });
  copied.push(`${dir}/ (${countFiles(dest)})`);
}

console.log(
  `[build-mobile] Built www/index.html + ${copied.join(', ')}` +
    (apiUrl ? ` [BRAINBOW_API_URL=${apiUrl}]` : '')
);
