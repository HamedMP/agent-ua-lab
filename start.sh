#!/usr/bin/env bash
# Start the lab server and a Cloudflare quick tunnel; print the public URL and dashboard link.
set -euo pipefail
cd "$(dirname "$0")"
PORT="${PORT:-4790}"
CLOUDFLARED="${CLOUDFLARED:-$(command -v cloudflared || echo bin/cloudflared)}"
mkdir -p logs

if ! curl -s -o /dev/null "http://127.0.0.1:$PORT/__lab" >/dev/null 2>&1; then
  PORT=$PORT setsid nohup node server.mjs >> logs/server.out 2>&1 < /dev/null &
  sleep 1
fi

if [ -n "${TUNNEL_TOKEN_FILE:-}" ]; then
  # Named tunnel on your own Cloudflare domain (see README).
  pgrep -f "cloudflared.*run --token-file $TUNNEL_TOKEN_FILE" >/dev/null || \
    setsid nohup "$CLOUDFLARED" tunnel --no-autoupdate run --token-file "$TUNNEL_TOKEN_FILE" >> logs/tunnel.out 2>&1 < /dev/null &
  echo "named tunnel started; public hostname is whatever you routed to http://localhost:$PORT"
else
  if ! pgrep -f "cloudflared tunnel --no-autoupdate --url http://127.0.0.1:$PORT" >/dev/null; then
    : > logs/tunnel.out
    setsid nohup "$CLOUDFLARED" tunnel --no-autoupdate --url "http://127.0.0.1:$PORT" >> logs/tunnel.out 2>&1 < /dev/null &
  fi
  for _ in $(seq 1 30); do grep -q 'trycloudflare.com' logs/tunnel.out && break; sleep 1; done
  URL=$(grep -o 'https://[a-z0-9-]*\.trycloudflare\.com' logs/tunnel.out | tail -1)
  echo "$URL" > logs/public-url
  echo "public:    $URL"
  echo "dashboard: $URL/__lab?key=$(cat .lab-key)"
fi
