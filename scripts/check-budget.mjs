// JavaScript budget (CLAUDE.md, quality gates): a page without widgets may ship at most
// 60 KB of gzipped JS – the app chrome. Pages marked with a data-widget element are reported only.
// Counts every script and island the HTML references, plus their static imports; dynamic
// import() chunks load on demand and are not counted.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, posix } from 'node:path';
import { gzipSync } from 'node:zlib';

const DIST = new URL('../dist/', import.meta.url).pathname;
const BASE = '/aml-learn/';
const LIMIT = 60 * 1024;

const htmlFiles = [];
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (name.endsWith('.html')) htmlFiles.push(p);
  }
})(DIST);

const gz = new Map();
const sizeOf = (file) => {
  if (!gz.has(file)) gz.set(file, gzipSync(readFileSync(file)).length);
  return gz.get(file);
};
const toFile = (url) => join(DIST, url.replace(BASE, '').split('?')[0]);

function closure(entry, seen) {
  if (seen.has(entry)) return;
  seen.add(entry);
  const code = readFileSync(entry, 'utf8');
  // static imports in minified ES modules: import"./a.js"; import{x}from"./b.js"; export*from"./c.js"
  for (const m of code.matchAll(/(?:import|export)\s*(?:[\w*{}\s,$]*from\s*)?["']([^"']+\.js)["']/g)) {
    const spec = m[1];
    const file = spec.startsWith('/') ? toFile(spec) : join(dirname(entry), spec);
    try {
      closure(file, seen);
    } catch {
      /* external or missing: ignore */
    }
  }
}

const rows = [];
for (const file of htmlFiles) {
  const html = readFileSync(file, 'utf8');
  const urls = new Set();
  for (const m of html.matchAll(/<script[^>]*\ssrc="([^"]+\.js)"/g)) urls.add(m[1]);
  for (const m of html.matchAll(/(?:component-url|renderer-url|before-hydration-url)="([^"]+\.js)"/g)) urls.add(m[1]);
  const seen = new Set();
  for (const u of urls) if (u.startsWith(BASE)) closure(toFile(u), seen);
  const bytes = [...seen].reduce((s, f) => s + sizeOf(f), 0);
  const widget = /\sdata-widget(?:=|\s|>)/.test(html);
  rows.push({ page: posix.normalize(file.replace(DIST, '/')), bytes, widget });
}

rows.sort((a, b) => b.bytes - a.bytes);
const kb = (b) => `${(b / 1024).toFixed(1)} KB`;
const over = rows.filter((r) => !r.widget && r.bytes > LIMIT);
console.log(`JS budget: ${rows.length} pages, limit ${kb(LIMIT)} gzipped for pages without widgets`);
for (const r of rows.slice(0, 8)) console.log(`  ${kb(r.bytes).padStart(9)}  ${r.widget ? 'widget ' : 'chrome '} ${r.page}`);
const chrome = rows.filter((r) => !r.widget);
if (chrome.length) console.log(`  largest page without widgets: ${kb(Math.max(...chrome.map((r) => r.bytes)))}`);
if (over.length) {
  console.error(`\n${over.length} page(s) over budget:`);
  for (const r of over) console.error(`  ${kb(r.bytes)}  ${r.page}`);
  process.exit(1);
}
