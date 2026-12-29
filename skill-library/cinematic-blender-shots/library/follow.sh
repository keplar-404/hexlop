#!/bin/bash
# follow.sh [BEAUTY_DIR] [OUT_DIR]: grade every finished frame while the render keeps going. Resumable. The number of frames comes from FRAMES, else from shot.json, else 240. NO_STEAM=1 if there is no steam pass.
cd "$(dirname "$0")"; . ./env.sh; N=${FRAMES:-$(sed -n 's/.*"frames": *\([0-9]*\).*/\1/p' shot.json 2>/dev/null | head -1)}; N=${N:-240}; P=${1:-render/beauty_w7680_p0}; O=${2:-render/final}; E=0; mkdir -p "$O"
echo "grading $N frames: $P -> $O, steam: $([ -n "$NO_STEAM" ] && echo off || echo render/steam). Details in render/log_comp.txt"
[ -d "$P" ] || echo "NOTE: $P is not there yet. If your width is not 7680, name the folder: ./follow.sh render/beauty_w<WIDTH>_p0"
[ -n "$NO_STEAM" ] || [ -d render/steam ] || echo "NOTE: there is no render/steam yet. If your shot has no steam, start this with NO_STEAM=1 in front"
while [ "$(find "$O" -name 'comp_*.png' | wc -l)" -lt "$N" ]; do d=0
  for f in $(seq 1 $N); do n=$(printf %04d $f)
    [ -f "$O/comp_$n.png" ] && continue; [ -f "$P/beauty_$n.exr" ] || continue; [ -n "$NO_STEAM" ] || [ -f "render/steam/steam_$n.exr" ] || continue
    [ -f "$P/beauty_$n.ok" ] || continue                                  # written by compact.py when the frame is complete
    nice -n 10 "$PYTHON" pipeline/comp.py "$P" "$O" --sun render/sun ${NO_STEAM:+--nosteam} --steam render/steam --frames $f --bits 16 >> render/log_comp.txt 2>&1
    if [ -f "$O/comp_$n.png" ]; then d=1; E=0; echo "graded $f"; else E=$((E+1)); [ $E -lt 3 ] || { echo "STOPPED after 3 failures in a row: $(tail -1 render/log_comp.txt)"; exit 1; }; fi; done
  [ $d -eq 0 ] && sleep ${POLL:-30}; done; echo "COMP ALL DONE $(date)" >> render/log_comp.txt
