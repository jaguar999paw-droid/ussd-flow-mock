#!/bin/bash
# ============================================
# USSD Flow Mock - Quick Start Script
# Starts the Python HTTP server for the prototype
# ============================================

set -e

PROJECT_DIR="/storage/emulated/0/FOURTH-YEAR/ussd-flow-mock"
SRC_DIR="$PROJECT_DIR/src"
PORT=8080

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo -e "${BLUE}╔══════════════════════════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║         USSD UX Enhancement Prototype - Quick Start          ║${NC}"
echo -e "${BLUE}╚══════════════════════════════════════════════════════════════╝${NC}"
echo ""

# Kill any existing server on this port
if lsof -ti:$PORT >/dev/null 2>&1; then
    echo -e "${YELLOW}Stopping existing server on port $PORT...${NC}"
    kill -9 $(lsof -ti:$PORT) 2>/dev/null || true
    sleep 1
fi

# Get local IP for network access
LOCAL_IP=$(ip route get 1.1.1.1 2>/dev/null | awk '{print $7; exit}' || hostname -I | awk '{print $1}')

# Start server
echo -e "${GREEN}Starting server on port $PORT...${NC}"
cd "$SRC_DIR"
python3 -m http.server $PORT > /dev/null 2>&1 &
SERVER_PID=$!

# Wait for server to be ready
sleep 2

# Verify server is running
if curl -s "http://127.0.0.1:$PORT/" > /dev/null; then
    echo -e "${GREEN}✓ Server started successfully (PID: $SERVER_PID)${NC}"
    echo ""
    echo -e "${BLUE}┌─────────────────────────────────────────────────────────────┐${NC}"
    echo -e "${BLUE}│                    ACCESS URLs                              │${NC}"
    echo -e "${BLUE}├─────────────────────────────────────────────────────────────┤${NC}"
    echo -e "${BLUE}│${NC}  ${GREEN}Baseline (Standard M-PESA)${NC}                               ${BLUE}│${NC}"
    echo -e "${BLUE}│${NC}    Local:    http://127.0.0.1:$PORT/index.html              ${BLUE}│${NC}"
    echo -e "${BLUE}│${NC}    Network: http://$LOCAL_IP:$PORT/index.html              ${BLUE}│${NC}"
    echo -e "${BLUE}│${NC}                                                             ${BLUE}│${NC}"
    echo -e "${BLUE}│${NC}  ${GREEN}Enhanced Prototype (All UX Fixes)${NC}                        ${BLUE}│${NC}"
    echo -e "${BLUE}│${NC}    Local:    http://127.0.0.1:$PORT/enhanced_index.html    ${BLUE}│${NC}"
    echo -e "${BLUE}│${NC}    Network: http://$LOCAL_IP:$PORT/enhanced_index.html    ${BLUE}│${NC}"
    echo -e "${BLUE}│${NC}                                                             ${BLUE}│${NC}"
    echo -e "${BLUE}│${NC}  ${GREEN}Side-by-Side Demo (Presentation)${NC}                         ${BLUE}│${NC}"
    echo -e "${BLUE}│${NC}    Local:    http://127.0.0.1:$PORT/demo.html              ${BLUE}│${NC}"
    echo -e "${BLUE}│${NC}    Network: http://$LOCAL_IP:$PORT/demo.html              ${BLUE}│${NC}"
    echo -e "${BLUE}└─────────────────────────────────────────────────────────────┘${NC}"
    echo ""
    echo -e "${YELLOW}Quick Test Commands:${NC}"
    echo "  curl http://127.0.0.1:$PORT/index.html"
    echo "  curl http://127.0.0.1:$PORT/enhanced_index.html"
    echo ""
    echo -e "${YELLOW}To stop the server:${NC}"
    echo "  kill $SERVER_PID"
    echo "  # or run: bash stop.sh"
    echo ""
    echo -e "${GREEN}Server running in background. Press Ctrl+C to stop this script (server stays running).${NC}"
    
    # Save PID for stop script
    echo $SERVER_PID > "$PROJECT_DIR/.server_pid"
    
    # Keep script alive to show logs (optional)
    if [[ "$1" == "--follow" || "$1" == "-f" ]]; then
        echo -e "${BLUE}Following server logs (Ctrl+C to stop)...${NC}"
        wait $SERVER_PID
    fi
else
    echo -e "${RED}✗ Server failed to start${NC}"
    exit 1
fi