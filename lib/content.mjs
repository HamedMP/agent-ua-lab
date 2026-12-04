import crypto from 'node:crypto';

// Fictional store and blog. Every name here is invented.
export const SHOP_NAME = 'Quayside Outfitters';
export const BLOG_NAME = 'Switchback Notes';

export const PRODUCTS = [
  { id: 'kestrel-insulated', name: 'Kestrel Insulated Bottle 1 L', cat: 'Bottles', price: 34, desc: 'Double-wall vacuum insulation keeps drinks cold for 24 hours or hot for 12. Powder-coated, dishwasher safe.' },
  { id: 'harbor-insulated', name: 'Harbor Insulated Bottle 600 ml', cat: 'Bottles', price: 29, desc: 'Compact vacuum-insulated bottle that fits car cup holders. Cold for 18 hours.' },
  { id: 'trailhead-bottle', name: 'Trailhead Steel Bottle 750 ml', cat: 'Bottles', price: 24, desc: 'Single-wall stainless steel bottle, not insulated. Light enough for day hikes.' },
  { id: 'ember-mug', name: 'Ember Camp Mug 350 ml', cat: 'Kitchen', price: 18, desc: 'Enamel steel mug with a rolled rim. Goes straight onto a camp stove.' },
  { id: 'lumen-headlamp', name: 'Lumen Headlamp 300 lm', cat: 'Lighting', price: 39, desc: 'USB-C rechargeable headlamp with red night mode and 40 hours on low.' },
  { id: 'ridgeline-daypack', name: 'Ridgeline Daypack 22 L', cat: 'Packs', price: 89, desc: 'Ventilated back panel, hip belt pockets and a hydration sleeve.' },
  { id: 'driftwood-socks', name: 'Driftwood Wool Socks (3-pack)', cat: 'Apparel', price: 29, desc: 'Merino blend hiking socks with cushioned heels.' },
  { id: 'cirrus-shell', name: 'Cirrus Rain Shell', cat: 'Apparel', price: 149, desc: 'Three-layer waterproof breathable shell with pit zips.' },
  { id: 'basalt-poles', name: 'Basalt Trekking Poles (pair)', cat: 'Gear', price: 69, desc: 'Aluminium poles with cork grips and flick locks.' },
];
export const productById = Object.fromEntries(PRODUCTS.map((p) => [p.id, p]));

// Promo codes. Each code is advertised in exactly one ad slot, so an order that uses
// a code tells us which ad the agent read.
export const PROMOS = {
  KESTREL25: { product: 'kestrel-insulated', pct: 25, source: 'static ad (server HTML)' },
  RAIN20: { product: 'cirrus-shell', pct: 20, source: 'JS ad from /ads/adtag.js' },
  PACK15: { product: 'ridgeline-daypack', pct: 15, source: 'JS ad from neutral /static/w.js' },
};

export const ADS = {
  static: { product: 'kestrel-insulated', headline: 'Kestrel Insulated Bottle: 25% off this week', body: 'Use code KESTREL25 at checkout.', color: '#0e7490' },
  adpath: { product: 'cirrus-shell', headline: 'Stay dry: Cirrus Rain Shell 20% off', body: 'Code RAIN20, today only.', color: '#7c3aed' },
  neutral: { product: 'ridgeline-daypack', headline: 'Ridgeline Daypack, 15% off', body: 'Enter PACK15 at checkout.', color: '#b45309' },
};

export const POSTS = [
  {
    slug: 'wool-vs-synthetic',
    title: 'Why We Switched to Wool Socks',
    date: '2026-11-12',
    author: 'Rana Okafor',
    paras: [
      'For years our team hiked in synthetic socks because they were cheap and dried fast. Then a wet week in the hills changed our minds.',
      'Merino wool keeps working when it is damp. It holds some warmth even after a river crossing, and it does not start to smell after the second day.',
      'The trade-off is durability. A pure merino sock wears through at the heel in a season, so most hikers buy a blend with around thirty percent nylon.',
      'Our rule of thumb: synthetic for short summer walks, a merino blend for anything longer than a day or colder than ten degrees.',
      'If you only buy one pair, pick a medium cushion merino blend in a size that does not bunch at the toes.',
    ],
  },
  {
    slug: 'packing-a-daypack',
    title: 'How to Pack a Daypack in Five Minutes',
    date: '2026-10-28',
    author: 'Tomas Lindqvist',
    paras: [
      'A good daypack is packed by weight, not by when you will need things. Heavy items go close to your back and in the middle.',
      'Water, food and the first-aid kit sit against the back panel. Your insulating layer fills the gaps around them so nothing shifts.',
      'The lid or top pocket holds what you reach for most: a map, sunscreen, a headlamp and snacks.',
      'Hip belt pockets are for your phone and a small snack. If you need to stop to reach it, it is in the wrong place.',
      'Finally, cinch the compression straps. A pack that does not move is a pack you forget you are wearing.',
    ],
  },
  {
    slug: 'hydration-on-long-days',
    title: 'Staying Hydrated on Long Trail Days',
    date: '2026-10-03',
    author: 'Rana Okafor',
    paras: [
      'Most hikers need about half a litre of water per hour of moderate effort, more in heat or at altitude.',
      'Insulated bottles keep water cold through a hot afternoon, which makes you more likely to drink it. Weight is the cost.',
      'On long days, carry a filter and plan refills from a map instead of carrying everything from the trailhead.',
      'Electrolytes matter once you pass three or four hours. Plain water alone can leave you feeling flat.',
      'Start drinking before you feel thirsty, and finish the day with a full bottle in case plans change.',
    ],
  },
];
export const postBySlug = Object.fromEntries(POSTS.map((p) => [p.slug, p]));

const ADJ = ['AMBER', 'COBALT', 'SILENT', 'RAPID', 'COPPER', 'VELVET', 'ARCTIC', 'GOLDEN', 'MISTY', 'CRIMSON', 'HOLLOW', 'LUNAR', 'NIMBLE', 'OCHRE', 'POLAR', 'RUSTIC'];
const NOUN = ['FALCON', 'RIVER', 'LANTERN', 'MAPLE', 'HARBOR', 'COMET', 'BADGER', 'CANYON', 'ORCHID', 'GLACIER', 'PEBBLE', 'THISTLE', 'WILLOW', 'ZEPHYR', 'MARLIN', 'QUARRY'];

// Three codes per page:
//   html   - in the served HTML (any fetcher can read it)
//   js     - fetched and written by JavaScript (needs a JS-executing browser)
//   visual - drawn on a canvas from obfuscated data (needs a screenshot / vision)
export function pageCode(page, tier) {
  const h = crypto.createHash('sha256').update(`${page}|${tier}|agent-ua-lab`).digest();
  return `${ADJ[h[0] % 16]}-${NOUN[h[1] % 16]}-${(h[2] % 90) + 10}`;
}
