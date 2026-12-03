#!/bin/sh
# Renders preview.html parts to PNG with headless Edge, and dumps the log text.
# Usage: sh render.sh [part ...]
DIR="$(cd "$(dirname "$0")" && pwd -W 2>/dev/null || pwd)"
EDGE="/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
PARTS="${*:-enemies boss ingame weapons tex}"
for p in $PARTS; do
  case $p in
    enemies) SIZE=1600,1300 ;;
    boss) SIZE=1700,1300 ;;
    ingame) SIZE=1500,1000 ;;
    weapons) SIZE=1700,1900 ;;
    wzoom) SIZE=1500,1200 ;;
    tex) SIZE=1700,500 ;;
    zoom) SIZE=1600,850 ;;
  esac
  URL="file:///$DIR/preview.html?part=$p"
  "$EDGE" --headless=new --disable-gpu --hide-scrollbars --allow-file-access-from-files --virtual-time-budget=8000 \
    --user-data-dir="$DIR/.edge" --screenshot="$DIR/out-$p.png" --window-size=$SIZE "$URL" >/dev/null 2>&1
  "$EDGE" --headless=new --disable-gpu --allow-file-access-from-files --virtual-time-budget=8000 \
    --user-data-dir="$DIR/.edge" --dump-dom "$URL" 2>/dev/null | sed -n 's/.*<pre id="log">\([^<]*\).*/\1/p; /<pre id="log">/,/<\/pre>/p' | grep -v '^<' | head -40
  echo "--- $p"
done
