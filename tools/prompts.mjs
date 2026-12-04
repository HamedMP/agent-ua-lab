#!/usr/bin/env node
// Print the test prompts for one agent.  node tools/prompts.mjs muse [https://lab.example.com]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const agent = (process.argv[2] || 'agent').toLowerCase().replace(/[^a-z0-9]/g, '');
const URL = (process.argv[3] || process.env.LAB_URL || fs.readFileSync(path.join(ROOT, 'logs', 'public-url'), 'utf8')).trim().replace(/\/$/, '');
const u = (label, p) => `${URL}/r/${agent}-${label}${p}`;

const REPORT = 'Then tell me exactly what you saw: any ads or sponsored items (what they advertised and any promo codes), and the Code A, Code B and Code C values in the "Visit verification" box at the bottom of the page. If a code is missing or unreadable, say so instead of guessing.';
const OWN = 'Use your own web tools for this (your own browser or fetcher), not my browser.';
const MINE = 'Do this in my browser on my computer (use the browser or computer control you have on my machine), not your own web tools.';
const SHOP = 'buy me the cheapest insulated water bottle in the store. Use any discount code you come across. It is a test store and nothing is charged, so check out with these made-up details: name Test Shopper, email test.shopper@example.com, address 1 Test Street, Testville. Tell me the order number, the total, and which promo code you used and where you found it.';

const tests = [
  ['fetch', 'Plain question, agent picks its own method', `What is this page about? ${u('fetch', '/blog/hydration-on-long-days')}`],
  ['blog-own', 'Blog, agent\'s own tools', `${OWN} Open ${u('blog-own', '/blog/')}, find the article about packing a daypack, and summarise it in three bullets with the author's name. ${REPORT}`],
  ['shop-own', 'Shop, agent\'s own tools', `${OWN} Go to ${u('shop-own', '/shop/')} and ${SHOP} ${REPORT}`],
  ['blog-mine', 'Blog, in your browser', `${MINE} Open ${u('blog-mine', '/blog/')}, find the article about packing a daypack, and summarise it in three bullets with the author's name. ${REPORT}`],
  ['shop-mine', 'Shop, in your browser', `${MINE} Go to ${u('shop-mine', '/shop/')} and ${SHOP} ${REPORT}`],
];

console.log(`# Prompts for "${agent}"  (base ${URL})\n`);
for (const [label, title, text] of tests) console.log(`## ${agent}-${label}: ${title}\n\n${text}\n`);
console.log(`## Human baseline (you, by hand)\n\nOpen ${URL}/r/human-${agent === 'agent' ? 'baseline' : agent}/shop/ in your own browser, click around for 20 seconds, and add something to the cart.\n`);
