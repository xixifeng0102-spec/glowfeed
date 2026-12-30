#!/bin/bash
# ============================================================
# GlowFeed — One-Time Setup Script
# ============================================================
# Run this once after cloning the repo to install all
# dependencies and configure environment files.
#
# Usage:
#   chmod +x setup.sh
#   ./setup.sh
# ============================================================

set -e

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

PROJECT_ROOT="$(cd "$(dirname "$0")" && pwd)"

echo ""
echo -e "${CYAN}========================================${NC}"
echo -e "${CYAN}  GlowFeed — Setup${NC}"
echo -e "${CYAN}========================================${NC}"
echo ""

# ------------------------------------------------------------------
# 1. Check prerequisites
# ------------------------------------------------------------------
echo -e "${YELLOW}[1/6] Checking prerequisites...${NC}"

MISSING=()

# Homebrew
if command -v brew &>/dev/null; then
    echo -e "  ${GREEN}✓${NC} Homebrew found"
else
    MISSING+=("homebrew")
    echo -e "  ${RED}✗${NC} Homebrew not found"
fi

# Xcode (required for iOS dev build)
if xcode-select -p &>/dev/null; then
    XCODE_PATH=$(xcode-select -p)
    echo -e "  ${GREEN}✓${NC} Xcode CLI tools found ($XCODE_PATH)"
else
    MISSING+=("xcode")
    echo -e "  ${RED}✗${NC} Xcode command line tools not found"
fi

# Python 3
if command -v python3 &>/dev/null; then
    PY_VERSION=$(python3 --version 2>&1 | awk '{print $2}')
    echo -e "  ${GREEN}✓${NC} Python 3 found ($PY_VERSION)"
else
    MISSING+=("python3")
    echo -e "  ${RED}✗${NC} Python 3 not found"
fi

# Node.js
if command -v node &>/dev/null; then
    NODE_VERSION=$(node --version)
    echo -e "  ${GREEN}✓${NC} Node.js found ($NODE_VERSION)"
else
    MISSING+=("node")
    echo -e "  ${RED}✗${NC} Node.js not found"
fi

# pnpm
if command -v pnpm &>/dev/null; then
    PNPM_VERSION=$(pnpm --version)
    echo -e "  ${GREEN}✓${NC} pnpm found ($PNPM_VERSION)"
else
    MISSING+=("pnpm")
    echo -e "  ${RED}✗${NC} pnpm not found"
fi

# CocoaPods
if command -v pod &>/dev/null; then
    POD_VERSION=$(pod --version)
    echo -e "  ${GREEN}✓${NC} CocoaPods found ($POD_VERSION)"
else
    MISSING+=("cocoapods")
    echo -e "  ${RED}✗${NC} CocoaPods not found"
fi

if [ ${#MISSING[@]} -gt 0 ]; then
    echo ""
    echo -e "${RED}Missing dependencies: ${MISSING[*]}${NC}"
    echo ""
    echo "Install them with:"
    for dep in "${MISSING[@]}"; do
        case $dep in
            homebrew)
                echo "  /bin/bash -c \"\$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)\""
                echo "  Then close and reopen Terminal."
                ;;
            xcode)
                echo "  1. Install Xcode from the App Store"
                echo "  2. Open Xcode once to accept the license"
                echo "  3. Run: xcode-select --install"
                ;;
            python3)
                echo "  brew install python       # or download from https://python.org"
                ;;
            node)
                echo "  brew install node         # or download from https://nodejs.org"
                ;;
            pnpm)
                echo "  npm install -g pnpm       # (requires Node.js)"
                ;;
            cocoapods)
                echo "  sudo gem install cocoapods"
                ;;
        esac
    done
    echo ""
    echo "Then re-run this script."
    exit 1
fi

# ------------------------------------------------------------------
# 2. Backend setup
# ------------------------------------------------------------------
echo ""
echo -e "${YELLOW}[2/6] Setting up backend (Python venv + dependencies)...${NC}"

cd "$PROJECT_ROOT/backend"

if [ ! -d "venv" ]; then
    python3 -m venv venv
    echo -e "  ${GREEN}✓${NC} Created virtual environment"
else
    echo -e "  ${GREEN}✓${NC} Virtual environment already exists"
fi

source venv/bin/activate
pip install -q -r requirements.txt
echo -e "  ${GREEN}✓${NC} Installed Python dependencies"
deactivate

# ------------------------------------------------------------------
# 3. Frontend setup
# ------------------------------------------------------------------
echo ""
echo -e "${YELLOW}[3/6] Setting up frontend (pnpm install)...${NC}"

cd "$PROJECT_ROOT/frontend"
pnpm install --silent
echo -e "  ${GREEN}✓${NC} Installed frontend dependencies"

# ------------------------------------------------------------------
# 3b. iOS native dependencies (CocoaPods)
# ------------------------------------------------------------------
echo ""
echo -e "${YELLOW}[4/6] Installing iOS native dependencies (pod install)...${NC}"

cd "$PROJECT_ROOT/frontend/ios"
pod install --silent
echo -e "  ${GREEN}✓${NC} Installed CocoaPods dependencies"

# ------------------------------------------------------------------
# 4. Environment files
# ------------------------------------------------------------------
echo ""
echo -e "${YELLOW}[5/6] Checking environment files...${NC}"

cd "$PROJECT_ROOT"

if [ ! -f "local.env" ]; then
    cp local.env.example local.env
    echo -e "  ${YELLOW}!${NC} Created local.env from template"
    echo -e "  ${YELLOW}  → You MUST fill in the secret values before running the app${NC}"
else
    echo -e "  ${GREEN}✓${NC} local.env already exists"
fi

# ------------------------------------------------------------------
# 5. Frontend .env with auto-detected LAN IP
# ------------------------------------------------------------------
echo ""
echo -e "${YELLOW}[6/6] Configuring frontend API URL...${NC}"

# Detect LAN IP
LAN_IP=""
if [[ "$OSTYPE" == "darwin"* ]]; then
    LAN_IP=$(ipconfig getifaddr en0 2>/dev/null || true)
    # Fallback to en1 (some Macs use en1 for WiFi)
    if [ -z "$LAN_IP" ]; then
        LAN_IP=$(ipconfig getifaddr en1 2>/dev/null || true)
    fi
elif [[ "$OSTYPE" == "linux"* ]]; then
    LAN_IP=$(hostname -I 2>/dev/null | awk '{print $1}' || true)
fi

if [ -z "$LAN_IP" ]; then
    LAN_IP="YOUR_LAN_IP"
    echo -e "  ${YELLOW}!${NC} Could not auto-detect LAN IP"
    echo -e "  ${YELLOW}  → Manually edit frontend/.env and replace YOUR_LAN_IP${NC}"
fi

if [ ! -f "frontend/.env" ]; then
    echo "EXPO_PUBLIC_API_URL=http://${LAN_IP}:8000" > frontend/.env
    echo -e "  ${GREEN}✓${NC} Created frontend/.env (API URL: http://${LAN_IP}:8000)"
else
    echo -e "  ${GREEN}✓${NC} frontend/.env already exists"
    echo -e "     Current value: $(cat frontend/.env)"
fi

# ------------------------------------------------------------------
# Done!
# ------------------------------------------------------------------
echo ""
echo -e "${CYAN}========================================${NC}"
echo -e "${GREEN}  Setup complete!${NC}"
echo -e "${CYAN}========================================${NC}"
echo ""
echo "Next steps:"
echo ""
echo "  1. Make sure local.env has all secrets filled in"
echo "  2. Connect your iPhone via USB"
echo "  3. Make sure your phone and computer are on the same WiFi"
echo ""
echo "  First time (builds & installs the app on your iPhone):"
echo "    ./start.sh --build"
echo ""
echo "  After that (just starts the servers, open the app manually):"
echo "    ./start.sh"
echo ""
if [ "$LAN_IP" != "YOUR_LAN_IP" ]; then
    echo -e "  Your LAN IP: ${CYAN}${LAN_IP}${NC}"
    echo -e "  Backend will be at: ${CYAN}http://${LAN_IP}:8000${NC}"
    echo ""
fi
echo -e "${YELLOW}  Note: On your iPhone, trust the developer certificate:${NC}"
echo "  Settings > General > VPN & Device Management > Developer App > Trust"
echo ""
