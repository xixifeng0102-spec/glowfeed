#!/bin/bash
# ============================================================
# GlowFeed — Start Script
# ============================================================
# Starts the backend (FastAPI) and frontend (Expo).
# Press Ctrl+C to stop everything.
#
# Usage:
#   ./start.sh              # Start backend + Metro bundler only
#   ./start.sh --build      # Start backend + build & install on physical iPhone (USB)
#   ./start.sh --build-sim  # Start backend + build & run on iOS Simulator
# ============================================================

set -e

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m'

PROJECT_ROOT="$(cd "$(dirname "$0")" && pwd)"
BACKEND_PID=""
BUILD_MODE="none"

# Parse arguments
if [ "$1" = "--build" ]; then
    BUILD_MODE="device"
elif [ "$1" = "--build-sim" ]; then
    BUILD_MODE="simulator"
fi

# Clean up background processes on exit
cleanup() {
    echo ""
    echo -e "${YELLOW}Shutting down...${NC}"
    if [ -n "$BACKEND_PID" ] && kill -0 "$BACKEND_PID" 2>/dev/null; then
        kill "$BACKEND_PID" 2>/dev/null
        wait "$BACKEND_PID" 2>/dev/null
        echo -e "  ${GREEN}✓${NC} Backend stopped"
    fi
    echo -e "${GREEN}Done.${NC}"
    exit 0
}
trap cleanup SIGINT SIGTERM

# ------------------------------------------------------------------
# Preflight checks
# ------------------------------------------------------------------
if [ ! -f "$PROJECT_ROOT/local.env" ]; then
    echo -e "${RED}Error: local.env not found.${NC}"
    echo "Run ./setup.sh first, then fill in your secrets in local.env"
    exit 1
fi

if [ ! -d "$PROJECT_ROOT/backend/venv" ]; then
    echo -e "${RED}Error: Backend virtual environment not found.${NC}"
    echo "Run ./setup.sh first."
    exit 1
fi

if [ ! -d "$PROJECT_ROOT/frontend/node_modules" ]; then
    echo -e "${RED}Error: Frontend dependencies not installed.${NC}"
    echo "Run ./setup.sh first."
    exit 1
fi

# ------------------------------------------------------------------
# Start backend
# ------------------------------------------------------------------
echo ""
echo -e "${CYAN}========================================${NC}"
echo -e "${CYAN}  GlowFeed — Starting${NC}"
echo -e "${CYAN}========================================${NC}"
echo ""

echo -e "${YELLOW}Starting backend (FastAPI)...${NC}"
cd "$PROJECT_ROOT/backend"
source venv/bin/activate
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload --env-file ../local.env &
BACKEND_PID=$!
cd "$PROJECT_ROOT"

# Wait a moment for backend to initialize
sleep 2

# Check if backend started successfully
if ! kill -0 "$BACKEND_PID" 2>/dev/null; then
    echo -e "${RED}Backend failed to start. Check your local.env configuration.${NC}"
    exit 1
fi

echo -e "  ${GREEN}✓${NC} Backend running on http://0.0.0.0:8000"
echo ""

# ------------------------------------------------------------------
# Start frontend
# ------------------------------------------------------------------
cd "$PROJECT_ROOT/frontend"

if [ "$BUILD_MODE" = "device" ]; then
    echo -e "${YELLOW}Building & installing iOS app on device...${NC}"
    echo -e "  Make sure your iPhone is connected via USB."
    echo -e "  This may take a few minutes on the first build."
    echo ""
    npx expo run:ios --device
elif [ "$BUILD_MODE" = "simulator" ]; then
    echo -e "${YELLOW}Building & running on iOS Simulator...${NC}"
    echo -e "  This may take a few minutes on the first build."
    echo ""
    npx expo run:ios
else
    echo -e "${YELLOW}Starting Metro bundler...${NC}"
    echo -e "  Open the GlowFeed app on your iPhone/Simulator to connect."
    echo -e "  (First time? Run ${CYAN}./start.sh --build${NC} or ${CYAN}./start.sh --build-sim${NC})"
    echo ""
    npx expo start
fi

# If expo exits, clean up backend too
cleanup
