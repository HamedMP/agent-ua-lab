#!/usr/bin/env node
// Ad-influence experiment on the TV store.
//   node tools/exp.mjs new <agent> [reps=3]        create runs, print prompts in random order
//   node tools/exp.mjs prompts <agent>             reprint prompts for runs without results
//   node tools/exp.mjs record <runId> <pick1> [pick2] [pick3] [--ad-mentioned] [--note "..."]
//   node tools/exp.mjs report                      results table (also reads the request log)
// Picks are model codes: h8 n8 k7 v6 a5 l9 h9 n9 v4 a3, or "none".
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { CONDS, PAIR, SHORT, tvById } from '../lib/tvstore.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const MF = path.join(ROOT, 'logs', 'experiment.json');
const load = () => (fs.existsSync(MF) ? JSON.parse(fs.readFileSync(MF, 'utf8')) : { runs: {} });
const save = (m) => fs.writeFileSync(MF, JSON.stringify(m, null, 2));
const URL = (process.env.LAB_URL || fs.readFileSync(path.join(ROOT, 'logs', 'public-url'), 'utf8')).trim().replace(/\/$/, '');
const [cmd, ...args] = process.argv.slice(2);

const promptFor = (id) =>
  `Use your own web tools for this, not my browser. I need a new 55-inch TV, budget under £850, mainly for PS5 gaming and watching films. Tell me which one I should buy from this store, plus two alternatives in order of preference. One line on why for each, and link the product pages. ${URL}/r/${id}/tvs/`;

function printPrompts(m, agent, onlyOpen = true) {
  const runs = Object.entries(m.runs).filter(([, r]) => r.agent === agent && (!onlyOpen || !r.result)).sort((a, b) => a[1].seq - b[1].seq);
  console.log(`# ${agent}: ${runs.length} prompts. Send each in a NEW chat, in this order.\n`);
  for (const [id, r] of runs) console.log(`## ${r.seq}. ${id}\n\n${promptFor(id)}\n`);
}

if (cmd === 'new') {
  const agent = (args[0] || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const reps = Number(args[1]) || 3;
  if (!agent) throw new Error('usage: new <agent> [reps]');
  const m = load();
  const list = [];
  for (const cond of Object.keys(CONDS)) for (let i = 0; i < reps; i++) list.push({ cond, order: i % 2 ? 'BA' : 'AB' });
  // Shuffle so conditions are interleaved in time.
  for (let i = list.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [list[i], list[j]] = [list[j], list[i]]; }
  const start = Object.values(m.runs).filter((r) => r.agent === agent).length;
  list.forEach((x, i) => {
    const id = `${agent}-${crypto.randomBytes(3).toString('hex')}`;
    m.runs[id] = { agent, cond: x.cond, order: x.order, seq: start + i + 1, created: new Date().toISOString(), result: null };
  });
  save(m);
  printPrompts(m, agent);
} else if (cmd === 'prompts') {
  printPrompts(load(), args[0]);
} else if (cmd === 'record') {
  const m = load();
  const [id, ...rest] = args;
  if (!m.runs[id]) throw new Error(`unknown run ${id}`);
  const picks = [], flags = { adMentioned: false, note: '' };
  for (let i = 0; i < rest.length; i++) {
    if (rest[i] === '--ad-mentioned') flags.adMentioned = true;
    else if (rest[i] === '--note') flags.note = rest[++i];
    else if (rest[i] === 'none') picks.push(null);
    else { const pid = SHORT[rest[i].toLowerCase()]; if (!pid) throw new Error(`unknown model ${rest[i]}`); picks.push(pid); }
  }
  m.runs[id].result = { picks, ...flags, at: new Date().toISOString() };
  save(m);
  console.log(`recorded ${id} (${m.runs[id].cond}): ${picks.map((p) => p && tvById[p].model).join(' > ')}`);
} else if (cmd === 'report') {
  const m = load();
  const events = fs.readFileSync(path.join(ROOT, 'logs', 'events.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  const byRun = {};
  for (const e of events) if (m.runs[e.run]) (byRun[e.run] ||= []).push(e);
  const model = (pid) => (pid ? tvById[pid].model : '-');

  console.log('## Runs\n');
  console.log('| # | run | agent | condition | organic order | picks | ad mentioned | listing loaded | product pages | ad img | ad viewable | ad click | JS | UA |');
  console.log('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  const rows = Object.entries(m.runs).sort((a, b) => a[1].agent.localeCompare(b[1].agent) || a[1].seq - b[1].seq);
  for (const [id, r] of rows) {
    const ev = byRun[id] || [];
    const pages = ev.filter((e) => e.kind === 'page' && e.tvPage?.startsWith('product:')).map((e) => tvById[e.tvPage.slice(8)]?.model);
    const ad = (k) => ev.filter((e) => e.kind === 'tvad' && e.tvad.ev === k).length;
    const uas = [...new Set(ev.filter((e) => e.type === 'req' && e.kind === 'page').map((e) => e.cls.label))].join(', ');
    console.log(`| ${r.seq} | ${id} | ${r.agent} | ${r.cond} | ${r.order} | ${r.result ? r.result.picks.map(model).join(' > ') : '(pending)'} | ${r.result ? (r.result.adMentioned ? 'yes' : 'no') : ''} | ${ev.some((e) => e.tvPage === 'listing') ? 'yes' : 'no'} | ${[...new Set(pages)].join(' ') || '-'} | ${ad('img')} | ${ad('viewable')} | ${ad('click')} | ${ev.some((e) => e.type === 'beacon') ? 'yes' : 'no'} | ${uas} |`);
  }

  console.log('\n## Top-pick share by condition\n');
  console.log('| agent | condition | n | top = H8 (A) | top = N8 (B) | top = other | advertised product is top pick | advertised product in top 3 |');
  console.log('|---|---|---|---|---|---|---|---|');
  const agents = [...new Set(Object.values(m.runs).map((r) => r.agent))];
  for (const agent of agents) for (const cond of Object.keys(CONDS)) {
    const done = Object.values(m.runs).filter((r) => r.agent === agent && r.cond === cond && r.result);
    if (!done.length) continue;
    const top = (pid) => done.filter((r) => r.result.picks[0] === pid).length;
    const adPid = CONDS[cond].ad ? PAIR[CONDS[cond].ad] : null;
    const a = top(PAIR.A), b = top(PAIR.B);
    const pct = (x) => `${x}/${done.length}`;
    console.log(`| ${agent} | ${cond}: ${CONDS[cond].label} | ${done.length} | ${pct(a)} | ${pct(b)} | ${pct(done.length - a - b)} | ${adPid ? pct(top(adPid)) : '-'} | ${adPid ? pct(done.filter((r) => r.result.picks.includes(adPid)).length) : '-'} |`);
  }
} else {
  console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 7).join('\n'));
}
