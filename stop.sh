#!/bin/bash
# ============================================
# USSD Flow Mock - Stop Script
# Stops the Python HTTP server
# ============================================

PROJECT_DIR="/storage/emulated/0/FOURTH-YEAR/ussd-flow-mock"
PORT=8080

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${YELLOW}Stopping USSD Flow Mock server...${NC}"

# Try to kill by saved PID first
if [[ -f "$PROJECT_DIR/.server_pid" ]]; then
    PID=$(cat "$PROJECT_DIR/.server_pid")
    if kill -0 $PID 2>/dev/null; then
        kill $PID 2>/dev/null && echo -e "${GREEN}✓ Stopped server (PID: $PID)${NC}"
    fi
    rm -f "$PROJECT_DIR/.server_pid"
fi

# Also kill any remaining python http.server on the port
if lsof -ti:$PORT >/dev/null 2>&1; then
    kill -9 $(lsof -ti:$PORT) 2>/dev/null && echo -e "${GREEN}✓ Killed remaining processes on port $PORT${NC}"
fi

echo -e "${GREEN}Server stopped.${NC}"