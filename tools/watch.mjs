#!/usr/bin/env node
// Live tail of logs/events.jsonl, one line per event.  node tools/watch.mjs [run-filter] [--all]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'logs', 'events.jsonl');
const args = process.argv.slice(2);
const filter = args.find((a) => !a.startsWith('--'));
const showAssets = args.includes('--all');
const C = { dim: '\x1b[2m', r: '\x1b[0m', y: '\x1b[33m', g: '\x1b[32m', c: '\x1b[36m', m: '\x1b[35m', red: '\x1b[31m', b: '\x1b[1m' };
const color = { page: C.b, ad: C.y, beacon: C.c, order: C.g, 'cart-add': C.g, trap: C.red, robots: C.m, llms: C.m, sitemap: C.m };

function line(e) {
  if (filter && e.run !== filter) return;
  const kind = e.type === 'beacon' ? 'beacon' : e.type === 'rdns' ? 'rdns' : e.kind;
  if (!showAssets && ['css', 'js', 'probe-img', 'probe-css', 'favicon', 'vcode'].includes(kind)) return;
  const time = e.ts.slice(11, 19);
  let what;
  if (e.type === 'beacon') {
    const d = e.data || {};
    what = d.kind === 'load'
      ? `JS ran · webdriver=${d.webdriver} vp=${d.viewport?.w}x${d.viewport?.h} tz=${d.tz} gl=${d.webgl?.renderer || d.webgl}`
      : d.kind === 'activity' ? `activity mouse=${d.act?.mousemove} clicks=${d.act?.clicks} keys=${d.act?.keys} scroll=${d.act?.scrollMax}% untrusted=${d.act?.untrusted}` : d.kind;
  } else if (e.type === 'rdns') what = `${e.ip} → ${e.name}`;
  else what = `${e.method} ${e.path}${e.ad ? ` [${e.ad.family}/${e.ad.slot}/${e.ad.ev}]` : ''}${e.order ? ` ORDER ${e.order.number} promo=${e.order.promo || '-'}` : ''}`;
  const who = e.cls ? `${e.cls.label} (${e.cls.kind})` : '';
  console.log(`${C.dim}${time}${C.r} ${C.c}${e.run}${C.r} ${color[kind] || ''}${kind.padEnd(14)}${C.r} ${what}  ${C.dim}${who} · ${e.ip || ''} ${e.country || ''}${C.r}`);
  if (e.kind === 'page' || e.type === 'beacon' && e.data?.kind === 'load') console.log(`${C.dim}           UA: ${e.ua}${C.r}`);
}

let pos = 0, buf = '';
function poll() {
  if (!fs.existsSync(FILE)) return;
  const size = fs.statSync(FILE).size;
  if (size < pos) pos = 0;
  if (size === pos) return;
  const fd = fs.openSync(FILE, 'r');
  const chunk = Buffer.alloc(size - pos);
  fs.readSync(fd, chunk, 0, chunk.length, pos);
  fs.closeSync(fd);
  pos = size;
  buf += chunk.toString('utf8');
  const lines = buf.split('\n');
  buf = lines.pop();
  for (const l of lines) { try { line(JSON.parse(l)); } catch {} }
}
if (!args.includes('--history') && fs.existsSync(FILE)) pos = fs.statSync(FILE).size;
poll();
setInterval(poll, 500);
