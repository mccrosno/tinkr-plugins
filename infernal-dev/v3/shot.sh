#!/bin/sh
# Usage: sh shot.sh out.png "names" [scale] [WxH]
EDGE="/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
DIR="$(cd "$(dirname "$0")" && pwd -W)"
"$EDGE" --headless=new --disable-gpu --hide-scrollbars --allow-file-access-from-files --virtual-time-budget=8000 \
  --user-data-dir="$DIR/.edge" --screenshot="$DIR/$1" --window-size=${4:-1600,900} "file:///$DIR/sprites.html?names=$2&scale=${3:-3}&tex=$TEX&v=$RANDOM" >/dev/null 2>&1
echo "$DIR/$1"
