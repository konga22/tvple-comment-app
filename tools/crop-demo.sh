#!/bin/sh
# public/demo/*.jpg 를 가운데 기준 5:8(800×1280)로 잘라 그 자리에 다시 쓴다. 앱이 올린 사진을 자르는 방식(src/util.js cropPhoto)과 같다.
# 이미 800×1280이면 건너뛴다(여러 번 돌려도 안전). 쓰는 것은 macOS 기본 sips 하나.
cd "$(dirname "$0")/../public/demo" || exit 1
for f in *.jpg; do
  [ -e "$f" ] || { echo "public/demo 에 jpg가 없어요"; exit 1; }
  w=$(sips -g pixelWidth "$f" | awk '/pixelWidth/{print $2}')
  h=$(sips -g pixelHeight "$f" | awk '/pixelHeight/{print $2}')
  if [ "$w" = 800 ] && [ "$h" = 1280 ]; then echo "건너뜀 $f"; continue; fi
  # 5:8 로 자를 크기(긴 변 기준): 너무 넓으면 가로를, 너무 길면 세로를 줄인다
  cw=$(( h * 5 / 8 )); ch=$h
  if [ "$cw" -gt "$w" ]; then cw=$w; ch=$(( w * 8 / 5 )); fi
  sips --cropToHeightWidth "$ch" "$cw" "$f" >/dev/null && sips --resampleHeightWidth 1280 800 -s formatOptions 70 "$f" >/dev/null && echo "잘랐음 $f (${w}x${h} → 800x1280)"
done
