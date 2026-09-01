#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────
# ScaleIQ — Local Development Server
#
# Usage:
#   bash scripts/serve.sh           # auto-detect server
#   bash scripts/serve.sh --port 8080
#   bash scripts/serve.sh --python
#   bash scripts/serve.sh --node
#
# Why a local server instead of opening index.html directly?
#
#   For the base ScaleIQ (fetch() to external APIs), opening
#   index.html directly works fine in all modern browsers.
#
#   A local server becomes necessary when:
#   - You add fetch() calls to local files (e.g., configs/api-registry.json)
#     because browsers block file:// → file:// requests via CORS policy
#   - You're developing a backend proxy alongside the frontend
#   - You want hot-reload during active development
# ─────────────────────────────────────────────────────────────

set -euo pipefail

PORT=3000
MODE="auto"

# Parse arguments
while [[ $# -gt 0 ]]; do
  case "$1" in
    --port)    PORT="$2"; shift 2 ;;
    --python)  MODE="python";  shift ;;
    --node)    MODE="node";    shift ;;
    --help|-h)
      echo "Usage: bash scripts/serve.sh [--port PORT] [--python|--node]"
      echo ""
      echo "  --port N    Serve on port N (default: 3000)"
      echo "  --python    Force Python http.server"
      echo "  --node      Force Node.js npx serve"
      exit 0
      ;;
    *)
      echo "Unknown argument: $1. Run with --help for usage." >&2
      exit 1
      ;;
  esac
done

# Move to project root (the directory containing this script's parent)
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"
cd "$PROJECT_ROOT"

echo ""
echo "  ⚡ ScaleIQ — Local Development Server"
echo "  ──────────────────────────────────────"
echo "  Project root: $PROJECT_ROOT"
echo "  Port:         $PORT"
echo ""

open_browser() {
  local url="http://localhost:$PORT"
  echo "  Opening $url ..."
  sleep 1
  if command -v open &>/dev/null; then
    open "$url"                      # macOS
  elif command -v xdg-open &>/dev/null; then
    xdg-open "$url"                  # Linux
  elif command -v start &>/dev/null; then
    start "$url"                     # Windows Git Bash
  fi
}

start_python() {
  echo "  Server:       Python http.server"
  echo "  URL:          http://localhost:$PORT"
  echo "  Stop:         Ctrl+C"
  echo ""
  open_browser &
  python3 -m http.server "$PORT"
}

start_node() {
  echo "  Server:       npx serve"
  echo "  URL:          http://localhost:$PORT"
  echo "  Stop:         Ctrl+C"
  echo ""
  open_browser &
  npx serve -l "$PORT" .
}

case "$MODE" in
  python) start_python ;;
  node)   start_node ;;
  auto)
    # Prefer Python (universally available); fall back to Node
    if command -v python3 &>/dev/null; then
      start_python
    elif command -v npx &>/dev/null; then
      start_node
    else
      echo "  ERROR: Neither python3 nor npx found." >&2
      echo ""
      echo "  Options:"
      echo "    1. Install Python 3:  https://python.org"
      echo "    2. Install Node.js:   https://nodejs.org"
      echo "    3. Open index.html directly in your browser (works for base functionality)"
      exit 1
    fi
    ;;
esac
