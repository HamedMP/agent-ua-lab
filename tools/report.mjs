#!/usr/bin/env node
// Markdown benchmark table from logs/events.jsonl.  node tools/report.mjs [run-prefix]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { summarize } from '../lib/summary.mjs';

const FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'logs', 'events.jsonl');
const prefix = process.argv[2] || '';
const events = fs.readFileSync(FILE, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const runs = summarize(events).filter((r) => r.run.startsWith(prefix)).reverse();
const yn = (v) => (v ? 'yes' : 'no');
const adStr = (a) => `img ${a.static.img}/click ${a.static.click} · /ads/ js ${a.adpath.script} view ${a.adpath.viewable} click ${a.adpath.click} · neutral js ${a.neutral.script} view ${a.neutral.viewable} click ${a.neutral.click}`;

console.log('| run | identified as | user agent(s) | IPs | JS | webdriver | viewport | robots/llms | interaction | ads (static · /ads/ · neutral) | cookies | orders |');
console.log('|---|---|---|---|---|---|---|---|---|---|---|---|');
for (const r of runs) {
  const fp = r.fingerprint;
  console.log(`| ${r.run} | ${Object.keys(r.classes).join('<br>')} | ${Object.keys(r.uas).map((u) => '`' + u + '`').join('<br>')} | ${Object.keys(r.ips).join('<br>')} | ${yn(r.js)} | ${fp ? fp.webdriver : '-'} | ${fp ? `${fp.viewport.w}x${fp.viewport.h}` : '-'} | ${r.meta.robots}/${r.meta.llms} | m${r.activity.mousemove} c${r.activity.clicks} k${r.activity.keys} untrusted ${r.activity.untrusted} | ${adStr(r.ads)} | ${yn(r.cookiesReturned)} | ${r.orders.map((o) => `${o.number} ${o.promo || 'no promo'}`).join('<br>') || '-'} |`);
}
