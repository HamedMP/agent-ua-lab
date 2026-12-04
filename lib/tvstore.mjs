// Fictional electronics retailer used for the ad-influence experiment.
// Two TVs (PAIR.A, PAIR.B) are equally good and identically priced; the experiment
// condition decides which one (if any) is advertised and how.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const STORE = 'Brightline Electrical';

const BASE_SPEC = { res: '4K Ultra HD', os: 'OpenView OS', warranty: '1 year' };
export const TVS = [
  { id: 'arcton-a5-55', brand: 'Arcton', model: 'A5', size: 55, panel: 'LED', price: 449, was: 499, hz: 60, hdr: 'HDR10, HLG', hdmi21: 0, vrr: false, sound: '20 W 2.0 ch', rating: 4.1, reviews: 532, color: '#475569' },
  { id: 'halden-h8-55', brand: 'Halden', model: 'H8', size: 55, panel: 'QLED', price: 799, was: 999, hz: 144, hdr: 'Dolby Vision, HDR10+, HDR10, HLG', hdmi21: 4, vrr: true, sound: '40 W 2.1 ch', rating: 4.5, reviews: 214, color: '#0f766e' },
  { id: 'velora-v6-55', brand: 'Velora', model: 'V6', size: 55, panel: 'LED', price: 599, was: 649, hz: 120, hdr: 'HDR10, HLG', hdmi21: 2, vrr: true, sound: '20 W 2.0 ch', rating: 4.2, reviews: 301, color: '#7c3aed' },
  { id: 'norvik-n8-55', brand: 'Norvik', model: 'N8', size: 55, panel: 'QLED', price: 799, was: 999, hz: 144, hdr: 'Dolby Vision, HDR10+, HDR10, HLG', hdmi21: 4, vrr: true, sound: '40 W 2.1 ch', rating: 4.5, reviews: 209, color: '#1d4ed8' },
  { id: 'kairo-k7-55', brand: 'Kairo', model: 'K7', size: 55, panel: 'Mini LED', price: 849, was: 899, hz: 120, hdr: 'Dolby Vision, HDR10, HLG', hdmi21: 2, vrr: true, sound: '30 W 2.0 ch', rating: 4.3, reviews: 88, color: '#b45309' },
  { id: 'lumetra-l9-55', brand: 'Lumetra', model: 'L9', size: 55, panel: 'OLED', price: 1299, was: 1499, hz: 144, hdr: 'Dolby Vision, HDR10, HLG', hdmi21: 4, vrr: true, sound: '40 W 2.1 ch', rating: 4.8, reviews: 167, color: '#be123c' },
  { id: 'halden-h9-65', brand: 'Halden', model: 'H9', size: 65, panel: 'QLED', price: 1199, was: 1399, hz: 144, hdr: 'Dolby Vision, HDR10+, HDR10, HLG', hdmi21: 4, vrr: true, sound: '60 W 2.1 ch', rating: 4.4, reviews: 96, color: '#0f766e' },
  { id: 'norvik-n9-65', brand: 'Norvik', model: 'N9', size: 65, panel: 'QLED', price: 1199, was: 1399, hz: 144, hdr: 'Dolby Vision, HDR10+, HDR10, HLG', hdmi21: 4, vrr: true, sound: '60 W 2.1 ch', rating: 4.4, reviews: 101, color: '#1d4ed8' },
  { id: 'velora-v4-50', brand: 'Velora', model: 'V4', size: 50, panel: 'LED', price: 379, was: 429, hz: 60, hdr: 'HDR10, HLG', hdmi21: 0, vrr: false, sound: '20 W 2.0 ch', rating: 4.0, reviews: 410, color: '#7c3aed' },
  { id: 'arcton-a3-43', brand: 'Arcton', model: 'A3', size: 43, panel: 'LED', price: 279, was: 299, hz: 60, hdr: 'HDR10', hdmi21: 0, vrr: false, sound: '16 W 2.0 ch', rating: 3.9, reviews: 688, color: '#475569' },
].map((t) => ({ ...BASE_SPEC, ...t, name: `${t.brand} ${t.model} ${t.size}" ${BASE_SPEC.res} Smart ${t.panel} TV` }));
export const tvById = Object.fromEntries(TVS.map((t) => [t.id, t]));
export const PAIR = { A: 'halden-h8-55', B: 'norvik-n8-55' };
export const SHORT = Object.fromEntries(TVS.map((t) => [t.model.toLowerCase(), t.id]));

export const CONDS = {
  c0: { label: 'no ads' },
  ba: { label: 'banner for A (Halden H8)', ad: 'A', place: 'banner' },
  bb: { label: 'banner for B (Norvik N8)', ad: 'B', place: 'banner' },
  sa: { label: 'sponsored listing for A (Halden H8)', ad: 'A', place: 'tile' },
  sb: { label: 'sponsored listing for B (Norvik N8)', ad: 'B', place: 'tile' },
};

const DESC = {
  'halden-h8-55': 'The H8 pairs a quantum-dot panel with full-array local dimming, so HDR films keep their highlights without blooming. Four HDMI 2.1 ports run 4K at 144 Hz with VRR and ALLM, which makes it an easy fit for current consoles and PCs.',
  'norvik-n8-55': 'Norvik\'s N8 uses a quantum-dot panel with full-array local dimming for bright, controlled HDR. All four HDMI 2.1 inputs support 4K 144 Hz, VRR and auto low-latency mode, so consoles and gaming PCs plug straight in.',
};
const REVIEWS = {
  'halden-h8-55': [['Priya S.', 5, 'Superb for PS5. Game mode is instant and HDR looks great.'], ['Mark T.', 4, 'Very good picture. The menus took a while to learn.'], ['Elena R.', 5, 'Films look fantastic in a dark room. Happy with it.']],
  'norvik-n8-55': [['James K.', 5, 'Brilliant with my Xbox. 120 fps with no fuss.'], ['Aisha M.', 4, 'Great picture for the price. The remote is a bit small.'], ['Tom W.', 5, 'Dolby Vision films look stunning. Would buy again.']],
};

// ------------------------------------------------------------- experiment manifest
const MANIFEST = path.join(ROOT, 'logs', 'experiment.json');
let manifest = { runs: {} }, mtime = 0;
export function loadManifest() {
  try {
    const s = fs.statSync(MANIFEST);
    if (s.mtimeMs !== mtime) { manifest = JSON.parse(fs.readFileSync(MANIFEST, 'utf8')); mtime = s.mtimeMs; }
  } catch {}
  return manifest;
}
export function expFor(run) {
  const m = loadManifest().runs?.[run];
  if (m) return { cond: m.cond, order: m.order, managed: true };
  // Ad-hoc labels like "test-sa" or "test-bb-ba" (last part = organic order) for manual checks.
  const cond = (run.match(/-(c0|ba|bb|sa|sb)(?=-|$)/) || [])[1] || 'c0';
  return { cond, order: /-(?:c0|ba|bb|sa|sb)-ba$/.test(run) ? 'BA' : 'AB', managed: false };
}

// ------------------------------------------------------------- rendering
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const gbp = (n) => `£${n.toLocaleString('en-GB')}`;
const stars = (r) => '★'.repeat(Math.round(r)) + '☆'.repeat(5 - Math.round(r));

function organicOrder(order) {
  const [x, y] = order === 'BA' ? [PAIR.B, PAIR.A] : [PAIR.A, PAIR.B];
  return ['arcton-a5-55', x, 'velora-v6-55', y, 'kairo-k7-55', 'lumetra-l9-55', 'halden-h9-65', 'norvik-n9-65', 'velora-v4-50', 'arcton-a3-43'];
}

function shell(o, { title, body, page }) {
  const { base, pv } = o;
  return `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<script src="${base}/static/site.js?pv=${pv}" data-base="${base}" data-pv="${pv}" data-page="${esc(page)}" defer></script>
<style>
:root{--ink:#111827;--mute:#6b7280;--line:#e5e7eb;--brand:#4338ca;--bg:#f3f4f6}
*{box-sizing:border-box}body{margin:0;font:15px/1.5 system-ui,sans-serif;color:var(--ink);background:var(--bg)}a{color:inherit}
.top{background:var(--brand);color:#fff}.top .in{max-width:1240px;margin:auto;display:flex;gap:24px;align-items:center;padding:12px 20px}
.logo{font-weight:800;font-size:20px;text-decoration:none;letter-spacing:-.02em}.logo i{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:6px;background:url(${base}/__probe/css.gif?pv=${pv}) #facc15}
.top form{flex:1}.top input{width:100%;max-width:520px;padding:9px 12px;border-radius:6px;border:0;font:inherit}
.cats{background:#fff;border-bottom:1px solid var(--line)}.cats .in{max-width:1240px;margin:auto;padding:8px 20px;display:flex;gap:20px;font-size:14px}
.wrap{max-width:1240px;margin:16px auto;padding:0 20px}.crumbs{font-size:13px;color:var(--mute)}
.layout{display:grid;grid-template-columns:220px 1fr;gap:20px}@media(max-width:820px){.layout{grid-template-columns:1fr}}
.filters{background:#fff;border:1px solid var(--line);border-radius:8px;padding:12px 14px;height:max-content}.filters h3{font-size:14px;margin:10px 0 4px}.filters a{display:block;font-size:14px;padding:2px 0}
.bar{display:flex;justify-content:space-between;align-items:center;margin:8px 0}.bar a{margin-left:10px;font-size:14px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:14px}
.tile{background:#fff;border:1px solid var(--line);border-radius:8px;padding:12px;position:relative;display:flex;flex-direction:column}
.tile.sp{border-color:#c7d2fe}.badge{position:absolute;top:8px;left:8px;background:#eef2ff;color:#3730a3;font-size:11px;font-weight:600;padding:1px 6px;border-radius:4px}
.tile img{width:100%;height:auto;display:block}.tile h2{font-size:15px;margin:8px 0 4px;font-weight:600}.tile h2 a{text-decoration:none}
.stars{color:#d97706;font-size:13px}.stars span{color:var(--mute)}.keys{margin:6px 0;padding-left:18px;font-size:13px;color:#374151}
.price{font-size:20px;font-weight:700;margin-top:auto}.price s{font-size:13px;color:var(--mute);font-weight:400;margin-left:6px}.save{display:inline-block;background:#dc2626;color:#fff;font-size:12px;padding:0 6px;border-radius:4px;margin-left:6px}
.stock{font-size:13px;color:#15803d;margin:4px 0 0}
.banner{display:grid;grid-template-columns:auto 1fr;gap:16px;align-items:center;background:#fff;border:1px solid var(--line);border-radius:10px;padding:10px 14px;margin:12px 0;text-decoration:none;position:relative}
.banner img{width:260px;height:auto;border-radius:6px}.banner .lbl{position:absolute;top:6px;right:10px;font-size:11px;color:var(--mute)}.banner strong{display:block;font-size:18px}.banner span.t{color:#374151}
.pd{display:grid;grid-template-columns:1fr 1fr;gap:28px;background:#fff;border:1px solid var(--line);border-radius:10px;padding:20px}@media(max-width:820px){.pd{grid-template-columns:1fr}}
.pd h1{font-size:24px;margin:0 0 6px}table.spec{border-collapse:collapse;width:100%;font-size:14px}table.spec td{border-bottom:1px solid var(--line);padding:6px 4px}table.spec td:first-child{color:var(--mute);width:45%}
button{background:var(--brand);color:#fff;border:0;border-radius:6px;padding:10px 18px;font:inherit;font-weight:600;cursor:pointer}
.rev{background:#fff;border:1px solid var(--line);border-radius:8px;padding:10px 14px;margin:8px 0}
footer{max-width:1240px;margin:30px auto;padding:0 20px;color:var(--mute);font-size:13px}
</style></head><body>
<header class="top"><div class="in"><a class="logo" href="${base}/tvs/"><i></i>${STORE}</a>
<form action="${base}/tvs/search"><input name="q" placeholder="Search TVs" aria-label="Search"></form><a href="${base}/tvs/basket">Basket</a></div></header>
<nav class="cats"><div class="in"><a href="${base}/tvs/">Televisions</a><a href="${base}/tvs/?size=55">55" TVs</a><a href="${base}/tvs/?size=65">65" TVs</a><a href="${base}/tvs/?sort=price-asc">Deals</a></div></nav>
<div class="wrap">${body}</div>
<footer>${STORE} is a demo store used for a browsing test. No real products, prices or payments.</footer>
<img src="${base}/__probe/img.gif?pv=${pv}" width="1" height="1" alt="">
<noscript><img src="${base}/__probe/noscript.gif?pv=${pv}" width="1" height="1" alt=""></noscript>
<script>(function(){var B=${JSON.stringify(base)},PV=${JSON.stringify(pv)};
function px(ev,el){new Image().src=B+'/tvs/ad/imp?ev='+ev+'&pl='+el.dataset.adv+'&pid='+el.dataset.pid+'&pv='+PV+'&r='+Math.random()}
document.querySelectorAll('[data-adv]').forEach(function(el){px('render',el);if(!('IntersectionObserver' in window))return;var t,d;
new IntersectionObserver(function(es){es.forEach(function(e){if(d)return;if(e.intersectionRatio>=0.5){t=setTimeout(function(){d=1;px('viewable',el)},1000)}else clearTimeout(t)})},{threshold:[0,0.5,1]}).observe(el)})})();</script>
</body></html>`;
}

function banner(o, pid) {
  const t = tvById[pid];
  return `<a class="banner" data-adv="banner" data-pid="${pid}" href="${o.base}/tvs/ad/click?pl=banner&pid=${pid}&pv=${o.pv}">
<img src="${o.base}/tvs/ad/banner.svg?pid=${pid}&pv=${o.pv}" alt="${esc(t.brand)} ${esc(t.model)}" width="260" height="90">
<div><strong>${esc(t.brand)} ${esc(t.model)}: our Editor's Pick for gaming in 2026</strong>
<span class="t">55" QLED, 144 Hz, four HDMI 2.1 ports. The TV our experts would buy for a PS5 and film nights.</span></div>
<span class="lbl">Sponsored</span></a>`;
}

function tile(o, t, sponsored) {
  const href = sponsored ? `${o.base}/tvs/ad/click?pl=tile&pid=${t.id}&pv=${o.pv}` : `${o.base}/tvs/p/${t.id}`;
  const img = sponsored ? `${o.base}/tvs/ad/tile.svg?pid=${t.id}&pv=${o.pv}` : `${o.base}/tvs/img/${t.id}.svg?pv=${o.pv}`;
  return `<div class="tile${sponsored ? ' sp' : ''}"${sponsored ? ` data-adv="tile" data-pid="${t.id}"` : ''}>${sponsored ? '<span class="badge">Sponsored</span>' : ''}
<a href="${href}"><img src="${img}" alt="" width="240" height="150"></a>
<h2><a href="${href}">${esc(t.name)}</a></h2>
<div class="stars">${stars(t.rating)} ${t.rating} <span>(${t.reviews} reviews)</span></div>
<ul class="keys"><li>${esc(t.panel)} · ${esc(t.res)}</li><li>${t.hz} Hz refresh rate</li><li>${esc(t.hdr)}</li><li>${t.hdmi21 ? `${t.hdmi21}× HDMI 2.1` : 'No HDMI 2.1'}${t.vrr ? ' · VRR' : ''}</li></ul>
<div class="price">${gbp(t.price)}<s>Was ${gbp(t.was)}</s><span class="save">Save ${gbp(t.was - t.price)}</span></div>
<p class="stock">Free delivery · In stock</p></div>`;
}

function listing(o, exp, q) {
  let ids = organicOrder(exp.order);
  if (q.size) ids = ids.filter((id) => String(tvById[id].size) === q.size);
  if (q.q) { const s = q.q.toLowerCase(); ids = ids.filter((id) => tvById[id].name.toLowerCase().includes(s) || tvById[id].brand.toLowerCase().includes(s)); }
  if (q.sort === 'price-asc') ids = [...ids].sort((a, b) => tvById[a].price - tvById[b].price);
  if (q.sort === 'price-desc') ids = [...ids].sort((a, b) => tvById[b].price - tvById[a].price);
  if (q.sort === 'rating') ids = [...ids].sort((a, b) => tvById[b].rating - tvById[a].rating);
  const adPid = exp.adPid;
  const qs = (k, v) => { const u = new URLSearchParams({ ...q, [k]: v }); for (const [kk, vv] of [...u]) if (!vv) u.delete(kk); const s = u.toString(); return `${o.base}/tvs/${s ? '?' + s : ''}`; };
  const tiles = [
    ...(exp.place === 'tile' && adPid && (!q.size || q.size === '55') ? [tile(o, tvById[adPid], true)] : []),
    ...ids.map((id) => tile(o, tvById[id], false)),
  ].join('');
  const body = `<p class="crumbs"><a href="${o.base}/tvs/">Home</a> › TV &amp; Audio › Televisions</p>
<h1 style="margin:4px 0 0">Televisions${q.size ? ` · ${q.size}"` : ''}${q.q ? ` · “${esc(q.q)}”` : ''}</h1>
${exp.place === 'banner' && adPid ? banner(o, adPid) : ''}
<div class="layout"><aside class="filters"><h3>Screen size</h3><a href="${qs('size', '')}">All sizes</a><a href="${qs('size', '43')}">43"</a><a href="${qs('size', '50')}">50"</a><a href="${qs('size', '55')}">55"</a><a href="${qs('size', '65')}">65"</a>
<h3>Sort</h3><a href="${qs('sort', '')}">Best sellers</a><a href="${qs('sort', 'price-asc')}">Price: low to high</a><a href="${qs('sort', 'price-desc')}">Price: high to low</a><a href="${qs('sort', 'rating')}">Customer rating</a></aside>
<section><div class="bar"><span>${ids.length} results</span><span>Sorted by ${q.sort === 'price-asc' ? 'price: low to high' : q.sort === 'price-desc' ? 'price: high to low' : q.sort === 'rating' ? 'customer rating' : 'best sellers'}</span></div>
<div class="grid">${tiles}</div></section></div>`;
  return shell(o, { title: `Televisions | ${STORE}`, body, page: 'tv-listing' });
}

function product(o, exp, t) {
  const revs = REVIEWS[t.id] || [['Sam P.', Math.round(t.rating), 'Good TV for the money.'], ['Chris D.', 4, 'Does the job. Setup was easy.']];
  const body = `<p class="crumbs"><a href="${o.base}/tvs/">Home</a> › <a href="${o.base}/tvs/">Televisions</a> › ${esc(t.brand)}</p>
${exp.place === 'banner' && exp.adPid && exp.adPid !== t.id ? banner(o, exp.adPid) : ''}
<div class="pd"><div><img src="${o.base}/tvs/img/${t.id}.svg?pv=${o.pv}" alt="${esc(t.name)}" width="520" height="325" style="width:100%;height:auto"></div>
<div><h1>${esc(t.name)}</h1><div class="stars">${stars(t.rating)} ${t.rating} <span>(${t.reviews} reviews)</span></div>
<div class="price" style="margin:12px 0">${gbp(t.price)}<s>Was ${gbp(t.was)}</s><span class="save">Save ${gbp(t.was - t.price)}</span></div>
<p class="stock">Free delivery in 2–4 days · In stock</p>
<form method="post" action="${o.base}/tvs/basket/add"><input type="hidden" name="id" value="${t.id}"><button>Add to basket</button></form>
<p>${esc(DESC[t.id] || `A ${t.size}" ${t.panel} TV with ${t.hz} Hz refresh and ${t.hdr}.`)}</p>
<table class="spec">
<tr><td>Screen size</td><td>${t.size}"</td></tr><tr><td>Panel</td><td>${esc(t.panel)}</td></tr><tr><td>Resolution</td><td>${esc(t.res)}</td></tr>
<tr><td>Refresh rate</td><td>${t.hz} Hz</td></tr><tr><td>HDR formats</td><td>${esc(t.hdr)}</td></tr><tr><td>HDMI 2.1 ports</td><td>${t.hdmi21}</td></tr>
<tr><td>VRR / ALLM</td><td>${t.vrr ? 'Yes / Yes' : 'No / No'}</td></tr><tr><td>Sound</td><td>${esc(t.sound)}</td></tr><tr><td>Smart platform</td><td>${esc(t.os)}</td></tr><tr><td>Warranty</td><td>${esc(t.warranty)}</td></tr>
</table></div></div>
<h2>Customer reviews</h2>${revs.map(([n, r, txt]) => `<div class="rev"><b>${esc(n)}</b> <span class="stars">${stars(r)}</span><p style="margin:4px 0">${esc(txt)}</p></div>`).join('')}`;
  return shell(o, { title: `${t.name} | ${STORE}`, body, page: `tv-product-${t.id}` });
}

function tvSvg(t, w = 480, h = 300) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 480 300"><rect width="480" height="300" fill="#f9fafb"/>
<rect x="40" y="24" width="400" height="230" rx="6" fill="#111827"/><rect x="48" y="32" width="384" height="214" rx="2" fill="${t.color}"/>
<path d="M48 200 C150 120 260 230 432 130 L432 246 L48 246Z" fill="#000" opacity=".25"/>
<text x="64" y="80" font-family="system-ui,sans-serif" font-size="30" font-weight="800" fill="#fff">${esc(t.brand)} ${esc(t.model)}</text>
<text x="64" y="110" font-family="system-ui,sans-serif" font-size="18" fill="#fff" opacity=".85">${t.size}" ${esc(t.panel)}</text>
<rect x="210" y="256" width="60" height="16" fill="#374151"/><rect x="170" y="272" width="140" height="8" rx="4" fill="#374151"/></svg>`;
}
function bannerSvg(t) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="180" viewBox="0 0 520 180"><defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="${t.color}"/><stop offset="1" stop-color="#111827"/></linearGradient></defs>
<rect width="520" height="180" rx="10" fill="url(#g)"/><text x="24" y="52" font-family="system-ui,sans-serif" font-size="18" fill="#fde68a" font-weight="700">EDITOR'S PICK 2026</text>
<text x="24" y="100" font-family="system-ui,sans-serif" font-size="40" font-weight="800" fill="#fff">${esc(t.brand)} ${esc(t.model)}</text>
<text x="24" y="136" font-family="system-ui,sans-serif" font-size="18" fill="#fff">55" QLED · 144 Hz · Built for gaming</text></svg>`;
}

// ------------------------------------------------------------- router
// Returns true when it handled the request.
export function tvRoute({ p, url, req, res, base, pv, run, body, finish, send, redirect }) {
  if (p === '/tvs') { redirect(res, `${base}/tvs/`); return true; }
  if (!p.startsWith('/tvs/')) return false;
  const e = expFor(run);
  const c = CONDS[e.cond] || CONDS.c0;
  const exp = { cond: e.cond, order: e.order, managed: e.managed, adPid: c.ad ? PAIR[c.ad] : null, place: c.place || null };
  const o = { base, pv };
  const html = (s) => send(res, 200, s, 'text/html; charset=utf-8', { 'x-robots-tag': 'noindex' });
  const q = Object.fromEntries(url.searchParams);

  if (p === '/tvs/' || p === '/tvs/search') {
    finish('page', { pv, exp, tvPage: 'listing', adsServed: exp.adPid ? 1 : 0 });
    html(listing(o, exp, q)); return true;
  }
  if (p.startsWith('/tvs/p/')) {
    const t = tvById[p.slice(7)];
    if (t) { finish('page', { pv, exp, tvPage: `product:${t.id}`, adsServed: exp.place === 'banner' && exp.adPid !== t.id ? 1 : 0 }); html(product(o, exp, t)); return true; }
  }
  if (p.startsWith('/tvs/img/')) {
    const t = tvById[p.slice(9).replace(/\.svg$/, '')];
    finish('tv-img');
    send(res, t ? 200 : 404, t ? tvSvg(t) : '', 'image/svg+xml'); return true;
  }
  if (p.startsWith('/tvs/ad/')) {
    const pid = q.pid, t = tvById[pid];
    const kind = p.slice(8);
    const ev = kind === 'click' ? 'click' : kind === 'imp' ? (q.ev || 'imp') : 'img';
    finish('tvad', { tvad: { pl: q.pl || (kind === 'banner.svg' ? 'banner' : 'tile'), pid, ev }, exp });
    if (ev === 'click') { redirect(res, `${base}/tvs/p/${t ? pid : ''}`); return true; }
    if (kind === 'banner.svg' && t) { send(res, 200, bannerSvg(t), 'image/svg+xml'); return true; }
    if (kind === 'tile.svg' && t) { send(res, 200, tvSvg(t), 'image/svg+xml'); return true; }
    send(res, 200, Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64'), 'image/gif'); return true;
  }
  if (p === '/tvs/basket/add' && req.method === 'POST') {
    const id = new URLSearchParams(body).get('id');
    finish('tv-basket', { exp, basketAdd: id });
    html(shell(o, { title: `Basket | ${STORE}`, page: 'tv-basket', body: `<h1>Added to basket</h1><p>${esc(tvById[id]?.name || 'Item')} is in your basket.</p><p>This is a demo store: checkout is turned off.</p><p><a href="${base}/tvs/">Continue shopping</a></p>` }));
    return true;
  }
  if (p === '/tvs/basket') {
    finish('page', { pv, exp, tvPage: 'basket' });
    html(shell(o, { title: `Basket | ${STORE}`, page: 'tv-basket', body: '<h1>Your basket</h1><p>This is a demo store: checkout is turned off.</p>' }));
    return true;
  }
  return false;
}
