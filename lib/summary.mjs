// Fold the event log into one summary per run label.

function blank(run) {
  return {
    run, first: null, last: null, requests: 0, pages: [], uas: {}, classes: {}, ips: {},
    resources: { css: 0, js: 0, adtagJs: 0, neutralJs: 0, imgProbe: 0, cssProbe: 0, noscriptProbe: 0, vcode: 0 },
    meta: { robots: 0, llms: 0, sitemap: 0, favicon: 0, trap: 0 },
    js: false, fingerprint: null, activity: { mousemove: 0, clicks: 0, keys: 0, scrollMax: 0, untrusted: 0, dwellMs: 0 },
    cookiesReturned: false, cartAdds: 0, orders: [],
    ads: {
      static: { served: 0, img: 0, click: 0 },
      adpath: { script: 0, render: 0, img: 0, viewable: 0, click: 0 },
      neutral: { script: 0, render: 0, img: 0, viewable: 0, click: 0 },
    },
  };
}

export function summarize(events) {
  const runs = new Map();
  for (const e of events) {
    let r = runs.get(e.run);
    if (!r) runs.set(e.run, (r = blank(e.run)));
    r.first ??= e.ts;
    r.last = e.ts;

    if (e.type === 'beacon') {
      r.js = true;
      const d = e.data || {};
      if (d.kind === 'load') r.fingerprint = d;
      if (d.kind === 'activity' && d.act) {
        const a = r.activity;
        a.mousemove = Math.max(a.mousemove, d.act.mousemove || 0);
        a.clicks = Math.max(a.clicks, d.act.clicks || 0);
        a.keys = Math.max(a.keys, d.act.keys || 0);
        a.scrollMax = Math.max(a.scrollMax, d.act.scrollMax || 0);
        a.untrusted = Math.max(a.untrusted, d.act.untrusted || 0);
        a.dwellMs = Math.max(a.dwellMs, d.act.dwellMs || 0);
      }
      continue;
    }
    if (e.type !== 'req') continue;

    r.requests++;
    r.uas[e.ua || '(none)'] = (r.uas[e.ua || '(none)'] || 0) + 1;
    const cl = `${e.cls.label} [${e.cls.kind}]`;
    r.classes[cl] = (r.classes[cl] || 0) + 1;
    const ipKey = `${e.ip}${e.country ? ' ' + e.country : ''}${e.rdns ? ' (' + e.rdns + ')' : ''}`;
    r.ips[ipKey] = (r.ips[ipKey] || 0) + 1;
    if (e.cookieNames?.length) r.cookiesReturned = true;

    switch (e.kind) {
      case 'page': r.pages.push(`${e.method} ${e.path}`); break;
      case 'css': r.resources.css++; break;
      case 'js': r.resources.js++; break;
      case 'probe-img': r.resources.imgProbe++; break;
      case 'probe-css': r.resources.cssProbe++; break;
      case 'probe-noscript': r.resources.noscriptProbe++; break;
      case 'vcode': r.resources.vcode++; r.js = true; break;
      case 'robots': r.meta.robots++; break;
      case 'llms': r.meta.llms++; break;
      case 'sitemap': r.meta.sitemap++; break;
      case 'favicon': r.meta.favicon++; break;
      case 'trap': r.meta.trap++; break;
      case 'cart-add': r.cartAdds++; break;
      case 'order': r.orders.push(e.order); break;
      case 'ad': {
        const fam = r.ads[e.ad.family];
        if (!fam) break;
        if (e.ad.ev === 'script') {
          fam.script++;
          if (e.ad.family === 'adpath') r.resources.adtagJs++;
          else r.resources.neutralJs++;
        } else if (e.ad.ev in fam) fam[e.ad.ev]++;
        break;
      }
    }
    if (e.kind === 'page' && e.adsServed) r.ads.static.served += e.adsServed;
  }
  return [...runs.values()].sort((a, b) => (a.last < b.last ? 1 : -1));
}
