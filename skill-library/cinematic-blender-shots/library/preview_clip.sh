#!/bin/bash
# preview_clip.sh STEP OUT : 10-second 4K preview from every STEP-th finished frame
cd "$(dirname "$0")"; F=$(sed -n 's/.*"fps": *\([0-9.]*\).*/\1/p' shot.json 2>/dev/null); F=${FPS:-${F:-24}}          # frame rate: FPS=.., or shot.json, or 24
S=$1; N=${FRAMES:-$(sed -n 's/.*"frames": *\([0-9]*\).*/\1/p' shot.json 2>/dev/null | head -1)}; N=${N:-240}; T=$(mktemp -d); i=1; for f in $(seq 1 $S $N); do ln -s "$PWD/render/final/comp_$(printf %04d $f).png" "$T/$(printf %04d $i).png"; i=$((i+1)); done
nice ffmpeg -v error -y -framerate $F/$S -i "$T/%04d.png" -vf "scale=3840:-2:flags=lanczos:out_color_matrix=bt709,format=yuv420p" -r $F -c:v libx264 -preset medium -crf 15 -color_primaries bt709 -color_trc bt709 -colorspace bt709 -movflags +faststart "$2"; ls -lh "$2"
