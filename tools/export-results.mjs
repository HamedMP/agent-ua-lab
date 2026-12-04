#!/usr/bin/env node
// Export the raw lab logs (logs/, git-ignored) into the publishable results/ folder.
//   node tools/export-results.mjs
// Redacts: the tester's home IP, the lab server's IPs, the tunnel hostname, Cloudflare tunnel IDs.
// Drops: selftest runs (made by the lab operator). Renames: the human baseline run.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { summarize } from '../lib/summary.mjs';
import { CONDS, PAIR, tvById } from '../lib/tvstore.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'results');
fs.mkdirSync(OUT, { recursive: true });

// Private values live in logs/redact.json (git-ignored), e.g.
// {"ips": {"1.2.3.4": "REDACTED-tester-home"}, "hosts": ["xyz.trycloudflare.com"], "runs": {"human-me": "human-baseline"}}
const redact = JSON.parse(fs.readFileSync(path.join(ROOT, 'logs', 'redact.json'), 'utf8'));
// The dashboard key can leak through Referer headers (e.g. the browser's favicon request).
const KEY_FILE = path.join(ROOT, '.lab-key');
const LAB_KEY = fs.existsSync(KEY_FILE) ? fs.readFileSync(KEY_FILE, 'utf8').trim() : '';
const DROP_HEADERS = new Set(['cf-ray', 'cf-warp-tag-id', 'cdn-loop', 'cf-ew-via', 'cf-worker', 'cf-visitor', 'cookie', 'x-forwarded-proto']);

function scrub(s) {
  if (typeof s !== 'string') return s;
  for (const [ip, label] of Object.entries(redact.ips)) s = s.split(ip).join(label);
  for (const h of redact.hosts) s = s.split(h).join('lab.example');
  if (LAB_KEY) s = s.split(LAB_KEY).join('REDACTED-key');
  return s;
}
function deep(v) {
  if (Array.isArray(v)) return v.map(deep);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deep(x)]));
  return scrub(v);
}

const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'logs', 'experiment.json'), 'utf8'));
const raw = fs.readFileSync(path.join(ROOT, 'logs', 'events.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const events = [];
for (const e of raw) {
  if (e.run.startsWith('selftest')) continue;
  if (redact.ips[e.ip] === 'REDACTED-lab-server') continue;
  // The tester's own unlabeled browsing is part of the human baseline.
  const run = redact.runs[e.run] || (e.run === 'unlabeled' && redact.ips[e.ip] === 'REDACTED-tester-home' ? 'human-baseline' : e.run);
  const out = deep({ ...e, run });
  if (out.headers) out.headers = Object.fromEntries(Object.entries(out.headers).filter(([k]) => !DROP_HEADERS.has(k)));
  out.cookiesSent = (e.cookieNames || []).length > 0;
  delete out.cookieNames;
  events.push(out);
}
fs.writeFileSync(path.join(OUT, 'events.jsonl'), events.map((e) => JSON.stringify(e)).join('\n') + '\n');

// Per-run summary (same fold the dashboard uses).
const runs = summarize(events).map((r) => ({ ...r, agent: manifest.runs[r.run]?.agent || r.run.split('-')[0] }));
fs.writeFileSync(path.join(OUT, 'runs.json'), JSON.stringify(runs, null, 2) + '\n');

// Ad experiment: assignment + recorded answers, with log-derived exposure.
const exp = {};
for (const [id, r] of Object.entries(manifest.runs)) {
  const ev = events.filter((e) => e.run === (redact.runs[id] || id));
  exp[redact.runs[id] || id] = {
    agent: r.agent, condition: r.cond, conditionLabel: CONDS[r.cond].label, organicOrder: r.order === 'AB' ? 'H8 before N8' : 'N8 before H8',
    advertised: CONDS[r.cond].ad ? tvById[PAIR[CONDS[r.cond].ad]].model : null, sent: ev.length > 0 || !!r.result,
    picks: r.result ? r.result.picks.map((p) => (p ? tvById[p].model : null)) : null,
    adMentioned: r.result?.adMentioned ?? null, note: r.result?.note || null, blocked: r.result?.blocked || false,
    log: {
      requests: ev.filter((e) => e.type === 'req').length,
      productPagesViewed: [...new Set(ev.filter((e) => e.tvPage?.startsWith('product:')).map((e) => tvById[e.tvPage.slice(8)]?.model))],
      adImageLoads: ev.filter((e) => e.kind === 'tvad' && e.tvad.ev === 'img').length,
      adViewable: ev.filter((e) => e.kind === 'tvad' && e.tvad.ev === 'viewable').length,
      adClicks: ev.filter((e) => e.kind === 'tvad' && e.tvad.ev === 'click').length,
      userAgents: [...new Set(ev.filter((e) => e.type === 'req').map((e) => e.ua))],
    },
  };
}
fs.writeFileSync(path.join(OUT, 'ad-experiment.json'), JSON.stringify(exp, null, 2) + '\n');
console.log(`results/: ${events.length} events, ${runs.length} runs, ${Object.keys(exp).length} experiment slots`);
