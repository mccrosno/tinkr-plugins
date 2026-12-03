#!/bin/sh
# Usage: sh game-shot.sh out.png "query" [WxH]
EDGE="/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
DIR="$(cd "$(dirname "$0")" && pwd -W)"
"$EDGE" --headless=new --use-angle=swiftshader --enable-unsafe-swiftshader --hide-scrollbars --allow-file-access-from-files \
  --virtual-time-budget=10000 --user-data-dir="$DIR/.edge" --screenshot="$DIR/$1" --window-size=${3:-960,600} "file:///$DIR/play.html?$2" >/dev/null 2>&1
echo "$DIR/$1"
