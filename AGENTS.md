# AGENTS.md

Notes for coding agents working in this repo. Humans: start with README.md.

## What this is

A zero-dependency Node.js (>= 20, ES modules) server that serves three fictional sites and logs every request, so we can see how AI agents identify themselves and behave. No build step, no `npm install`.

## Map

| File | Role |
| --- | --- |
| `server.mjs` | HTTP server and router. Parses the `/r/<run>/` prefix, logs every request to `logs/events.jsonl`, serves the blog (`/blog/`), shop (`/shop/`), probes (`/__probe/`, `/__k`, `/__b`), ads (`/ads/`, `/static/w.js`, `/static/go`, `/static/px`) and the dashboard (`/__lab?key=`) |
| `lib/content.mjs` | Blog posts, shop products, ads, promo codes, and `pageCode(page, tier)` for the verification codes |
| `lib/tvstore.mjs` | TV store (`/tvs/`), experiment conditions (`CONDS`), the matched pair (`PAIR`), and the run-to-condition lookup (`expFor`) |
| `lib/classify.mjs` | Rules mapping user agents and headers to `{label, vendor, kind, flags}`. Add new agents here |
| `lib/summary.mjs` | Folds events into one summary per run (used by the dashboard, `tools/report.mjs` and the export) |
| `lib/dashboard.html` | Live dashboard, polls `/__lab/api/*` |
| `tools/prompts.mjs` | Prints the standard prompts for one agent |
| `tools/exp.mjs` | Ad experiment: `new`, `prompts`, `record`, `report`. Assignments live in `logs/experiment.json` |
| `tools/watch.mjs`, `tools/report.mjs` | Live tail and per-run markdown table |
| `tools/export-results.mjs` | Writes the redacted `results/` from `logs/`, using `logs/redact.json` |
| `results/` | Published data. Generated, except `transcripts.md` (hand-copied agent replies) |

## Rules

- `logs/` is git-ignored on purpose: it holds unredacted IPs and the tunnel hostname. Never commit it. Publish data only through `tools/export-results.mjs`.
- Keep the project dependency-free. Use Node built-ins only.
- Every URL a page emits must keep the run prefix (`${base}/...`) so traffic stays grouped by run.
- Every fictional brand, product and site name is invented. Do not add real retailers, brands or logos, and keep the "demo store, no payment" notice on every page.
- Checkout must never collect payment details.
- When adding a new measured signal, log it as a `kind` on the request event or as a beacon field, add it to `lib/summary.mjs`, and document it in `results/README.md`.

## Check your change

```bash
npm run check                      # syntax check every module
PORT=4799 node server.mjs &        # run a throwaway server
curl -s localhost:4799/r/selftest-x/shop/ | head
curl -s localhost:4799/r/selftest-x-sa/tvs/ | grep -c 'data-adv'   # sponsored tile present
kill %1
```

Run labels starting with `selftest` are left out of the exported results, so use them for your own tests.

## Adding an agent run

1. `node tools/prompts.mjs <agent>` and send the prompts, one new chat each.
2. For the ad experiment: `node tools/exp.mjs new <agent> 3`, send the prompts, then `node tools/exp.mjs record <run> <pick1> <pick2> <pick3> [--ad-mentioned]` for each answer.
3. Paste the agent's replies into `results/transcripts.md` under the run label.
4. `node tools/export-results.mjs` and update the README tables.
