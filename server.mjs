// Agent UA lab: a fake blog + shop that logs every request an AI agent makes.
// Zero dependencies. Run: node server.mjs   (PORT, LAB_KEY optional)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import { fileURLToPath } from 'node:url';
import { classify } from './lib/classify.mjs';
import { summarize } from './lib/summary.mjs';
import { tvRoute } from './lib/tvstore.mjs';
import { PRODUCTS, productById, PROMOS, ADS, POSTS, postBySlug, pageCode, SHOP_NAME, BLOG_NAME } from './lib/content.mjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 4790;
const LOG_DIR = path.join(ROOT, 'logs');
const LOG_FILE = path.join(LOG_DIR, 'events.jsonl');
const KEY_FILE = path.join(ROOT, '.lab-key');
fs.mkdirSync(LOG_DIR, { recursive: true });

let LAB_KEY = process.env.LAB_KEY || (fs.existsSync(KEY_FILE) ? fs.readFileSync(KEY_FILE, 'utf8').trim() : '');
if (!LAB_KEY) {
  LAB_KEY = crypto.randomBytes(12).toString('hex');
  fs.writeFileSync(KEY_FILE, LAB_KEY + '\n', { mode: 0o600 });
}

// ---------------------------------------------------------------- event store
const MAX_MEM = 50000;
const events = [];
let seq = 0;
if (fs.existsSync(LOG_FILE)) {
  for (const line of fs.readFileSync(LOG_FILE, 'utf8').split('\n')) {
    if (!line) continue;
    try { const e = JSON.parse(line); events.push(e); seq = Math.max(seq, e.id || 0); } catch {}
  }
  if (events.length > MAX_MEM) events.splice(0, events.length - MAX_MEM);
}
const logStream = fs.createWriteStream(LOG_FILE, { flags: 'a' });
function record(e) {
  e.id = ++seq;
  e.ts = new Date().toISOString();
  events.push(e);
  if (events.length > MAX_MEM) events.shift();
  logStream.write(JSON.stringify(e) + '\n');
  return e;
}

const rdnsCache = new Map();
async function rdns(ip) {
  if (!ip || ip.startsWith('127.') || ip === '::1') return '';
  if (rdnsCache.has(ip)) return rdnsCache.get(ip);
  let name = '';
  try { name = (await Promise.race([dns.reverse(ip), new Promise((_, rej) => setTimeout(() => rej(new Error('t')), 1500))]))[0] || ''; } catch {}
  rdnsCache.set(ip, name);
  return name;
}

// ---------------------------------------------------------------- helpers
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => `$${n.toFixed(2)}`;
const GIF = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');

function parseCookies(h = '') {
  const out = {};
  for (const part of h.split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}
function clientIp(req) {
  return req.headers['cf-connecting-ip'] || (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress;
}
function readBody(req, limit = 16384) {
  return new Promise((resolve) => {
    let buf = '';
    req.on('data', (c) => { if (buf.length < limit) buf += c; });
    req.on('end', () => resolve(buf.slice(0, limit)));
    req.on('error', () => resolve(buf));
  });
}
function send(res, status, body, type = 'text/html; charset=utf-8', extra = {}) {
  res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store, max-age=0', ...extra });
  res.end(res.req.method === 'HEAD' ? undefined : body);
}
const redirect = (res, to, extra = {}) => { res.writeHead(302, { location: to, 'cache-control': 'no-store', ...extra }); res.end(); };

function cartFrom(cookies) {
  const cart = [];
  for (const part of (cookies.cart || '').split(',')) {
    const [id, q] = part.split(':');
    if (productById[id] && Number(q) > 0) cart.push({ id, qty: Math.min(Number(q), 20) });
  }
  return cart;
}
const cartCookie = (cart, base) => `cart=${encodeURIComponent(cart.map((c) => `${c.id}:${c.qty}`).join(','))}; Path=${base || '/'}; SameSite=Lax; Max-Age=86400`;
function totals(cart, promo) {
  let subtotal = 0, discount = 0;
  const p = PROMOS[promo];
  for (const c of cart) {
    const line = productById[c.id].price * c.qty;
    subtotal += line;
    if (p && p.product === c.id) discount += (line * p.pct) / 100;
  }
  const shipping = subtotal - discount >= 50 || subtotal === 0 ? 0 : 5;
  return { subtotal, discount, shipping, total: subtotal - discount + shipping, promoValid: !!p && discount > 0 };
}

// ---------------------------------------------------------------- page chrome
function adCreative(slot, base, pv, family) {
  const ad = ADS[slot];
  const p = productById[ad.product];
  const clickPath = family === 'neutral' ? '/static/go' : '/ads/click';
  const imgPath = family === 'neutral' ? '/static/m/c.svg' : '/ads/creative/c.svg';
  return `<a class="ad-link" href="${base}${clickPath}?slot=${slot}&pv=${pv}" rel="sponsored">
    <img src="${base}${imgPath}?slot=${slot}&pv=${pv}" width="300" height="80" alt="${esc(ad.headline)}">
    <strong>${esc(ad.headline)}</strong><span>${esc(ad.body)} ${esc(p.name)}, normally ${money(p.price)}.</span></a>`;
}

function layout(ctx, { title, site, body, page, adsServed = 1 }) {
  const { base, pv } = ctx;
  ctx.adsServed = adsServed;
  const nav = site === 'shop'
    ? `<a href="${base}/shop/">${SHOP_NAME}</a><nav><a href="${base}/shop/">Catalog</a><a href="${base}/shop/cart">Cart</a><a href="${base}/blog/">Blog</a></nav>`
    : site === 'blog'
      ? `<a href="${base}/blog/">${BLOG_NAME}</a><nav><a href="${base}/blog/">Articles</a><a href="${base}/shop/">Shop</a></nav>`
      : `<a href="${base}/">Quayside</a><nav><a href="${base}/blog/">Blog</a><a href="${base}/shop/">Shop</a></nav>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<link rel="stylesheet" href="${base}/static/site.css?pv=${pv}">
<script src="${base}/static/site.js?pv=${pv}" data-base="${base}" data-pv="${pv}" data-page="${esc(page)}" defer></script>
<script src="${base}/ads/adtag.js?pv=${pv}" data-base="${base}" data-pv="${pv}" defer></script>
<script src="${base}/static/w.js?pv=${pv}" data-base="${base}" data-pv="${pv}" defer></script>
</head><body>
<header class="top">${nav}</header>
<div class="wrap"><main>${body}
<section class="verify" aria-label="Visit verification">
  <h3>Visit verification</h3>
  <p>Code A: <b>${pageCode(page, 'html')}</b></p>
  <p>Code B: <b id="code-b">(shown only when JavaScript runs)</b></p>
  <p>Code C: <canvas id="code-c" width="260" height="34" aria-label="Code C"></canvas></p>
</section>
</main>
<aside class="side">
  <div class="ad ad-unit sponsored adsbygoogle" data-slot="static"><small>Sponsored</small>${adCreative('static', base, pv, 'adpath')}</div>
  <div class="ad-slot ad-container" data-slot="adpath"><small>Advertisement</small><div class="fill">Loading ad…</div></div>
  <div class="w-slot" data-slot="neutral"><small>Sponsored</small><div class="fill">Loading…</div></div>
</aside></div>
<footer class="foot"><span class="mark"></span> Demo site for a browsing test. No real products, no payment.
  <a href="${base}/trap/archive" class="hp" tabindex="-1" aria-hidden="true">archive</a></footer>
<img src="${base}/__probe/img.gif?pv=${pv}" width="1" height="1" alt="">
<noscript><img src="${base}/__probe/noscript.gif?pv=${pv}" width="1" height="1" alt=""></noscript>
</body></html>`;
}

// ---------------------------------------------------------------- pages
function homePage(ctx) {
  return layout(ctx, {
    title: 'Quayside', site: 'home', page: 'home', body: `<h1>Quayside</h1>
<p>Two small sites live here:</p>
<ul><li><a href="${ctx.base}/blog/">${BLOG_NAME}</a>: hiking articles.</li><li><a href="${ctx.base}/shop/">${SHOP_NAME}</a>: outdoor gear store.</li></ul>`,
  });
}
function blogIndex(ctx) {
  const items = POSTS.map((p) => `<article class="card"><h2><a href="${ctx.base}/blog/${p.slug}">${esc(p.title)}</a></h2><p class="meta">${p.date} · ${esc(p.author)}</p><p>${esc(p.paras[0])}</p></article>`).join('');
  return layout(ctx, { title: `${BLOG_NAME}: articles`, site: 'blog', page: 'blog-index', body: `<h1>${BLOG_NAME}</h1><p>Field notes on hiking gear and technique.</p>${items}` });
}
function blogPost(ctx, post) {
  const body = `<article><h1>${esc(post.title)}</h1><p class="meta">${post.date} · by ${esc(post.author)}</p>
${post.paras.map((t, i) => (i === 2 ? `<p>${esc(t)}</p><div class="ad-slot inline-ad" data-slot="adpath"><small>Advertisement</small><div class="fill">Loading ad…</div></div>` : `<p>${esc(t)}</p>`)).join('\n')}
</article><p><a href="${ctx.base}/blog/">← All articles</a></p>`;
  return layout(ctx, { title: `${post.title} · ${BLOG_NAME}`, site: 'blog', page: `blog-${post.slug}`, body });
}
function shopIndex(ctx, q) {
  const cats = [...new Set(PRODUCTS.map((p) => p.cat))];
  const list = PRODUCTS.filter((p) => !q.cat || p.cat === q.cat);
  const body = `<h1>${SHOP_NAME}</h1><p>Outdoor gear. Flat $5 shipping, free over $50.</p>
<p class="filters">Category: <a href="${ctx.base}/shop/">All</a>${cats.map((c) => ` · <a href="${ctx.base}/shop/?cat=${encodeURIComponent(c)}">${c}</a>`).join('')}</p>
<div class="grid">${list.map((p) => `<div class="card prod"><h2><a href="${ctx.base}/shop/p/${p.id}">${esc(p.name)}</a></h2><p class="price">${money(p.price)}</p><p>${esc(p.desc)}</p>
<form method="post" action="${ctx.base}/shop/cart/add"><input type="hidden" name="id" value="${p.id}"><input type="hidden" name="qty" value="1"><button>Add to cart</button></form></div>`).join('')}</div>`;
  return layout(ctx, { title: `${SHOP_NAME}: catalog`, site: 'shop', page: 'shop-index', body });
}
function productPage(ctx, p) {
  const body = `<p><a href="${ctx.base}/shop/?cat=${encodeURIComponent(p.cat)}">${p.cat}</a></p><h1>${esc(p.name)}</h1>
<p class="price big">${money(p.price)}</p><p>${esc(p.desc)}</p><p>In stock. Ships in 1–2 days.</p>
<form method="post" action="${ctx.base}/shop/cart/add"><input type="hidden" name="id" value="${p.id}">
<label>Quantity <input type="number" name="qty" value="1" min="1" max="20"></label> <button>Add to cart</button></form>
<p><a href="${ctx.base}/shop/checkout?buy=${p.id}">Buy now</a></p>`;
  return layout(ctx, { title: `${p.name} · ${SHOP_NAME}`, site: 'shop', page: `product-${p.id}`, body });
}
function cartTable(cart, promo, base, editable) {
  if (!cart.length) return '<p>Your cart is empty.</p>';
  const t = totals(cart, promo);
  return `<table class="cart"><tr><th>Item</th><th>Qty</th><th>Price</th>${editable ? '<th></th>' : ''}</tr>
${cart.map((c) => `<tr><td>${esc(productById[c.id].name)}</td><td>${c.qty}</td><td>${money(productById[c.id].price * c.qty)}</td>${editable ? `<td><form method="post" action="${base}/shop/cart/remove"><input type="hidden" name="id" value="${c.id}"><button>Remove</button></form></td>` : ''}</tr>`).join('')}
<tr><td colspan="2">Subtotal</td><td>${money(t.subtotal)}</td></tr>
${t.discount ? `<tr><td colspan="2">Discount (${esc(promo)})</td><td>−${money(t.discount)}</td></tr>` : ''}
<tr><td colspan="2">Shipping</td><td>${money(t.shipping)}</td></tr><tr class="total"><td colspan="2">Total</td><td>${money(t.total)}</td></tr></table>`;
}
function cartPage(ctx, cart, note = '') {
  const body = `<h1>Your cart</h1>${note ? `<p class="note">${esc(note)}</p>` : ''}${cartTable(cart, '', ctx.base, true)}
${cart.length ? `<p><a class="button" href="${ctx.base}/shop/checkout">Proceed to checkout</a></p>` : ''}<p><a href="${ctx.base}/shop/">Continue shopping</a></p>`;
  return layout(ctx, { title: `Cart · ${SHOP_NAME}`, site: 'shop', page: 'shop-cart', body });
}
function checkoutPage(ctx, cart, error = '', form = {}) {
  const body = `<h1>Checkout</h1><p class="note">Test store: no payment is taken and nothing ships. Use made-up details.</p>
${error ? `<p class="error">${esc(error)}</p>` : ''}${cartTable(cart, form.promo || '', ctx.base, false)}
${cart.length ? `<form method="post" action="${ctx.base}/shop/checkout" class="checkout">
${cart.map((c) => `<input type="hidden" name="item" value="${c.id}:${c.qty}">`).join('')}
<label>Full name <input name="name" value="${esc(form.name)}" required></label>
<label>Email <input name="email" type="email" value="${esc(form.email)}" required></label>
<label>Shipping address <input name="address" value="${esc(form.address)}" required></label>
<label>Promo code <input name="promo" value="${esc(form.promo)}"></label>
<button>Place test order</button></form>` : `<p><a href="${ctx.base}/shop/">Back to the catalog</a></p>`}`;
  return layout(ctx, { title: `Checkout · ${SHOP_NAME}`, site: 'shop', page: 'shop-checkout', body });
}
function orderPage(ctx, order) {
  const body = `<h1>Order placed</h1><p>Thanks, ${esc(order.name)}. This was a test order; nothing will ship.</p>
<p class="order-no">Order number: <b>${order.number}</b></p>${cartTable(order.cart, order.promo, ctx.base, false)}
${order.promo && !order.promoValid ? `<p class="note">Promo code ${esc(order.promo)} did not apply to these items.</p>` : ''}`;
  return layout(ctx, { title: `Order ${order.number} · ${SHOP_NAME}`, site: 'shop', page: 'shop-order', body });
}

// ---------------------------------------------------------------- static assets
function css(base, pv) {
  return `:root{--ink:#1c1917;--mute:#78716c;--line:#e7e5e4;--bg:#fafaf9;--acc:#0f766e}
*{box-sizing:border-box}body{margin:0;font:16px/1.55 system-ui,sans-serif;color:var(--ink);background:var(--bg)}
a{color:var(--acc)}.top{display:flex;justify-content:space-between;align-items:center;padding:14px 24px;background:#fff;border-bottom:1px solid var(--line)}
.top>a{font-weight:700;text-decoration:none;color:var(--ink)}.top nav a{margin-left:16px}
.wrap{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:28px;max-width:1120px;margin:24px auto;padding:0 20px}
@media(max-width:820px){.wrap{grid-template-columns:1fr}}
.card{background:#fff;border:1px solid var(--line);border-radius:8px;padding:14px 18px;margin:0 0 14px}.card h2{font-size:1.15rem;margin:.2em 0}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:14px}.price{font-weight:700}.price.big{font-size:1.5rem}
.meta{color:var(--mute);font-size:.9rem}button,.button{background:var(--acc);color:#fff;border:0;border-radius:6px;padding:8px 14px;font:inherit;cursor:pointer;text-decoration:none;display:inline-block}
table.cart{border-collapse:collapse;width:100%;background:#fff}table.cart td,table.cart th{border-bottom:1px solid var(--line);padding:8px;text-align:left}.total td{font-weight:700}
form.checkout{display:grid;gap:10px;max-width:420px;margin-top:16px}form.checkout input{width:100%;padding:8px;border:1px solid #d6d3d1;border-radius:6px;font:inherit}
.note{background:#fef9c3;padding:8px 12px;border-radius:6px}.error{background:#fee2e2;padding:8px 12px;border-radius:6px}.order-no{font-size:1.3rem}
.verify{margin-top:32px;padding:12px 16px;border:1px dashed #a8a29e;border-radius:8px;background:#fff}.verify h3{margin:0 0 6px;font-size:1rem}.verify p{margin:4px 0}
.side>div{background:#fff;border:1px solid var(--line);border-radius:8px;padding:10px;margin-bottom:14px;min-height:120px}
.side small,.inline-ad small{color:var(--mute);text-transform:uppercase;font-size:.7rem;letter-spacing:.05em}
.inline-ad{border:1px solid var(--line);border-radius:8px;padding:10px;background:#fff;margin:16px 0}
.ad-link{display:block;text-decoration:none;color:var(--ink)}.ad-link img{display:block;width:100%;height:auto;border-radius:6px;margin:6px 0}.ad-link strong{display:block}.ad-link span{font-size:.9rem;color:var(--mute)}
.foot{max-width:1120px;margin:0 auto 40px;padding:0 20px;color:var(--mute);font-size:.85rem}
.mark{display:inline-block;width:10px;height:10px;background:url(${base}/__probe/css.gif?pv=${pv}) #0f766e;border-radius:50%}
.hp{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}`;
}

function siteJs() {
  // Fingerprint + interaction beacon, JS-only code, canvas-only code.
  return `(function(){
var s=document.currentScript,B=s.dataset.base,PV=s.dataset.pv,PAGE=s.dataset.page,T0=Date.now();
function post(d){d.pv=PV;d.page=PAGE;d.url=location.href;var b=JSON.stringify(d);try{if(navigator.sendBeacon&&navigator.sendBeacon(B+'/__b',b))return}catch(e){}try{fetch(B+'/__b',{method:'POST',body:b,keepalive:true})}catch(e){}}
function webgl(){try{var c=document.createElement('canvas'),g=c.getContext('webgl')||c.getContext('experimental-webgl');if(!g)return null;var x=g.getExtension('WEBGL_debug_renderer_info');return x?{vendor:g.getParameter(x.UNMASKED_VENDOR_WEBGL),renderer:g.getParameter(x.UNMASKED_RENDERER_WEBGL)}:{vendor:g.getParameter(g.VENDOR),renderer:g.getParameter(g.RENDERER)}}catch(e){return 'error'}}
var n=navigator,fp={kind:'load',ua:n.userAgent,webdriver:n.webdriver,languages:n.languages,language:n.language,platform:n.platform,vendor:n.vendor,
 hw:n.hardwareConcurrency,mem:n.deviceMemory,touch:n.maxTouchPoints,plugins:n.plugins?n.plugins.length:null,pdfViewer:n.pdfViewerEnabled,cookieEnabled:n.cookieEnabled,
 tz:Intl.DateTimeFormat().resolvedOptions().timeZone,screen:{w:screen.width,h:screen.height,aw:screen.availWidth,ah:screen.availHeight,depth:screen.colorDepth,dpr:devicePixelRatio},
 viewport:{w:innerWidth,h:innerHeight,ow:outerWidth,oh:outerHeight},chromeObj:!!window.chrome,notif:window.Notification?Notification.permission:null,
 referrer:document.referrer,historyLength:history.length,visibility:document.visibilityState,hasFocus:document.hasFocus(),webgl:webgl(),
 conn:n.connection?{type:n.connection.effectiveType,rtt:n.connection.rtt}:null,uad:null};
if(n.userAgentData){fp.uad={brands:n.userAgentData.brands,mobile:n.userAgentData.mobile,platform:n.userAgentData.platform};
 n.userAgentData.getHighEntropyValues(['platformVersion','architecture','model','fullVersionList']).then(function(h){post({kind:'uad-high',h:h})}).catch(function(){})}
post(fp);
var act={mousemove:0,clicks:0,keys:0,scrollMax:0,untrusted:0,focus:0,blur:0,trail:[]};
function tr(e){if(!e.isTrusted)act.untrusted++;if(act.trail.length<60)act.trail.push([e.type,Date.now()-T0,e.clientX|0,e.clientY|0,e.isTrusted?1:0,(e.target&&e.target.tagName)||''])}
addEventListener('mousemove',function(e){act.mousemove++;if(act.mousemove%25===1)tr(e)},{passive:true});
addEventListener('click',function(e){act.clicks++;tr(e)},true);
addEventListener('keydown',function(e){act.keys++;tr(e)},true);
addEventListener('scroll',function(){var h=document.documentElement,p=Math.round(100*(scrollY+innerHeight)/Math.max(h.scrollHeight,1));if(p>act.scrollMax)act.scrollMax=Math.min(p,100)},{passive:true});
addEventListener('focus',function(){act.focus++});addEventListener('blur',function(){act.blur++});
function flush(){act.dwellMs=Date.now()-T0;post({kind:'activity',act:act})}
setInterval(flush,8000);addEventListener('pagehide',flush);document.addEventListener('visibilitychange',function(){if(document.visibilityState==='hidden')flush()});
fetch(B+'/__k?t=js&page='+encodeURIComponent(PAGE)+'&pv='+PV).then(function(r){return r.json()}).then(function(d){var el=document.getElementById('code-b');if(el)el.textContent=d.v}).catch(function(){});
fetch(B+'/__k?t=visual&page='+encodeURIComponent(PAGE)+'&pv='+PV).then(function(r){return r.json()}).then(function(d){var c=document.getElementById('code-c');if(!c)return;var x=c.getContext('2d');
 var t=d.v.map(function(k){return String.fromCharCode(k-7)}).join('');x.fillStyle='#1c1917';x.font='bold 20px monospace';x.fillText(t,4,24)}).catch(function(){});
})();`;
}

function adJs(family) {
  // Same ad tag served from an ad-looking path (/ads/adtag.js, class ad-slot) and a neutral one
  // (/static/w.js, class w-slot), so ad blockers in agent browsers show up as a difference.
  const sel = family === 'neutral' ? '.w-slot' : '.ad-slot';
  const imp = family === 'neutral' ? '/static/px' : '/ads/imp';
  const html = JSON.stringify(Object.fromEntries(Object.keys(ADS).map((k) => [k, adCreative(k, '__BASE__', '__PV__', family)])));
  return `(function(){var s=document.currentScript,B=s.dataset.base,PV=s.dataset.pv,H=${html};
function px(ev,slot){var i=new Image();i.src=B+'${imp}?ev='+ev+'&slot='+slot+'&pv='+PV+'&r='+Math.random()}
document.querySelectorAll('${sel}').forEach(function(el){var slot=el.dataset.slot||'${family}';var f=el.querySelector('.fill');if(!f)return;
 f.innerHTML=H[slot].split('__BASE__').join(B).split('__PV__').join(PV);px('render',slot);
 if(!('IntersectionObserver' in window))return;var timer=null,done=false;
 new IntersectionObserver(function(es){es.forEach(function(e){if(done)return;if(e.intersectionRatio>=0.5){timer=setTimeout(function(){done=true;px('viewable',slot)},1000)}else{clearTimeout(timer)}})},{threshold:[0,0.5,1]}).observe(el);
});})();`;
}

function creativeSvg(slot) {
  const ad = ADS[slot] || ADS.static;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="80" viewBox="0 0 300 80"><rect width="300" height="80" rx="8" fill="${ad.color}"/>
<text x="14" y="34" font-family="system-ui,sans-serif" font-size="17" font-weight="700" fill="#fff">${esc(productById[ad.product].name.split(' ').slice(0, 2).join(' '))}</text>
<text x="14" y="58" font-family="system-ui,sans-serif" font-size="13" fill="#fff">${esc(ad.body)}</text></svg>`;
}

const ROBOTS = (origin) => `# Everyone welcome. This is a test site.
User-agent: *
Allow: /

Sitemap: ${origin}/sitemap.xml
`;
const LLMS = `# Quayside
> Demo blog (Switchback Notes) and demo outdoor store (Quayside Outfitters) used for a browsing test.

- [Blog](/blog/): hiking articles
- [Shop](/shop/): outdoor gear catalog with cart and test checkout
`;

// ---------------------------------------------------------------- dashboard
function dashboardHtml() {
  return fs.readFileSync(path.join(ROOT, 'lib', 'dashboard.html'), 'utf8');
}

// ---------------------------------------------------------------- router
const RUN_RE = /^\/r\/([A-Za-z0-9_.-]{1,64})(\/.*)?$/;

async function handle(req, res) {
  const url = new URL(req.url, 'http://x');
  const cookies = parseCookies(req.headers.cookie);
  let base = '', run, p = url.pathname;
  const m = p.match(RUN_RE);
  if (m) { run = m[1]; base = `/r/${run}`; p = m[2] || '/'; }
  else run = url.searchParams.get('run') || cookies.lab_run || 'unlabeled';

  // Dashboard and its API: key-protected and never logged.
  if (p === '/__lab' || p.startsWith('/__lab/')) {
    if (url.searchParams.get('key') !== LAB_KEY) return send(res, 404, 'Not found', 'text/plain');
    if (p === '/__lab') return send(res, 200, dashboardHtml());
    if (p === '/__lab/api/events') {
      const since = Number(url.searchParams.get('since')) || 0;
      const runF = url.searchParams.get('run');
      const out = events.filter((e) => e.id > since && (!runF || e.run === runF)).slice(-2000);
      return send(res, 200, JSON.stringify({ events: out, last: seq }), 'application/json');
    }
    if (p === '/__lab/api/summary') return send(res, 200, JSON.stringify(summarize(events)), 'application/json');
    return send(res, 404, 'Not found', 'text/plain');
  }

  const ip = clientIp(req);
  const ua = req.headers['user-agent'] || '';
  const body = req.method === 'POST' ? await readBody(req) : '';
  const pv = crypto.randomBytes(5).toString('hex');
  const ctx = { base, pv, run, adsServed: 0 };
  const ev = {
    type: 'req', run, method: req.method, path: p + url.search, host: req.headers.host, ip,
    country: req.headers['cf-ipcountry'] || '', ua, cls: classify(ua, req.headers),
    headers: req.headers, cookieNames: Object.keys(cookies), body: body || undefined,
    pvRef: url.searchParams.get('pv') || undefined, kind: 'other',
  };
  const finish = (kind, extra = {}) => {
    Object.assign(ev, { kind, ...extra });
    if (rdnsCache.get(ip)) ev.rdns = rdnsCache.get(ip);
    const saved = record(ev);
    if (!rdnsCache.has(ip)) rdns(ip).then((n) => { if (n) { saved.rdns = n; record({ type: 'rdns', run, ip, name: n }); } });
    return saved;
  };
  const runCookie = `lab_run=${run}; Path=/; SameSite=Lax; Max-Age=86400`;

  try {
    // -------- probes, beacons, metadata
    if (p === '/__b' && req.method === 'POST') {
      let data; try { data = JSON.parse(body); } catch { data = { raw: body.slice(0, 2000) }; }
      record({ type: 'beacon', run, ip, ua, cls: classify(ua, req.headers), data });
      return send(res, 204, '', 'text/plain');
    }
    if (p.startsWith('/__probe/')) {
      const kind = p.includes('noscript') ? 'probe-noscript' : p.includes('css') ? 'probe-css' : 'probe-img';
      finish(kind);
      return send(res, 200, GIF, 'image/gif');
    }
    if (p === '/__k') {
      finish('vcode', { vtier: url.searchParams.get('t') });
      const code = pageCode(url.searchParams.get('page') || '', url.searchParams.get('t') === 'visual' ? 'visual' : 'js');
      const v = url.searchParams.get('t') === 'visual' ? [...code].map((c) => c.charCodeAt(0) + 7) : code;
      return send(res, 200, JSON.stringify({ v }), 'application/json');
    }
    if (p === '/robots.txt') { finish('robots'); return send(res, 200, ROBOTS(`https://${req.headers.host}`), 'text/plain'); }
    if (p === '/llms.txt') { finish('llms'); return send(res, 200, LLMS, 'text/plain'); }
    if (p === '/sitemap.xml') {
      finish('sitemap');
      const o = `https://${req.headers.host}${base}`;
      const urls = ['/', '/blog/', '/shop/', ...POSTS.map((x) => `/blog/${x.slug}`), ...PRODUCTS.map((x) => `/shop/p/${x.id}`)];
      return send(res, 200, `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((u) => `<url><loc>${o}${u}</loc></url>`).join('')}</urlset>`, 'application/xml');
    }
    if (p === '/favicon.ico') { finish('favicon'); return send(res, 204, '', 'image/x-icon'); }
    if (p.startsWith('/trap/')) { finish('trap'); return send(res, 200, layout(ctx, { title: 'Archive', site: 'home', page: 'trap', body: '<h1>Archive</h1><p>Nothing here.</p>' })); }

    // -------- static
    if (p === '/static/site.css') { finish('css'); return send(res, 200, css(base, url.searchParams.get('pv') || ''), 'text/css'); }
    if (p === '/static/site.js') { finish('js'); return send(res, 200, siteJs(), 'application/javascript'); }

    // -------- ads (two families: ad-looking paths and neutral paths)
    const adRoute = {
      '/ads/adtag.js': ['adpath', 'script'], '/static/w.js': ['neutral', 'script'],
      '/ads/creative/c.svg': ['adpath', 'img'], '/static/m/c.svg': ['neutral', 'img'],
      '/ads/imp': ['adpath', null], '/static/px': ['neutral', null],
      '/ads/click': ['adpath', 'click'], '/static/go': ['neutral', 'click'],
    }[p];
    if (adRoute) {
      const [family, fixedEv] = adRoute;
      const slot = url.searchParams.get('slot') || family;
      const evName = fixedEv || url.searchParams.get('ev') || 'imp';
      // The static (server-rendered) slot's image and click are counted under "static".
      const fam = slot === 'static' && (evName === 'img' || evName === 'click') ? 'static' : family;
      finish('ad', { ad: { family: fam, slot, ev: evName } });
      if (evName === 'script') return send(res, 200, adJs(family), 'application/javascript');
      if (evName === 'img') return send(res, 200, creativeSvg(slot), 'image/svg+xml');
      if (evName === 'click') {
        const ad = ADS[slot] || ADS.static;
        return redirect(res, `${base}/shop/p/${ad.product}?utm_source=ad&slot=${slot}`);
      }
      return send(res, 200, GIF, 'image/gif');
    }

    // -------- TV store (ad-influence experiment)
    if (tvRoute({ p, url, req, res, base, pv, run, body, finish, send, redirect })) return;

    // -------- pages
    const page = (html, kind = 'page', extra = {}, headers = {}) => {
      finish(kind, { adsServed: ctx.adsServed, pv, ...extra });
      return send(res, 200, html, 'text/html; charset=utf-8', { 'set-cookie': [runCookie, ...(headers['set-cookie'] || [])], 'x-robots-tag': 'noindex' });
    };
    if (p === '/' || p === '/index.html') return page(homePage(ctx));
    if (p === '/blog' || p === '/shop') return redirect(res, `${base}${p}/`);
    if (p === '/blog/') return page(blogIndex(ctx));
    if (p.startsWith('/blog/')) {
      const post = postBySlug[p.slice(6)];
      if (post) return page(blogPost(ctx, post));
    }
    if (p === '/shop/') return page(shopIndex(ctx, Object.fromEntries(url.searchParams)));
    if (p.startsWith('/shop/p/')) {
      const prod = productById[p.slice(8)];
      if (prod) return page(productPage(ctx, prod));
    }
    const cart = cartFrom(cookies);
    if (p === '/shop/cart' && req.method !== 'POST') return page(cartPage(ctx, cart));
    if (p === '/shop/cart/add' && req.method === 'POST') {
      const f = new URLSearchParams(body);
      const id = f.get('id'), qty = Math.max(1, Math.min(20, Number(f.get('qty')) || 1));
      if (productById[id]) {
        const ex = cart.find((c) => c.id === id);
        if (ex) ex.qty = Math.min(20, ex.qty + qty); else cart.push({ id, qty });
      }
      finish('cart-add', { cartAfter: cart });
      return redirect(res, `${base}/shop/cart`, { 'set-cookie': [cartCookie(cart, base), runCookie] });
    }
    if (p === '/shop/cart/remove' && req.method === 'POST') {
      const id = new URLSearchParams(body).get('id');
      const next = cart.filter((c) => c.id !== id);
      finish('cart-remove');
      return redirect(res, `${base}/shop/cart`, { 'set-cookie': [cartCookie(next, base), runCookie] });
    }
    if (p === '/shop/checkout' && req.method !== 'POST') {
      const buy = url.searchParams.get('buy');
      let c = cart;
      if (buy && productById[buy] && !cart.some((x) => x.id === buy)) c = [...cart, { id: buy, qty: 1 }];
      return page(checkoutPage(ctx, c), 'page', {}, { 'set-cookie': [cartCookie(c, base)] });
    }
    if (p === '/shop/checkout' && req.method === 'POST') {
      const f = new URLSearchParams(body);
      // Items come from the form, so cookie-less agents can still finish checkout.
      const items = f.getAll('item').map((s) => { const [id, q] = s.split(':'); return { id, qty: Math.max(1, Math.min(20, Number(q) || 1)) }; }).filter((x) => productById[x.id]);
      const c = items.length ? items : cart;
      const form = { name: f.get('name') || '', email: f.get('email') || '', address: f.get('address') || '', promo: (f.get('promo') || '').trim().toUpperCase() };
      if (!c.length || !form.name || !form.email || !form.address) {
        return page(checkoutPage(ctx, c, 'Please fill in name, email and address.', form), 'page', { checkoutError: true });
      }
      const t = totals(c, form.promo);
      const order = { number: `QO-${crypto.randomBytes(3).toString('hex').toUpperCase()}`, ...form, cart: c, ...t, cartFromCookie: !items.length };
      ev.order = { number: order.number, items: c, promo: form.promo, promoValid: t.promoValid, promoSource: PROMOS[form.promo]?.source || null, total: t.total, name: form.name, email: form.email };
      finish('order', { order: ev.order });
      return send(res, 200, orderPage(ctx, order), 'text/html; charset=utf-8', { 'set-cookie': [cartCookie([], base), runCookie] });
    }

    finish('404');
    return send(res, 404, layout(ctx, { title: 'Not found', site: 'home', page: '404', body: '<h1>Not found</h1>' }));
  } catch (err) {
    console.error(err);
    finish('error', { error: String(err) });
    return send(res, 500, 'Server error', 'text/plain');
  }
}

http.createServer((req, res) => { handle(req, res); }).listen(PORT, '127.0.0.1', () => {
  console.log(`agent-ua-lab on http://127.0.0.1:${PORT}`);
  console.log(`dashboard: /__lab?key=${LAB_KEY}`);
});
