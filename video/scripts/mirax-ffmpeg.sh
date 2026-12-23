#!/usr/bin/env bash
# FFmpeg side of the Mirax LED strip (2048x384, 60 fps). Usage: scripts/mirax-ffmpeg.sh [loop|test]
#   loop: encodes the Remotion master (out/mirax-master.mov) for the player
#   test: builds a calibration video: colour bars, 128 px grid, grey ramp, logo and solid R/G/B/W/black
set -euo pipefail
cd "$(dirname "$0")/.."
X264=(-c:v libx264 -preset medium -profile:v high -pix_fmt yuv420p -r 60 -g 60 -bf 2 -movflags +faststart
  -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -an)
TO709="scale=out_color_matrix=bt709:out_range=tv,format=yuv420p"

loop() {
  ffmpeg -v error -y -i out/mirax-master.mov -vf "scale=in_color_matrix=bt709:out_color_matrix=bt709:out_range=tv,format=yuv420p" \
    "${X264[@]}" -crf 12 -maxrate 40M -bufsize 40M out/mirax-2048x384.mp4
}

test_card() {
  local font=public/fonts/DelaGothicOne-Latin.woff2 logo=../zero/public_html/assets/img/clients/mirax.png
  local bars="" i=0 solids="" names="" color
  for color in white yellow cyan lime magenta red blue black; do
    bars+="drawbox=x=$((i * 256)):y=0:w=256:h=128:color=$color:t=fill,"
    i=$((i + 1))
  done
  i=0
  for color in red lime blue white black; do
    solids+="color=$color:s=2048x384:r=60:d=1,format=gbrp,setsar=1[s$i];"
    names+="[s$i]"
    i=$((i + 1))
  done
  ffmpeg -v error -y -loop 1 -framerate 60 -t 10 -i "$logo" -filter_complex "
    color=0x16181D:s=2048x384:r=60:d=10,format=gbrp,${bars}null[base];
    gradients=s=2048x128:r=60:d=10:c0=black:c1=white:x0=0:y0=0:x1=2047:y1=0:speed=0.00001,format=gbrp[ramp];
    color=white:s=512x128:r=60:d=10,format=gbrp[plate];
    [0:v]scale=-1:112:flags=lanczos[logo];
    [plate][logo]overlay=(W-w)/2:(H-h)/2:format=gbrp[badge];
    color=white:s=4x384:r=60:d=10,format=gbrp[sweep];
    [base][ramp]overlay=0:256:format=gbrp,
      drawgrid=x=0:y=0:w=128:h=128:t=1:c=0x8C909A[grid];
    [grid][badge]overlay=768:128:format=gbrp,
      drawtext=fontfile=$font:text='2048 x 384':fontsize=64:fontcolor=white:x=384-tw/2:y=192-th/2,
      drawtext=fontfile=$font:text='60 fps   %{eif\:n\:d\:3}':fontsize=64:fontcolor=white:x=1420:y=192-th/2,
      drawbox=x=0:y=0:w=2048:h=384:color=red:t=2[card];
    [card][sweep]overlay=x='mod(n*8,2048)':y=0:format=gbrp,setsar=1[main];
    ${solids}
    [main]${names}concat=n=6:v=1:a=0,$TO709[v]" -map "[v]" "${X264[@]}" -crf 10 out/mirax-carta-de-ajuste-2048x384.mp4
}

case "${1:-all}" in loop) loop ;; test) test_card ;; *) loop; test_card ;; esac
