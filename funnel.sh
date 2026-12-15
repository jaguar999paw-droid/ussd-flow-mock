#!/bin/bash
# ============================================
# USSD Flow Mock - Public hosting via Tailscale Funnel
# ============================================
# Exposes the local prototype (port 8080) to the public internet with
# HTTPS, using the Tailscale daemon that runs inside the proot Ubuntu
# distro (the native Termux tailscaled cannot see Android's interfaces:
# it reports v4=false v6=false and stays in NoState).
#
# Usage:
#   bash funnel.sh          # start server + daemon + funnel
#   bash funnel.sh status   # show current funnel state
#   bash funnel.sh off      # stop funnel (keeps server running)
# ============================================

set -u

PROJECT_DIR="/storage/emulated/0/FOURTH-YEAR/ussd-flow-mock"
PORT=8080
TS_SOCK="/var/run/tailscale/tailscaled.sock"

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

ts() { proot-distro login ubuntu -- bash -lc "tailscale --socket=$TS_SOCK $*"; }

case "${1:-start}" in
  status)
    ts "funnel status"
    exit 0
    ;;
  off)
    ts "funnel reset"
    echo -e "${YELLOW}Funnel cleared. Local server is still running.${NC}"
    exit 0
    ;;
esac

# 1. Local web server
if ! curl -s -o /dev/null --max-time 3 "http://127.0.0.1:$PORT/index.html"; then
  echo -e "${YELLOW}Local server not running - starting it...${NC}"
  bash "$PROJECT_DIR/start.sh" >/dev/null 2>&1
  sleep 1
fi

if ! curl -s -o /dev/null --max-time 3 "http://127.0.0.1:$PORT/index.html"; then
  echo -e "${RED}Local server failed to start on port $PORT.${NC}"
  exit 1
fi
echo -e "${GREEN}Local server OK on port $PORT${NC}"

# 2. Tailscale daemon inside proot (supervised by runit so it survives)
sv up tailscaled-proot >/dev/null 2>&1
for i in $(seq 1 20); do
  state=$(proot-distro login ubuntu -- bash -lc \
    "tailscale --socket=$TS_SOCK status --json 2>/dev/null" | grep -o '"BackendState": *"[^"]*"' | cut -d'"' -f4)
  [[ "$state" == "Running" ]] && break
  sleep 1
done

if [[ "${state:-}" != "Running" ]]; then
  echo -e "${RED}Tailscale daemon not Running (state: ${state:-unknown}).${NC}"
  echo "Try: proot-distro login ubuntu -- tsctl status"
  exit 1
fi
echo -e "${GREEN}Tailscale daemon Running${NC}"

# 3. Funnel
ts "funnel --bg $PORT"
echo ""
ts "funnel status"
echo ""
echo -e "${GREEN}Public URL:${NC} https://ubuntu-proot.euplectes-tegus.ts.net/"
