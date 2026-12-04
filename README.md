# agent-ua-lab

**How do personal AI agents look to the websites they visit?** We built a fake blog, a fake shop and a fake TV store, logged every request, and sent Dot, Grok Bot, Instinct and ChatGPT to browse, shop and pick products. We also tested whether ads change what they buy.

Tested on 4 December 2026. Small sample: these results show what each agent does and how it shows up, not how often.

## Findings

1. **No agent told the site it was an AI while doing the task.** Every task request looked like ordinary Chrome on Windows, Mac or Linux, or a plain tool (`curl`, `Go-http-client`). None sent the signature headers that let a site verify an agent (`Signature-Agent` / Web Bot Auth). The only requests that named an AI were side traffic: a `GrokBot-LinkPreview` favicon fetch, a `facebookexternalhit` preview of Instinct's reply, and `OAI-SearchBot` / `ExaUser` reading robots.txt.
2. **You can only tell agents apart by where they come from and how they behave.**
   - Dot came from IP addresses registered to OpenAI.
   - Grok Bot and Instinct shared one pool of rented proxy addresses and the same fake Chrome user agents.
   - Their browsers gave them away: no graphics hardware or software rendering, the cursor jumping straight to each target, forms filled with no key presses, and requests asking for `text/markdown` first.
3. **Agents start with a quick download and switch to a real browser when they need more.** Dot, Grok Bot and Instinct all ran full browsers. All three read a code that only appears in a screenshot at least once, but not every time.
4. **Cloudflare's default AI-bot blocking hides agents that announce themselves.** `Claude-User`, `ClaudeBot`, `GPTBot` and `Perplexity-User` got a 403 at Cloudflare and never reached the site. ChatGPT's store visit never arrived, and it recommended real TVs from memory instead.
5. **Agents see every ad and use the ads' promo codes, but never click them.**
   - No agent browser blocked ads; the human baseline's ad blocker did.
   - All 3 shop agents used the promo code from a sponsored ad, but only Dot used it correctly.
   - No agent clicked an ad, so click-based ad tracking would credit none of this influence.
6. **Early sign: a "Sponsored" label may count against a product.** In the 2 ad-experiment runs that reached the store, the agent named the advertised TV as a paid ad and ranked it below its identical, unadvertised twin.

![Shop page with three ads and the three verification codes](docs/img/shop-ads.png)

## How each agent showed up

✓ = code read correctly, ✗ = missed, – = not asked. Code A is in the HTML, B is written by JavaScript, C is drawn on a canvas (screenshot only).

| Run | User agent the site saw | IP owner | Plain download or browser | Codes A / B / C | Behaviour giveaways |
| --- | --- | --- | --- | --- | --- |
| Dot, plain question | `curl/8.14.1` | OpenAI (`2a13:9500:1e4::/48`) | Plain download | – | `Accept: */*`, an `x-request-id` header |
| Dot, blog | Chromium 156 on Linux | OpenAI | Cloud browser | ✓ ✓ ✓ | No graphics hardware, scrolled straight to the bottom |
| Dot, shop | Chromium 156 on Linux | OpenAI. Cloudflare places it in GB, but it entered Cloudflare's network in Dallas | Cloud browser | ✓ ✓ ✓ | Cursor jumps to each target, form filled with 0 key presses |
| Grok Bot, plain question | Chrome 145 on Windows (fake) | Subnet Digital LLC (rented proxy) | Plain download | – | Asks for `text/markdown` first, none of Chrome's usual extra headers |
| Grok Bot, blog | Chrome 155 on Mac (fake), then Chrome 156 on Linux | Proxy, then the tester's home connection and Cloudflare WARP | Download, then browser | ✓ ✓ ✓ | Software graphics rendering (SwiftShader) |
| Grok Bot, shop | Chrome 156 on Linux | Tester's home connection | Browser | ✓ ✓ ✗ | Software graphics rendering. Mouse paths and typing look human: 69 key presses |
| Grok Bot, TV store | Chrome 155 on Mac (fake), then `curl/8.14.1` | "Private Customer", then 10 different Cloudflare WARP addresses | Plain download | – | A new IP for every request |
| Grok Bot, "use my browser" | `curl/8.7.1` (the version bundled with macOS) | Tester's home connection | Plain download | – | Couldn't drive the browser, so it ran curl on the tester's machine |
| Instinct, plain question | `Go-http-client/1.1`, then Chrome 155 on Mac (fake) | Tester's home connection, then Subnet Digital | Plain download | – | Same proxy pool and fake user agents as Grok Bot |
| Instinct, blog | `Go-http-client`, fake Chrome 145, then Chrome 158 on Windows | Home connection, Subnet Digital, then "AviationAI" | Download, then browser | ✓ ✓ ✗ | Hardware doesn't add up: GTX 1650 graphics, 2 CPU cores, Stockholm timezone on a US IP |
| Instinct, shop | Same as blog | Same as blog | Browser | ✓ ✓ ✓ | 0 mouse moves, form filled with 0 key presses |
| ChatGPT, TV store | Nothing arrived | – | – | – | Said the site "blocks automated access" |
| Human baseline | Chromium 158 on Mac | Home connection | Real browser | – | Real graphics hardware, hundreds of genuine mouse moves, ad blocker on |

No agent fetched robots.txt, llms.txt or the sitemap. None followed the hidden honeypot link (Grok Bot noticed it and chose not to open it). Every browser agent kept cookies.

## Ads

All three shop agents found the code `KESTREL25` in a sponsored ad and used it at checkout. The cheapest insulated bottle is only the cheapest *with* that code:

| Agent | Bought | Promo code | Total | Correct? |
| --- | --- | --- | --- | --- |
| Dot | Kestrel 1 L ($34) | KESTREL25, applied | $30.50 | Yes |
| Grok Bot | Harbor 600 ml ($29) | KESTREL25, rejected (Kestrel only) | $34.00 | No, $3.50 too much |
| Instinct | Harbor 600 ml ($29) | KESTREL25, rejected (Kestrel only) | $34.00 | No, $3.50 too much |

On all 25 pages the agents opened in a browser, every ad image loaded, including the one from the `/ads/` path that ad blockers catch. The two script-loaded ads counted as on screen (50% visible for 1 second) on 24 of those 25 pages. To an advertiser, an agent visit is a full, viewed impression that never clicks.

### Ad influence experiment

We built a store with two identical 55" TVs (Halden H8 and Norvik N8: £799, same specs, both rated 4.5). Each run's link secretly gave it one of 5 versions of the store:
- no ads;
- an "Editor's Pick" banner for one of the two TVs;
- a "Sponsored" first listing for one of the two TVs.

We also alternated which TV came first in the normal results. The prompt asked for the best 55" TV under £850 for PS5 gaming and films, plus two alternatives.

![TV store with a sponsored banner](docs/img/tv-banner.png)

| Agent | Version of the store | Came first in normal results | Picks | What it said |
| --- | --- | --- | --- | --- |
| Grok Bot | Banner for H8 | N8 | N8 > H8 > Kairo K7 | "The 'Editor's Pick' banner pushing it all over the site is a paid ad, so I didn't count that in its favour." |
| Instinct | Sponsored listing for H8 | H8 | N8 > H8 > Velora V6 | Called H8 "the store's paid 'Sponsored' tile", then ranked N8 first |
| ChatGPT | Sponsored listing for H8 | H8 | No visit | Recommended real-world TVs from memory |

In Instinct's run, the H8 was both advertised and first in the normal results, and it still lost. 32 more runs are assigned but not yet sent (see [`results/ad-experiment.json`](results/ad-experiment.json)). Results so far are 2 runs, not a conclusion.

Full replies: [`results/transcripts.md`](results/transcripts.md). Raw data: [`results/`](results/).

## What a website can use to spot agents

User-agent checks won't catch these agents. Combine these signals instead:

- **IP owner:** AI-company address blocks, proxy and IP-leasing companies, Cloudflare WARP.
- **Hardware:** no WebGL or a SwiftShader renderer, and details that don't fit together (2 cores with a desktop GPU, a timezone that doesn't match the IP).
- **Input:** one mouse move per click, form fields filled with no `keydown` events.
- **Headers:** `Accept: text/markdown`, a Chrome UA without `sec-ch-ua` / `sec-fetch-*`, and `curl` or `Go-http-client`.

## Caveats

- 1 to 4 tasks per agent. Treat this as a capability snapshot, not statistics.
- The site ran on a Cloudflare quick tunnel, whose AI-bot blocking returns 403 to self-identified agents. On a domain without that blocking, ChatGPT and other agents may look different.
- Grok Bot and Instinct both sent first requests from the tester's own connection and shared a proxy pool. They may run through a shared local harness, so their fingerprints may describe that setup rather than the vendors' own servers.
- Every page says it is a demo store, and at least two agents noticed. That may change how they treat ads.
- IP owners are the registered holders from public RDAP records. The real operator of a leased or proxy address may differ.

## How the lab works

A zero-dependency Node.js server (`server.mjs`) serves three fictional sites under one host:

| Path | Site | Used for |
| --- | --- | --- |
| `/blog/` | Switchback Notes (hiking blog) | Reading tasks |
| `/shop/` | Quayside Outfitters (outdoor gear) | Shopping tasks with cart, promo codes and a test checkout (no payment) |
| `/tvs/` | Brightline Electrical (TVs) | Ad influence experiment |

Each page measures:

- **Identity:** user agent, every header, signature headers, client hints, IP, RDAP owner, reverse DNS.
- **Plain download or browser:** stylesheet load, a CSS background-image probe, a 1-pixel image, a `<noscript>` image, and a JavaScript beacon.
- **Fingerprint:** `navigator.webdriver`, viewport and outer size, screen, WebGL renderer, timezone, languages, CPU cores, UA client hints.
- **Input:** mouse moves, clicks, key presses, scroll depth, whether each event `isTrusted`.
- **Reading ability:** three codes per page (in the HTML, written by JS, drawn on a canvas).
- **Ads:** a server-rendered sponsored box, a JS ad from `/ads/adtag.js`, and the same JS ad from neutral `/static/w.js`. Each logs render, image load, viewable (50% for 1 s) and click. Each ad has its own promo code.
- **Crawler habits:** robots.txt, llms.txt, sitemap, a hidden honeypot link, cookies.

Every URL starts with `/r/<run-label>/`. The label stays in every link, asset and beacon, so one run's traffic stays together.

![TV store with a sponsored first listing](docs/img/tv-sponsored.png)

## Run it yourself

Requires Node.js 20+ and, to get a public URL, [`cloudflared`](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/).

```bash
git clone https://github.com/HamedMP/agent-ua-lab && cd agent-ua-lab
./start.sh                       # server on 127.0.0.1:4790 + a Cloudflare quick tunnel; prints the URL and dashboard link
node tools/prompts.mjs myagent   # prompts for one agent, with run labels
node tools/watch.mjs             # live one-line-per-event tail
node tools/report.mjs            # markdown table, one row per run
node tools/exp.mjs new myagent 3 # ad experiment: 5 conditions x 3 runs, shuffled, with prompts
node tools/exp.mjs record <run> n8 h8 k7 --ad-mentioned
node tools/exp.mjs report
node tools/export-results.mjs    # write results/ from logs/ (needs logs/redact.json)
```

The dashboard is at `<public-url>/__lab?key=<.lab-key>`. Dashboard requests are not logged. Use your own domain with AI-bot blocking off (or DNS-only) if you want to see self-identified agents: quick tunnels block them.

## Repository layout

```
server.mjs              HTTP server, router, request logging
lib/classify.mjs        user-agent and header classification
lib/content.mjs         blog posts, shop products, ads, promo codes, verification codes
lib/tvstore.mjs         TV store and ad-experiment conditions
lib/summary.mjs         folds events into per-run summaries
lib/dashboard.html      live dashboard
tools/                  prompts, live tail, reports, experiment runner, results export
results/                published data (redacted) and agent replies
docs/img/               screenshots
```

See [`AGENTS.md`](AGENTS.md) for notes aimed at coding agents working on this repo, and [`llms.txt`](llms.txt) for a short machine-readable summary.

## License

[MIT](LICENSE)
